/** Xuyên Vân, the thrust that the Tower has got as a skill of its own, and the runs from before it came. */
import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { ARENA, BIOME_ORDER, FORMATION_ORDER, PLAYER, SLASH, THRUST, TICK } from '../src/game/config';
import { interrupt } from '../src/game/enemies/common';
import { outcomeOf, replay } from '../src/game/replay';
import { createSim } from '../src/game/sim';
import { openTape, recorded } from '../src/game/tape';
import { pondRoute } from '../src/storage/compat';
import type { Bane, PlayerInput } from '../src/game/types';
import { seizePlayer, strikePlayer } from '../src/game/vitals';
import { createWorld, type World } from '../src/game/world';
import { Bot, IDLE } from './bot';
import { Field, only } from './field';

const KEY = { thrust: true };
const ticks = (field: Field, n: number, input = {}) => field.run(n * TICK, input);

function meet() {
  const field = new Field();
  field.sheathe();
  return { field, player: field.state.player };
}

/** The world of a field, for what only somebody's blow could bring about. */
const worldOf = (field: Field) => Object.assign(createWorld(), { state: field.state }) as World;
const by: Bane = 'husk';

describe('Xuyên Vân', () => {
  it('draws back for eight ticks and is 4.6 m further eight ticks later', () => {
    const { field, player } = meet();
    const from = { x: player.x, z: player.z };
    expect(only(field.tap({ ...KEY, moveZ: 1 }), 'thrust')).toMatchObject([{ dirX: 0, dirZ: 1 }]);
    const drawn = ticks(field, 7);
    expect(only(drawn, 'thrustLeave')).toHaveLength(0);
    expect(Math.hypot(player.x - from.x, player.z - from.z)).toBeLessThan(0.5);
    const events = ticks(field, 9);
    expect(only(events, 'thrustLeave')).toHaveLength(1);
    const [way] = only(events, 'thrustArrive');
    expect(way.z - way.fromZ).toBeCloseTo(THRUST.length, 1);
    expect(player.action).toBe('thrust');
    ticks(field, 16);
    expect(player.action).not.toBe('thrust');
  });

  it('goes through everybody in the line once, and past whoever stands beside it', () => {
    const { field, player } = meet();
    // They look at him, so that nobody is struck in the back.
    const [near, far, aside] = [field.dummy('husk', 0, 2), field.dummy('husk', 0, 3.4), field.dummy('husk', 2, 2.6)];
    for (const enemy of [near, far, aside]) enemy.facing = Math.PI;
    field.tap(KEY);
    const hits = only(ticks(field, 31), 'hit');
    expect(hits.map(({ enemyId, source }) => [enemyId, source])).toEqual([[near.id, 'thrust'], [far.id, 'thrust']]);
    expect(hits[0].damage / (SLASH.damage * THRUST.damage * player.damageMul)).toBeCloseTo(hits[0].crit ? SLASH.critMul : 1, 1);
    expect(aside.hp).toBe(aside.maxHp);
  });

  it('goes for the nearest, but for nobody he steers away from', () => {
    const ways: [Partial<PlayerInput>, number][] = [[{}, 0], [{ moveX: 1 }, 1]];
    for (const [input, dirX] of ways) {
      const { field } = meet();
      field.dummy('husk', 0, -2.5);
      expect(only(field.tap({ ...KEY, ...input }), 'thrust')[0].dirX).toBeCloseTo(dirX);
    }
  });

  it('goes where he looks if there is nobody, and rests all the same', () => {
    const { field, player } = meet();
    player.facing = 1;
    const [event] = only(field.tap(KEY), 'thrust');
    expect([event.dirX, event.dirZ]).toEqual([expect.closeTo(Math.sin(1)), expect.closeTo(Math.cos(1))]);
    expect(player.thrustLeft).toBe(THRUST.rests);
    ticks(field, 40);
    expect(only(field.tap(KEY), 'thrust')).toHaveLength(0);
    expect(only(field.run(THRUST.rests), 'thrust')).toHaveLength(0);
    expect(only(field.tap(KEY), 'thrust')).toHaveLength(1);
  });

  it('is broken off before he leaves, for half the rest, and not on the way', () => {
    for (const [after, action, least, most] of [[4, 'hurt', 0, THRUST.rests / 2], [10, 'thrust', THRUST.rests / 2, THRUST.rests]] as const) {
      const { field, player } = meet();
      field.tap(KEY);
      ticks(field, after);
      expect(strikePlayer(worldOf(field), by, 5, 1, 0)).toBe(true);
      expect(player.action).toBe(action);
      expect(player.thrustLeft).toBeGreaterThan(least);
      expect(player.thrustLeft).toBeLessThanOrEqual(most);
      expect(player.pushX === 0).toBe(action === 'thrust');
      expect(only(ticks(field, 20), 'thrustArrive')).toHaveLength(action === 'thrust' ? 1 : 0);
    }
  });

  it('lets nobody get hold of him on the way, and does not begin while he is held', () => {
    const { field, player } = meet();
    field.tap(KEY);
    ticks(field, 10);
    expect(seizePlayer(worldOf(field), 7, 1, 0)).toBe(false);
    ticks(field, 30);
    const captor = field.dummy('mada', 0, 1.2);
    player.thrustLeft = 0;
    expect(seizePlayer(worldOf(field), captor.id, 0, 1)).toBe(true);
    expect(only(field.tap(KEY), 'thrust')).toHaveLength(0);
  });

  it('is cut short by a dash from the eighteenth tick on', () => {
    for (const [after, dashes] of [[12, 0], [18, 1]] as const) {
      const { field, player } = meet();
      field.tap(KEY);
      ticks(field, after);
      player.dashBuffer = 0;
      expect(only(field.tap({ dash: true, moveX: 1 }), 'dash')).toHaveLength(dashes);
      expect(player.dashCooldownLeft > 0).toBe(dashes === 1);
    }
  });

  it('does not take him out of the pond', () => {
    const { field, player } = meet();
    Object.assign(player, { x: 0, z: ARENA.radius - 1, facing: 0 });
    field.tap(KEY);
    ticks(field, 31);
    expect(Math.hypot(player.x, player.z)).toBeLessThanOrEqual(ARENA.radius + PLAYER.radius);
  });

  it('makes no opening and is no One Flash, even at somebody who reels', () => {
    const { field } = meet();
    const prey = field.dummy('brute', 0, 3);
    interrupt(worldOf(field), prey, 'stagger', 2);
    const events = [...field.tap(KEY), ...ticks(field, 31)];
    expect(only(events, 'issen')).toHaveLength(0);
    expect(only(events, 'hit')).toMatchObject([{ source: 'thrust' }]);
  });

  it('is on the tape, above every key that was there before it', () => {
    const sim = recorded(createSim());
    sim.startRun({ seed: 5, biome: BIOME_ORDER[2] });
    const decide = new Bot(5);
    let thrusts = 0;
    for (let tick = 0; tick < 60 * 60 && sim.state.phase === 'playing'; tick++) {
      sim.step({ ...decide.decide(sim.state), thrust: tick % 340 < 3 });
      thrusts += only(sim.drainEvents(), 'thrust').length;
    }
    const outcome = outcomeOf(sim.state);
    const tape = sim.takeTape();
    if (!tape) expect.fail('there is no tape');
    expect(thrusts).toBeGreaterThan(5);
    expect(replay(tape, 5, 1e9)).toEqual(outcome);
  });
});

it('changes nothing about a run in which nobody uses it', () => {
  // Written down by the rules from before it: the tape, the wave, the points, the kills and the time. Since then a tape also says, in
  // front of everything else, what he fights as. These are historical pond runs.
  const route = pondRoute('9c36874c0c1a41bb');
  expect(route).toBe('pond');
  for (const [seed, hash, wave, points, kills, time] of [[4, '54c92c74', 18, 16115, 720, 636.4], [10, '04caa7bf', 22, 21390, 876, 784.8]] as const) {
    const sim = recorded(createSim());
    sim.startRun({ seed, biome: BIOME_ORDER[seed % BIOME_ORDER.length], pondOnly: true });
    const bot = new Bot(seed, undefined, FORMATION_ORDER[seed % 3]);
    for (let tick = 0; tick < 900 * 60 && sim.state.phase === 'playing'; tick++) {
      sim.step(bot.decide(sim.state));
      if (tick % 3 === 0) sim.drainEvents();
    }
    for (let i = 0; i < 4; i++) sim.step(IDLE);
    const tape = sim.snapshotTape();
    expect(sim.takeTape()).toBeNull();
    if (!tape) expect.fail('there is no tape');
    expect(createHash('sha1').update(tape.subarray(1)).digest('hex').slice(0, 8)).toBe(hash);
    for (const one of [tape, tape.subarray(1)]) {
      const viewer = createSim();
      const next = openTape(viewer, one, seed, undefined, route);
      while (next()) viewer.drainEvents();
      expect(outcomeOf(viewer.state)).toMatchObject({ wave, points, kills, time });
    }
  }
}, 120_000);
