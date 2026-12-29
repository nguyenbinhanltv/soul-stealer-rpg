/** The map of a run: what it has seen is on it, and of what is ahead only what he can know. */
import { describe, expect, it } from 'vitest';
import { walked, type Leg } from '../src/engine/course';
import { BIOME_ORDER } from '../src/game/config';
import { lordOf, omenOf } from '../src/game/signs';
import type { LordKind } from '../src/game/types';
import { GATES, type Rush } from '../src/engine/rush';
import { gatesOf, wayOf } from '../src/ui/tower/course';

const SEED = 4711;
const at = (wave: number, more: Partial<Parameters<typeof walked>[1]> = {}) => ({ seed: SEED, wave, season: BIOME_ORDER[0], cleared: false, lord: null, ...more });

describe('what a run has seen', () => {
  it('keeps the lord of this zone to itself until he has risen', () => {
    const climbing = walked([], at(4));
    expect(climbing).toEqual([{ season: BIOME_ORDER[0], omen: null, lord: null }]);
    const risen = walked(climbing, at(5, { lord: 'warden' }));
    expect(risen[0].lord).toBe('warden');
    // He is still known once he lies on the ground, and so is his season, though the next one is there already.
    const fallen = walked(risen, at(5, { cleared: true, season: BIOME_ORDER[1] }));
    expect(fallen).toBe(risen);
    expect(walked(fallen, at(6, { season: BIOME_ORDER[1] }))).toEqual([
      { season: BIOME_ORDER[0], omen: null, lord: 'warden' },
      { season: BIOME_ORDER[1], omen: null, lord: null },
    ]);
  });

  it('is the same object while nothing changes', () => {
    const course = walked([], at(12, { season: BIOME_ORDER[2] }));
    expect(walked(course, at(13, { season: BIOME_ORDER[2] }))).toBe(course);
  });

  it('fills in the zones that a run has gone past without anybody looking', () => {
    const course = walked([], at(23, { season: BIOME_ORDER[1] }));
    expect(course).toHaveLength(5);
    expect(course.slice(0, 4).map(({ lord }) => lord)).toEqual([5, 10, 15, 20].map((wave) => lordOf(SEED, wave)));
    expect(course.slice(0, 4).map(({ omen }) => omen)).toEqual([5, 10, 15, 20].map((wave) => omenOf(SEED, wave)));
    expect(course.map(({ season }) => BIOME_ORDER.indexOf(season))).toEqual([1, 2, 3, 0, 1]);
  });
});

describe('what he can know of the rest', () => {
  const leg = (lord: LordKind | null, season = 0, omen: Leg['omen'] = null): Leg => ({ season: BIOME_ORDER[season], omen, lord });
  const known = (course: readonly Leg[], met: readonly LordKind[] = ['warden', 'rival', 'dragon', 'giant', 'fox'], more = {}) =>
    wayOf({ course, season: BIOME_ORDER[2], trial: false, met: (lord) => met.includes(lord), ...more });

  it('begins in the season he has chosen, and knows only the warden', () => {
    const { behind, round } = known([]);
    expect(behind).toEqual([]);
    expect(round.map(({ season }) => BIOME_ORDER.indexOf(season))).toEqual([2, 3, 0, 1]);
    expect(round.map(({ state }) => state)).toEqual(['ahead', 'ahead', 'ahead', 'ahead']);
    expect(round.map(({ lord }) => lord)).toEqual(['warden', null, null, null]);
    // No omen before the third zone, and none that he could name after it.
    expect(round.map(({ omen }) => omen)).toEqual([null, null, undefined, undefined]);
    expect(round.map(({ from, to }) => [from, to])).toEqual([[1, 5], [6, 10], [11, 15], [16, 20]]);
  });

  it('names nobody whom he has never met', () => {
    const { round } = known([], ['dragon']);
    expect(round[0]).toMatchObject({ lord: null, among: [], strangers: 1 });
    expect(round[1]).toMatchObject({ lord: null, among: ['dragon'], strangers: 3 });
  });

  it('works out the last one from the others, and the second round from the first', () => {
    const four = [leg('warden'), leg('fox', 1), leg('rival', 2), leg('giant', 3), leg(null, 0)];
    expect(known(four).round[0]).toMatchObject({ zone: 5, state: 'here', lord: 'dragon' });
    expect(known(four, ['warden', 'fox', 'rival', 'giant']).round[0]).toMatchObject({ lord: null, strangers: 1 });
    expect(known(four).round[1]).toMatchObject({ zone: 6, lord: 'warden' });
    expect(known(four).round[2]).toMatchObject({ zone: 7, lord: 'fox' });
    expect(known(four).behind.map(({ lord }) => lord)).toEqual(['warden', 'fox', 'rival', 'giant']);
  });

  it('agrees with the rules about who comes', () => {
    for (let seed = 1; seed < 60; seed++) {
      let course: readonly Leg[] = [];
      for (let zone = 1; zone <= 9; zone++) {
        const lord = lordOf(seed, zone * 5);
        const told = known((course = walked(course, { ...at(zone * 5 - 1), seed }))).round.concat(known(course).behind).find((each) => each.zone === zone)!;
        if (told.lord) expect(told.lord, `${seed} ${zone}`).toBe(lord);
        else expect(told.among, `${seed} ${zone}`).toContain(lord);
        course = walked(course, { ...at(zone * 5), seed, lord });
      }
    }
  });

  it('knows the omen of the trial from beginning to end', () => {
    const { round } = known([leg(null, 0, 'eclipse')], [], { trial: true });
    expect(round.map(({ omen }) => omen)).toEqual(['eclipse', 'eclipse', 'eclipse', 'eclipse']);
  });
});

describe('the gates of a rush', () => {
  const rush = (more: Partial<Rush>): Rush => ({ mode: 'expedition', route: [], gate: 0, splits: [], hp: 1, total: 0, best: null, ...more });
  const foesOf = (of: Rush, met: readonly string[]) => gatesOf(of, (foe) => met.includes(foe)).map(({ foes }) => foes);

  it('name both ways where he may still choose, and nobody he has never met', () => {
    expect(foesOf(rush({}), ['brute', 'fox', 'giant', 'rival'])).toEqual([['warden'], ['brute', null], [null, 'fox'], ['giant', 'rival']]);
  });

  it('know which way he has taken, and how long it took', () => {
    const splits = [{ time: 7, clean: true }, { time: 9, clean: false }];
    const gates = gatesOf(rush({ gate: 2, route: [1, 0], splits }), () => false);
    expect(gates.map(({ foes }) => foes)).toEqual([['warden'], ['dragon'], ['spider'], [null, null]]);
    expect(gates.map(({ state }) => state)).toEqual(['behind', 'behind', 'here', 'ahead']);
    expect(gates.map(({ split }) => split)).toEqual([...splits, undefined, undefined]);
  });

  it('come in the one order they have where there is nothing to choose', () => {
    expect(foesOf(rush({ mode: 'classic', route: undefined }), GATES)).toEqual(GATES.map((foe) => [foe]));
  });
});
