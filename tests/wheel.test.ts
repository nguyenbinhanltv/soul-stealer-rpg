import { describe, expect, it } from 'vitest';
import { ARENA, PLAYER, TICK, WHEEL } from '../src/game/config';
import { turnBetween } from '../src/game/math';
import type { BladeArchetype, BladeTier, GameEvent } from '../src/game/types';
import { Field, only, sum } from './field';

const FAN: readonly (readonly [BladeArchetype, BladeTier])[] = [['slash', 2], ['pierce', 1], ['crush', 2]];

/** A quiet pond, a fan of three, and as much fervor as asked for. */
function prepare(fervor = 1): Field {
  const field = new Field();
  field.arm(...FAN);
  field.sheathe();
  field.state.soul.fervor = fervor;
  field.tap();
  return field;
}

const form = (field: Field) => field.tap({ wheel: true });
const turning = (field: Field) => field.state.volley.phase === 'wheel';
const wheelHits = (events: readonly GameEvent[], id?: number) => only(events, 'hit').filter((hit) => hit.source === 'wheel' && (id === undefined || hit.enemyId === id));

describe('the chance to form the wheel', () => {
  it('comes with fervor, is announced once, and lapses only well below that', () => {
    const field = prepare(0);
    const { soul, wheel } = field.state;
    const ready = (fervor: number) => {
      soul.fervor = fervor;
      return only(field.tap(), 'wheelReady').length;
    };
    expect(ready(WHEEL.ready - 0.05)).toBe(0);
    expect(wheel.ready).toBe(false);
    expect(ready(WHEEL.ready + 0.05)).toBe(1);
    expect(wheel.ready).toBe(true);
    expect(ready(WHEEL.lapses + 0.05)).toBe(0);
    expect(wheel.ready).toBe(true);
    expect(ready(WHEEL.lapses - 0.05)).toBe(0);
    expect(wheel.ready).toBe(false);
  });

  it('does nothing without fervor, or while the blades are out', () => {
    const cold = prepare(0.1);
    expect(only(cold.run(0.5, { wheel: true }), 'wheelForm')).toHaveLength(0);
    const busy = prepare();
    busy.dummy('brute', 0, 8);
    busy.tap({ volley: true });
    busy.state.soul.fervor = 1;
    expect(only(busy.tap({ wheel: true }), 'wheelForm')).toHaveLength(0);
  });
});

describe('the blade wheel', () => {
  it('spreads the blades evenly around him, all at the same distance', () => {
    const field = prepare();
    expect(only(form(field), 'wheelForm')).toMatchObject([{ count: 3 }]);
    field.run(0.8);
    const { player, blades } = field.state;
    const angles = blades.map((blade) => Math.atan2(blade.x - player.x, blade.z - player.z));
    for (const [i, blade] of blades.entries()) {
      expect(blade.phase).toBe('wheel');
      expect(Math.hypot(blade.x - player.x, blade.z - player.z)).toBeCloseTo(WHEEL.radius, 1);
      expect(Math.abs(turnBetween(angles[i], angles[(i + 1) % 3]))).toBeCloseTo((Math.PI * 2) / 3, 1);
      // Tips outwards.
      expect(blade.dx * Math.sin(angles[i]) + blade.dz * Math.cos(angles[i])).toBeGreaterThan(0.5);
    }
  });

  it('cuts everyone in reach again and again, and nobody beyond', () => {
    const field = prepare();
    const near = [field.dummy('brute', 0, 3), field.dummy('brute', -3, 0)];
    const far = field.dummy('brute', 0, -9);
    form(field);
    const events = field.run(1);
    for (const { id } of near) {
      const hits = wheelHits(events, id);
      expect(hits.length).toBeGreaterThanOrEqual(4);
      expect(hits.length).toBeLessThanOrEqual(Math.ceil(1 / WHEEL.beat) + 1);
    }
    expect(wheelHits(events, far.id)).toHaveLength(0);
  });

  it('hits harder with better blades', () => {
    const damage = (tier: BladeTier) => {
      const field = prepare();
      field.arm(['slash', tier], ['pierce', tier]);
      field.state.soul.fervor = 1;
      field.dummy('brute', 0, 3);
      field.tap();
      form(field);
      return sum(wheelHits(field.run(1)).map((hit) => hit.damage));
    };
    expect(damage(3)).toBeGreaterThan(damage(1) * 1.5);
  });

  it('draws light enemies in and leaves heavy ones where they are', () => {
    const field = prepare();
    const husk = field.dummy('husk', 0, WHEEL.draw - 0.5);
    const brute = field.dummy('brute', WHEEL.draw - 0.5, 0);
    form(field);
    field.run(1);
    expect(husk.z).toBeLessThan(WHEEL.draw - 2);
    expect(brute.x).toBeCloseTo(WHEEL.draw - 0.5, 1);
  });

  it('shatters bolts before they reach him', () => {
    const shot = (wheel: boolean) => {
      const field = prepare();
      const wisp = field.enemy('wisp', 0, 8);
      if (wheel) form(field);
      const events = field.until(() => {
        field.state.soul.fervor = 1;
        return field.state.projectiles.length > 0;
      }, 6);
      field.sim.debug.setInvulnerable(false);
      events.push(...field.run(2));
      return { shots: only(events, 'shoot').length, hurt: only(events, 'playerHit').length, wisp };
    };
    expect(shot(false)).toMatchObject({ hurt: 1 });
    expect(shot(true)).toMatchObject({ hurt: 0 });
  });

  it('follows him, and a dash drags it along', () => {
    const field = prepare();
    form(field);
    field.run(0.8);
    const { player, wheel } = field.state;
    const lag = () => Math.hypot(player.x - wheel.x, player.z - wheel.z);
    field.tap({ dash: true, moveZ: 1 });
    field.run(PLAYER.dashDuration - TICK, { moveZ: 1 });
    expect(lag()).toBeGreaterThan(0.8);
    field.state.soul.fervor = 1;
    field.run(0.6);
    expect(lag()).toBeLessThan(0.1);
  });

  it('burns out by itself, sooner with less fervor, and lasts longer on souls', () => {
    const lasts = (fervor: number, feed = 0) => {
      const field = prepare(fervor);
      form(field);
      const start = field.state.time;
      field.until(() => {
        if (turning(field)) field.state.soul.fervor = Math.min(1, field.state.soul.fervor + feed * TICK);
        return !turning(field);
      });
      return field.state.time - start;
    };
    const short = lasts(WHEEL.ready + 0.02);
    const long = lasts(1);
    expect(short).toBeGreaterThan(1);
    expect(short).toBeLessThan(2.5);
    expect(long).toBeGreaterThan(short + 1);
    expect(lasts(WHEEL.ready + 0.02, 0.2)).toBeGreaterThan(short + 0.8);
    expect(lasts(1, 1)).toBeCloseTo(WHEEL.longest, 1);
  });

  it.each(['wheel', 'volley'] as const)('is let go early with the %s key, but not at once', (key) => {
    const field = prepare();
    form(field);
    field.run(WHEEL.shortest / 2, { [key]: true });
    expect(turning(field)).toBe(true);
    field.run(WHEEL.shortest / 2 + 0.1);
    const events = field.tap({ [key]: true });
    expect(turning(field)).toBe(false);
    expect(only(events, 'wheelRelease')).toMatchObject([{ count: 3 }]);
    expect(field.state.soul.fervor).toBeGreaterThan(0.4);
  });

  it('takes in a blade that joins the fan while it turns', () => {
    const field = prepare();
    form(field);
    field.run(0.6);
    field.sim.debug.grantBlade('pierce', 4);
    field.state.soul.fervor = 1;
    field.run(1);
    expect(field.state.blades.map((blade) => blade.phase)).toEqual(['wheel', 'wheel', 'wheel', 'wheel']);
  });
});

describe('letting the wheel go', () => {
  const release = (field: Field) => {
    form(field);
    field.run(1);
    return [...field.tap({ wheel: true }), ...field.until(() => field.state.volley.phase === 'cooldown')];
  };

  it('sends every blade at prey of its own, then home for the cleave', () => {
    const field = prepare();
    const prey = [field.dummy('brute', 0, 9), field.dummy('brute', 8, -4), field.dummy('brute', -8, -4)];
    const events = release(field);
    const struck = only(events, 'hit').filter((hit) => hit.source === 'slash' || hit.source === 'pierce' || hit.source === 'crush');
    expect(new Set(struck.map((hit) => hit.enemyId))).toEqual(new Set(prey.map((enemy) => enemy.id)));
    expect(only(events, 'bladeLaunch')).toHaveLength(3);
    expect(only(events, 'recallCleave')).toHaveLength(1);
  });

  it('turns them all on the last enemy left', () => {
    const field = prepare();
    const last = field.dummy('brute', 5, 6);
    const hits = only(release(field), 'hit').filter((hit) => hit.enemyId === last.id && hit.source !== 'recall' && hit.source !== 'cleave' && hit.source !== 'wheel');
    expect(new Set(hits.map((hit) => hit.source))).toEqual(new Set(['slash', 'pierce', 'crush']));
  });

  it('works with nobody around, and keeps the blades in the pond', () => {
    const field = prepare();
    field.state.player.x = ARENA.radius - 2;
    form(field);
    field.run(1);
    field.tap({ wheel: true });
    field.until(() => field.state.blades.every((blade) => blade.phase === 'hold'));
    for (const blade of field.state.blades) expect(Math.hypot(blade.x, blade.z)).toBeLessThan(ARENA.radius + 1);
    field.until(() => field.state.volley.phase === 'ready');
  });

  it('is over at once when he falls', () => {
    const field = prepare();
    form(field);
    field.run(1);
    field.state.player.hp = 1;
    field.sim.debug.setInvulnerable(false);
    const husk = field.enemy('husk', 0, 1.4);
    husk.hp = husk.maxHp = 1e6;
    field.until(() => {
      field.state.soul.fervor = 1;
      return field.state.phase === 'dead';
    });
    expect(field.state.wheel.presence).toBe(0);
    expect(field.state.blades.every((blade) => blade.phase !== 'wheel')).toBe(true);
  });
});
