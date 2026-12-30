/** What this browser has saved of the Tower as one profile, and a profile put back into all of its places. Those stay the
 * copy that the game plays with, with an account or without one, so the Tower never waits for a server. */
import { readDuels } from '../engine/duels';
import { library, LIBRARY } from '../engine/loadouts';
import { MANUAL, pages } from '../engine/manual';
import { readRecords } from '../engine/record';
import { rushKey, validRush } from '../engine/rush';
import { readSouls } from '../engine/souls';
import { played, withPlayed } from '../engine/weekly';
import { starter, validBuild } from '../game/schoolBuild';
import { markOf, OTHERS, over, placed, readProfile, type NamedBuild, type RushMode, type Stay, type TowerProfile } from '../tower/profile';
import { readSchool, SCHOOL } from './school';

const RUSHES: readonly RushMode[] = ['expedition', 'classic', 'attrition', 'glass'];

function rush(mode: RushMode): unknown {
  try {
    const best = JSON.parse(localStorage.getItem(rushKey(mode)) ?? 'null');
    return validRush(best) ? best : undefined;
  } catch {
    return undefined;
  }
}
/** Null while the sword school is in the hands of a newer version. Its builds are then nobody's to change. */
export function gather(): TowerProfile | null {
  const school = readSchool();
  if (!school) return null;
  const { sword: record = null, ...others } = readRecords();
  const { xp, bestWave, presets } = school;
  return readProfile({
    ...readSouls(record),
    record,
    callings: Object.fromEntries(Object.entries(others).map(([id, run]) => [id, { record: run }])),
    rushes: Object.fromEntries(RUSHES.map((mode) => [mode, rush(mode)])),
    duels: readDuels(),
    school: { xp, bestWave, presets: presets.map((build, slot) => ({ slot, build })) },
    builds: library(),
    manual: pages(),
    ...played(),
  });
}

/** What goes where. Null for a place that stays empty. */
function* places(profile: TowerProfile, stay: Stay): Generator<[key: string, value: string | null]> {
  const { record, callings, foes, blades, duels, rushes, manual, days, medals, builds } = profile;
  yield ['hon-kiem.record', record && JSON.stringify(record)];
  const others = OTHERS.flatMap((id) => (callings[id]?.record ? [[id, callings[id].record]] : []));
  yield ['hon-kiem.records', others.length ? JSON.stringify(Object.fromEntries(others)) : null];
  yield ['hon-kiem.souls', JSON.stringify({ foes, blades })];
  yield ['hon-kiem.duels', JSON.stringify(duels)];
  for (const mode of RUSHES) yield [rushKey(mode), rushes[mode] ? JSON.stringify(rushes[mode]) : null];
  yield [MANUAL, JSON.stringify(manual)];
  yield withPlayed(days, medals);
  const school = readSchool();
  if (school) {
    const { xp, bestWave, presets } = profile.school;
    const own = school.presets.map((build) => (validBuild(build, xp) ? build : starter()));
    yield [SCHOOL, JSON.stringify({ ...school, xp, bestWave, presets: placed(presets, own, stay) })];
  }
  const own = library();
  if (over(profile).builds) {
    // More of them than there is room for. The device keeps its own until the player has chosen, but not one that was
    // deleted elsewhere.
    const [held, knew] = [builds, stay.had?.builds ?? []].map((list) => new Map(list.map((build) => [markOf(build), build])));
    const left = own.flatMap((build) => held.get(markOf(build)) ?? (stay.had && !knew.has(markOf(build)) ? build : []));
    if (own.length) yield [LIBRARY, JSON.stringify(left)];
    return;
  }
  const order = new Map(own.map((build, i) => [markOf(build), i]));
  const place = (build: NamedBuild) => order.get(markOf(build)) ?? order.size;
  yield [LIBRARY, JSON.stringify([...builds].sort((a, b) => place(a) - place(b)))];
}

function put(key: string, value: string | null): void {
  if (value === null) localStorage.removeItem(key);
  else localStorage.setItem(key, value);
}
/** All of it or nothing: when the storage is full everything is as it was. Whether anything has changed. */
export function adopt(profile: TowerProfile, stay: Stay = {}): boolean {
  const before: [string, string | null][] = [];
  try {
    for (const [key, value] of [...places(profile, stay)]) {
      const old = localStorage.getItem(key);
      if (old === value) continue;
      before.push([key, old]);
      put(key, value);
    }
  } catch (error) {
    for (const [key, old] of before.reverse()) put(key, old);
    throw error;
  }
  return before.length > 0;
}
