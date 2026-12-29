import { canTry, engravings, lineOf, untested, type Slot } from '../world/workshop';
import type { Hero } from '../world/build';
import { say, type Saying } from '../world/say';

/** The engraving somebody wants to feel before paying for it. The forge asks and the dummy offers. Nothing keeps it
 * longer than this page. */
let wish: Slot | undefined;
export const wishFor = (slot?: Slot) => {
  wish = slot;
};
export const engravingName = (slot: Slot) => engravings[lineOf(slot)].split(' · ')[0];

/** What the dummy offers for the forge: the engraving that was chosen there, and the test of a +9 piece. */
export function drills(h: Hero) {
  const first: [string, Saying][] = [],
    last: [string, Saying][] = [];
  if (wish && canTry(h, wish))
    first.push(['train:' + wish + ':' + lineOf(wish), say('field.tryEngraving', { engraving: engravingName(wish) })]);
  if (untested(h).length) last.push(['train:pure', say('field.tryUnhurt')]);
  return { first, last };
}
