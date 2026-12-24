import { describe, expect, it } from 'vitest';
import { ARENA, COUNTER, HEAVEN, MAX_TIER, MOON, PEAKS, RELIC, RELICS } from '../src/game/config';
import type { BladeArchetype, FormationId, GameEvent } from '../src/game/types';
import { Field, only, sum } from './field';

const FAMILIES = Object.keys(RELICS) as BladeArchetype[];
const SOURCE = { slash: 'moon', pierce: 'heaven', crush: 'peaks' } as const;

/** What one power did, enemy by enemy. */
const dealt = (events: readonly GameEvent[], family: BladeArchetype, enemyId?: number) =>
  only(events, 'hit').filter((hit) => hit.source === SOURCE[family] && (enemyId === undefined || hit.enemyId === enemyId));

/** A ronin whose katana rests, with these blades of the last tier or of the tier given. */
function armed(families: readonly BladeArchetype[], tier: 1 | 4 | 5 = MAX_TIER as 5): Field {
  const field = new Field();
  field.sheathe();
  field.arm(...families.map((family) => [family, tier] as const));
  return field;
}

/** One volley from the launch until the blades are home again and everything they set loose is over. */
const volley = (field: Field) => [...field.tap({ volley: true }), ...field.until(() => field.state.volley.phase === 'ready' && field.state.moons.length === 0)];

describe('a blade that comes to the last tier', () => {
  it('awakens, and the first of its family is told apart from the others', () => {
    const field = new Field();
    const events = FAMILIES.flatMap((family) => {
      for (let i = 0; i < 2; i++) field.sim.debug.grantBlade(family, MAX_TIER);
      return field.sim.drainEvents();
    });
    expect(only(events, 'awaken').map(({ family, first }) => [family, first])).toEqual(FAMILIES.flatMap((family) => [[family, true], [family, false]]));
  });

  it('does so when two of the tier below become one', () => {
    const field = new Field();
    field.state.blades.length = 0;
    for (let i = 0; i < 2; i++) field.sim.debug.grantBlade('pierce', 4);
    const events = field.run(2);
    expect(only(events, 'bladeMerged')).toMatchObject([{ tier: MAX_TIER }]);
    expect(only(events, 'awaken')).toMatchObject([{ family: 'pierce', first: true }]);
  });
});

describe('the power of a blade', () => {
  it.each(FAMILIES)('sleeps in a %s of any lower tier', (family) => {
    const field = armed([family], 4);
    field.dummy('warden', 0, 6);
    const events = volley(field);
    expect(only(events, 'bladeImpact')).toHaveLength(1);
    expect(only(events, 'relic')).toHaveLength(0);
    expect(dealt(events, family)).toHaveLength(0);
  });

  it.each(FAMILIES.flatMap((family) => (['peacock', 'bell', 'geese'] as FormationId[]).map((formation) => [family, formation] as const)))(
    'breaks loose where a %s strikes, once in every volley, as the %s',
    (family, formation) => {
      const field = armed([family, family, family]);
      field.until(() => field.state.formation.id === formation, 2, { formation: field.state.formation.id !== formation });
      const prey = field.dummy('warden', 0, 6);
      field.until(() => field.state.lockId === prey.id);
      for (let round = 0; round < 2; round++) {
        const events = volley(field);
        const [relic, ...more] = only(events, 'relic');
        expect(more).toHaveLength(0);
        expect(relic.family).toBe(family);
        expect(Math.hypot(relic.x, relic.z)).toBeLessThanOrEqual(ARENA.radius);
        expect(relic.dirX ** 2 + relic.dirZ ** 2).toBeCloseTo(1, 6);
      }
    },
  );

  it('is let loose by each family, whatever the others do', () => {
    const field = armed(FAMILIES);
    field.dummy('warden', 0, 6);
    expect(only(volley(field), 'relic').map(({ family }) => family).sort()).toEqual([...FAMILIES].sort());
  });

  it.each(FAMILIES)('grows with every further %s that is awake', (family) => {
    const perBlow = [1, 2, 3].map((count) => {
      const field = armed(Array.from({ length: count }, () => family));
      const prey = field.dummy('rival', 0, 6);
      const [blow] = dealt(volley(field), family, prey.id);
      return blow.damage;
    });
    for (const [i, damage] of perBlow.entries()) expect(damage / perBlow[0]).toBeCloseTo(1 + RELIC.more * i, 1);
  });

  it('is over once he has fallen: nothing more is struck, and nothing is left behind', () => {
    const field = armed(FAMILIES);
    field.dummy('warden', 0, 6);
    field.tap({ volley: true });
    field.until(() => field.state.moons.length > 0);
    Object.assign(field.state.player, { hp: 1, invulnLeft: 0, dodgeLeft: 0 });
    field.enemy('husk', field.state.player.x, field.state.player.z + 1);
    field.until(() => field.state.phase === 'dead');
    const events = field.run(MOON.lasts + 0.5);
    for (const family of FAMILIES) expect(dealt(events, family)).toHaveLength(0);
    expect(field.state.moons).toHaveLength(0);
    expect(field.state.ridges).toHaveLength(0);
  });
});

describe('the moon in the water', () => {
  it('stays where the sabre struck and cuts everyone in its light again and again, but nobody outside', () => {
    const field = armed(['slash']);
    const inside = field.dummy('rival', 0, 6);
    field.tap({ volley: true });
    field.until(() => field.state.moons.length > 0);
    const [{ x, z }] = field.state.moons;
    const outside = field.dummy('rival', x + MOON.radius + 1, z);
    const events = field.until(() => field.state.moons.length === 0);
    const cuts = dealt(events, 'slash', inside.id);
    expect(cuts.length).toBeGreaterThanOrEqual(Math.floor(MOON.lasts / MOON.beat) - 1);
    expect(cuts.length).toBeLessThanOrEqual(Math.ceil(MOON.lasts / MOON.beat));
    expect(dealt(events, 'slash', outside.id)).toHaveLength(0);
  });

  it('draws the light ones in, and leaves the heavy ones where they stand', () => {
    const field = armed(['slash']);
    field.dummy('rival', 0, 6);
    field.tap({ volley: true });
    field.until(() => field.state.moons.length > 0);
    const [{ x, z }] = field.state.moons;
    const husk = field.dummy('husk', x + 4, z);
    const brute = field.dummy('brute', x - 4, z);
    field.until(() => field.state.moons.length === 0);
    expect(Math.abs(husk.x - x)).toBeLessThan(2);
    expect(Math.abs(brute.x - x)).toBeGreaterThan(3.8);
  });

  it('is his own, so the still water does not slow it', () => {
    const field = armed(['slash']);
    field.dummy('rival', 0, 6);
    field.tap({ volley: true });
    field.until(() => field.state.moons.length > 0);
    Object.assign(field.state.still, { left: 3, span: 4, since: 0 });
    field.run(MOON.lasts - 0.1);
    expect(field.state.moons).toHaveLength(1);
    field.run(0.2);
    expect(field.state.moons).toHaveLength(0);
  });
});

describe('the thunder of heaven', () => {
  it('leaps from the sword to those who are closest to it, and tears what is made of paper', () => {
    const field = armed(['pierce']);
    const crowd = Array.from({ length: HEAVEN.most + 3 }, (_, i) => field.dummy('husk', Math.sin(i * 2.4) * (1 + 0.3 * i), 7 + Math.cos(i * 2.4) * (1 + 0.3 * i)));
    const wisp = field.dummy('wisp', 0.5, 8.5);
    const far = field.dummy('husk', -12, -4);
    const events = volley(field);
    const [{ x, z }] = only(events, 'relic');
    const struck = dealt(events, 'pierce');
    expect(struck).toHaveLength(HEAVEN.most);
    expect(only(events, 'thunder').every(({ fromX, fromZ }) => fromX === x && fromZ === z)).toBe(true);
    const ids = struck.map(({ enemyId }) => enemyId);
    expect(new Set(ids).size).toBe(HEAVEN.most);
    expect(ids).not.toContain(far.id);
    expect(ids).toContain(wisp.id);
    expect(struck.find(({ enemyId }) => enemyId === wisp.id)?.strong).toBe(true);
    expect(crowd.every(({ hp, maxHp }) => hp <= maxHp)).toBe(true);
  });

  it('comes down even if there is nobody', () => {
    const field = armed(['pierce']);
    const events = volley(field);
    expect(only(events, 'relic')).toHaveLength(1);
    expect(only(events, 'thunder')).toHaveLength(0);
  });
});

describe('the peaks', () => {
  /** A breaker comes down on the first enemy, with more of them behind it. */
  const raise = (...others: readonly (readonly [number, number])[]) => {
    const field = armed(['crush']);
    const first = field.dummy('rival', 0, 4);
    const rest = others.map(([x, z]) => field.dummy('husk', x, z));
    field.until(() => field.state.lockId !== 0);
    field.state.lockId = first.id;
    field.state.volley.phase = 'ready';
    return { field, first, rest };
  };

  it('run on behind whom the breaker struck, throw everyone on their way aside once, and nobody beside it', () => {
    const { field, rest } = raise([0.4, 7.5], [-0.4, 9], [4.5, 7.5]);
    const [near, far, beside] = rest;
    const from = [near.x, far.x];
    const events = volley(field);
    const hits = [near, far, beside].map(({ id }) => dealt(events, 'crush', id).length);
    expect(hits).toEqual([1, 1, 0]);
    expect(Math.sign(near.x - from[0])).toBe(Math.sign(from[0]));
    expect(Math.sign(far.x - from[1])).toBe(Math.sign(from[1]));
    expect(field.state.ridges).toHaveLength(0);
  });

  it('take time to get there, and stop at the rim', () => {
    const { field } = raise();
    Object.assign(field.state.player, { x: 0, z: 6 });
    field.state.enemies[0].z = 10.5;
    field.tap({ volley: true });
    field.until(() => field.state.ridges.length > 0);
    const [ridge] = field.state.ridges;
    expect(ridge.run).toBeLessThan(1);
    expect(ridge.length).toBeLessThan(PEAKS.length);
    expect(Math.hypot(ridge.x + ridge.dirX * ridge.length, ridge.z + ridge.dirZ * ridge.length)).toBeLessThanOrEqual(ARENA.radius + 1e-6);
  });

  it('crack stone like the breaker itself', () => {
    const field = armed(['crush']);
    const brute = field.dummy('brute', 0, 6);
    const events = volley(field);
    expect(brute.wounds).toBeGreaterThan(1);
    const [blow] = dealt(events, 'crush', brute.id);
    expect(blow.strong).toBe(true);
    expect(COUNTER.edge).toBeGreaterThan(1);
    expect(sum(dealt(events, 'crush').map(({ damage }) => damage))).toBeGreaterThan(0);
  });
});
