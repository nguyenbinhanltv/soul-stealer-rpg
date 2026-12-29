import type { Hero } from './build';
import { callingOf, craftOf, craftsmen, FORMER_NAME, type Calling } from './callings';
import { enabled } from './journey';
import { profile } from './progression';
import { tell } from '../i18n/phrase';
import { filledLines, ownLines } from './say';

/** The book was written for a swordsman. A class that says one of its lines in words of its own has that line in the
 * dictionary under a key of its own, `cut_fist` beside `cut`, and every page asks for its lines by key (src/ui/words.ts).
 * Only what was written down before the codes, or comes from a server of that time, is a sentence and nothing else. Its
 * lines are found here by what they say.
 *
 * Only a whole line is found, or several of them between points. Nothing inside a line is ever exchanged, so a name, a
 * tale or a new sentence that happens to hold a word of the sword stays as it was written. A receipt from before the codes
 * is taken apart by the line it was made of, and what was filled in there is found as a whole line again. */
const own = ownLines();
const filled = [...filledLines()].map(([line, said]) => {
  const shape = line.replace(/[.*+?^$()|[\]\\]/g, '\\$&').replace(/\{(\w+)\}/g, '(?<$1>[^·,]+)');
  return { shape: new RegExp('^' + shape + '$'), said };
});

const inWordsOf = (calling: Calling) => {
  function whole(line: string): string | undefined {
    // What a swordsman was called at first still stands in the receipts of that time.
    if (line === FORMER_NAME) return craftsmen.sword.name;
    const said = own.get(line)?.[calling];
    if (said) return said;
    for (const { shape, said } of filled) {
      const parts = said[calling] && shape.exec(line)?.groups;
      if (parts) return tell('vi', said[calling]!, Object.fromEntries(Object.entries(parts).map(([name, part]) => [name, whole(part) ?? part])));
    }
  }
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
