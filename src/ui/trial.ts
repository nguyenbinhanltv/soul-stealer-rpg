import { canTry, engravings, lineOf, untested, type Slot } from '../world/workshop';
import type { Hero } from '../world/build';
import { voiceOf } from '../world/voice';

/** The engraving somebody wants to feel before paying for it. The forge asks and the dummy offers. Nothing keeps it
 * longer than this page. */
let wish: Slot | undefined;
export const wishFor = (slot?: Slot) => {
  wish = slot;
};
export const engravingName = (slot: Slot) => engravings[lineOf(slot)].split(' · ')[0];

/** What the dummy offers for the forge: the engraving that was chosen there, and the test of a +9 piece. */
export function drills(h: Hero) {
  const first: [string, string][] = [],
    last: [string, string][] = [];
  if (wish && canTry(h, wish))
    first.push(['train:' + wish + ':' + lineOf(wish), 'Thử ' + voiceOf(h)(engravingName(wish))]);
  if (untested(h).length) last.push(['train:pure', 'Thử không trúng đòn']);
  return { first, last };
}
