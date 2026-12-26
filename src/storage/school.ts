import { starter, validBuild, type Build } from '../game/schoolBuild';

export const SCHOOL = 'hon-kiem.school';
export interface Result {
  kills: number;
  wave: number;
  perfects: number;
  flanks: number;
  breaks: number;
  cancels: number;
  finishers: number;
  gained: number;
}
export interface Profile {
  schemaVersion: 2;
  xp: number;
  active: number;
  presets: Build[];
  effects: boolean;
  bestWave: number;
  last: Result | null;
}

export function fresh(): Profile {
  return { schemaVersion: 2, xp: 0, active: 0, presets: [starter(),starter(),starter()], effects: true, bestWave: 0, last: null };
}

const natural = (v: number) => Number.isSafeInteger(v) && v >= 0 && v <= 10_000_000;

export function migrate(data: unknown): Profile | null {
  if (!data || typeof data !== 'object') return null;
  const p = data as Profile;
  if (!natural(p.xp)) return null;
  if ('schemaVersion' in data && data.schemaVersion === 1) return { ...fresh(), xp: p.xp };
  if (p.schemaVersion !== 2 || typeof p.effects !== 'boolean' || !natural(p.active) || p.active >= 3 ||
      !Array.isArray(p.presets) || p.presets.length !== 3 || !p.presets.every(b=>validBuild(b,p.xp)) ||
      !natural(p.bestWave)) return null;
  const r = p.last;
  if (r !== null && (!r || ![r.kills,r.wave,r.perfects,r.flanks,r.breaks,r.cancels,r.finishers,r.gained].every(natural))) return null;
  return p;
}

export function readSchool(): Profile | null {
  try {
    const raw = localStorage.getItem(SCHOOL);
    return raw === null ? fresh() : migrate(JSON.parse(raw));
  } catch { return null; }
}

export function writeSchool(profile: Profile): boolean {
  try {
    if (!migrate(profile) || !readSchool()) return false;
    localStorage.setItem(SCHOOL, JSON.stringify(profile));
    return true;
  } catch { return false; }
}

export const schoolEnabled = () => typeof location === 'undefined' || new URLSearchParams(location.search).get('school') !== 'off';
