import { goods, type Good } from './market';

/** What one reader is looking at in the shared books. The server sorts and cuts, so a full board costs one short page. */
export const guildRows = 12,
  saleRows = 8;
export const orders = ['unit', 'price', 'time', 'count'] as const;
export type Order = (typeof orders)[number];
export type Look = { guilds: number; find: string; sales: number; good: Good | 'all'; order: Order };
export const firstLook: Look = { guilds: 0, find: '', sales: 0, good: 'all', order: 'unit' };
export type Cut = { page: number; pages: number; total: number };

export function parseLook(look: Look, arg: string): Look | undefined {
  if (!arg) return look;
  const guilds = /^guilds:(\d{1,4})(?::([\p{L}\p{M}0-9 ]{0,20}))?$/u.exec(arg);
  if (guilds) return { ...look, guilds: +guilds[1], find: (guilds[2] ?? '').trim() };
  const sales = /^sales:(\w+):(\w+):(\d{1,4})$/.exec(arg);
  if (sales && (sales[1] === 'all' || goods.includes(sales[1] as Good)) && orders.includes(sales[2] as Order))
    return { ...look, good: sales[1] as Look['good'], order: sales[2] as Order, sales: +sales[3] };
}
/** The book of guilds at one page. `find` is the search it already shows, never a name still being typed. */
export const guildRead = (page: number, find: string) => ['read', 'guilds', page, find.trim()].join(':');
export type Shelf = Pick<Look, 'good' | 'order'>;
/** Two quick choices add up: the second starts from the first one asked for, not from the shelf still on the screen. */
export function saleRead(shown: Shelf, asked: Shelf | undefined, change: Partial<Shelf>, page = 0) {
  const { good, order } = { ...(asked ?? shown), ...change };
  return { asked: { good, order }, cmd: ['read', 'sales', good, order, page].join(':') };
}
/** Older entries continue a list only while its last line is still the one they were asked for. */
export const extend = <T extends { revision: number }>(shown: T[], before: number, rows: T[]) =>
  shown.at(-1)?.revision === before ? [...shown, ...rows] : shown;
export function cut<T>(rows: T[], page: number, size: number): { rows: T[]; at: Cut } {
  const pages = Math.max(1, Math.ceil(rows.length / size)),
    at = Math.min(page, pages - 1);
  return { rows: rows.slice(at * size, (at + 1) * size), at: { page: at, pages, total: rows.length } };
}
export const plain = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/gi, 'd').toLowerCase();
