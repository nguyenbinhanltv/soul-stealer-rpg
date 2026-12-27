// Historical snapshots are aligned to complete UTC weeks. One account can affect an item's median at most once a week.
import { goods, day } from '../../src/world/market.ts';
export type Activity = {
  kind: 'listed' | 'sold' | 'returned';
  ref: string;
  good: string;
  price: number;
  n: number;
  seller: string;
  buyer?: string;
};
export type WindowEvent = {
  at: Date;
  actor: string | null;
  op: string;
  changes: {
    previous?: { issued: number; fees: number };
    fees?: number;
    issued?: number;
    adjustment?: { amount: number };
    sales?: Activity[];
  };
};
const week = 7 * day;
function monday(at: number) {
  const d = new Date(at);
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
}
const median = (all: number[]) => {
  all.sort((a, b) => a - b);
  const k = all.length >> 1;
  return all.length % 2 ? all[k] : (all[k - 1] + all[k]) / 2;
};
export function inflation(events: WindowEvent[], now: number) {
  const end = monday(now);
  const history = [3, 2, 1].map((i) => {
    const start = end - i * week,
      people = new Set<string>(),
      trades = new Map<string, { used: Set<string>; prices: number[] }>();
    const refs = new Set<string>();
    let net = 0,
      sold = 0,
      returned = 0,
      listed = 0;
    for (const e of events) {
      const t = e.at.getTime();
      if (t < start || t >= start + week) continue;
      const { previous, issued, fees, adjustment, sales } = e.changes;
      if (e.actor && e.op.startsWith('market:')) people.add(e.actor);
      if (previous)
        net +=
          (issued ?? previous.issued) -
          previous.issued -
          ((fees ?? previous.fees) - previous.fees) +
          (adjustment?.amount ?? 0);
      for (const v of sales ?? []) {
        if (v.kind === 'listed') {
          listed++;
          continue;
        }
        if (refs.has(v.ref)) continue;
        refs.add(v.ref);
        if (v.kind === 'returned') {
          returned++;
          continue;
        }
        sold++;
        if (!v.buyer || v.buyer === v.seller || v.n < 1 || v.price < 1) continue;
        const row = trades.get(v.good) ?? { used: new Set<string>(), prices: [] };
        trades.set(v.good, row);
        if (row.used.has(v.buyer) || row.used.has(v.seller)) continue;
        row.used.add(v.buyer);
        row.used.add(v.seller);
        row.prices.push(v.price / v.n);
      }
    }
    const independent = goods.map((k) => trades.get(k)?.prices ?? []);
    const sample = Math.min(...independent.map((a) => a.length));
    const basket = sample >= 30 ? independent.reduce((s, a) => s + median(a), 0) : null;
    return {
      start: new Date(start).toISOString().slice(0, 10),
      active: people.size,
      net,
      perActive: people.size ? net / people.size : null,
      listed,
      sold,
      returned,
      saleRate: sold + returned ? sold / (sold + returned) : null,
      sample,
      basket,
    };
  });
  const prices = history.map((w) => w.basket);
  const warning = prices.some((x) => x === null)
    ? null
    : prices[1]! * 100 > prices[0]! * 115 && prices[2]! * 100 > prices[1]! * 115;
  return { history, warning };
}
