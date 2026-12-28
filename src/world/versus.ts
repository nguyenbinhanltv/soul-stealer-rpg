import type { Hero, Family } from './build';
import type { Calling } from './callings';
import type { Peer } from './community';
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
};
export type RecordBook = {
  count: number;
  medals: number;
  /** `others` are the further opponents of a war. */
  last: { id: string; opponent: Peer; others?: Peer[]; at: number; summary: string }[];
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
};
export type ChallengeView = {
  from?: Peer;
  out?: string;
  flag?: boolean;
  ready?: number;
  /** Signed fighters who are here but not ready, and how many are not here at all. */
  waiting?: string[];
  away?: number;
  /** For the substitute of a war that is on: whether they stand ready and the seconds until the break. */
  sub?: { ready: boolean; left: number };
  peers: Peer[];
};
export function readyToFight(h: Hero, now: number) {
  const j = h.journey;
  return !!(
    h.linked &&
    j?.active &&
    j.features.includes('pvp') &&
    j.record &&
    (j.friends?.restricted ?? 0) <= now &&
    j.record.protection <= now &&
    !j.wallet?.deal
  );
}
export function battleReceipt(h: Hero, id: string, b: Match, now: number) {
  const book = h.journey?.record;
  if (!book) return '';
  const i = b.members.findIndex((m) => m.id === id),
    sub = b.subs?.find((m) => m.id === id);
  const side = sub ? sub.side : b.war ? Math.floor(i / 2) : i;
  const met = b.war
    ? [...b.members.slice(side ? 0 : 2, side ? 2 : 4), ...(b.subs ?? []).filter((m) => m.side !== side)]
    : [b.members[1 - i]];
  const [opponent, ...others] = met.map(({ id, name }) => ({ id, name }));
  const won = b.winner === side,
    quit = b.forfeited === id || !!b.lost?.includes(id);
  const summary =
    (b.war ? 'Giữ đèn' : 'Tranh đèn') +
    ' · ' +
    (quit ? 'Rút lui' : b.winner === null ? 'Hòa' : won ? 'Thắng' : 'Thua') +
    ' · ' +
    b.score[0] +
    ' – ' +
    b.score[1];
  book.protection = now + 15000;
  book.last.unshift({ id: b.id, opponent, ...(others.length && { others }), at: now, summary });
  book.last.length = Math.min(12, book.last.length);
  book.pairs = book.pairs.filter((p) => p.at > now - 86400000);
  if (b.war) delete book.banner;
  if (b.war ? quit : b.forfeited) return summary;
  book.count++;
  // One medal a day for each opponent. A war needs a new face among its two, and a lamp that somebody held.
  const fresh = met.filter((m) => !book.pairs.some((p) => p.id === m.id));
  if (!fresh.length || (b.war && !(b.score[0] + b.score[1]))) return summary;
  book.pairs.push(...fresh.map((m) => ({ id: m.id, at: now })));
  book.medals++;
  return summary + ' · +1 huy hiệu';
}
