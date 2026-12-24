import { describe, expect, it } from 'vitest';
import { strikeEnemy } from '../src/game/combat';
import { ENEMIES, MADA, PLAYER, TICK, zoneOf } from '../src/game/config';
import { isHittable, isSunken } from '../src/game/enemies/common';
import { dredge } from '../src/game/enemies/mada';
import { isBare } from '../src/game/issen';
import { Rng } from '../src/game/rng';
import type { DamageSource } from '../src/game/types';
import { composeWave } from '../src/game/waves';
import type { Enemy, World } from '../src/game/world';
import { Bot, findViolation } from './bot';
import { Field, only, sum } from './field';

/** Enough of a world for the functions that are called from outside. */
const worldOf = ({ state }: Field) => ({ state, lastId: 9000 + state.tick * 50, events: [], rng: new Rng(3), director: {} }) as unknown as World;

const strike = (field: Field, enemy: Enemy, options: { damage?: number; stagger?: number; family?: 'slash' | 'pierce' | 'crush' } = {}) => {
  const { damage = 1, stagger = 0.1, family } = options;
  const w = worldOf(field);
  const struck = strikeEnemy(w, enemy, { damage, dirX: 0, dirZ: 1, push: 9, stagger, poise: 0, crit: false, source: (family ?? 'katana') as DamageSource, family });
  return { struck, events: w.events };
};

/** The ronin in the middle with his sword at rest, and a ghost that is ready to come for him. */
function pond(z = -4): { field: Field; ghost: Enemy } {
  const field = new Field();
  field.sheathe();
  field.state.blades.length = 1;
  Object.assign(field.state.player, { x: 0, z: 0 });
  const ghost = field.enemy('mada', 0, z);
  Object.assign(ghost, { hp: 1e5, maxHp: 1e5 });
  return { field, ghost };
}

/** It has him by the legs. */
function caught() {
  const made = pond();
  const before = made.field.until(() => made.field.state.player.heldBy !== 0);
  return { ...made, before };
}

describe('a water ghost under water', () => {
  it('cannot be struck, stands in nobody’s way, and is not worth a cut', () => {
    const { field, ghost } = pond();
    expect(isSunken(ghost)).toBe(true);
    expect(isHittable(ghost)).toBe(false);
    expect(isBare(ghost)).toBe(false);
    expect(strike(field, ghost).struck).toBe(false);
    const husk = field.dummy('husk', ghost.x, ghost.z);
    ghost.cooldown = 1e6;
    ghost.speed = 0;
    field.run(0.5);
    expect(Math.hypot(husk.x - ghost.x, husk.z - ghost.z)).toBeLessThan(0.05);
  });

  it('waits some way off until it is ready, and then comes for him', () => {
    const { field, ghost } = pond(-8);
    ghost.cooldown = 6;
    field.run(5);
    const far = Math.hypot(ghost.x, ghost.z);
    expect(far).toBeGreaterThan(3.4);
    expect(far).toBeLessThan(6);
    field.until(() => ghost.anim === 'windup', 5);
    expect(Math.hypot(ghost.x, ghost.z)).toBeLessThan(2);
  });

  it('can be outrun', () => {
    expect(ENEMIES.mada.speed).toBeLessThan(PLAYER.speed);
  });

  it('is thrown out by a breaker that comes down on the water, and by nothing else', () => {
    const { field, ghost } = pond();
    const w = worldOf(field);
    dredge(w, ghost.x + 4, ghost.z, 2.6);
    expect(isSunken(ghost)).toBe(true);
    dredge(w, ghost.x + 2, ghost.z, 2.6);
    expect(ghost.anim).toBe('stagger');
    expect(isHittable(ghost)).toBe(true);
    expect(isBare(ghost)).toBe(true);
    expect(only(w.events, 'dredge')).toHaveLength(1);
  });

  it('feels the breakers of a volley', () => {
    const field = new Field();
    field.arm(['crush', 1]);
    field.sheathe();
    field.sim.debug.setInvulnerable(true);
    const brute = field.dummy('brute', 0, -6);
    const ghost = field.enemy('mada', 1.8, -6);
    Object.assign(ghost, { speed: 0, cooldown: 1e6 });
    const events = [...field.tap({ volley: true }), ...field.until(() => ghost.anim === 'stagger', 4)];
    expect(brute.hp).toBeLessThan(brute.maxHp);
    expect(only(events, 'dredge')).toHaveLength(1);
  });
});

describe('its hands', () => {
  it('come up where the ground has said so, and find nothing if he has gone', () => {
    const { field, ghost } = pond();
    field.until(() => ghost.anim === 'windup');
    const [warning] = field.state.telegraphs;
    expect(warning).toMatchObject({ shape: 'circle', radius: MADA.grip, ownerId: ghost.id });
    // Whoever takes a quarter of a second to see it still walks out of it, although at first it follows him.
    field.run(0.25);
    const events = field.until(() => ghost.animTime > ghost.animDuration * 0.7, 2, { moveX: 1 });
    const { x, z } = warning;
    events.push(...field.until(() => ghost.anim !== 'windup', 2, { moveX: 1 }));
    const [grasp] = only(events, 'grasp');
    expect(grasp).toMatchObject({ enemyId: ghost.id, x, z });
    expect(only(events, 'seized')).toHaveLength(0);
    expect(field.state.player.heldBy).toBe(0);
    field.run(0.4);
    expect(ghost.anim).toBe('recover');
    expect(isHittable(ghost)).toBe(true);
    field.until(() => ghost.anim !== 'recover');
    expect(isSunken(ghost)).toBe(true);
  });

  it('close on whoever stays', () => {
    const { field, ghost, before } = caught();
    expect(only(before, 'seized')).toEqual([expect.objectContaining({ enemyId: ghost.id })]);
    expect(field.state.player.heldBy).toBe(ghost.id);
    expect(ghost).toMatchObject({ anim: 'attack', attack: 'drag' });
    expect(isHittable(ghost)).toBe(true);
    expect(field.state.telegraphs).toHaveLength(0);
  });

  it('miss whoever dodges at the last moment, and the pond stands still', () => {
    const { field, ghost } = pond();
    field.until(() => ghost.anim === 'windup' && ghost.animTime > ghost.animDuration - 0.05);
    // Straight through the middle of the circle and out again would do as well; this one goes nowhere.
    const { player } = field.state;
    const events = field.tap({ dash: true });
    Object.assign(player, { x: 0, z: 0, dashX: 0, dashZ: 0 });
    events.push(...field.run(0.1));
    expect(only(events, 'dodge')).toHaveLength(1);
    expect(only(events, 'still')).toHaveLength(1);
    expect(player.heldBy).toBe(0);
  });

  it('are kept off by the bell', () => {
    const { field, ghost } = pond();
    ghost.cooldown = 4;
    field.arm(['slash', 1], ['pierce', 1]);
    field.until(() => field.state.formation.id === 'bell', 1, { formation: true });
    field.sheathe();
    ghost.cooldown = 0;
    const events = field.until(() => ghost.anim === 'attack' || ghost.anim === 'recover', 6);
    expect(only(events, 'bellRing').length + (field.state.formation.spent ? 1 : 0)).toBeGreaterThan(0);
    expect(field.state.player.heldBy).toBe(0);
  });

  it('are never up in two places at once', () => {
    const { field } = pond();
    for (const x of [-5, 5]) field.enemy('mada', x, 0);
    field.sim.debug.setInvulnerable(true);
    let most = 0;
    let reaches = 0;
    for (let i = 0; i < 20 / TICK; i++) {
      reaches += only(field.tap(), 'grasp').length;
      most = Math.max(most, field.state.enemies.filter(({ anim }) => anim === 'windup' || anim === 'attack').length);
    }
    expect(most).toBe(1);
    expect(reaches).toBeGreaterThan(4);
  });
});

describe('held by a water ghost', () => {
  it('he cannot walk, and it costs him a little with every pull', () => {
    const { field, ghost } = caught();
    const { player } = field.state;
    field.run(0.3);
    const { x, z } = player;
    const { hp } = player;
    const events = field.run(1.5, { moveX: 1 });
    expect(Math.hypot(player.x - x, player.z - z)).toBeLessThan(0.1);
    expect(player.action).toBe('idle');
    const pulls = only(events, 'drain');
    expect(pulls).toHaveLength(3);
    expect(hp - player.hp).toBe(sum(pulls.map(({ damage }) => damage)));
    expect(pulls[0].damage).toBe(Math.round(ghost.damage * MADA.pull.damage));
  });

  it('he is let go in the end, and has lost a quarter of his health at most in the first zones', () => {
    const { field, ghost } = caught();
    const { player } = field.state;
    const events = field.until(() => player.heldBy === 0, MADA.holds + 0.2);
    expect(only(events, 'playerHit')).toHaveLength(1);
    expect(player.maxHp - player.hp).toBeLessThan(player.maxHp / 4);
    expect(isSunken(ghost)).toBe(true);
    field.run(0.5);
    const { x } = player;
    field.run(0.3, { moveX: 1 });
    expect(player.x - x).toBeGreaterThan(1);
  });

  it('he tears free with a dash, and the ghost reels', () => {
    const { field, ghost } = caught();
    const { player } = field.state;
    field.run(0.4);
    const { x } = player;
    const events = [...field.tap({ dash: true, moveX: 1 }), ...field.run(0.25, { moveX: 1 })];
    expect(only(events, 'freed')).toEqual([expect.objectContaining({ enemyId: ghost.id, torn: true })]);
    expect(only(events, 'dash')).toHaveLength(1);
    expect(player.x - x).toBeGreaterThan(2);
    expect(ghost.anim).toBe('stagger');
    expect(isBare(ghost)).toBe(true);
  });

  it('and the next dash is one flash, which ends it', () => {
    const { field, ghost } = caught();
    const { player } = field.state;
    ghost.hp = ghost.maxHp = ENEMIES.mada.hp;
    field.tap({ dash: true, moveX: 1 });
    field.until(() => player.dashCooldownLeft === 0, 1.2);
    expect(ghost.anim).toBe('stagger');
    const events = [...field.tap({ dash: true, moveX: ghost.x - player.x, moveZ: ghost.z - player.z }), ...field.run(1)];
    expect(only(events, 'issen')).toHaveLength(1);
    expect(only(events, 'kill')).toEqual([expect.objectContaining({ kind: 'mada' })]);
  });

  it('he is free when a sabre cuts its hands off, but not for any other blade', () => {
    const { field, ghost } = caught();
    for (const family of [undefined, 'pierce'] as const) strike(field, ghost, { family });
    field.tap();
    expect(field.state.player.heldBy).toBe(ghost.id);
    const { events } = strike(field, ghost, { family: 'slash' });
    expect(only(events, 'counter')).toEqual([expect.objectContaining({ family: 'slash', climax: true })]);
    expect(only(field.tap(), 'freed')).toEqual([expect.objectContaining({ torn: false })]);
    expect(field.state.player.heldBy).toBe(0);
    expect(ghost.anim).toBe('stagger');
  });

  it('he is free when it dies, and it is not moved by blows', () => {
    const { field, ghost } = caught();
    field.run(0.5);
    const { x, z } = ghost;
    strike(field, ghost);
    field.run(0.2);
    expect(ghost.anim).toBe('attack');
    expect(Math.hypot(ghost.x - x, ghost.z - z)).toBeLessThan(0.01);
    ghost.hp = 1;
    strike(field, ghost);
    field.tap();
    expect(field.state.player.heldBy).toBe(0);
    field.run(1);
    expect(field.state.enemies).toHaveLength(0);
  });

  it('he can still use his sword', () => {
    const { field, ghost } = caught();
    field.tap({ toggleAuto: true });
    const events = field.run(1);
    expect(only(events, 'hit').some(({ enemyId, source }) => enemyId === ghost.id && source === 'katana')).toBe(true);
  });

  it('he may die of it, and then it lets go of him', () => {
    const { field } = caught();
    field.state.player.hp = 2;
    const events = field.until(() => field.state.phase === 'dead', 1);
    expect(only(events, 'drain')).toHaveLength(1);
    expect(field.state.player.heldBy).toBe(0);
    field.run(3);
    expect(findViolation(field.state)).toBeNull();
  });
});

describe('waves with water ghosts', () => {
  const ghostsIn = (number: number, seed: number) => composeWave(number, new Rng(seed)).flat().filter(({ kind }) => kind === 'mada');

  it('bring none before the eighth, then one at first and never more than three, and no elites', () => {
    for (let seed = 1; seed <= 6; seed++) {
      for (let number = 1; number <= 60; number++) {
        if (number % 5 === 0) continue;
        const ghosts = ghostsIn(number, seed);
        if (number < MADA.first) expect(ghosts).toHaveLength(0);
        else expect(ghosts.length).toBeGreaterThan(0);
        if (zoneOf(number) <= 2) expect(ghosts.length).toBeLessThan(2);
        expect(ghosts.length).toBeLessThanOrEqual(3);
        for (const { trait } of ghosts) expect(trait).toBeNull();
      }
    }
  });
});

it('keeps every rule among others, for as long as anyone can last', () => {
  for (const seed of [1, 2, 3]) {
    const field = new Field({ seed });
    const bot = new Bot(seed);
    field.sim.debug.setInvulnerable(true);
    let seized = 0;
    for (let i = 0; i < 60 / TICK; i++) {
      if (i % (3 / TICK) === 0 && field.state.enemies.length < 8) for (const kind of ['mada', 'husk', 'toad'] as const) field.sim.debug.spawn(kind, 6, -6);
      // Now and then he can be caught.
      field.sim.debug.setInvulnerable(i % 600 < 420);
      field.state.player.hp = field.state.player.maxHp;
      seized += only(field.tap(bot.decide(field.state)), 'seized').length;
      expect(findViolation(field.state)).toBeNull();
    }
    expect(seized + field.state.stats.kills).toBeGreaterThan(3);
  }
});
