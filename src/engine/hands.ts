/** Where each calling has its skills. Every hand is always the same object, as the keys are worked out once for each. */
import type { Calling } from '../world/callings';
import { slotsOf } from '../world/skills';
import type { Hand } from './commands';

const hand = (calling: Calling): Hand => ({ ground: 'world', slots: slotsOf(calling), calling });
const hands: Record<Calling, Hand> = { sword: hand('sword'), fist: hand('fist'), seal: hand('seal') };
export const handOf = (calling: Calling = 'sword') => hands[calling];
