/** The farthest run of this browser, for each calling by itself. */
import { CALLING_ORDER } from '../game/config';
import type { CallingId } from '../game/types';
import { readSection, saveSection } from './profile';

export interface RunRecord {
  wave: number;
  points: number;
  /** Seconds. */
  time: number;
}

/** The wave counts first, then points. The leaderboard goes by the same order. */
export const surpasses = (run: RunRecord, other: RunRecord | null) =>
  !other || run.wave > other.wave || (run.wave === other.wave && run.points > other.points);

export type Records = Partial<Record<CallingId, RunRecord>>;

function read(section: 'record' | 'records'): Record<string, unknown> {
  try {
    const kept: unknown = JSON.parse(readSection(section) ?? '{}');
    return kept !== null && typeof kept === 'object' ? (kept as Record<string, unknown>) : {};
  } catch {
    return {}; // storage can be blocked or hold anything; the record is only a nicety
  }
}
function runIn(kept: unknown): RunRecord | null {
  const { wave, points, time } = (kept ?? {}) as Partial<RunRecord>;
  return Number.isInteger(wave) && Number.isFinite(points) && Number.isFinite(time) ? ({ wave, points, time } as RunRecord) : null;
}

/** That of the swordsman has the place that it had before there was a choice, where every version of the page finds it. */
export function readRecords(): Records {
  const others = read('records'), found: Records = {};
  for (const id of CALLING_ORDER) {
    const run = runIn(id === 'sword' ? read('record') : others[id]);
    if (run) found[id] = run;
  }
  return found;
}
export const readRecord = (calling: CallingId = 'sword'): RunRecord | null => readRecords()[calling] ?? null;

export function writeRecord({ wave, points, time }: RunRecord, calling: CallingId = 'sword'): void {
  const run = { wave, points, time };
  try {
    // A calling that only a newer version knows keeps what it has.
    if (calling === 'sword') saveSection('record', JSON.stringify(run));
    else saveSection('records', JSON.stringify({ ...read('records'), [calling]: run }));
  } catch {
    // It then lasts for this visit only.
  }
}
