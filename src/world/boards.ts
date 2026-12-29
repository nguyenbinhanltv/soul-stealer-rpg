import { expeditions, type Dungeon } from './runs';

/** So many places are shown. Whoever stands further down sees their own line below them. */
export const shown = 50;
/** A party of the open world. */
export const partyOf = [1, 2, 3, 4] as const;

/** The time of a dungeon depends on who is behind its doors: how hard it was and how many came in. */
export type Race = { kind: Dungeon; hard: boolean; people: number };
export type Look = 'realm' | Race;
/** How the page asks for one of them. */
export const nameOf = (look: Look) => (look === 'realm' ? look : [look.kind, look.hard ? 'hard' : 'story', look.people].join('-'));
export function lookOf(name: string): Look | undefined {
  if (name === 'realm') return name;
  const [, kind, mode, people] = /^([a-z]+)-(story|hard)-([1-4])$/.exec(name) ?? [];
  if (kind && Object.hasOwn(expeditions, kind)) return { kind: kind as Dungeon, hard: mode === 'hard', people: +people };
}

type Line = { place: number; you?: true };
export type RealmLine = Line & { name: string; xp: number; /** How many doors between the realms are behind them. */ passed: number };
/** `names` leaves out whoever is gone or blocked, and `people` is how many came in. */
export type TimeLine = Line & { names: string[]; people: number; ticks: number };
/** `own` is the line of whoever reads it, where that is not among the first. */
export type BoardView = { of: 'realm'; total: number; rows: RealmLine[]; own?: RealmLine } | { of: Race; rows: TimeLine[]; own?: TimeLine };
