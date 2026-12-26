/** What he has shown in duels with the foes of the book: his best time against each, and whether he came through unscathed. */
import { DUEL, FIRST_MET } from '../game/config';
import type { EnemyKind } from '../game/types';

import { readSection, saveSection } from './profile';

export interface DuelBest {
  /** Seconds, in hundredths. */
  readonly time: number;
  /** He has won without a scratch, not necessarily in that time. */
  readonly unscathed: boolean;
}

export type DuelRecord = Readonly<Partial<Record<EnemyKind, DuelBest>>>;

/** Won, in good time, and without a scratch. */
export interface Marks {
  readonly won: boolean;
  readonly swift: boolean;
  readonly unscathed: boolean;
}

/** How a duel has ended. */
export interface Verdict {
  readonly kind: EnemyKind;
  readonly time: number;
  /** What he has shown in this duel, and what he had shown before it. */
  readonly marks: Marks;
  readonly before: Marks;
  /** The time to beat, from before. */
  readonly best: number | null;
}

const NOTHING: Marks = { won: false, swift: false, unscathed: false };

export const hundredths = (seconds: number): number => Math.round(seconds * 100) / 100;

const isSwift = (kind: EnemyKind, time: number) => time <= DUEL.foes[kind].par;

export function marksOf(record: DuelRecord, kind: EnemyKind): Marks {
  const best = record[kind];
  return best ? { won: true, swift: isSwift(kind, best.time), unscathed: best.unscathed } : NOTHING;
}

export const countMarks = ({ won, swift, unscathed }: Marks): number => Number(won) + Number(swift) + Number(unscathed);

/** `won` is null if he fell. */
export function judge(record: DuelRecord, kind: EnemyKind, time: number, won: { unscathed: boolean } | null): Verdict {
  const seconds = hundredths(time);
  return {
    kind,
    time: seconds,
    marks: won ? { won: true, swift: isSwift(kind, seconds), unscathed: won.unscathed } : NOTHING,
    before: marksOf(record, kind),
    best: record[kind]?.time ?? null,
  };
}

/** The record with this duel in it. */
export function enter(record: DuelRecord, { kind, time, marks, best }: Verdict): DuelRecord {
  if (!marks.won) return record;
  return { ...record, [kind]: { time: best === null ? time : Math.min(best, time), unscathed: marks.unscathed || (record[kind]?.unscathed ?? false) } };
}

export function readDuels(): DuelRecord {
  const record: Partial<Record<EnemyKind, DuelBest>> = {};
  try {
    const kept = JSON.parse(readSection('duels') ?? '{}') as Record<string, Partial<DuelBest> | null | undefined>;
    for (const kind of Object.keys(FIRST_MET) as EnemyKind[]) {
      const { time, unscathed } = kept[kind] ?? {};
      if (typeof time === 'number' && Number.isFinite(time) && time > 0) record[kind] = { time, unscathed: unscathed === true };
    }
  } catch {
    // Storage can be blocked or hold anything. The record then begins anew.
  }
  return record;
}

export function writeDuels(record: DuelRecord): void {
  try {
    saveSection('duels', JSON.stringify(record));
  } catch {
    // It then lasts for this visit only.
  }
}
