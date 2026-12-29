/** What stands in the dictionaries, and how it becomes a sentence. */
import type { Language } from './language';

/** A line that depends on how many there are: `n` picks the form, by the rules of the language. */
export interface Counted {
  readonly one?: string;
  readonly other: string;
}
/** Braces name what is filled in: `Wave {wave}`. */
export type Phrase = string | Counted;
export type Area = Readonly<Record<string, Phrase>>;

type Braces<S extends string> = S extends `${string}{${infer Name}}${infer Rest}` ? Name | Braces<Rest> : never;
/** Everything a phrase has to be given. */
export type Names<P> = P extends string ? Braces<P> : P extends Counted ? 'n' | Braces<Extract<P[keyof P], string>> : never;

/** A number, a date and a stretch of days are written the way the language writes them. */
export type Value = string | number | Date | readonly [from: Date, to: Date];
export type Filling<Name extends string> = { readonly [N in Name]: N extends 'n' ? number : Value };

type Alike<A extends string, B extends string> = [A] extends [B] ? ([B] extends [A] ? true : false) : false;
type Same<Mine, Theirs> = {
  readonly [K in keyof Theirs]: K extends keyof Mine ? (Alike<Names<Mine[K]>, Names<Theirs[K]>> extends true ? Mine[K] : { 'has to name': Names<Theirs[K]> }) : Phrase;
} & { readonly [K in Exclude<keyof Mine, keyof Theirs>]: never };

/** One area of the English dictionary, by which the other one is measured. */
export const area = <const A extends Area>(lines: A): A => lines;
/** The same area in another language. A line too few, a line too many or another set of names is an error of types. */
export const areaLike =
  <Theirs extends Area>() =>
  <const Mine extends Area>(lines: Mine & Same<Mine, Theirs>): Mine =>
    lines;

/** Some of its lines said otherwise, with the same names to fill in. */
export const linesLike =
  <Theirs extends Area>() =>
  <const Mine extends Area>(lines: Mine & Same<Mine, Pick<Theirs, keyof Mine & keyof Theirs>>): Mine =>
    lines;

const LOCALES: Record<Language, string> = { vi: 'vi-VN', en: 'en-GB' };

interface Forms {
  plural: Intl.PluralRules;
  number: Intl.NumberFormat;
  day: Intl.DateTimeFormat;
}
const made: Partial<Record<Language, Forms>> = {};
const formsOf = (language: Language): Forms =>
  (made[language] ??= {
    plural: new Intl.PluralRules(LOCALES[language]),
    number: new Intl.NumberFormat(LOCALES[language]),
    day: new Intl.DateTimeFormat(LOCALES[language], { day: 'numeric', month: 'long', year: 'numeric' }),
  });

/** 12,345 or 12.345, 21 December 2026 or 21 tháng 12, 2026, and 21 – 27 December 2026. `digits`: how many may stand behind the
 * decimal point, if not three. */
export function written(language: Language, value: Value, digits?: number): string {
  if (typeof value === 'string') return value;
  const { number, day } = formsOf(language);
  if (typeof value === 'number') return digits === undefined ? number.format(value) : value.toLocaleString(LOCALES[language], { maximumFractionDigits: digits });
  return value instanceof Date ? day.format(value) : day.formatRange(...value);
}
/** For whoever writes a day or an hour in a form of its own. */
export const localeOf = (language: Language): string => LOCALES[language];

export function tell(language: Language, phrase: Phrase, filling: Readonly<Record<string, Value>> = {}): string {
  const line = typeof phrase === 'string' ? phrase : ((formsOf(language).plural.select(filling.n as number) === 'one' && phrase.one) || phrase.other);
  return line.replace(/\{(\w+)\}/g, (_, name: string) => written(language, filling[name]));
}
