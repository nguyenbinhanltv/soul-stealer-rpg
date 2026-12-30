/** Whom he sets out as in the Tower next time. Without the switch everybody is the swordsman, whatever was chosen before. */
import { flags } from '../flags';
import { CALLINGS } from '../game/callings';
import { CALLING_ORDER } from '../game/config';
import type { CallingId } from '../game/types';

/** The board of today knows the swordsman alone (server/protocol.ts), and so does the record of the farthest run. */
export const isTaken = (calling: CallingId): boolean => calling === 'sword';
/** Only then has he arms to choose from. */
export const carriesBlades = (calling: CallingId): boolean => CALLINGS[calling].blades;
const KEPT = 'hon-kiem.calling';

export function readCalling(): CallingId {
  if (!flags.tower_classes) return 'sword';
  try {
    const kept = localStorage.getItem(KEPT);
    return CALLING_ORDER.find((id) => id === kept) ?? 'sword';
  } catch {
    // Storage can be blocked. He then sets out as ever.
    return 'sword';
  }
}

export function writeCalling(calling: CallingId): void {
  try {
    localStorage.setItem(KEPT, calling);
  } catch {
    // It then lasts for this visit only.
  }
}
