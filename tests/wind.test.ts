import { describe, expect, it } from 'vitest';
import { ARENA, PLAYER, TICK, WIND } from '../src/game/config';
import type { BiomeId } from '../src/game/types';
import type { Enemy } from '../src/game/world';
import { forceOf, gainOf, hasWind, paceIn } from '../src/game/wind';
import { Field, only } from './field';

const { runs, whirl } = WIND;
/** Towards +X. */
const EAST = Math.PI / 2;

/** A wave is under way, but the only one of them stands far off, and he is on the dais with no blades. */
function pond(biome: BiomeId = 'autumn', seed = 1): Field {
  const field = new Field({ biome, seed });
  const { state } = field;
  state.blades.length = 0;
  state.wave.phase = 'fighting';
  field.dummy('gate', 0, -13);
  Object.assign(state.player, { x: 0, z: 0, autoSlash: false, home: false });
  return field;
}

/** It blows with all its might, and has only just begun to. */
function windy(field: Field, heading = EAST): Field {
  Object.assign(field.state.wind, { phase: 'blowing', age: WIND.swells, heading, force: 1 });
  return field;
}

/** Leaves that have wound up already, and go nowhere. */
function leaves(field: Field, x: number, z: number, left: number = whirl.lives) {
  const { whirls } = field.state;
  whirls.push({ id: 1e6 + whirls.length, x, z, px: x, pz: z, heading: 0, sways: 0, age: whirl.winds, left, runs: -1, caught: [] });
  return whirls[whirls.length - 1];
}

const still = (enemy: Enemy) => Object.assign(enemy, { speed: 0, cooldown: 1e6 });

describe('the wind of autumn', () => {
  it('blows only in autumn, in a fight, and not where something else rules the sky', () => {
    for (const biome of ['spring', 'summer', 'winter'] as const) expect(hasWind(pond(biome).state)).toBe(false);
    const { state } = pond();
    expect(hasWind(state)).toBe(true);
    expect(hasWind({ ...state, dragon: {} as never })).toBe(false);
    expect(hasWind({ ...state, army: {} as never })).toBe(false);
    expect(hasWind({ ...state, ordeal: {} as never })).toBe(false);
    expect(hasWind({ ...state, wave: { ...state.wave, phase: 'intermission' } })).toBe(false);
  });

  it('is told by the leaves, then blows the same way, and leaves a whirl behind', () => {
    const field = pond();
    const { state } = field;
    const events = field.until(() => state.whirls.length > 0, WIND.rests[1] + WIND.rises + WIND.blows + 1);
    const [rise] = only(events, 'windRise');
    const [blow] = only(events, 'windBlow');
    expect(rise.duration).toBe(WIND.rises);
    expect(blow.heading).toBe(rise.heading);
    expect(only(events, 'whirl')).toHaveLength(1);
    const { x, z } = state.whirls[0];
    expect(Math.hypot(x - state.player.x, z - state.player.z)).toBeGreaterThanOrEqual(whirl.clear - 0.5);
    expect(state.wind).toMatchObject({ phase: 'calm', count: 1, force: 0 });
  });

  it('is the same for everybody who plays the same seed', () => {
    const headings = (seed: number) => only(pond('autumn', seed).run(40), 'windRise').map(({ heading }) => heading);
    const first = headings(5);
    expect(first.length).toBeGreaterThanOrEqual(3);
    expect(headings(5)).toEqual(first);
    expect(headings(6)).not.toEqual(first);
  });

  it('is only a breath while it rises, and swells and fades', () => {
    expect(forceOf({ phase: 'calm', age: 3 })).toBe(0);
    expect(forceOf({ phase: 'rising', age: WIND.rises })).toBeCloseTo(WIND.breath);
    expect(forceOf({ phase: 'blowing', age: 0 })).toBeCloseTo(WIND.breath);
    expect(forceOf({ phase: 'blowing', age: WIND.blows / 2 })).toBe(1);
    expect(forceOf({ phase: 'blowing', age: WIND.blows })).toBe(0);
  });

  it('carries off the light, and hardly the heavy', () => {
    const field = windy(pond());
    const [husk, kasa, brute] = [still(field.enemy('husk', 0, 6)), still(field.enemy('kasa', 0, -6)), still(field.enemy('brute', 4, 9))];
    field.run(1);
    expect(kasa.x).toBeGreaterThan(husk.x);
    expect(husk.x).toBeGreaterThan(0.4);
    expect(brute.x - 4).toBeLessThan(0.4);
  });

  it('leaves whoever strikes where the warning on the ground has him', () => {
    const field = windy(pond());
    const husk = field.enemy('husk', 0, 6);
    Object.assign(husk, { anim: 'windup', attack: 'swipe', animTime: 0, animDuration: 5, vx: 0, vz: 0 });
    const { x } = husk;
    field.run(0.5);
    expect(husk.anim).toBe('windup');
    expect(husk.x).toBeCloseTo(x, 1);
  });

  it('throws further whoever is struck with it than against it', () => {
    const { state } = windy(pond());
    expect(gainOf(state, 1, 0)).toBeCloseTo(1 + WIND.throws.with);
    expect(gainOf(state, -1, 0)).toBeCloseTo(1 - WIND.throws.against);
    expect(gainOf(state, 0, 1)).toBeCloseTo(1);
    expect(gainOf(pond().state, 1, 0)).toBe(1);
  });

  it('makes a dash longer with it, and never shorter', () => {
    const dashed = (field: Field, moveX: number) => {
      field.until(() => field.state.player.action === 'dash', 1, { moveX, dash: true });
      field.until(() => field.state.player.action !== 'dash', 1, { moveX });
      return Math.abs(field.state.player.x);
    };
    const calm = dashed(pond(), 1);
    expect(dashed(windy(pond()), 1)).toBeGreaterThan(calm * 1.2);
    expect(dashed(windy(pond()), -1)).toBeGreaterThan(calm * 0.93);
  });

  it('is faster to walk with than against', () => {
    const { state } = windy(pond());
    expect(paceIn(state, 1, 0)).toBeCloseTo(1 + WIND.pace);
    expect(paceIn(state, -1, 0)).toBeCloseTo(1 - WIND.pace);
    expect(paceIn(state, 0, 0)).toBe(1);
    const walked = (moveX: number) => {
      const field = windy(pond());
      field.run(1, { moveX });
      return Math.abs(field.state.player.x);
    };
    expect(walked(1)).toBeGreaterThan(walked(-1) * 1.3);
    expect(walked(1)).toBeLessThan(PLAYER.speed * 1.4);
  });
});

describe('a whirl of leaves', () => {
  it('lifts whoever is light and gets into it, and that costs it', () => {
    const field = pond();
    const husk = still(field.enemy('husk', 5, 5));
    const [brute, spun] = [still(field.enemy('brute', -5, 5)), leaves(field, 5, 5)];
    leaves(field, -5, 5);
    const events = field.run(0.3);
    expect(only(events, 'tossed').map(({ enemyId }) => enemyId)).toEqual([husk.id]);
    expect(husk.y).toBeGreaterThan(0.5);
    expect(husk.hp).toBe(husk.maxHp);
    expect(brute.y).toBe(0);
    expect(spun.left).toBeLessThan(whirl.lives - whirl.costs + 0.1);
  });

  it('runs the way he cuts, takes everybody along once, and falls apart', () => {
    const field = pond();
    const { state } = field;
    Object.assign(state.player, { x: 0, z: 0, facing: EAST });
    const inTheWay = [field.dummy('husk', 6, 0), field.dummy('brute', 8, 0.5)];
    const aside = field.dummy('husk', 6, 5);
    leaves(field, 2, 0);
    const events = field.run(runs.lasts + 1, { slash: true });
    const [set] = only(events, 'whirlRuns');
    expect(set.heading).toBeCloseTo(EAST, 1);
    const struck = only(events, 'hit').filter(({ source }) => source === 'wind');
    expect(struck.map(({ enemyId }) => enemyId).sort()).toEqual(inTheWay.map(({ id }) => id).sort());
    expect(aside.hp).toBe(aside.maxHp);
    expect(only(events, 'tossed').map(({ enemyId }) => enemyId)).toContain(inTheWay[0].id);
    expect(only(events, 'whirlSpent')).toHaveLength(1);
    expect(state.whirls).toHaveLength(0);
  });

  it('goes with him when he dashes through it', () => {
    const field = pond();
    leaves(field, 0, 3);
    const events = field.run(0.5, { moveZ: 1, dash: true });
    expect(only(events, 'whirlRuns')).toMatchObject([{ heading: 0 }]);
  });

  it('runs further with the wind than against it', () => {
    const lasts = (heading: number) => {
      const field = windy(pond(), heading);
      leaves(field, 0, 3);
      return only(field.run(0.5, { moveZ: 1, dash: true }), 'whirlRuns')[0].duration;
    };
    expect(lasts(0)).toBeCloseTo(runs.lasts * (1 + runs.further), 1);
    expect(lasts(Math.PI)).toBeCloseTo(runs.lasts * (1 - runs.further), 1);
  });

  it('puts out the fire in its way', () => {
    const field = pond();
    const { state } = field;
    const wisp = still(field.enemy('wisp', 0, 9));
    wisp.cooldown = 0;
    field.until(() => state.projectiles.length > 0, 20);
    const [bolt] = state.projectiles;
    Object.assign(leaves(field, bolt.x, bolt.z), { runs: 0, left: 1 });
    const events = field.run(TICK);
    expect(only(events, 'projectileEnd')).toHaveLength(1);
    expect(state.projectiles).toHaveLength(0);
  });

  it('spends itself, there are never more than two, and none outside of autumn', () => {
    const field = pond();
    const { state } = field;
    leaves(field, 5, 5, 1);
    field.run(1 + 2 * TICK);
    expect(state.whirls).toHaveLength(0);
    field.run(60);
    expect(state.whirls.length).toBeLessThanOrEqual(whirl.most);
    leaves(field, 5, 5);
    windy(field);
    field.sim.setBiome('spring');
    // At once, even while time stands still for everybody but him.
    expect(state.whirls).toHaveLength(0);
    expect(state.wind).toMatchObject({ phase: 'calm', force: 0 });
  });

  it('stays on the pond as long as it lives', () => {
    const field = pond();
    const spun = leaves(field, 9, 4, 60);
    for (let i = 0; i < 40; i++) {
      field.run(1);
      expect(Math.hypot(spun.x, spun.z)).toBeLessThan(ARENA.radius);
    }
  });
});
