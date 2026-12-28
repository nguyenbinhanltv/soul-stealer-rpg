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
  duration: number;
  objectives: [number, number];
};
export type RecordBook = {
  count: number;
  medals: number;
  last: { id: string; opponent: Peer; at: number; summary: string }[];
  pairs: { id: string; at: number }[];
  protection: number;
  banner?: Banner;
};
export const newRecord = (): RecordBook => ({
  count: 0,
  medals: 0,
  last: [],
  pairs: [],
  protection: 0,
});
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
};
export type ChallengeView = {
  from?: Peer;
  out?: string;
  flag?: boolean;
  ready?: number;
  /** Signed fighters who are here but not ready, and how many are not here at all. */
  waiting?: string[];
  away?: number;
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
    enemy = b.members[i < 2 && b.war ? 2 : 0]!;
  const opponent = b.war ? enemy : b.members[1 - i];
  const side = b.war ? Math.floor(i / 2) : i;
  const won = b.winner === side;
  const summary =
    (b.war ? 'Giữ đèn' : 'Tranh đèn') +
    ' · ' +
    (b.forfeited === id ? 'Rút lui' : b.winner === null ? 'Hòa' : won ? 'Thắng' : 'Thua') +
    ' · ' +
    b.score[0] +
    ' – ' +
    b.score[1];
  book.protection = now + 15000;
  book.last.unshift({ id: b.id, opponent, at: now, summary });
  book.last.length = Math.min(12, book.last.length);
  book.pairs = book.pairs.filter((p) => p.at > now - 86400000);
  if (b.war) delete book.banner;
  if (b.war ? b.forfeited === id : b.forfeited) return summary;
  book.count++;
  // One medal a day for each opponent. A war needs a new face among its two, and a lamp that somebody held.
  const met = b.war ? b.members.slice(side ? 0 : 2, side ? 2 : 4) : [opponent];
  const fresh = met.filter((m) => !book.pairs.some((p) => p.id === m.id));
  if (!fresh.length || (b.war && !(b.score[0] + b.score[1]))) return summary;
  book.pairs.push(...fresh.map((m) => ({ id: m.id, at: now })));
  book.medals++;
  return summary + ' · +1 huy hiệu';
}
