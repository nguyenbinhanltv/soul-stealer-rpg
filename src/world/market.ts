import type { Peer } from './community';
import type { Hero } from './build';
import { say, type PlainCode, type Saying } from './say.ts';
export const goods = [
  'ore',
  'reed',
  'blank',
  'reins',
  'frame',
  'silver',
  'gem',
  'chime',
  'seat',
  'spare',
  'inscription',
  'mold',
] as const;
export type Good = (typeof goods)[number];
export type Line = { good: Good; n: number };
/** What the four pieces of finery cost. */
export const finery = [30, 60, 100, 150] as const;
export const feeQuestions: readonly PlainCode[] = ['trade.feeOff', 'trade.feeTwice', 'trade.feeDropped'];
export const refundReasons: readonly PlainCode[] = ['trade.whyRate', 'trade.whyTwice', 'trade.whyDeal'];
export const parcelQuestions: readonly PlainCode[] = ['trade.goodsMissing', 'trade.goodsFew', 'trade.goodsOther'];
export const parcelReasons: readonly PlainCode[] = ['trade.whyFew', 'trade.whyOther', 'trade.whyDeal'];
export type Charge = { id: string; ref: string; owner: string; amount: number };
export type Review = {
  charge: Charge;
  question: number;
  proposal?: { by: string; reason: number; code: string; at: number };
};
type Decision = { caseId: string; proposedBy: string; approvedBy: string; reason: number };
export type Adjustment = Charge & Decision;
/** Goods that the market brought to one fighter at one time, as the ledger has them. */
export type Parcel = {
  owner: string;
  ref: string;
  at: number;
  lines: Line[];
  question: number;
  /** The kinds that have been made up for already. */
  repaid?: Good[];
  proposal?: { by: string; reason: number; code: string; at: number } & Line;
};
/** `id` names the delivery and the kind, not the case, so that each kind is made good once at the most. */
export type Correction = { id: string; owner: string; ref: string; at: number } & Line & Decision;
export type Wallet = {
  coins: number;
  orders: number[];
  job?: { since: number; nodes: number[] };
  cosmetics: number[];
  hidden?: number[];
  deal?: string;
  history: {
    id: string;
    at: number;
    /** The sentence, and what it says. What an older release has written has the sentence alone. */
    note: string;
    said?: Saying[];
    charge?: Charge;
    review?: 'open' | 'refunded' | 'closed';
    /** What arrived with this entry, and what became of the question about it. */
    parcel?: { lines: Line[]; review?: 'open' | 'repaid' | 'closed' };
  }[];
};
/** One kind in the daily look. The stock holds what lies at the market as well. */
export type GoodsRow = { opening: number; gained: number; used: number; closing: number; difference: number };
/** What support sees of the daily look at the books. */
export type BooksView = {
  id: number;
  at: number;
  ok: boolean;
  /** Coins. */
  difference: number;
  wrongReceipts: number;
  unexplainedStock: number;
  unexplainedAsh: number;
  goods: Record<Good, GoodsRow & { held: number }>;
  ash: GoodsRow;
  /** Everything else that does not fit: missing receipts, negative amounts, pieces that are there twice. */
  other: number;
};
export const wornFinery = (h: Hero | undefined, k: number) => {
  const j = h?.journey,
    w = j?.wallet;
  return !!(j?.active && j.features.includes('market') && w?.cosmetics.includes(k) && !w.hidden?.includes(k));
};
export const purse = (): Wallet => ({ coins: 0, orders: [], cosmetics: [], history: [] });
export type Listing = Line & {
  id: string;
  seller: Peer;
  format: 'buy' | 'bid';
  price: number;
  opens: number;
  expires: number;
  leader?: string;
  revision: number;
};
export type Offer = { coins: number; lines: Line[]; fee: number };
export type Deal = {
  id: string;
  members: Peer[];
  gifts: Offer[];
  locked: boolean[];
  approved: boolean[];
  revision: number;
  expires: number;
  accepted: boolean;
};
export type SaleView = Omit<Listing, 'leader'> & { leading: boolean; bid: boolean };
export type MarketView = {
  sales: SaleView[];
  salePage: import('./pages').Cut;
  /** The reader's own listings and the lots they lead, whatever page is open. */
  own: SaleView[];
  led: SaleView[];
  mine?: Deal;
  members: Peer[];
  paused: string[];
  /** The reader's own questions about goods that still wait, by their delivery. */
  asked?: string[];
  /** For support, as of `at`. */
  audit?: {
    issued: number;
    refunds: number;
    fees: number;
    available: number;
    held: number;
    difference: number;
    at?: number;
  };
  /** For support: the last daily look. */
  books?: BooksView;
};
export const day = 86400000;
export const fee = (n: number) => Math.ceil(n / 20);
export const minimum = (l: { price: number }) => l.price + Math.max(1, fee(l.price));
/** Hours and minutes, or minutes alone in the last hour. */
export function remaining(ms: number): Saying {
  const all = Math.max(0, Math.ceil(ms / 60000)),
    hours = Math.floor(all / 60),
    minutes = all % 60;
  if (!hours) return say('trade.minutes', { minutes });
  return minutes ? say('trade.hoursMinutes', { hours, minutes }) : say('trade.hours', { hours });
}
/** Whether an order that waits for its second tap is still the one shown at the first. */
export function stands(order: string, v: Pick<MarketView, 'sales' | 'own' | 'led'>) {
  const [op, id, revision] = order.split(':');
  if (op === 'cancel') return v.own.some((l) => l.id === id && !l.bid);
  if (op !== 'buy' && op !== 'bid') return true;
  return [...v.sales, ...v.led].some((l) => l.id === id && String(l.revision) === revision);
}
export const weekly = (w: Wallet, now: number) => w.orders.filter((t) => t > now - 7 * day).length;
export function marketLock(h: Hero, at: number | undefined, now: number): Saying | undefined {
  if (!h.linked || at == null || !Number.isFinite(at)) return say('dealings.marketNeedsAccount');
  if (at + 3 * day > now) return say('dealings.marketWait', { n: Math.ceil((at + 3 * day - now) / 3600000) });
  if (!h.quests.includes('lake')) return say('refusals.bellFirst');
  if ((h.journey?.friends?.restricted ?? 0) > now) return say('dealings.marketRestricted');
  if (
    !h.journey?.active ||
    !h.journey.features.includes('market') ||
    !h.journey.features.includes('jobs') ||
    !h.journey.features.includes('gear') ||
    !h.journey.bench ||
    !h.journey.wallet
  )
    return say('dealings.marketClosed');
}
/** The version before this one knows eight gathering points and stops at an order from any other, and an order never
 * lapses. Goods from the ice and the crossing go into the chest until that version is out of reach of a rollback. */
export const orderPoints = 8;
export function reserveHarvest(h: Hero, i: number) {
  const job = h.journey?.wallet?.job;
  if (i >= orderPoints) return false;
  if (!job || !h.journey?.features.includes('market') || job.nodes.length >= 3) return false;
  if (job.nodes.length === 2 && job.nodes[0] === job.nodes[1] && job.nodes[0] === i) return false;
  job.nodes.push(i);
  return true;
}
