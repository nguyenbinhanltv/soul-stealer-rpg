import type { Hero } from './build';
import { callingOf, craftOf, craftsmen, FORMER_NAME, type Calling } from './callings';
import { enabled } from './journey';
import { profile } from './progression';
import { ownLines } from './say';

/** The book was written for a swordsman. A class that says one of its lines in words of its own has that line in the
 * dictionary under a key of its own, `cut_fist` beside `cut`. Whoever names a key is read in the words of his class at
 * once (src/ui/words.ts). The pages still hold most lines in Vietnamese, and those are found here by what they say.
 *
 * Only a whole line is found, or several of them between points. Nothing inside a line is ever exchanged, so a name, a
 * tale or a new sentence that happens to hold a word of the sword stays as it was written. */
const own = ownLines();

const inWordsOf = (calling: Calling) => {
  // What a swordsman was called at first still stands in the receipts of that time.
  const whole = (line: string) => (line === FORMER_NAME ? craftsmen.sword.name : own.get(line)?.[calling]);
  return (text: string) => {
    const parts = text.split(' · '),
      said: string[] = [];
    // A line can hold points of its own, so the longest one is looked for first.
    for (let from = 0, to; from < parts.length; from = to) {
      to = parts.length;
      let line = parts.slice(from).join(' · ');
      while (whole(line) === undefined && to > from + 1) line = parts.slice(from, --to).join(' · ');
      said.push(whole(line) ?? line);
    }
    return said.join(' · ');
  };
};
const voices: Record<Calling, (text: string) => string> = {
  sword: inWordsOf('sword'),
  fist: inWordsOf('fist'),
  seal: inWordsOf('seal'),
};
const plain = (text: string) => text;

export const voice = (calling: Calling) => voices[calling];
/** How the book speaks to this fighter. */
export const voiceOf = (h: Hero | undefined) => (h && enabled(h, 'classes') ? voices[callingOf(h)] : plain);
const roman = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];
/** What others are told: the two ways name their steps apart, so only the number of a step compares. */
export function standing(h: Hero) {
  const rank = profile(h);
  return rank && enabled(h, 'classes') ? craftOf(h).name + ' · Cảnh ' + roman[rank.rank] : undefined;
}
