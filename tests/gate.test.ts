import { describe, expect, it } from 'vitest';
import { strikeEnemy } from '../src/game/combat';
import { ENEMIES, GATE, INTENT, isBossWave, LANTERNS, stepOf } from '../src/game/config';
import { isBarred, isBroken } from '../src/game/enemies/gate';
import { isBare } from '../src/game/issen';
import { Rng } from '../src/game/rng';
import { composeWave } from '../src/game/waves';
import type { World } from '../src/game/world';
import { findViolation } from './bot';
import { Field, only, sum } from './field';

/** A gate across the pond with the ronin in the middle, his sword at rest. */
function risen(): { field: Field; gate: ReturnType<Field['enemy']> } {
  const field = new Field();
  field.sheathe();
  Object.assign(field.state.player, { x: 0, z: 0, facing: Math.PI });
  const gate = field.enemy('gate', 0, -GATE.distance);
  return { field, gate };
}

const opened = () => {
  const { field, gate } = risen();
  field.until(() => gate.anim === 'attack', 8);
  return { field, gate };
};

/** Lands blows by hand, with a die of its own. */
const world = (field: Field) => ({ state: field.state, director: {}, events: [], rng: new Rng(1), lastId: 1e6 }) as unknown as World;
const blow = { damage: 100, dirX: 0, dirZ: -1, push: 5, stagger: 1, poise: 0, crit: false, source: 'crush' } as const;

describe('a ghost gate', () => {
  it('comes once in the last wave before every boss, and never in another', () => {
    for (let number = 1; number <= 40; number++) {
      if (isBossWave(number)) continue;
      const gates = composeWave(number, new Rng(number)).map((group) => group.filter(({ kind }) => kind === 'gate').length);
      expect(sum(gates)).toBe(stepOf(number) === GATE.step ? 1 : 0);
      expect(gates[0]).toBe(0);
    }
  });

  it('rises across the pond, clear of him and of the lanterns, and looks at the middle', () => {
    for (let seed = 1; seed <= 12; seed++) {
      const field = new Field({ waves: true, seed });
      field.sim.debug.setInvulnerable(true);
      field.sim.debug.gotoWave(GATE.step);
      const at = { x: Math.sin(seed) * 9, z: Math.cos(seed) * 9 };
      Object.assign(field.state.player, at);
      field.until(() => field.state.enemies.some(({ kind }) => kind === 'gate'), 30);
      const gate = field.state.enemies.find(({ kind }) => kind === 'gate')!;
      const { player } = field.state;
      expect(gate.z).toBeLessThan(-5);
      expect(Math.hypot(gate.x - player.x, gate.z - player.z)).toBeGreaterThan(GATE.clear - 0.5);
      for (const lantern of LANTERNS) expect(Math.hypot(gate.x - lantern.x, gate.z - lantern.z)).toBeGreaterThan(gate.radius + lantern.radius + 1);
      expect(Math.sin(gate.facing) * gate.x + Math.cos(gate.facing) * gate.z).toBeCloseTo(-GATE.distance, 3);
    }
  });

  it('never leaves its place, whatever strikes it or walks into it', () => {
    const { field, gate } = opened();
    for (let i = 0; i < 6; i++) field.enemy('brute', Math.sin(i), -GATE.distance + Math.cos(i));
    strikeEnemy(world(field), gate, { ...blow, push: 60 });
    field.run(4);
    expect([gate.x, gate.z]).toEqual([0, -GATE.distance]);
    expect(gate.anim).not.toBe('stagger');
  });

  it('stands in his way', () => {
    const { field, gate } = risen();
    field.sim.debug.setInvulnerable(true);
    field.run(4, { moveZ: -1 });
    expect(Math.hypot(field.state.player.x - gate.x, field.state.player.z - gate.z)).toBeGreaterThan(gate.radius * 0.9);
  });
});

describe('its doors', () => {
  it('open and shut again and again', () => {
    const { field, gate } = risen();
    field.sim.debug.setInvulnerable(true);
    const events = field.run(GATE.first + 2 * (GATE.opens + GATE.open + GATE.shuts + GATE.rest[1]));
    expect(only(events, 'enemyAttack').filter(({ enemyId }) => enemyId === gate.id).length).toBeGreaterThanOrEqual(2);
  });

  it('let hardly a blow through while they are shut, and more than usual once they are open', () => {
    const { field, gate } = risen();
    const w = world(field);
    const cost = () => {
      const { hp } = gate;
      strikeEnemy(w, gate, blow);
      return hp - gate.hp;
    };
    expect(isBarred(gate)).toBe(true);
    expect(cost()).toBe(100 * GATE.through);
    field.until(() => gate.anim === 'attack', 8);
    expect(isBarred(gate)).toBe(false);
    expect(cost()).toBeGreaterThan(100);
  });

  it('announce the wind, which strikes only on its strip', () => {
    const stands = (x: number, z: number) => {
      const { field, gate } = risen();
      field.until(() => gate.anim === 'windup', 8);
      expect(field.state.telegraphs).toMatchObject([{ ownerId: gate.id, shape: 'line', radius: GATE.wind.length, width: GATE.wind.width }]);
      Object.assign(field.state.player, { x, z, px: x, pz: z, vx: 0, vz: 0 });
      return only(field.run(GATE.opens + 0.3), 'playerHit').length;
    };
    expect(stands(0, -6)).toBe(1);
    expect(stands(GATE.wind.width / 2 + 0.6, -6)).toBe(0);
    expect(stands(0, 1)).toBe(0);
  });

  it('are smashed in by a mountain breaker, and never shut again', () => {
    const { field, gate } = risen();
    const w = world(field);
    for (let i = 0; i < GATE.cracks; i++) {
      expect(isBroken(gate)).toBe(false);
      strikeEnemy(w, gate, { ...blow, family: 'crush' });
    }
    expect(isBroken(gate)).toBe(true);
    expect(gate.anim).toBe('stagger');
    expect(isBare(gate)).toBe(true);
    field.sim.debug.setInvulnerable(true);
    for (let i = 0; i < 20 * 60; i++) {
      field.tap();
      expect(isBarred(gate)).toBe(false);
    }
  });

  it('are left alone by the blades while there is anybody else', () => {
    const { field, gate } = risen();
    Object.assign(field.state.player, { x: 0, z: -7 });
    field.tap();
    expect(field.state.lockId).toBe(gate.id);
    const husk = field.dummy('husk', 0, -1);
    field.tap();
    expect(field.state.lockId).toBe(husk.id);
  });
});

describe('those who come through it', () => {
  it('walk out of it, a few at a time, and never too many at once', () => {
    const { field, gate } = opened();
    field.sim.debug.setInvulnerable(true);
    field.state.player.x = 6;
    const events = field.run(1.6);
    const born = field.state.enemies.filter(({ bornOf }) => bornOf === gate.id);
    expect(born).toHaveLength(GATE.lets.first);
    expect(only(events, 'enemySpawn')).toHaveLength(GATE.lets.first);
    for (const { z, anim } of born) {
      expect(z).toBeGreaterThan(-GATE.distance);
      expect(anim).not.toBe('spawn');
    }
    for (let i = 0; i < 60 * 40; i++) {
      field.tap();
      expect(field.state.enemies.filter(({ bornOf }) => bornOf === gate.id).length).toBeLessThanOrEqual(GATE.lets.about);
      expect(findViolation(field.state)).toBeNull();
    }
  });

  it('leave him nothing: their souls go back behind the doors', () => {
    const { field, gate } = opened();
    field.run(1.6);
    const { points } = field.state.rank;
    const { kills } = field.state.stats;
    const w = world(field);
    for (const enemy of field.state.enemies) if (enemy.bornOf) strikeEnemy(w, enemy, { ...blow, damage: 1e4, family: 'slash' });
    expect(field.state.orbs).toHaveLength(0);
    expect(field.state.rank.points).toBe(points);
    expect(field.state.stats.kills).toBe(kills);
    expect(gate.belly).toBe(GATE.lets.first);
    expect(only(w.events, 'claim').map(({ held }) => held)).toEqual([1, 2, 3]);
  });

  it('do not count towards the wave, which is over once the gate is', () => {
    const field = new Field({ waves: true });
    const { state } = field;
    field.sim.debug.setInvulnerable(true);
    field.sim.debug.gotoWave(GATE.step);
    field.sheathe();
    field.until(() => state.enemies.some(({ bornOf }) => bornOf !== 0), 60);
    let left = state.wave.remaining;
    // Its husks keep the field busy, so every group waits its full pause.
    for (let i = 0; i < 60 * 90 && left > 1; i++) {
      for (const enemy of state.enemies) if (enemy.kind !== 'gate' && enemy.bornOf === 0 && enemy.anim !== 'death') strikeEnemy(world(field), enemy, { ...blow, damage: 1e5 });
      field.tap();
      expect(state.wave.remaining).toBeLessThanOrEqual(left);
      left = state.wave.remaining;
    }
    expect(left).toBe(1);
    expect(state.wave.phase).toBe('fighting');
    const gate = state.enemies.find(({ kind }) => kind === 'gate')!;
    strikeEnemy(world(field), gate, { ...blow, damage: 1e6 });
    field.run(1);
    expect(state.wave.phase).not.toBe('fighting');
  });

  it('fall with it, and everything it held comes free', () => {
    const { field, gate } = opened();
    field.run(1.6);
    const other = field.enemy('husk', 5, 5);
    const w = world(field);
    const [first] = field.state.enemies.filter(({ bornOf }) => bornOf === gate.id);
    strikeEnemy(w, first, { ...blow, damage: 1e4 });
    expect(gate.belly).toBe(1);
    gate.hp = 1;
    strikeEnemy(w, gate, blow);
    expect(field.state.enemies.filter(({ anim }) => anim !== 'death')).toEqual([other]);
    expect(sum(field.state.orbs.map(({ value }) => value))).toBe(ENEMIES.gate.souls + 1);
    expect(findViolation(field.state)).toBeNull();
  });
});

it('gives sword intent when it falls', () => {
  const { field, gate } = opened();
  field.arm(['slash', 1]);
  gate.hp = 1;
  Object.assign(field.state.player, { x: 0, z: -GATE.distance + 2.4, autoSlash: true });
  field.until(() => gate.anim === 'death', 12);
  expect(field.state.intent.charge).toBeGreaterThanOrEqual(INTENT.gains.gate);
});

it('shuts its doors when he has fallen', () => {
  const { field, gate } = opened();
  Object.assign(field.state.player, { hp: 1, x: 0, z: -6, invulnLeft: 0 });
  field.until(() => field.state.phase === 'dead', 20);
  field.run(1);
  expect(gate.anim).toBe('idle');
  expect(findViolation(field.state)).toBeNull();
});
