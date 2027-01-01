/** Playing for a place in the arena: who may, what a match is worth, and what the places are called. Every number of it is
 * in here and nowhere else, and all of them are proposals until it is opened (docs/mmorpg/ranked.md). The lobby shows
 * places too, so nothing here may need the rules or their sentences. */
import type { Calling } from './callings';
import type { Calendar, TermName } from '../../server/terms';
import type { Match, Side } from './versus';

/** How much cultivation somebody needs: the end of the first realm. */
export const cultivation = 480;
/** Where everybody begins and how low they can fall, and what a match can move at most between two who have settled. */
export const rating = { first: 1000, lowest: 100, most: 32 };
/** The first matches count more, so that nobody is far from their place for long. */
export const early = { matches: 5, counts: 2 };
/** A match with equal numbers against somebody who is still in those first ones counts for this share. Nothing has to be earned
 * before the first of them, so fresh accounts to win against would cost nobody anything. */
export const unproven = 0.5;
/** What the same two can play for in a day, under whatever name. */
export const perOpponent = 3;
/** Minutes without a match for a place after leaving one, by how often that has happened within a day. */
export const locks = [2, 10, 60] as const;
/** A match of the last day counts for both limits above. In hours. */
export const remembered = 24;
/** Days that a term is planned for. The one that runs stands in the database with its beginning and its end. */
export const termDays = 56;
/** Ash for a match, under the one limit for the day that the Tower shares. */
export const ashFor = { won: 20, drawn: 15, lost: 10 } as const;
/** How many lines of a board come at once. */
export const boardPage = 25;

/** The arena has two rankings that never mix: with the strength that somebody has earned, and with equal numbers
 * (docs/mmorpg/vo-dai-hai-luong.md). */
export const ladders = ['own', 'even'] as const;
export type Ladder = (typeof ladders)[number];
/** The feature that opens each. */
export const ladderFlag = { own: 'ranked', even: 'ranked_even' } as const satisfies Record<Ladder, string>;
export const ladderOf = ({ even }: { even?: boolean }): Ladder => (even ? 'even' : 'own');

/** The general board, and one for each calling. */
export const boards = ['all', 'sword', 'fist', 'seal'] as const satisfies readonly ('all' | Calling)[];
export type BoardId = (typeof boards)[number];

/** From which rating on a title is held, the lowest first. The words are in `ranked` of the dictionaries. Those of somebody's
 * own strength are water on its way up. */
export const titles = [
  { id: 'rain', from: 0 },
  { id: 'brook', from: 1000 },
  { id: 'river', from: 1100 },
  { id: 'falls', from: 1200 },
  { id: 'sea', from: 1350 },
  { id: 'clouds', from: 1500 },
] as const;
/** Those of equal numbers are stone, and ask for the same. */
export const stones = [
  { id: 'pebble', from: 0 },
  { id: 'step', from: 1000 },
  { id: 'boulder', from: 1100 },
  { id: 'cliff', from: 1200 },
  { id: 'range', from: 1350 },
  { id: 'peak', from: 1500 },
] as const;
export type Title = (typeof titles | typeof stones)[number]['id'];
export const titlesOf: Record<Ladder, readonly { id: Title; from: number }[]> = { own: titles, even: stones };
export const titleAt = (points: number, of: Ladder = 'own'): Title => (titlesOf[of].findLast((t) => points >= t.from) ?? titlesOf[of][0]).id;
/** The next title and how far it is. Nothing for whoever holds the last one. */
export function ahead(points: number, of: Ladder = 'own') {
  const next = titlesOf[of].find((t) => t.from > points);
  return next && { id: next.id, points: next.from - points };
}

/** How often the stronger of two wins who play equally well, by how many hundredths he is stronger. The first four were
 * measured with the numbers of the arena, the last one with older ones (classes.md, "Cân bằng trong Võ Đài", and
 * plan-tong.md, 2.2). Further away nobody has measured, so there it stays as it is. */
export const stronger = [
  [0, 0.5],
  [5, 0.57],
  [10, 0.59],
  [20, 0.73],
  [42, 0.86],
] as const;
const inPoints = (share: number) => 400 * Math.log10(share / (1 - share));
/** By how many points somebody seems better than they are because they are stronger. Below zero for the weaker one. */
export function headStart(gap: number): number {
  if (gap < 0) return -headStart(-gap);
  const at = stronger.findIndex(([to]) => gap <= to);
  if (at < 0) return inPoints(stronger[stronger.length - 1][1]);
  if (!at) return 0;
  const [[from, low], [to, high]] = [stronger[at - 1], stronger[at]];
  return inPoints(low) + ((gap - from) / (to - from)) * (inPoints(high) - inPoints(low));
}
/** By how many hundredths the first is stronger than the second. The weaker one is always the measure, as in the search. */
export const gapOf = (mine: number, theirs: number) => (100 * (mine - theirs)) / Math.min(mine, theirs);

export type Contest = {
  mine: number;
  theirs: number;
  /** In hundredths, as from `gapOf`. */
  gap: number;
  /** 1 for a win, 0.5 for a draw, 0 for a loss. */
  score: 0 | 0.5 | 1;
  /** How many matches of this side have counted before. */
  played: number;
  /** The share that the match counts for, if it is not all of it. */
  share?: number;
};
/** What is to be expected of the first side, between 0 and 1. */
export const expected = ({ mine, theirs, gap }: Pick<Contest, 'mine' | 'theirs' | 'gap'>) =>
  1 / (1 + 10 ** ((theirs - mine - headStart(gap)) / 400));
/** The points of the first side after a match. A match with a winner always moves both by one point at least. */
export function after(c: Contest): number {
  const weight = rating.most * (c.played < early.matches ? early.counts : 1) * (c.share ?? 1),
    raw = Math.round(weight * (c.score - expected(c))),
    moved = c.score === 1 ? Math.max(1, raw) : c.score === 0 ? Math.min(-1, raw) : raw;
  return Math.max(rating.lowest, c.mine + moved);
}

/** What both brought into a match, over the rounds that were fought to their end. Sets can change in between, and the one
 * that was shown first says nothing about the others. */
export function mightIn({ rounds, might }: Pick<Match, 'rounds' | 'might'>): [number, number] {
  if (!rounds?.length) return might ?? [1, 1];
  const mean = (side: Side) => rounds.reduce((sum, r) => sum + r.might[side], 0) / rounds.length;
  return [mean(0), mean(1)];
}
export const scoreOf = ({ winner }: Pick<Match, 'winner'>, side: Side) => (winner === null ? 0.5 : winner === side ? 1 : 0);
/** The ash that a match is worth to one side before the limit of the day. Whoever leaves gets none, and nobody does for a
 * match in which not even one round was fought to its end, or two could hand it to each other in seconds. */
export function worthOf(m: Pick<Match, 'winner' | 'rounds' | 'forfeited' | 'members'>, side: Side): number {
  if (!m.rounds?.length || m.forfeited === m.members[side].id) return 0;
  return { 1: ashFor.won, 0.5: ashFor.drawn, 0: ashFor.lost }[scoreOf(m, side)];
}

/** Until when nobody finds a match for a place after having left `times` of them, the last one at `last`. */
export const lockedUntil = (times: number, last: number) =>
  times > 0 ? last + locks[Math.min(times, locks.length) - 1] * 60_000 : 0;

/** Why a match has not changed anything. Both read it on their own page. */
export type Why =
  /** These two have played for all that they can in a day. */
  | 'often'
  /** Both have played in one browser, or under one account. */
  | 'same'
  /** One of the two has no account any more. */
  | 'unlinked'
  /** No term runs. */
  | 'closed';
/** What a match has changed for one of the two. It is kept with the match in the own record. */
export type Verdict = {
  why?: Why;
  /** The points on the general board, before and after. */
  from: number;
  to: number;
  /** The same on the board of the calling that was played. */
  own?: { calling: Calling; from: number; to: number };
  ash?: number;
  /** Why there is none: the day is full, no round was fought to its end, or this one has left. */
  bare?: 'full' | 'short' | 'left';
  /** One of the matches that count double. */
  early?: true;
};
export type Place = { rating: number; played: number };
/** Where somebody stands, as the server tells them. */
export type Standing = Place & {
  /** 0 before the first term: a trial, whose points are wiped when that begins. Null between two terms. */
  term: number | null;
  ends?: number;
  /** What the term is called, if it is more than a number. */
  called?: TermName;
  /** On the boards of the callings, for those that somebody has played for a place with. */
  own?: Partial<Record<Calling, Place>>;
  /** Nobody finds a match for a place until then, because they have left some. */
  until?: number;
  /** How many minutes the next one that is left would cost. */
  costs: number;
  /** The points at the end of the last term, for whoever had a title then. */
  former?: number;
};
/** Where somebody stands on each of the ladders that are open to them. */
export type Standings = Partial<Record<Ladder, Standing>>;
/** Whether matches count at this moment. A page or the arena can still hold what was true before the end. */
export const running = ({ term, ends }: Pick<Standing, 'term' | 'ends'>, now: number) => term !== null && !(ends && ends <= now);
/** Nobody has a title before it is known what they can do. */
export const placed = ({ played }: Pick<Place, 'played'>) => played >= early.matches;
/** What somebody is called on a ladder: the title of now, or the one that was brought from the last term. */
export function honour(s?: Pick<Standing, 'rating' | 'played' | 'former'>, of: Ladder = 'own'): Title | undefined {
  if (!s) return;
  if (placed(s)) return titleAt(s.rating, of);
  return s.former === undefined ? undefined : titleAt(s.former, of);
}
const stepOf = (title?: Title) => (title ? ladders.map((of) => titlesOf[of].findIndex(({ id }) => id === title)).find((i) => i >= 0)! : -1);
/** On which ladder the title is that stands beside the name and around the portrait, where there is room for one: the ladder that
 * its owner has picked, or else the one where theirs is higher, and of two that are as high that of their own strength. */
export function foremostOf(places: Standings, picked?: Ladder): Ladder | undefined {
  const [mine, fair] = ladders.map((of) => stepOf(honour(places[of], of)));
  if (Math.min(mine, fair) >= 0 && picked) return picked;
  return Math.max(mine, fair) < 0 ? undefined : fair > mine ? 'even' : 'own';
}
export function foremost(places: Standings, picked?: Ladder): Title | undefined {
  const of = foremostOf(places, picked);
  return of && honour(places[of], of);
}
/** What stands there in a match: the title of its ladder, as long as there is that ladder. */
export const titleIn = (places: Standings = {}, even?: boolean) => {
  const of = ladderOf({ even });
  return places[of] ? honour(places[of], of) : foremost(places);
};
/** One line of a board. Others are only a name. The title is that of the general board, whichever this is. */
export type BoardLine = Place & { place: number; name: string; calling: Calling; title?: Title; won: number; drawn: number; you?: true };
export type RankBoard = {
  board: BoardId;
  /** Which term the points belong to, also when it has ended. */
  term: number;
  ends?: number;
  /** When the seasons are, where they are shown. Then the board of each that has begun can be asked for. */
  calendar?: Calendar;
  total: number;
  rows: BoardLine[];
  you?: BoardLine;
};
