import { strength, type Hero, type Family, type Source } from './build';
import { heavy, numbersOf } from './bouts';
import { say, textOf, thing, type Saying } from './say';
import { callingOf, type Calling } from './callings';
import type { Peer } from './community';
import { HZ } from './protocol';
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
  /** Who came in during the break of a war. */
  subs?: (Peer & { side: Side; calling?: Calling })[];
  /** Who was gone before the break without coming back. */
  lost?: string[];
  duration: number;
  objectives: [number, number];
  /** Fought in the arena: the score is the share of health each has taken, and `might` is what both brought. */
  arena?: true;
  /** Both asked for equal numbers. */
  even?: true;
  might?: [number, number];
};
export type RecordBook = {
  count: number;
  medals: number;
  /** `others` are the further opponents of a war. */
  last: { id: string; opponent: Peer; others?: Peer[]; at: number; summary: string; said?: Saying }[];
  pairs: { id: string; at: number }[];
  protection: number;
  banner?: Banner;
};
export const newRecord = (): RecordBook => ({ count: 0, medals: 0, last: [], pairs: [], protection: 0 });
export const ringRadius = 12;
export const ringCenter = { x: -71, z: 43 };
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
  /** In a room of the arena, where the score is the share of health taken. */
  arena?: true;
};
/** Somebody in the arena as others see them before they fight: how strong, and what makes it up. */
export type Rival = Peer & { calling: Calling; might: number; parts: [Source, number][] };
/** One side of a match. `numbers` are what the match itself goes by. */
export type Corner = Rival & { numbers: { health: number; blow: number; heavy: number; recovery: number } };
export type Pairing = { id: string; even?: true; sides: [Corner, Corner] };
/** What stands around the fights of the arena. The server sends it when it has changed. */
export type ArenaView = {
  /** Who is free to be asked. `flag`: theirs is up. */
  peers: (Rival & { flag?: 'own' | 'even' })[];
  from?: Rival & { even?: true };
  out?: { name: string; even?: true };
  /** The own flag is up for the next one of the same kind, `even` with equal numbers. */
  flag?: 'own' | 'even';
  rooms: { on: number; limit: number };
  match?: Pairing;
};
const tenth = (n: number) => Math.round(n * 10) / 10;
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
  const n = numbersOf(h, even);
  return {
    ...rival(id, h),
    numbers: { health: n.health, blow: tenth(n.power), heavy: tenth(heavy(n, blade)), recovery: n.recovery },
  };
}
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
/** `where` is the feature that lets them in: the ring and the wars have one, the arena its own. */
export function readyToFight(h: Hero, now: number, where: 'pvp' | 'arena' = 'pvp') {
  const j = h.journey;
  return !!(
    h.linked &&
    j?.active &&
    j.features.includes(where) &&
    j.record &&
    (j.friends?.restricted ?? 0) <= now &&
    j.record.protection <= now &&
    !j.wallet?.deal
  );
}
/** Ticks for which enemies cannot touch somebody who comes back from a match. */
export const truce = 10 * HZ;
export function battleReceipt(h: Hero, id: string, b: Match, now: number): Saying[] {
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
  const contest = thing(b.war ? 'war' : !b.arena ? 'duel' : b.even ? 'evenArena' : 'arena'),
    outcome = thing(quit ? 'withdrew' : b.winner === null ? 'drawn' : won ? 'won' : 'lost');
  // A share means nothing without knowing whose it is, so in the arena what one has taken oneself comes first.
  const said = b.arena
    ? say('receipts.matchShare', { contest, outcome, mine: b.score[side], theirs: b.score[1 - side] })
    : say('receipts.match', { contest, outcome, mine: b.score[0], theirs: b.score[1] });
  book.protection = now + 15000;
  book.last.unshift({ id: b.id, opponent, ...(others.length && { others }), at: now, summary: textOf(said), said });
  book.last.length = Math.min(12, book.last.length);
  book.pairs = book.pairs.filter((p) => p.at > now - 86400000);
  if (b.war) delete book.banner;
  if (b.war ? quit : b.forfeited) return [said];
  book.count++;
  // One medal a day for each opponent. A war needs a new face among its two, and a lamp that somebody held.
  const fresh = met.filter((m) => !book.pairs.some((p) => p.id === m.id));
  if (!fresh.length || (b.war && !(b.score[0] + b.score[1]))) return [said];
  book.pairs.push(...fresh.map((m) => ({ id: m.id, at: now })));
  book.medals++;
  return [said, say('receipts.medal')];
}
