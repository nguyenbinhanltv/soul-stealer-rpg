import type { Peer } from './community';
import type { Hero } from './build';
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
export const finery = [
  ['Vân đá', 30],
  ['Nét sen', 60],
  ['Yên son', 100],
  ['Cờ vân hạc', 150],
] as const;
export type Wallet = {
  coins: number;
  orders: number[];
  job?: { since: number; nodes: number[] };
  cosmetics: number[];
  deal?: string;
  history: { id: string; at: number; note: string }[];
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
export type MarketView = {
  sales: (Omit<Listing, 'leader'> & { leading: boolean; bid: boolean })[];
  mine?: Deal;
  members: Peer[];
  paused: string[];
  audit?: { issued: number; fees: number; available: number; held: number; difference: number };
};
export const day = 86400000;
export const fee = (n: number) => Math.ceil(n / 20);
export const minimum = (l: { price: number }) => l.price + Math.max(1, fee(l.price));
export const weekly = (w: Wallet, now: number) => w.orders.filter((t) => t > now - 7 * day).length;
export function marketLock(h: Hero, at: number | undefined, now: number) {
  if (!h.linked || at == null || !Number.isFinite(at)) return 'Cần liên kết tài khoản để trao đổi';
  if (at + 3 * day > now) return 'Cần thêm ' + Math.ceil((at + 3 * day - now) / 3600000) + ' giờ sau khi liên kết';
  if (!h.quests.includes('lake')) return 'Hãy gióng chuông ở Miếu cổ';
  if ((h.journey?.friends?.restricted ?? 0) > now) return 'Đang bị hạn chế trao đổi';
  if (
    !h.journey?.active ||
    !h.journey.features.includes('market') ||
    !h.journey.features.includes('jobs') ||
    !h.journey.features.includes('gear') ||
    !h.journey.bench ||
    !h.journey.wallet
  )
    return 'Chợ tạm đóng';
  return '';
}
export function reserveHarvest(h: Hero, i: number) {
  const job = h.journey?.wallet?.job;
  if (!job || !h.journey?.features.includes('market') || job.nodes.length >= 3) return false;
  if (job.nodes.length === 2 && job.nodes[0] === job.nodes[1] && job.nodes[0] === i) return false;
  job.nodes.push(i);
  return true;
}
