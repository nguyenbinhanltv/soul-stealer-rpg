import { presetCount, strength, type Hero, type Family, type Source } from './build';
import { heavy, numbersOf, type Numbers } from './bouts';
import { say, textOf, thing, type Saying } from './say';
import { callingOf, type Calling } from './callings';
import type { Peer } from './community';
import { picksClass } from './journey';
import type { Stroke } from './lords';
import { HZ } from './protocol';
import { perOpponent, type Standing, type Title, type Verdict } from './ranks';
import type { Point } from './shore';
export type Side = 0 | 1;
export type Banner = {
  id: string;
  at: number;
  guilds: [string, string];
  names: [string, string];
  squads: [string[], string[]];
  confirmed: boolean;
  /** One more for each side, who can only come in during the break. Missing in an appointment of an older release. */
  subs?: [string | null, string | null];
};
/** Everybody whose name stands on the list of a war, the four who begin first. */
export const signed = (w: Banner) => [...w.squads.flat(), ...(w.subs ?? []).filter((id) => !!id)] as string[];
/** Seconds of one half, of the break between both, and of the minute at the middle lamp. */
export const warTimes = { half: 300, rest: 30, extra: 60 };
/** A match of the arena in seconds: the count before it, a round, the pause before the next one, and how long the fallen of
 * a round lie there at the beginning of that pause. */
export const roundTimes = { count: 5, round: 90, rest: 8, falls: 1.5 };
/** Whoever wins two rounds has won, and there are three at most. A round that ends even is nobody's. */
export const rounds = { wins: 2, most: 3 };
/** How well a shadow plays. */
export const levels = ['new', 'used', 'good'] as const;
export type Level = (typeof levels)[number];
/** One round as it goes into the record: the share of health each has taken, and what both wore in it. */
export type Round = {
  winner: Side | null;
  score: [number, number];
  duration: number;
  sets: [number, number];
  blades: [Family, Family];
  might: [number, number];
};
export type Match = {
  id: string;
  war: boolean;
  guilds?: [string, string];
  members: Peer[];
  /** In the order of the members, to judge the balance later. Missing in older records, null for an older client. */
  blades?: Family[];
  /** Only in a match that somebody of another calling took part in. */
  callings?: Calling[];
  touch?: (boolean | null)[];
  score: [number, number];
  winner: Side | null;
  forfeited?: string;
  /** That one has not left, but done nothing in the whole of the first round. */
  idle?: true;
  /** Who came in during the break of a war. */
  subs?: (Peer & { side: Side; calling?: Calling })[];
  /** Who was gone before the break without coming back. */
  lost?: string[];
  duration: number;
  objectives: [number, number];
  /** Fought in the arena, where `might` is what both brought. */
  arena?: true;
  /** Those that were fought to their end. The score of the match is how many each has won. In an older record there was only
   * one, without this list, and the score is the share of health each has taken. */
  rounds?: Round[];
  /** Both asked for equal numbers. */
  even?: true;
  /** Both have found each other in the search for a match that counts for their place. */
  ranked?: true;
  /** The search has brought these two together. Missing in older records, and between two of whom one has invited the
   * other. */
  paired?: true;
  might?: [number, number];
};
export type RecordBook = {
  count: number;
  medals: number;
  /** `others` are the further opponents of a war. */
  last: {
    id: string;
    opponent: Peer;
    others?: Peer[];
    at: number;
    summary: string;
    said?: Saying;
    /** As whom both have fought, the own class first. Only where that is chosen for each match. */
    callings?: [Calling, Calling];
    /** What a match for the place has changed, or why it has not. */
    ranked?: Verdict;
    /** That place is one on the ladder of equal numbers. */
    even?: true;
  }[];
  pairs: { id: string; at: number }[];
  protection: number;
  banner?: Banner;
};
export const newRecord = (): RecordBook => ({ count: 0, medals: 0, last: [], pairs: [], protection: 0 });
export { ringCenter, ringRadius } from './shore';
export type DuelView = {
  blade: Family;
  id: string;
  war: boolean;
  opponents: string[];
  score: [number, number];
  side: Side;
  count: number;
  left: number;
  protection: number;
  lights: (Point & { owner: Side | null })[];
  respawn: number;
  /** During the break of a war `count` runs until the second half. `bench` is who stands ready to take a place on the
   * own side, `gone` who of it will not come back. */
  rest?: { bench?: string; gone?: string };
  /** In a room of the arena, where the score is the share of health taken in this round. Before the second and the third one
   * `count` runs over the whole pause. */
  arena?: true;
  /** The number of the round, or of the next one during the pause before it. */
  round?: number;
  wins?: [number, number];
  /** Where both have all their skills: every blow of the other side that can be seen coming. Then nothing else tells of them. */
  strokes?: Stroke[];
};
/** Somebody in the arena as others see them before they fight: how strong, and what makes it up. */
export type Rival = Peer & { calling: Calling; might: number; parts: [Source, number][]; title?: Title };
/** One side of a match. `numbers` are what the match itself goes by. */
export type Corner = Rival & {
  numbers: { health: number; blow: number; heavy: number; recovery: number };
  /** With all four skills, which goes by another table, and so does a Q that keeps his feet where they are. */
  arts?: true;
  still?: true;
};
/** `shade`: the second side is played by the server. It is a shadow with the gear of a real fighter, and has a name only if
 * that one lends it, or with `machine` nobody's: as strong as the first side, and this good. */
export type Pairing = { id: string; even?: true; ranked?: true; shade?: true; machine?: Level; sides: [Corner, Corner] };
/** How a match ended, for the two who fought it. */
export type Outcome = Pairing &
  Pick<Match, 'score' | 'winner' | 'forfeited' | 'idle'> & {
    rounds: Round[];
    /** With which blades both came, also if no round was fought to its end. */
    blades: [Family, Family];
    /** Somebody who came for this match only is taken back to where they were. */
    home?: true;
  };
/** What stands around the fights of the arena. The server sends it when it has changed. All times are ticks of the frames. */
export type ArenaView = {
  /** Who is free to be asked. */
  peers: Rival[];
  from?: Rival & { even?: true };
  out?: { name: string; even?: true };
  rooms: { on: number; limit: number };
  /** The own search for an opponent. */
  search?: Search;
  /** How many others are looking for one as well. */
  others?: number;
  /** The same for each kind of match, where there are any. Whoever takes two kinds is counted in both. */
  waiting?: Partial<Record<Kind, number>>;
  /** `set` is the own one in this round, or in the next one as chosen so far. */
  match?: Pairing & { rounds: Round[]; set: number };
  /** The last match, until the next one begins. */
  last?: Outcome;
  /** Where somebody stands who may play for a place. Missing until the server has looked it up. */
  standing?: Standing;
  /** The same on the ladder of equal numbers. */
  fair?: Standing;
};
/** What somebody can look for, by the word of the order: at one's own strength or with equal numbers, and either of them for
 * nothing or for a place. */
export type Kind = 'open' | 'even' | 'ranked' | 'fair';
export const kindOf = ({ even, ranked }: { even?: boolean; ranked?: boolean }): Kind =>
  even ? (ranked ? 'fair' : 'even') : ranked ? 'ranked' : 'open';
export type Search = {
  since: number;
  /** Both with the plain numbers of their calling. Then it does not matter how strong anybody is. */
  even?: true;
  /** As whom, where that is chosen for each match. */
  calling?: Calling;
  /** For a place, and so only among those who want that too. */
  ranked?: true;
  /** Would also take a match for a place on the other ladder. */
  both?: true;
  /** What the search goes by: that of the strongest of the own sets, because sets can be changed between two rounds. */
  might: number;
  /** By how many hundredths the stronger of two may be ahead. */
  reach: number;
  /** Nobody is that near, but these two could agree. `apart` is the difference in hundredths, and `yes` whose word is given. */
  wide?: Rival & { until: number; yes?: true };
  /** Whose shadow would fight meanwhile. */
  shade?: Pick<Rival, 'name' | 'calling' | 'might'>;
};
/** How the search widens, in hundredths and seconds. After so many of them without anybody a machine takes the place of the
 * stranger, and whoever looks for a match for the place is offered a shadow. */
export const searching = { near: 5, far: 10, widens: 20, machine: 30, shade: 60 };
/** By how many hundredths the stronger is ahead, in whole ones and never less than it is. */
export const apart = (a: number, b: number) => Math.ceil((100 * Math.abs(a - b)) / Math.min(a, b) - 1e-9);
/** Everybody from the first number to the second is within that many hundredths of this strength, and nobody else. */
export const span = (might: number, reach: number): [number, number] => [
  Math.ceil((100 * might) / (100 + reach) - 1e-9),
  Math.floor((might * (100 + reach)) / 100 + 1e-9),
];
/** The same fighter with another of their sets. */
export const wearing = (h: Hero, set: number): Hero => (set === h.active ? h : { ...h, active: set });
/** The strength of the strongest set. */
export const best = (h: Hero) =>
  Math.max(...h.presets.slice(0, presetCount(h)).map((_, set) => strength(wearing(h, set)).total));
export function rival(id: string, h: Hero): Rival {
  const { total, parts } = strength(h);
  return {
    id,
    name: h.name,
    calling: callingOf(h),
    might: total,
    parts: parts.filter((p) => p.worth).map((p) => [p.source, p.worth]),
  };
}
export function corner(id: string, h: Hero, blade: Family, even: boolean): Corner {
  return { ...rival(id, h), numbers: weighed(numbersOf(h, even), blade) };
}
/** A blow is told in tenths, and in hundredths where both have all their skills: what a new fighter strikes with there is no
 * whole number of tenths. */
export const weighed = (n: Numbers, blade: Family): Corner['numbers'] => {
  const parts = n.art ? 100 : 10,
    told = (x: number) => Math.round(x * parts) / parts;
  return { ...{ health: n.health, recovery: n.recovery }, ...{ blow: told(n.power), heavy: told(heavy(n, blade)) } };
};
export type ChallengeView = {
  /** Whoever agrees here fights in a room of the arena, where `might` counts unless both want it `even`. */
  arena?: true;
  from?: Peer & { might?: number; even?: true };
  out?: string;
  flag?: boolean;
  ready?: number;
  /** Signed fighters who are here but not ready, and how many are not here at all. */
  waiting?: string[];
  away?: number;
  /** For the substitute of a war that is on: whether they stand ready and the seconds until the break. */
  sub?: { ready: boolean; left: number };
  peers: (Peer & { might?: number; flag?: 'own' | 'even' })[];
};
/** A guild mate or somebody of the own party who is here, wherever that is. `busy`: in a match, or not free to have one. */
export type Friend = Rival & { arena?: true; party?: true; busy?: true };
/** Whom somebody can ask for a match from afar, and the one invitation in either direction. */
export type FriendsView = {
  friends: Friend[];
  from?: Rival & { even?: true };
  out?: { name: string; even?: true };
};
/** `where` is the feature that lets them in: the ring and the wars have one, the arena its own. */
export const readyToFight = (h: Hero, now: number, where: 'pvp' | 'arena' = 'pvp') =>
  mayFight(h, now, where) && h.journey!.record!.protection <= now;
/** The same for somebody who still rests from the last match, who can look for the next one already. */
export function mayFight(h: Hero, now: number, where: 'pvp' | 'arena') {
  const j = h.journey;
  return !!(
    h.linked &&
    j?.active &&
    j.features.includes(where) &&
    j.record &&
    (j.friends?.restricted ?? 0) <= now &&
    !j.wallet?.deal
  );
}
/** Ticks for which enemies cannot touch somebody who comes back from a match. */
export const truce = 10 * HZ;
/** The words of a match that was for the place. */
function judged({ why, from, to }: Verdict): Saying {
  if (!why) return say('receipts.rated', { from, to });
  if (why === 'often') return say('receipts.unratedOften', { most: perOpponent });
  return say(why === 'same' ? 'receipts.unratedSame' : why === 'unlinked' ? 'receipts.unratedUnlinked' : 'receipts.unratedClosed');
}
const arenaThings = { open: 'arena', even: 'evenArena', ranked: 'rankedArena', fair: 'fairArena' } as const satisfies Record<Kind, string>;
/** `verdict` is what the match has done to the place of this one, if it was fought for that. */
export function battleReceipt(h: Hero, id: string, b: Match, now: number, verdict?: Verdict): Saying[] {
  const book = h.journey?.record;
  if (!book) return [];
  const i = b.members.findIndex((m) => m.id === id),
    sub = b.subs?.find((m) => m.id === id);
  const side = sub ? sub.side : b.war ? Math.floor(i / 2) : i;
  const met = b.war
    ? [...b.members.slice(side ? 0 : 2, side ? 2 : 4), ...(b.subs ?? []).filter((m) => m.side !== side)]
    : [b.members[1 - i]];
  const [opponent, ...others] = met.map(({ id, name }) => ({ id, name }));
  const won = b.winner === side,
    quit = b.forfeited === id || !!b.lost?.includes(id);
  const contest = thing(b.war ? 'war' : !b.arena ? 'duel' : arenaThings[kindOf({ even: b.even, ranked: !!verdict })]),
    outcome = thing(quit ? 'withdrew' : b.winner === null ? 'drawn' : won ? 'won' : 'lost'),
    [mine, theirs] = [b.score[side], b.score[1 - side]];
  // In the arena what is one's own comes first: the rounds, or in a match that had only one the share that was taken. How
  // many rounds there were says nothing once somebody has given up.
  const said = !b.arena
    ? say('receipts.match', { contest, outcome, mine: b.score[0], theirs: b.score[1] })
    : !b.rounds
      ? say('receipts.matchShare', { contest, outcome, mine, theirs })
      : b.forfeited
        ? say(quit ? 'receipts.matchGivenUp' : 'receipts.matchLeft', { contest, outcome })
        : say('receipts.match', { contest, outcome, mine, theirs });
  book.protection = now + 15000;
  book.last.unshift({
    ...{ id: b.id, opponent, ...(others.length && { others }), at: now, summary: textOf(said), said },
    ...(b.even && picksClass(h) && { callings: [side, 1 - side].map((at) => b.callings?.[at] ?? 'sword') as [Calling, Calling] }),
    ...(verdict && { ranked: verdict, ...(b.even && { even: true as const }) }),
  });
  book.last.length = Math.min(12, book.last.length);
  book.pairs = book.pairs.filter((p) => p.at > now - 86400000);
  if (b.war) delete book.banner;
  const all = verdict ? [said, judged(verdict)] : [said];
  if (b.war ? quit : b.forfeited) return all;
  book.count++;
  // One medal a day for each opponent. A war needs a new face among its two, and a lamp that somebody held.
  const fresh = met.filter((m) => !book.pairs.some((p) => p.id === m.id));
  if (!fresh.length || (b.war && !(b.score[0] + b.score[1]))) return all;
  book.pairs.push(...fresh.map((m) => ({ id: m.id, at: now })));
  book.medals++;
  return [...all, say('receipts.medal')];
}
