/** Where each calling has its skills. Every hand is always the same object, as the keys are worked out once for each. */
import type { Calling } from '../world/callings';
import { homeOf, slotsOf } from '../world/skills';
import type { Hand } from './commands';

const hand = (calling: Calling, craft?: object): Hand => ({ ground: 'world', slots: slotsOf(calling, craft), home: homeOf(calling), calling });
const hands = (craft?: object): Record<Calling, Hand> => ({ sword: hand('sword', craft), fist: hand('fist', craft), seal: hand('seal', craft) });
const alone = hands(),
  whole = hands({});
/** `craft`: what the region tells him of all of his skills. Without it he has only the one that everybody starts with. */
export const handOf = (calling: Calling = 'sword', craft?: object) => (craft ? whole : alone)[calling];
