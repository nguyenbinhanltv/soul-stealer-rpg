/**
 * Song Liên. Every gift of the lotuses has a twin. Once both have reached
 * `BOND.level` they wake a bond, which does something neither does alone.
 *
 * Which bonds are awake is never stored: the levels in `state.blessings` say it.
 */
import { BOND, BONDS } from './config';
import type { BlessingId, BondId } from './types';

const ALL = Object.keys(BONDS) as BondId[];

type Levels = Readonly<Record<BlessingId, number>>;

export const isBonded = (levels: Levels, id: BondId) => BONDS[id].pair.every((blessing) => levels[blessing] >= BOND.level);

export function bondOf(blessing: BlessingId): BondId {
  return ALL.find((id) => BONDS[id].pair.includes(blessing))!;
}

export function twinOf(blessing: BlessingId): BlessingId {
  const [one, other] = BONDS[bondOf(blessing)].pair;
  return blessing === one ? other : one;
}

/** The bond that one more level of this gift would wake, or null. */
export const wakenedBy = (levels: Levels, blessing: BlessingId): BondId | null =>
  levels[blessing] === BOND.level - 1 && levels[twinOf(blessing)] >= BOND.level ? bondOf(blessing) : null;

/** This gift is all that keeps its twin from waking their bond. */
export const isMissed = (levels: Levels, blessing: BlessingId) => levels[blessing] < BOND.level && levels[twinOf(blessing)] >= BOND.level;
