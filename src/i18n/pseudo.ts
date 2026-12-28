/** A language nobody speaks, for development: a third longer, full of accents and in brackets. What is cut off, runs over
 * its frame or stands there without brackets is a mistake. Turn it on with `?try=pseudo`. */
import type { Area, Phrase } from './phrase';

const ACCENTS: Record<string, string> = { a: 'ậ', e: 'ể', i: 'ị', o: 'ỗ', u: 'ự', y: 'ỹ', d: 'đ', A: 'Ẫ', E: 'Ễ', I: 'Ĩ', O: 'Ộ', U: 'Ữ', Y: 'Ỷ', D: 'Đ' };
const LONGER = 0.35;
const WORDS = ' ngữ ẩm nghiễng ỡm đuổi';

/** Names in braces stay as they are, or nothing could be filled in. */
export function stretch(line: string): string {
  const parts = line.split(/(\{\w+\})/);
  const letters = parts.filter((_, i) => i % 2 === 0).join('').length;
  const accented = parts.map((part, i) => (i % 2 ? part : part.replace(/[aeiouydAEIOUYD]/g, (letter) => ACCENTS[letter])));
  // A single word grows without a space, so that it cannot break where the real one could not.
  const more = line.includes(' ') ? WORDS : WORDS.replaceAll(' ', '');
  const extra = Math.max(0, Math.ceil(letters * LONGER) - 2);
  return `[${accented.join('')}${more.repeat(Math.ceil(extra / more.length)).slice(0, extra)}]`;
}

const stretchedPhrase = (phrase: Phrase): Phrase =>
  typeof phrase === 'string' ? stretch(phrase) : (Object.fromEntries(Object.entries(phrase).map(([form, line]) => [form, stretch(line as string)])) as unknown as Phrase);

export const stretched = (book: Readonly<Record<string, Area>>): Record<string, Area> =>
  Object.fromEntries(Object.entries(book).map(([area, lines]) => [area, Object.fromEntries(Object.entries(lines).map(([key, phrase]) => [key, stretchedPhrase(phrase)]))]));
