/** How far he has come with a pair of blessings, for whoever chooses the next one. */
import { bondOf, twinOf, wakenedBy } from '../game/bonds';
import { BOND } from '../game/config';
import type { BlessingId, BondId } from '../game/types';

/** So many times he has to choose for a pair: each of the two has to reach `BOND.level`. */
export const STEPS = 2 * BOND.level;

export interface Step {
  readonly bond: BondId;
  /** Which of them this one would be, 2 to `STEPS` - 1. */
  readonly step: number;
}

/** The step that one more level of this blessing is towards a pair he has begun. Null for the first, which promises nothing yet, and for the last, which wakes it. */
export function pairStep(levels: Readonly<Record<BlessingId, number>>, blessing: BlessingId): Step | null {
  const own = levels[blessing], twin = Math.min(BOND.level, levels[twinOf(blessing)]);
  if (own >= BOND.level || own + twin === 0 || wakenedBy(levels, blessing)) return null;
  return { bond: bondOf(blessing), step: own + twin + 1 };
}
