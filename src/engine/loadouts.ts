import { BONDS, FORMATIONS } from '../game/config';
import { markOf, type NamedBuild } from '../tower/profile';
import type { Practice } from './practice';

export const LIBRARY = 'hon-kiem.loadouts.v1';
type Spec = Pick<Practice,'formation'|'blade'|'bond'>;
export type Build = NamedBuild;
export function validBuild(b: Build) {
  return b && typeof b.name === 'string' && b.name.length <= 28 && b.name.trim().length > 0 &&
    ['standard','crush','slash','pierce'].includes(b.blade) && typeof b.formation === 'string' &&
    Object.hasOwn(FORMATIONS,b.formation) && (b.bond === undefined || (typeof b.bond === 'string' && Object.hasOwn(BONDS,b.bond))) &&
    [b.best,b.parries,b.attempts].every(n => Number.isSafeInteger(n) && n >= 0);
}
export function library(): Build[] {
  try {
    return JSON.parse(localStorage.getItem(LIBRARY) ?? '[]').filter(validBuild).slice(0,12);
  } catch { return []; }
}
export function put(builds: Build[]) {
  if (builds.length > 12 || !builds.every(validBuild)) throw Error('Invalid build');
  localStorage.setItem(LIBRARY, JSON.stringify(builds));
}
export function saveNamed(label:string, spec:Spec) {
  const name = label.trim().slice(0,28);
  const kept = library().filter(row => row.name !== name);
  put([{ name, blade:spec.blade, bond:spec.bond, formation:spec.formation ?? 'peacock', best:0, parries:0, attempts:0 }, ...kept]);
}
/** The list that he sees may be older than the one that is kept: another tab or another device has written since. So only
 * this one goes. The name alone would not do, because a build can get a number when it comes together with another. */
export function remove(build:Build) {
  const gone = markOf(build);
  put(library().filter(row => markOf(row) !== gone));
}
export function trained(spec: Practice, kills:number, parries:number) {
  const all = library();
  let changed = false;
  for (const b of all) if (b.formation === (spec.formation ?? 'peacock') && b.blade === spec.blade && b.bond === spec.bond) {
    b.attempts++;
    b.parries = Math.max(b.parries, parries);
    b.best = Math.max(b.best, kills);
    changed = true;
  }
  if (changed) try { put(all); } catch { /* optional local stats */ }
}
