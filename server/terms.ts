/**
 * The seasons of the Tower and of the arena. There is one calendar for both: the open world keeps it (server/world/terms.ts),
 * the board server asks for it once a minute (almanac.ts), and the pages read it off either. All three import this file, so
 * it depends on none of them. In the code a season is a term, because a season is spring or winter there.
 *
 * What counts for which term follows from the clock of the server that takes it in, and from nothing else: nothing has to
 * be done at the moment a term begins or ends. The rules are written down in docs/mmorpg/seasons.md.
 */
export interface Term {
  /** The first is 1. */
  number: number;
  /** Milliseconds. It runs from the first of them up to the other, which is not part of it. */
  begins: number;
  ends: number;
  /** What it is called, if it is more than a number. */
  name?: TermName;
}
export type TermName = { readonly vi: string; readonly en: string };

/** Everything a page has to know of it, by the clock of the server that says it. */
export interface Calendar {
  now: number;
  /** All that there have been, the one that runs, and those to come as far as they are known. The first is the oldest. */
  terms: Term[];
  /** The board cannot ask the open world, and this is what it heard last, at this time. A page that can ask neither says the same. */
  unheard?: number;
  /** Set by the page that has fetched it (`heardNow`), so that it can also be looked at later. */
  heard?: number;
}
/** How long somebody goes without a word from the open world before saying so. */
export const UNHEARD_AFTER = 5 * 60_000;
/** Notes on a calendar that has just come in when that was, by the clock of this device. */
export function heardNow(calendar?: Calendar): void {
  if (calendar) calendar.heard = Date.now();
}
/** What time it is where the calendar comes from. */
export const timeOf = ({ now, heard = Date.now() }: Calendar): number => now + Date.now() - heard;

export const termAt = (terms: readonly Term[], at: number): Term | undefined => terms.findLast(({ begins, ends }) => begins <= at && at < ends);
/** The one that begins next. */
export const termAfter = (terms: readonly Term[], at: number): Term | undefined => terms.find(({ begins }) => begins > at);
/** The one that runs, or else the last one that did. */
export const latestAt = (terms: readonly Term[], at: number): Term | undefined => terms.findLast(({ begins }) => begins <= at);

const MOST_TERMS = 500;
const isName = (value: unknown): value is TermName => {
  const { vi, en } = (value ?? {}) as Record<string, unknown>;
  return [vi, en].every((text) => typeof text === 'string' && text.length > 0 && text.length <= 60);
};
const isTerm = (value: unknown): value is Term => {
  const { number, begins, ends, name } = (value ?? {}) as Record<string, unknown>;
  return [number, begins, ends].every((n) => Number.isSafeInteger(n) && (n as number) > 0) && (ends as number) > (begins as number) && (name === undefined || isName(name));
};
/** The terms of an answer of another server, the first one first, or null if that is no calendar. */
export function readTerms(value: unknown): Term[] | null {
  const terms = (value as { terms?: unknown } | null)?.terms;
  if (!Array.isArray(terms) || terms.length > MOST_TERMS || !terms.every(isTerm)) return null;
  const sorted = terms.map(({ number, begins, ends, name }): Term => ({ number, begins, ends, ...(name && { name: { vi: name.vi, en: name.en } }) })).sort((a, b) => a.begins - b.begins);
  return sorted.some((term, i) => i > 0 && (term.begins < sorted[i - 1].ends || term.number <= sorted[i - 1].number)) ? null : sorted;
}
