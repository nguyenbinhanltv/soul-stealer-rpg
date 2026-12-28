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
import type { Language } from './language';
import { type Area, type Filling, type Names, tell, type Value } from './phrase';

type English = typeof english;
/** `area.line` */
export type Key = { [A in keyof English]: `${A}.${keyof English[A] & (string | number)}` }[keyof English];
/** Lines may be numbers, such as the choices of a volume, but a key is always text. */
type Lines<A extends keyof English> = { [L in keyof English[A] as `${L & (string | number)}`]: English[A][L] };
type PhraseOf<K extends Key> = K extends `${infer A extends keyof English}.${infer L}` ? (L extends keyof Lines<A> ? Lines<A>[L] : never) : never;
type Needs<K extends Key> = [Names<PhraseOf<K>>] extends [never] ? [] : [filling: Filling<Names<PhraseOf<K>>>];
/** Says a line of the dictionary in one language. */
export type Say = <K extends Key>(key: K, ...filling: Needs<K>) => string;

type Book = Readonly<Record<string, Area>>;
const FILES: Record<Language, () => Promise<{ default: Book }>> = { vi: () => import('./vi'), en: () => import('./en') };
const books: Partial<Record<Language, Book>> = {};
const fetching: Partial<Record<Language, Promise<void>>> = {};

async function fetchBook(language: Language): Promise<void> {
  const { default: book } = await FILES[language]();
  books[language] = import.meta.env.DEV && flags.pseudo ? (await import('./pseudo')).stretched(book) : book;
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

export const languageOf = (mode: ModeId): Language => (flags.languages ? spoken : mode === 'tower' ? 'en' : 'vi');

/** Has the words of a mode at hand, for whoever is about to open it. */
export const ready = (mode: ModeId): Promise<void> => load(languageOf(mode));

/** The player wants this language. It holds once its dictionary is here, unless he has changed his mind by then. */
export async function speak(language: Language): Promise<void> {
  if (!flags.languages) return ready('tower');
  wanted = language;
  await load(language);
  if (wanted !== language) return;
  document.documentElement.lang = language;
  if (spoken === language) return;
  spoken = language;
  for (const listener of listeners) listener();
}

export const subscribe = (listener: () => void): (() => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

function speaker(language: Language): Say {
  return (key: string, ...[filling]: readonly Readonly<Record<string, Value>>[]) => {
    // After a release the other file may be gone. Words in the wrong language still beat none.
    const book = books[language] ?? Object.values(books)[0];
    const dot = key.indexOf('.');
    const phrase = book?.[key.slice(0, dot)][key.slice(dot + 1)];
    return phrase === undefined ? '' : tell(language, phrase, filling);
  };
}
/** One for each language, and always the same one, so that React sees a change only when there is one. */
export const speakers: Readonly<Record<Language, Say>> = { vi: speaker('vi'), en: speaker('en') };

let here: ModeId = 'tower';
/** Plain code cannot say which mode its text belongs to, so it goes by the one that is being played. */
export const enter = (mode: ModeId): void => {
  here = mode;
};
/** For plain code. Its line does not follow a later change of language: a component uses `useT`, which does. */
export const t = ((...said: Parameters<Say>) => speakers[languageOf(here)](...said)) as Say;
