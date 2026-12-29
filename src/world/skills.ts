/** The four slots in the open world: which skill of a calling stands in each. */
import { SLOTS, type Slot } from '../slots';
import type { Calling } from './callings';
import { frameData, type Live, type Move } from './moves';

export type Skill = { id: string; slot: Slot; move: Live };

function listed(calling: Calling): readonly Skill[] {
  const moves = Object.entries<Move>(frameData[calling]);
  return SLOTS.flatMap((slot) =>
    moves.filter(([, { button, planned }]) => button === slot && !planned).map(([id, move]) => ({ id, slot, move: move as Live })),
  );
}
const skills: Record<Calling, readonly Skill[]> = { sword: listed('sword'), fist: listed('fist'), seal: listed('seal') };
/** Those that are in the game, in the order of their keys. */
export const skillsOf = (calling: Calling = 'sword') => skills[calling];
export const skillIn = (calling: Calling | undefined, slot: Slot) => skillsOf(calling).find((skill) => skill.slot === slot);

const filled = (calling: Calling): readonly Slot[] => [...new Set(skills[calling].map(({ slot }) => slot))];
const slots: Record<Calling, readonly Slot[]> = { sword: filled('sword'), fist: filled('fist'), seal: filled('seal') };
/** The slots that are not empty. */
export const slotsOf = (calling: Calling = 'sword') => slots[calling];
