/** Pre-integration local climbs have no board ticket. Finish the old save on its original rules. */
import { BIOME_ORDER, CALLING_ORDER } from '../game/config';
import { isDaily } from '../game/daily';
import { SITES, type Site } from '../game/workshops/types';
import type { WorkshopStart } from '../ui/store';
import { BEFORE_SEAL_COVER, BEFORE_STILLS, isUntouched, SEAL_COVER, TODAY } from '../storage/compat';
import type { RecordedSim } from '../game/tape';

const KEY = 'hon-kiem.workshops.local.v1';
const MARKS = 'hon-kiem.workshops.stamps.v1';
export interface ClimbSnapshot {
  start: WorkshopStart;
  rules: string;
  /** If those are older: the ones with which it has gone on since. */
  since?: string;
  tape: string;
  ticks: number;
  wave: number;
}
export function validStart(o: WorkshopStart): boolean {
  return (
    !!o &&
    (o.site === null || SITES.includes(o.site)) &&
    CALLING_ORDER.includes(o.calling) &&
    BIOME_ORDER.includes(o.biome) &&
    Number.isSafeInteger(o.seed) &&
    !isDaily(o.seed) &&
    Number.isInteger(o.step) &&
    o.step >= 1 &&
    o.step <= 5
  );
}
export function lastWorkshop(rules: string): ClimbSnapshot | null {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null') as ClimbSnapshot;
    if (
      saved &&
      (rules === saved.rules ||
        (rules === TODAY && saved.start?.calling === 'sword' && (saved.rules === SEAL_COVER || saved.rules === BEFORE_SEAL_COVER || saved.rules === BEFORE_STILLS)) ||
        (rules === SEAL_COVER && saved.rules === BEFORE_SEAL_COVER)) &&
      isUntouched(saved, rules) &&
      validStart(saved.start) &&
      saved.start.site === null &&
      !saved.start.demo &&
      Number.isSafeInteger(saved.ticks) &&
      saved.ticks > 0 &&
      saved.ticks <= 8_000_000 &&
      typeof saved.tape === 'string'
    ) {
      // The rules ID is authoritative. A stored start must never select a damage model.
      const { step, seed, biome, calling } = saved.start;
      return { ...saved, start: { site: null, step, seed, biome, calling, demo: false } };
    }
  } catch {
    /* Browser storage can be unavailable. */
  }
  return null;
}
export function keepWorkshop(sim: RecordedSim, start: WorkshopStart, rules: string): boolean {
  const s = sim.state;
  if (!s.workshop || start.site || s.workshop.options.site || s.workshop.options.demo) return false;
  try {
    if (s.phase === 'dead') {
      localStorage.removeItem(KEY);
      return false;
    }
    const bytes = sim.snapshotTape();
    if (!bytes || !s.tick || s.tick > 8_000_000) return false;
    let binary = '';
    for (let i = 0; i < bytes.length; i += 8192) binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
    const saved: ClimbSnapshot = {
      rules: s.workshop.options.legacySeal ? BEFORE_SEAL_COVER : rules,
      since: TODAY,
      start,
      ticks: s.tick,
      wave: s.wave.number,
      tape: btoa(binary),
    };
    localStorage.setItem(KEY, JSON.stringify(saved));
    return true;
  } catch {
    return false;
  }
}
export function workshopStamps(earned: readonly Site[] = []): Site[] {
  let known: unknown;
  try {
    known = JSON.parse(localStorage.getItem(MARKS) ?? '[]');
  } catch {
    /* this session only */
  }
  const sites = SITES.filter((id) => earned.includes(id) || (Array.isArray(known) && known.includes(id)));
  if (earned.length) {
    try {
      localStorage.setItem(MARKS, JSON.stringify(sites));
    } catch {
      /* this session only */
    }
  }
  return sites;
}
