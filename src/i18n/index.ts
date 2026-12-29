/**
 * The words of the game, in Vietnamese and in English. Each language is a file of its own that is fetched when it is
 * first needed, and a change of language takes hold on the page as it is.
 *
 * Until the switch `languages` opens, nobody has a choice: the tower speaks English and the rest Vietnamese, which is how
 * they came to be. That is why everything here asks which mode a text belongs to.
 */
import { flags } from '../flags';
import type { ModeId } from '../modes';
import type english from './en';
import englishCarried from './en/carried';
import { type Language, LANGUAGES } from './language';
import { type Area, type Filling, type Names, tell, type Value } from './phrase';
import vietnameseCarried from './vi/carried';

type English = typeof english & { carried: typeof englishCarried };
/** `area.line` */
export type Key = { [A in keyof English]: `${A}.${keyof English[A] & (string | number)}` }[keyof English];
/** Lines may be numbers, such as the choices of a volume, but a key is always text. Looked up one by one: to spell out the
 * keys of a whole area for each line is more than the compiler has patience for. */
type LineOf<Lines, L extends string> = L extends keyof Lines
  ? Lines[L]
  : L extends `${infer N extends number}`
    ? N extends keyof Lines
      ? Lines[N]
      : never
    : never;
type PhraseOf<K extends Key> = K extends `${infer A extends keyof English}.${infer L}` ? LineOf<English[A], L> : never;
type Needs<K extends Key> = [Names<PhraseOf<K>>] extends [never] ? [] : [filling: Filling<Names<PhraseOf<K>>>];
/** A line that says all by itself, for whoever keeps keys in a list. */
export type PlainKey = { [K in Key]: [Names<PhraseOf<K>>] extends [never] ? K : never }[Key];
/** Says a line of the dictionary in one language. */
export type Say = <K extends Key>(key: K, ...filling: Needs<K>) => string;

type Book = Readonly<Record<string, Area>>;
const FILES: Record<Language, () => Promise<{ default: Book }>> = { vi: () => import('./vi'), en: () => import('./en') };
/** What there is to say so far, which at first is only what the page carries with it. */
const books: Record<Language, Book> = { vi: { carried: vietnameseCarried }, en: { carried: englishCarried } };
const arrived = new Set<Language>();
const fetching: Partial<Record<Language, Promise<void>>> = {};

async function fetchBook(language: Language): Promise<void> {
  const { default: file } = await FILES[language]();
  const book = { ...books[language], ...file };
  books[language] = import.meta.env.DEV && flags.pseudo ? (await import('./pseudo')).stretched(book) : book;
  arrived.add(language);
  // What was drawn without these words is drawn again, and so is what has to make do with them.
  for (const each of LANGUAGES) if (each === language || !arrived.has(each)) speakers[each] = speaker(each);
  tellAll();
}

/** Fetches a dictionary, once. After a failure the next one who needs it tries again. */
export const load = (language: Language): Promise<void> =>
  (fetching[language] ??= fetchBook(language).catch((error: unknown) => {
    delete fetching[language];
    throw error;
  }));

let spoken: Language = 'en';
let wanted: Language = spoken;
const listeners = new Set<() => void>();
const tellAll = () => listeners.forEach((listener) => listener());

export const languageOf = (mode: ModeId): Language => (flags.languages ? spoken : mode === 'tower' ? 'en' : 'vi');

/** Has the words of a mode at hand, for whoever is about to open it. */
export const ready = (mode: ModeId): Promise<void> => load(languageOf(mode));

function turnTo(language: Language): void {
  document.documentElement.lang = language;
  if (spoken === language) return;
  spoken = language;
  tellAll();
}

/** The player wants this language. It holds once its dictionary is here, unless he has changed his mind by then. */
export async function speak(language: Language): Promise<void> {
  if (!flags.languages) return ready('tower');
  wanted = language;
  // As long as there is no other to go on in, it holds at once.
  if (arrived.size === 0) turnTo(language);
  await load(language);
  if (wanted === language) turnTo(language);
}

export const subscribe = (listener: () => void): (() => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

function speaker(language: Language): Say {
  // Should its dictionary not be there, words in the wrong language still beat none.
  const languages = [language, ...LANGUAGES.filter((other) => other !== language)];
  return (key: string, ...[filling]: readonly Readonly<Record<string, Value>>[]) => {
    const dot = key.indexOf('.');
    const [area, line] = [key.slice(0, dot), key.slice(dot + 1)];
    for (const said of languages) {
      const phrase = books[said][area]?.[line];
      if (phrase !== undefined) return tell(said, phrase, filling);
    }
    return '';
  };
}
/** One for each language, which stays the same as long as its words do, so that React sees a change only when there is one. */
export const speakers: Record<Language, Say> = { vi: speaker('vi'), en: speaker('en') };

let here: ModeId = 'tower';
/** Plain code cannot say which mode its text belongs to, so it goes by the one that is being played. */
export const enter = (mode: ModeId): void => {
  here = mode;
};
/** For plain code. Its line does not follow a later change of language: a component uses `useT`, which does. */
export const t = ((...said: Parameters<Say>) => speakers[languageOf(here)](...said)) as Say;
