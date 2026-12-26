/** Which arms he may set out with, and which he has chosen. Marks from duels open them. */
import { ARMS, ARMS_ORDER } from '../game/config';
import type { ArmsId, EnemyKind } from '../game/types';
import { countMarks, marksOf, type DuelRecord } from './duels';

import { readSection, saveSection } from './profile';

/** All the marks he has earned in duels. */
export const marksIn = (duels: DuelRecord): number => (Object.keys(duels) as EnemyKind[]).reduce((sum, kind) => sum + countMarks(marksOf(duels, kind)), 0);

export const openWith = (marks: number): ArmsId[] => ARMS_ORDER.filter((id) => ARMS[id].marks <= marks);

/** What so many marks open next, or null if everything is open. */
export const nextAfter = (marks: number): ArmsId | null => ARMS_ORDER.find((id) => ARMS[id].marks > marks) ?? null;

export function readArms(duels: DuelRecord): ArmsId {
  let kept: string | null = null;
  try {
    kept = readSection('arms');
  } catch {
    // Storage can be blocked. He then sets out as ever.
  }
  return openWith(marksIn(duels)).find((id) => id === kept) ?? 'pair';
}

export function writeArms(arms: ArmsId): void {
  try {
    saveSection('arms', arms);
  } catch {
    // It then lasts for this visit only.
  }
}
