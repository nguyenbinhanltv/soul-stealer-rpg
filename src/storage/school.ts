import type { SimState } from '../game/types';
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

const MAX_XP = 10_000_000;
const natural = (v: number) => Number.isSafeInteger(v) && v >= 0 && v <= MAX_XP;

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

export function writeSchool(profile: Profile, expected?: Profile): boolean {
  try {
    const current = readSchool();
    if (!current || migrate(profile) !== profile) return false;
    if (expected && JSON.stringify(current) !== JSON.stringify(expected)) return false;
    localStorage.setItem(SCHOOL, JSON.stringify(profile));
    return true;
  } catch { return false; }
}

export const schoolEnabled = () => typeof location === 'undefined' || new URLSearchParams(location.search).get('school') !== 'off';

/** Only on pause or exit. Use the latest local profile so another tab's preset survives. */
export function schoolResult(state: Readonly<SimState>): Result | null {
  const s = state.school;
  if (!s) return null;
  const { kills, bossKills } = state.stats;
  const { perfects, flanks, breaks, cancels, finishers } = s;
  const gained = Math.min(100, kills + perfects * 2 + bossKills * 5);
  return { kills, wave: state.wave.number, perfects, flanks, breaks, cancels, finishers, gained };
}

export function finishSchool(state: Readonly<SimState>): Result | null {
  const profile = readSchool();
  const last = schoolResult(state);
  if (!last || !profile) return null;
  if (!last.gained && !last.finishers && !last.flanks && !last.cancels && !last.breaks) return last;
  last.gained = Math.min(last.gained, MAX_XP - profile.xp);
  const next = {
    ...profile, last, xp: profile.xp + last.gained, bestWave: Math.max(last.wave, profile.bestWave),
  };
  return writeSchool(next, profile) ? last : null;
}
