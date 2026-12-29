import { describe, expect, it } from 'vitest';
import { ARENA, BELL, BLADES, COUNTER, FORMATION_ORDER, GEESE, PEACOCK, PLAYER, TICK, TIER_DAMAGE, WHEEL } from '../src/game/config';
import { bellClosed } from '../src/game/formation';
import { turnBetween } from '../src/game/math';
import type { BladeArchetype, BladeTier, FormationId, GameEvent } from '../src/game/types';
import type { Enemy } from '../src/game/world';
import { playRun, warmUp } from './bot';
import { Field, only } from './field';

warmUp();
type Fan = readonly (readonly [BladeArchetype, BladeTier])[];
const SIX: Fan = [['slash', 2], ['pierce', 2], ['crush', 2], ['pierce', 1], ['slash', 1], ['crush', 1]];

/** A quiet pond, and his blades standing in one of the formations. */
function prepare(formation: FormationId, fan: Fan = SIX): Field {
  const field = new Field();
  field.arm(...fan);
  field.sheathe();
  while (field.state.formation.id !== formation) field.tap({ formation: true });
  field.run(BELL.close + 0.3);
  return field;
}

/** Throws the blades and lets time pass until the last of them has come to rest. */
function volley(field: Field): GameEvent[] {
  const events = field.tap({ volley: true });
  events.push(...field.until(() => field.state.blades.every((blade) => blade.phase === 'hold')));
  return events;
}

/** Someone who strikes him from this side as soon as possible, for a lot. */
function attacker(field: Field, x: number, z: number): Enemy {
  const husk = Object.assign(field.enemy('husk', x, z), { hp: 1e6, maxHp: 1e6, damage: 40 });
  field.sim.debug.setInvulnerable(false);
  return husk;
}

const angleOf = (field: Field, blade: { x: number; z: number }) => Math.atan2(blade.x - field.state.player.x, blade.z - field.state.player.z);
const distanceTo = (field: Field, at: { x: number; z: number }) => Math.hypot(at.x - field.state.player.x, at.z - field.state.player.z);

describe('taking up a formation', () => {
  it('goes round all three, and every run starts with the first', () => {
    const field = new Field();
    expect(field.state.formation.id).toBe(FORMATION_ORDER[0]);
    const taken = FORMATION_ORDER.flatMap(() => only(field.tap({ formation: true }), 'formation').map((event) => event.formation));
    expect(taken).toEqual([...FORMATION_ORDER.slice(1), FORMATION_ORDER[0]]);
    field.tap({ formation: true });
    field.sim.startRun({ seed: 2 });
    expect(field.state.formation).toMatchObject({ id: FORMATION_ORDER[0], restLeft: BELL.close });
  });

  it('lets every blade glide to its new place', () => {
    const field = prepare('peacock');
    for (const _ of FORMATION_ORDER) {
      field.tap({ formation: true });
      let fastest = 0;
      for (let i = 0; i < 1 / TICK; i++) {
        const before = field.state.blades.map(({ x, y, z }) => ({ x, y, z }));
        field.tap();
        for (const [k, blade] of field.state.blades.entries()) fastest = Math.max(fastest, Math.hypot(blade.x - before[k].x, blade.y - before[k].y, blade.z - before[k].z) / TICK);
      }
      expect(fastest).toBeGreaterThan(2);
      expect(fastest).toBeLessThan(14);
      // There by now, and quiet.
      for (const { vx, vy, vz } of field.state.blades) expect(Math.hypot(vx, vy, vz)).toBeLessThan(1.2);
    }
  });

  it('does not touch blades that are out', () => {
    const path = (change: boolean) => {
      const field = prepare('peacock');
      field.dummy('brute', 0, 7);
      field.tap({ volley: true });
      field.run(0.5);
      if (change) field.tap({ formation: true });
      else field.tap();
      field.run(0.3);
      return field.state.blades.map(({ x, y, z, phase }) => ({ x, y, z, phase }));
    };
    expect(path(true)).toEqual(path(false));
  });

  it.each(FORMATION_ORDER)('leaves the rules of every tick whole when he keeps the %s', (formation) => {
    const { violation, wave } = playRun({ seed: 40 + FORMATION_ORDER.indexOf(formation), formation, maxSeconds: 200 });
    expect(violation).toBeNull();
    expect(wave).toBeGreaterThan(2);
  });
});

describe('Khổng Tước, the peacock', () => {
  it('strikes one enemy with every blade, each harder than the last', () => {
    /** What each strike on the way out does, as a multiple of what the blade usually does. */
    const strikes = (formation: FormationId) => {
      const field = prepare(formation, [['slash', 2], ['pierce', 2], ['crush', 2]]);
      field.dummy('brute', 0, 6);
      return only(volley(field), 'hit').map(({ damage, source, strong }) => damage / (BLADES[source as BladeArchetype].damage * TIER_DAMAGE[2] * (strong ? COUNTER.edge : 1)));
    };
    const gathered = strikes('peacock');
    expect(gathered.length).toBeGreaterThanOrEqual(3);
    for (const [k, strike] of gathered.entries()) expect(strike).toBeCloseTo(1 + PEACOCK.gather * k, 1);
    for (const strike of strikes('bell')) expect(strike).toBeCloseTo(1, 1);
  });
});

describe('Kim Chung, the bell', () => {
  it('stands around him in an even ring, points down and out, and turns', () => {
    const field = prepare('bell');
    const angles = field.state.blades.map((blade) => angleOf(field, blade));
    for (const [i, blade] of field.state.blades.entries()) {
      expect(distanceTo(field, blade)).toBeCloseTo(distanceTo(field, field.state.blades[0]), 1);
      expect(turnBetween(angles[i], angles[(i + 1) % 6])).toBeCloseTo(Math.PI / 3, 1);
      expect(blade.dy).toBeLessThan(-0.6);
      expect(blade.dx * Math.sin(angles[i]) + blade.dz * Math.cos(angles[i])).toBeGreaterThan(0.3);
    }
    field.run(1);
    expect(turnBetween(angles[0], angleOf(field, field.state.blades[0]))).toBeCloseTo(BELL.turn, 1);
  });

  it('takes a whole blow, answers it, and has to rest before the next', () => {
    const field = prepare('bell');
    const { player, formation } = field.state;
    const husk = attacker(field, 0, 1.6);
    const beside = field.dummy('husk', -2, 0);
    const far = field.dummy('husk', 0, -BELL.reach - 1.5);
    const events = field.until(() => formation.spent);
    events.push(...field.tap());
    expect(only(events, 'playerHit')).toHaveLength(0);
    expect(player.hp).toBe(player.maxHp);
    const [ring] = only(events, 'bellRing');
    // The blade that rings is the one between the two of them.
    const blade = field.state.blades.find(({ id }) => id === ring.bladeId)!;
    expect((blade.x - player.x) * -ring.dirX + (blade.z - player.z) * -ring.dirZ).toBeGreaterThan(0.4);
    const answered = only(events, 'hit').filter((hit) => hit.source === 'bell').map((hit) => hit.enemyId);
    expect(answered.sort()).toEqual([husk.id, beside.id].sort());
    expect(far.hp).toBe(far.maxHp);
    field.run(0.4);
    expect(distanceTo(field, beside)).toBeGreaterThan(3);

    // Everything after it hurts, until the bell has recovered.
    const later = field.until(() => player.hp < player.maxHp);
    expect(only(later, 'playerHit')).toHaveLength(1);
    expect(formation.restLeft).toBeGreaterThan(BELL.rest - 5);
    field.state.enemies.length = 0;
    const rested = field.until(() => bellClosed(field.state) === 1);
    expect(only(rested, 'bellReady')).toHaveLength(1);
  });

  it('turns away bolts as well', () => {
    const field = prepare('bell');
    field.enemy('wisp', 0, 8);
    field.sim.debug.setInvulnerable(false);
    const events = field.until(() => field.state.formation.spent);
    expect(only(events, 'shoot').length).toBeGreaterThan(0);
    expect(only(events, 'playerHit')).toHaveLength(0);
  });

  it('needs enough blades around him', () => {
    const hurt = (field: Field) => {
      attacker(field, 0, 1.4);
      const { player, formation } = field.state;
      field.until(() => player.hp < player.maxHp || formation.spent);
      return player.hp < player.maxHp;
    };
    expect(hurt(prepare('bell', [['slash', 1], ['pierce', 1]]))).toBe(false);
    expect(hurt(prepare('bell', [['slash', 1]]))).toBe(true);
  });

  it('opens with every volley, and closes again only once the blades are back', () => {
    const field = prepare('bell');
    field.dummy('brute', 0, 6);
    expect(bellClosed(field.state)).toBe(1);
    const events = volley(field);
    expect(bellClosed(field.state)).toBe(0);
    events.push(...field.tap({ volley: true }));
    events.push(...field.until(() => field.state.blades.every((blade) => blade.phase === 'orbit')));
    expect(bellClosed(field.state)).toBeLessThan(0.5);
    events.push(...field.run(BELL.close / 2));
    expect(bellClosed(field.state)).toBeLessThan(1);
    events.push(...field.run(BELL.close / 2));
    expect(bellClosed(field.state)).toBe(1);
    // Nothing to announce: it has not taken a blow.
    expect(only(events, 'bellReady')).toHaveLength(0);
  });

  it('is of no use in another formation, and changing does not mend it', () => {
    const field = prepare('bell');
    attacker(field, 0, 1.4);
    field.until(() => field.state.formation.spent);
    field.state.enemies.length = 0;
    field.run(1);
    const { restLeft } = field.state.formation;
    for (const _ of FORMATION_ORDER) field.tap({ formation: true });
    expect(field.state.formation).toMatchObject({ id: 'bell' });
    expect(field.state.formation.restLeft).toBeCloseTo(restLeft - 3 * TICK, 5);
    field.tap({ formation: true });
    // It recovers all the same, and only has to close when it is wanted again.
    expect(only(field.run(BELL.rest), 'bellReady')).toHaveLength(0);
    expect(bellClosed(field.state)).toBe(0);
    while (field.state.formation.id !== 'bell') field.tap({ formation: true });
    expect(only(field.run(BELL.close), 'bellReady')).toHaveLength(1);
    expect(bellClosed(field.state)).toBe(1);
  });

  it('is not spent on a blow he dodges', () => {
    const field = prepare('bell');
    attacker(field, 0, 1.5);
    const events: GameEvent[] = [];
    field.until(() => {
      const warning = field.state.telegraphs[0];
      events.push(...field.tap({ dash: warning !== undefined && warning.duration - warning.time < 0.08 }));
      return only(events, 'dodge').length > 0 || field.state.formation.spent;
    });
    expect(only(events, 'dodge')).toHaveLength(1);
    expect(bellClosed(field.state)).toBe(1);
  });

  it('sends every blade after prey of its own', () => {
    const field = prepare('bell');
    const prey = Array.from({ length: 6 }, (_, i) => field.dummy('husk', Math.sin(i * 1.05) * 6, Math.cos(i * 1.05) * 6));
    const events = field.tap({ volley: true });
    expect(new Set(field.state.blades.map((blade) => blade.targetId)).size).toBe(6);
    events.push(...field.until(() => field.state.blades.every((blade) => blade.phase === 'hold')));
    const struck = new Set(only(events, 'hit').map((hit) => hit.enemyId));
    expect(prey.filter(({ id }) => struck.has(id))).toHaveLength(6);
  });
});

describe('Nhạn Hành, the geese', () => {
  it('spreads two wings from his shoulders, with the odd blade between them', () => {
    const field = prepare('geese', [['slash', 2], ['pierce', 2], ['crush', 2], ['pierce', 1], ['slash', 1]]);
    const { player, blades } = field.state;
    const ahead = { x: Math.sin(player.facing), z: Math.cos(player.facing) };
    const aside = blades.map(({ dx, dz }) => dx * ahead.z - dz * ahead.x);
    expect(aside[0]).toBeGreaterThan(0.7);
    expect(aside[1]).toBeGreaterThan(0.3);
    expect(Math.abs(aside[2])).toBeLessThan(0.3);
    expect(aside[3]).toBeCloseTo(-aside[1], 0);
    expect(aside[4]).toBeCloseTo(-aside[0], 0);
    expect(blades[2].dx * ahead.x + blades[2].dz * ahead.z).toBeLessThan(-0.8);
  });

  it('makes him run faster', () => {
    const run = (formation: FormationId) => {
      const field = prepare(formation);
      field.state.player.x = -6;
      field.run(0.5, { moveX: 1 });
      const { x } = field.state.player;
      field.run(1, { moveX: 1 });
      return field.state.player.x - x;
    };
    expect(run('peacock')).toBeCloseTo(PLAYER.speed, 1);
    expect(run('geese')).toBeCloseTo(PLAYER.speed * GEESE.haste, 1);
  });

  it('leaves all at once and mows a wide strip, but nobody outside it', () => {
    const field = prepare('geese');
    Object.assign(field.state.player, { x: 0, z: -6, facing: 0 });
    field.run(0.5);
    const row = [-2.6, -1.3, 0, 1.3, 2.6].map((x) => field.dummy('husk', x, -1));
    const aside = [field.dummy('husk', 5.5, -1), field.dummy('husk', -5.5, -1), field.dummy('husk', 0, -10)];
    field.state.lockId = row[2].id;
    const events = volley(field);
    const launches = only(events, 'bladeLaunch');
    expect(launches).toHaveLength(6);
    const struck = new Set(only(events, 'hit').map((hit) => hit.enemyId));
    expect(row.filter(({ id }) => struck.has(id))).toHaveLength(5);
    expect(aside.filter(({ id }) => struck.has(id))).toHaveLength(0);
    // Light ones are swept along.
    for (const { z } of row) expect(z).toBeGreaterThan(-0.6);
  });

  it('closes ranks on a lone enemy, so that nearly every blade strikes it', () => {
    const field = prepare('geese');
    const rival = field.dummy('husk', 0, 6);
    const struck = only(volley(field), 'hit').filter((hit) => hit.enemyId === rival.id);
    expect(struck.length).toBeGreaterThanOrEqual(5);
  });

  it('flies straight and side by side, as far as it may and never out of the pond', () => {
    for (const z of [-7, 6]) {
      const field = prepare('geese');
      Object.assign(field.state.player, { x: 0, z, facing: 0 });
      field.run(0.5);
      field.tap({ volley: true });
      field.until(() => field.state.blades.every((blade) => blade.phase === 'flight'));
      field.run(0.25);
      const lanes = field.state.blades.map((blade) => blade.x);
      const order = [...lanes].sort((a, b) => b - a);
      expect(lanes).toEqual(order);
      field.until(() => field.state.blades.every((blade) => blade.phase === 'hold'));
      for (const [i, blade] of field.state.blades.entries()) {
        expect(blade.x).toBeCloseTo(lanes[i], 1);
        expect(Math.hypot(blade.x, blade.z)).toBeLessThan(ARENA.radius);
        expect(blade.z - z).toBeLessThan(GEESE.range + 0.5);
        if (z < 0) expect(blade.z - z).toBeGreaterThan(GEESE.range - 3);
      }
    }
  });
});

describe('formations and everything else the blades do', () => {
  it('merges two blades across the opening of the ring by the short way', () => {
    const field = prepare('bell', [['slash', 1], ['pierce', 2], ['crush', 2], ['pierce', 1]]);
    field.sim.debug.grantBlade('slash', 1);
    const events = field.until(() => field.state.stats.merges > 0);
    let nearest = Infinity;
    events.push(...field.until(() => {
      for (const blade of field.state.blades) nearest = Math.min(nearest, distanceTo(field, blade));
      return field.state.blades.length === 4;
    }));
    expect(only(events, 'bladeMerged')).toMatchObject([{ archetype: 'slash', tier: 2 }]);
    // Never through the ronin.
    expect(nearest).toBeGreaterThan(0.5);
  });

  it('opens into the wheel from wherever they stand, and the released wheel hunts as the bell does', () => {
    for (const formation of FORMATION_ORDER) {
      const field = prepare(formation);
      const prey = Array.from({ length: 6 }, (_, i) => field.dummy('brute', Math.sin(i * 1.05) * 7, Math.cos(i * 1.05) * 7));
      field.state.soul.fervor = 1;
      field.tap();
      expect(only(field.tap({ wheel: true }), 'wheelForm')).toHaveLength(1);
      field.run(0.9);
      for (const blade of field.state.blades) expect(distanceTo(field, blade)).toBeCloseTo(WHEEL.radius, 0);
      const events = field.tap({ wheel: true });
      events.push(...field.until(() => field.state.volley.phase === 'ready', 20));
      const struck = new Set(only(events, 'hit').map((hit) => hit.enemyId));
      expect(prey.filter(({ id }) => struck.has(id)).length).toBeGreaterThanOrEqual(5);
    }
  });
});
