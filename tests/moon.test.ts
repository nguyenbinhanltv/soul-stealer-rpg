/** Huyền Nguyệt, the moon that the swordsman of the Tower has on Q, and the runs from before there was anything on that key. */
import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { BIOME_ORDER, FORMATION_ORDER, HUYEN_NGUYET as MOON, SLASH, TICK } from '../src/game/config';
import { interrupt } from '../src/game/enemies/common';
import { outcomeOf, replay } from '../src/game/replay';
import { createSim } from '../src/game/sim';
import { openTape, recorded } from '../src/game/tape';
import { pondRoute } from '../src/storage/compat';
import type { Bane, GameEvent, PlayerInput } from '../src/game/types';
import { seizePlayer, strikePlayer } from '../src/game/vitals';
import { createWorld, type World } from '../src/game/world';
import { moon, skills, stages } from '../src/world/crafts/sword';
import { Bot, IDLE } from './bot';
import { Field, only } from './field';

const KEY = { thrust: true };
const ticks = (field: Field, n: number, input: Partial<PlayerInput> = {}) => field.run(n * TICK, input);
const { begins, opens, called, shuts, fades } = MOON.stages;
/** What has been told of a moon, and how many it has met each time. */
const told = (events: readonly GameEvent[]) => only(events, 'act').map(({ stage, count }) => [stage, count]);

function meet() {
  const field = new Field();
  field.sheathe();
  return { field, player: field.state.player };
}
/** The world of a field, for what only somebody's blow could bring about. */
const worldOf = (field: Field) => Object.assign(createWorld(), { state: field.state }) as World;
const by: Bane = 'husk';

describe('Huyền Nguyệt', () => {
  it('has the lengths, the frames and the reaches of the open world', () => {
    const lasts = ({ startup, active, recovery }: { startup: number; active: number; recovery: number }) => startup + active + recovery;
    expect([MOON.lasts, MOON.opens, MOON.rests]).toEqual([lasts(skills.moon), skills.moon.startup, skills.moon.cooldown]);
    expect([MOON.shut.lasts, MOON.shut.closes, MOON.shut.radius]).toEqual([lasts(skills.moon_shut), skills.moon_shut.startup, moon.shut]);
    expect([MOON.far, MOON.ahead, MOON.wide, MOON.deep, MOON.hangs, MOON.holds]).toEqual([moon.far, moon.ahead, moon.wide, moon.deep, moon.lasts, moon.holds]);
    expect(MOON.stages).toEqual(stages.moon);
  });

  it('opens in the 16th frame four metres ahead, hangs for four seconds, fades, and he has not moved', () => {
    const { field, player } = meet();
    const from = { x: player.x, z: player.z };
    player.facing = 0;
    const [event] = only(field.tap(KEY), 'act');
    expect(event).toMatchObject({ skill: 'moon', stage: begins, toX: expect.closeTo(from.x), toZ: expect.closeTo(from.z + MOON.ahead) });
    expect(told(ticks(field, MOON.opens - 1))).toEqual([]);
    expect(told(ticks(field, 1))).toEqual([[opens, 0]]);
    expect(told(ticks(field, MOON.hangs - 1))).toEqual([]);
    expect(told(ticks(field, 1))).toEqual([[fades, 0]]);
    expect(player.hung).toBeNull();
    expect([player.x, player.z]).toEqual([expect.closeTo(from.x), expect.closeTo(from.z)]);
  });

  it('cuts whoever stands between its horns once, across the way to the one it is for', () => {
    const { field, player } = meet();
    // They look at him, so that nobody is struck in the back.
    const [prey, aside, behind, near] = [field.dummy('husk', 0, 4), field.dummy('husk', 1.8, 4), field.dummy('husk', 0, 6.4), field.dummy('husk', 3.2, 2.2)];
    for (const enemy of [prey, aside, behind, near]) enemy.facing = Math.PI;
    field.state.lockId = prey.id;
    near.hp = near.maxHp;
    const hits = only([...field.tap({ ...KEY, moveZ: 1 }), ...ticks(field, 30)], 'hit');
    expect(hits.map(({ enemyId, source }) => [enemyId, source]).sort()).toEqual([[prey.id, 'halfmoon'], [aside.id, 'halfmoon']].sort());
    expect(hits[0].damage / (SLASH.damage * MOON.cut.damage * player.damageMul)).toBeCloseTo(hits[0].crit ? SLASH.critMul : 1, 1);
  });

  it('follows the one it is for until it opens, and then hangs where it is', () => {
    const { field, player } = meet();
    const prey = field.dummy('brute', 0, 4);
    field.tap(KEY);
    ticks(field, 8);
    Object.assign(prey, { x: 2, z: 3.5 });
    ticks(field, MOON.opens - 8);
    expect(player.hung).toMatchObject({ x: expect.closeTo(2, 0), z: expect.closeTo(3.5, 0) });
    const at = { x: player.hung!.x, z: player.hung!.z };
    Object.assign(prey, { x: -3, z: 3 });
    ticks(field, 20);
    expect(player.hung).toMatchObject(at);
  });

  it('shuts twelve frames after the second press, around whoever stands close to it, wherever he is by then', () => {
    const { field, player } = meet();
    const prey = field.dummy('brute', 0, 4);
    field.tap(KEY);
    ticks(field, 60);
    Object.assign(player, { x: 3, z: -1 });
    const { hp } = prey;
    expect(told(field.tap(KEY))).toEqual([[called, 0]]);
    expect(player.action).toBe('cast');
    expect(told(ticks(field, MOON.shut.closes - 1))).toEqual([]);
    expect(told(ticks(field, 1))).toEqual([[shuts, 1]]);
    expect(prey.hp).toBeLessThan(hp);
    expect(player.hung).toBeNull();
  });

  it('shuts as soon as it is there if he has pressed twice already', () => {
    const { field } = meet();
    field.tap(KEY);
    ticks(field, 6);
    field.tap(KEY);
    expect(told(ticks(field, 30)).map(([stage]) => stage)).toEqual([opens, called, shuts]);
  });

  it('goes for the nearest, but for nobody he steers away from', () => {
    const ways: [Partial<PlayerInput>, number, number][] = [[{}, 0, -2.5], [{ moveX: 1 }, MOON.ahead, 0]];
    for (const [input, x, z] of ways) {
      const { field } = meet();
      field.dummy('husk', 0, -2.5);
      const [event] = only(field.tap({ ...KEY, ...input }), 'act');
      expect([event.toX - event.x, event.toZ - event.z]).toEqual([expect.closeTo(x, 0), expect.closeTo(z, 0)]);
    }
  });

  it('rests for five and a half seconds, and as long as one hangs the key does not draw another', () => {
    const { field, player } = meet();
    field.tap(KEY);
    expect(player.moonLeft).toBeCloseTo(MOON.rests * TICK);
    ticks(field, MOON.opens + MOON.hangs);
    expect(player.hung).toBeNull();
    expect(told(field.tap(KEY))).toEqual([]);
    ticks(field, 90);
    expect(told(field.tap(KEY))).toEqual([[begins, 0]]);
  });

  it('is broken off before it opens, for half the rest, and one that hangs stays', () => {
    for (const [after, stays] of [[4, false], [40, true]] as const) {
      const { field, player } = meet();
      field.tap(KEY);
      ticks(field, after);
      expect(strikePlayer(worldOf(field), by, 5, 1, 0)).toBe(true);
      expect(player.action).toBe('hurt');
      expect(!!player.hung).toBe(stays);
      if (!stays) expect(player.moonLeft).toBeLessThanOrEqual((MOON.rests * TICK) / 2);
      expect(told(ticks(field, 20))).toEqual([]);
    }
  });

  it('does not begin while somebody holds him, and can be shut all the same', () => {
    const { field, player } = meet();
    const captor = field.dummy('mada', 0, 1.2);
    expect(seizePlayer(worldOf(field), captor.id, 0, 1)).toBe(true);
    expect(told(field.tap(KEY))).toEqual([]);
    const other = meet();
    other.field.tap(KEY);
    ticks(other.field, 30);
    const ghost = other.field.dummy('mada', 0, 1.2);
    expect(seizePlayer(worldOf(other.field), ghost.id, 0, 1)).toBe(true);
    expect(told(other.field.tap(KEY))).toEqual([[called, 0]]);
    expect(player.hung).toBeNull();
  });

  it('is cut short by a dash from the eighteenth frame on, and hangs on', () => {
    for (const [after, dashes] of [[12, 0], [18, 1]] as const) {
      const { field, player } = meet();
      field.tap(KEY);
      ticks(field, after);
      player.dashBuffer = 0;
      expect(only(field.tap({ dash: true, moveX: 1 }), 'dash')).toHaveLength(dashes);
      expect(player.hung).not.toBeNull();
    }
  });

  it('does not hold any more once he is twelve metres away', () => {
    const { field, player } = meet();
    Object.assign(player, { x: 0, z: -8, facing: 0 });
    field.tap(KEY);
    ticks(field, 30);
    Object.assign(player, { x: 0, z: 9 });
    expect(told(ticks(field, 2)).map(([stage]) => stage)).toEqual([fades]);
  });

  it('makes no opening and is no One Flash, even at somebody who reels', () => {
    const { field } = meet();
    const prey = field.dummy('brute', 0, 3);
    interrupt(worldOf(field), prey, 'stagger', 2);
    const events = [...field.tap(KEY), ...ticks(field, 31)];
    expect(only(events, 'issen')).toHaveLength(0);
    expect(only(events, 'hit')).toMatchObject([{ source: 'halfmoon' }]);
  });

  it('is on the tape, above every key that was there before it', () => {
    const sim = recorded(createSim());
    sim.startRun({ seed: 5, biome: BIOME_ORDER[2] });
    const decide = new Bot(5);
    let moons = 0, shut = 0;
    for (let tick = 0; tick < 60 * 60 && sim.state.phase === 'playing'; tick++) {
      sim.step({ ...decide.decide(sim.state), thrust: tick % 340 < 3 || tick % 340 === 50 });
      for (const { stage } of only(sim.drainEvents(), 'act')) {
        if (stage === begins) moons++;
        if (stage === shuts) shut++;
      }
    }
    const outcome = outcomeOf(sim.state);
    const tape = sim.takeTape();
    if (!tape) expect.fail('there is no tape');
    expect(moons).toBeGreaterThan(5);
    expect(shut).toBeGreaterThan(3);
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
