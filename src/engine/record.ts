/** The farthest run of this browser. */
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

export function readRecord(): RunRecord | null {
  try {
    const { wave, points, time } = JSON.parse(readSection('record') ?? '{}') as Partial<RunRecord>;
    return Number.isInteger(wave) && Number.isFinite(points) && Number.isFinite(time) ? ({ wave, points, time } as RunRecord) : null;
  } catch {
    return null; // storage can be blocked or hold anything; the record is only a nicety
  }
}

export function writeRecord({ wave, points, time }: RunRecord): void {
  try {
    saveSection('record', JSON.stringify({ wave, points, time }));
  } catch {
    // It then lasts for this visit only.
  }
}
