import { randomUUID } from 'node:crypto';
import { held } from './books';
import { asked } from './parcels';
import type { Hall, HallRequest } from './hall';
import { blocked, contact } from '../../src/world/community';
import type { Hero } from '../../src/world/build';
import { requireRule } from '../../src/world/rules';
import {
  day,
  fee,
  finery,
  marketLock,
  minimum,
  goods,
  type Good,
  type Listing,
  type Deal,
  type Line,
  type Offer,
  type MarketView,
} from '../../src/world/market';
import { lot, add, deposits } from '../../src/world/workshop';
import { boundReason } from '../../src/world/relics';
import { brings, numbered, say, takes, textOf, thing, type Goods, type Said, type Saying } from '../../src/world/say';
import { distance, type Point } from '../../src/world/shore';
import { cut, firstLook, saleRows } from '../../src/world/pages';

export { auditMarket, Books } from './books';
export type Presence = Record<string, Point & { epoch: string }>;
type Trade = Deal & { sessions: string[] };
export type Exchange = { issued: number; refunds?: number; fees: number; sales: Listing[]; deals: Trade[] };
export const emptyMarket = (): Exchange => ({ issued: 0, fees: 0, sales: [], deals: [] });
const closed = () => new Set((process.env.WORLD_MARKET_PAUSE ?? '').split(',').filter(Boolean));
const money = (tx: Hall, id: string) => {
  const w = tx.get(id).journey?.wallet;
  requireRule(w, 'Chưa mở ví');
  return w;
};
const bench = (tx: Hall, id: string) => {
  const b = tx.get(id).journey?.bench;
  requireRule(b, 'Chưa mở kho');
  return b;
};
const tradeAllowed = (tx: Hall, id: string) => !marketLock(tx.get(id), tx.people.get(id)?.linked_at, tx.now);
/** The other side's reason is theirs alone. */
const checkOther = (tx: Hall, id: string) => requireRule(tradeAllowed(tx, id), 'Người này chưa trao đổi được');
function check(tx: Hall, id: string) {
  const reason = marketLock(tx.get(id), tx.people.get(id)?.linked_at, tx.now);
  requireRule(!reason, reason);
}
const integer = (raw: string, min: number, max: number) => {
  requireRule(/^(0|[1-9][0-9]{0,6})$/.test(raw) && +raw >= min && +raw <= max, 'Số lượng hoặc giá ngoài giới hạn');
  return +raw;
};
function item(h: Hero, raw: string, q: string): Line {
  const good = raw as Good;
  requireRule(goods.includes(good), boundReason(h, raw) || 'Không được chuyển loại vật phẩm này');
  return { good, n: integer(q, 1, 99) };
}
/** `lines` are the goods that arrive with it. */
function note(tx: Hall, id: string, ref: string, said: Saying, amount = 0, lines?: Line[]) {
  const w = money(tx, id);
  const charge = amount > 0 ? { id: randomUUID(), owner: id, ref, amount } : undefined;
  if (charge) tx.charges.push(charge);
  const parcel = lines?.length ? { lines: lines.map(({ good, n }) => ({ good, n })) } : undefined;
  w.history.unshift({ id: ref, at: tx.now, note: textOf(said), said: [said], charge, parcel });
  w.history.length = Math.min(w.history.length, 24);
}
function debit(tx: Hall, id: string, n: number) {
  const w = money(tx, id);
  requireRule(Number.isSafeInteger(n) && n >= 0 && w.coins >= n, 'Không đủ đồng khả dụng');
  w.coins -= n;
}
/** `ref` names the delivery, for whoever asks about it later. */
function move(tx: Hall, id: string, l: Line, direction: 1 | -1, ref?: string) {
  const b = bench(tx, id),
    s = lot(b, l.good);
  if (direction === 1) add(b, l.good, l.n, false);
  else {
    requireRule(s.free >= l.n, say('dealings.lacksUnbound', { good: thing(l.good) }));
    s.free -= l.n;
  }
  tx.moved.push({ id, good: l.good, n: direction * l.n, ref });
}
function receive(tx: Hall, id: string, o: Offer, ref?: string) {
  money(tx, id).coins += o.coins;
  for (const x of o.lines) move(tx, id, x, 1, ref);
}
function activity(x: Exchange, id: string) {
  return x.deals.find((d) => d.members.some((m) => m.id === id));
}
function current(tx: Hall, d: Trade) {
  const [a, b] = d.members.map((m) => m.id),
    online = tx.req.live;
  return (
    d.expires > tx.now &&
    tradeAllowed(tx, a) &&
    tradeAllowed(tx, b) &&
    !blocked(tx.get(a), a, tx.get(b), b) &&
    !!online?.[a] &&
    !!online[b] &&
    online[a].epoch === d.sessions[0] &&
    online[b].epoch === d.sessions[1] &&
    distance(online[a], online[b]) <= 5
  );
}
function cancel(tx: Hall, d: Trade) {
  const x = tx.data.exchange!,
    said = say(d.accepted ? 'dealings.dealReturned' : 'dealings.dealOver');
  x.deals = x.deals.filter((order) => order !== d);
  d.members.forEach(({ id }, i) => {
    const w = money(tx, id),
      o = d.gifts[i];
    delete w.deal;
    tx.words.set(id, said);
    // Nothing is held before the answer, and an unanswered invitation must not push receipts out of the book.
    if (!d.accepted) return;
    receive(tx, id, o, d.id);
    w.coins += o.fee;
    note(tx, id, d.id, say('dealings.heldBack'), 0, o.lines);
  });
  return said;
}
/** What a trade moved, for whoever has the order written down. */
const moving = (l: Line): Goods => ({ [l.good]: l.n });
function settle(tx: Hall, sale: Listing, refund = false) {
  const x = tx.data.exchange!,
    seller = sale.seller.id,
    buyer = sale.leader;
  x.sales = x.sales.filter((s) => s !== sale);
  tx.sales.push({
    kind: !buyer || refund ? 'returned' : 'sold',
    ref: sale.id,
    good: sale.good,
    n: sale.n,
    price: sale.price,
    seller,
    buyer,
  });
  const good = thing(sale.good);
  if (!buyer || refund) {
    if (buyer) {
      money(tx, buyer).coins += sale.price;
      note(tx, buyer, sale.id, say('dealings.refunded', { coins: sale.price }));
    }
    move(tx, seller, sale, 1, sale.id);
    note(tx, seller, sale.id, say('dealings.returned', { n: sale.n, good }), 0, [sale]);
    return refund ? brings(say('dealings.lotReturned'), moving(sale)) : say('dealings.lotReturned');
  }
  const cost = fee(sale.price),
    net = sale.price - cost;
  money(tx, seller).coins += net;
  x.fees += cost;
  move(tx, buyer, sale, 1, sale.id);
  note(tx, seller, sale.id, say('dealings.sold', { good, coins: net, fee: cost }), cost);
  note(tx, buyer, sale.id, say('dealings.received', { n: sale.n, good, coins: sale.price }), 0, [sale]);
  return takes(brings(say('dealings.bought', { n: sale.n, good }), moving(sale)), { coins: sale.price });
}
export function marketScope(x: Exchange | undefined, req: HallRequest, now: number, ids: Set<string>) {
  if (!x) return;
  for (const d of x.deals)
    if (req.cmd === 'sweep' || d.members.some((m) => m.id === req.id)) for (const m of d.members) ids.add(m.id);
  for (const sale of x.sales)
    if (ids.has(sale.id) || (req.cmd === 'sweep' && now >= sale.expires)) {
      ids.add(sale.seller.id);
      if (sale.leader) ids.add(sale.leader);
    }
}
export function maintainMarket(tx: Hall) {
  const x = tx.data.exchange;
  if (!x) return;
  for (const d of x.deals) if (!current(tx, d) || closed().has('trade')) cancel(tx, d);
  for (const s of x.sales
    .filter((s) => tx.now >= s.expires)
    .sort((a, b) => a.expires - b.expires || a.id.localeCompare(b.id)))
    settle(tx, s);
}
export function marketView(tx: Hall): MarketView | undefined {
  const h = tx.get(tx.id);
  if (!h.journey?.wallet) return;
  const x = tx.data.exchange ?? emptyMarket(),
    d = activity(x, tx.id);
  const mine = d ? { ...d, sessions: undefined } : undefined;
  const look = tx.req.look ?? firstLook;
  const live = x.sales
    .filter((s) => s.expires > tx.now)
    .map(({ leader, ...s }) => ({ ...s, leading: leader === tx.id, bid: !!leader }));
  const key = (s: Listing) => ({ unit: s.price / s.n, price: s.price, time: s.expires, count: -s.n })[look.order];
  const page = cut(
    live
      .filter((s) => s.seller.id !== tx.id && !s.leading && (look.good === 'all' || s.good === look.good))
      .sort((a, b) => key(a) - key(b) || a.id.localeCompare(b.id)),
    look.sales,
    saleRows,
  );
  return {
    sales: page.rows,
    salePage: page.at,
    own: live.filter((s) => s.seller.id === tx.id),
    led: live.filter((s) => s.leading),
    mine,
    paused: [...closed()],
    asked: asked(tx),
    members: tx.req.close?.filter((id) => tx.canContact(id)).map((i) => tx.peer(i)) ?? [],
  };
}
export function balance(tx: Hall) {
  const x = tx.data.exchange ?? emptyMarket(),
    supply: Record<string, number> = {};
  let coins = held(x) + x.fees - x.issued - (x.refunds ?? 0);
  for (const good of goods) supply[good] = 0;
  for (const p of tx.people.values()) {
    const j = p.hero.journey;
    coins += j?.wallet?.coins ?? 0;
    for (const i of j?.wallet?.job?.nodes ?? []) supply[deposits[i].job ? 'ore' : 'reed']++;
    if (j?.bench) for (const good of goods) supply[good] += lot(j.bench, good).free;
  }
  for (const s of x.sales) supply[s.good] += s.n;
  for (const d of x.deals) for (const o of d.gifts) for (const l of o.lines) supply[l.good] += l.n;
  return { coins, supply };
}
export function verifyMarket(tx: Hall, before: ReturnType<typeof balance>) {
  const after = balance(tx);
  requireRule(Number.isSafeInteger(after.coins) && before.coins === after.coins, 'Sổ đồng không khớp');
  for (const good of goods)
    requireRule(
      Number.isSafeInteger(after.supply[good]) && before.supply[good] === after.supply[good] + (tx.consumed[good] ?? 0),
      'Sổ lô không khớp',
    );
}
function deal(tx: Hall, x: Exchange, args: string[]): Saying {
  const { id, now } = tx,
    [op, ref, version, k, n] = args;
  let d = activity(x, id);
  if (op === 'start') {
    // An invitation nobody answered does not bind the one who received it.
    if (d && !d.accepted && d.members[1].id === id) {
      cancel(tx, d);
      d = undefined;
    }
    requireRule(!d && !activity(x, ref), 'Một trong hai người đang trao đổi');
    requireRule(
      tx.req.close?.includes(ref) && tx.canContact(ref) && tx.here(ref),
      'Cần hai người ở bến, trong vòng 5 m',
    );
    checkOther(tx, ref);
    contact(tx.get(id), now);
    const peers = [id, ref],
      live = tx.req.live;
    requireRule(live?.[id] && live[ref], 'Cần cả hai đang kết nối');
    const trade: Trade = {
      id: randomUUID(),
      members: peers.map((i) => tx.peer(i)),
      sessions: peers.map((i) => live[i].epoch),
      expires: now + 90000,
      gifts: peers.map(() => ({ lines: [], coins: 0, fee: 0 })),
      locked: [false, false],
      approved: [false, false],
      revision: 1,
      accepted: false,
    };
    x.deals.push(trade);
    money(tx, id).deal = trade.id;
    return say('dealings.dealInvited');
  }
  requireRule(d && d.id === ref, 'Giao dịch không còn hiệu lực');
  if (op === 'cancel' || !current(tx, d) || !tx.req.close?.includes(d.members.find((m) => m.id !== id)!.id))
    return cancel(tx, d);
  requireRule(version === String(d.revision), 'Đề nghị đã đổi, kiểm tra lại');
  const i = d.members[0].id === id ? 0 : 1,
    o = d.gifts[i];
  if (op === 'accept') {
    requireRule(i === 1 && !d.accepted, 'Đã nhận lời');
    d.accepted = true;
    d.revision++;
    money(tx, id).deal = d.id;
    return say('dealings.dealAccepted');
  }
  requireRule(d.accepted, 'Chờ bên kia nhận lời');
  const both = d.locked.every(Boolean);
  if (op === 'finish') {
    requireRule(both && !d.approved[i], 'Cần cả hai khóa cùng đề nghị');
    d.approved[i] = true;
    if (!d.approved.every(Boolean)) return say('dealings.dealWaits');
    d.members.forEach((m, index) => {
      const w = money(tx, m.id),
        incoming = d.gifts[1 - index],
        cost = incoming.coins ? fee(incoming.coins) : d.gifts[index].fee;
      receive(tx, m.id, incoming, d.id);
      if (incoming.coins) {
        const tax = fee(incoming.coins);
        debit(tx, m.id, tax);
        x.fees += tax;
      }
      x.fees += d.gifts[index].fee;
      delete w.deal;
      note(
        tx,
        m.id,
        d.id,
        say('dealings.tradedWith', { who: d.members[1 - index], fee: cost }),
        cost,
        incoming.lines,
      );
    });
    x.deals = x.deals.filter((order) => order !== d);
    return say('dealings.dealDone', { ref: d.id.slice(0, 8) });
  }
  requireRule(!both, 'Đã khóa cả hai bên · Chốt hoặc hủy');
  if (op === 'lock') {
    const [a, b] = d.gifts;
    requireRule(
      !d.locked[i] && !(a.coins && b.coins) && d.gifts.every((g) => g.lines.length || g.coins),
      'Hai bên cần tài sản, chỉ một bên đưa đồng',
    );
    requireRule(!a.coins || b.lines.length, 'Thiếu hàng');
    requireRule(!b.coins || a.lines.length, 'Thiếu hàng');
    if (!a.coins && !b.coins) {
      debit(tx, id, 1);
      o.fee = 1;
    }
    d.locked[i] = true;
    return say('dealings.dealLocked');
  }
  d.gifts.forEach((gift, j) => {
    money(tx, d.members[j].id).coins += gift.fee;
    gift.fee = 0;
  });
  if (op === 'add') {
    const line = item(tx.get(id), k, n);
    requireRule(o.lines.length < 6 && !o.lines.some((l) => l.good === line.good), 'Tối đa sáu dòng khác loại');
    move(tx, id, line, -1);
    o.lines.push(line);
  } else if (op === 'pay') {
    const amount = integer(k, 2, 1000000);
    requireRule(!d.gifts[1 - i].coins, 'Chỉ một bên được đưa đồng');
    money(tx, id).coins += o.coins;
    debit(tx, id, amount);
    o.coins = amount;
  } else if (op === 'clear') {
    receive(tx, id, o);
    o.lines = [];
    o.coins = 0;
  } else requireRule(false, 'Lệnh không hợp lệ');
  d.locked = [false, false];
  d.approved = [false, false];
  d.revision++;
  return say('dealings.dealChanged', { n: d.revision });
}

export function exchange(tx: Hall, cmd: string): Said {
  const { id, now } = tx,
    x = (tx.data.exchange ??= emptyMarket()),
    args = cmd.split(':'),
    [op, a, b, c, d] = args;
  const w = money(tx, id),
    paused = closed();
  if (op === 'trade' && a === 'cancel') return deal(tx, x, args.slice(1));
  if (op === 'cancel') {
    const l = x.sales.find((s) => s.id === a && s.seller.id === id);
    requireRule(l && !l.leader && l.expires > now, 'Tin đã có người đặt hoặc đã đóng');
    return settle(tx, l, true);
  }
  if (op === 'drop') {
    requireRule(w.job, 'Không có đơn');
    for (const i of w.job.nodes) move(tx, id, { good: deposits[i].job ? 'ore' : 'reed', n: 1 }, 1, 'job');
    delete w.job;
    return say('dealings.orderReturned');
  }
  check(tx, id);
  requireRule(tx.here(id), 'Về Bến Đèn để trao đổi');
  if (op === 'trade') {
    requireRule(!paused.has('trade'), 'Tạm ngừng trao tay');
    return deal(tx, x, args.slice(1));
  }
  if (op === 'order' || op === 'deliver') {
    requireRule(!paused.has('orders'), 'Tạm ngừng đơn thợ');
    w.orders = w.orders.filter((t) => t > now - 7 * day);
    requireRule(w.orders.length < 6, 'Đã đủ 6 đơn trong bảy ngày');
    if (op === 'order') {
      requireRule(!w.job, 'Đang có đơn');
      w.job = { since: now, nodes: [] };
      return say('dealings.orderTaken');
    }
    requireRule(
      w.job && w.job.nodes.length === 3 && new Set(w.job.nodes).size >= 2,
      'Cần 3 nguyên liệu từ hai điểm sau lúc nhận đơn',
    );
    for (const i of w.job.nodes) {
      const good = deposits[i].job ? 'ore' : 'reed';
      tx.consumed[good] = (tx.consumed[good] ?? 0) + 1;
    }
    delete w.job;
    w.orders.push(now);
    w.coins += 50;
    x.issued += 50;
    note(tx, id, tx.req.key, say('dealings.orderPaid'));
    return brings(say('dealings.orderDone', { n: w.orders.length }), { coins: 50 });
  }
  if (op === 'show' || op === 'hide') {
    const k = integer(a, 0, finery.length - 1);
    requireRule(args.length === 2 && w.cosmetics.includes(k), 'Chưa có mẫu này');
    const visible = !w.hidden?.includes(k);
    requireRule(visible === (op === 'hide'), 'Mẫu đã được đổi');
    w.hidden = visible ? [...(w.hidden ?? []), k] : w.hidden!.filter((v) => v !== k);
    return say(visible ? 'dealings.fineryOff' : 'dealings.fineryOn', { finery: numbered('finery', k) });
  }
  if (op === 'style') {
    const k = integer(a, 0, finery.length - 1),
      price = finery[k][1],
      look = numbered('finery', k);
    requireRule(!w.cosmetics.includes(k), 'Đã có mẫu này');
    debit(tx, id, price);
    x.fees += price;
    w.cosmetics.push(k);
    note(tx, id, tx.req.key, say('dealings.fineryPaid', { finery: look, coins: price }));
    return takes(say('dealings.fineryBought', { finery: look }), { coins: price });
  }
  if (op === 'sell') {
    requireRule(!paused.has('sell'), 'Tạm ngừng đăng tin');
    requireRule(a === 'bid' || a === 'buy', 'Chọn cách bán');
    requireRule(x.sales.filter((l) => l.seller.id === id).length < 5, 'Đang có năm tin');
    const line = item(tx.get(id), b, c),
      price = integer(d, 2, 1000000);
    requireRule(w.coins >= 2, 'Không đủ phí đăng');
    move(tx, id, line, -1);
    debit(tx, id, 2);
    x.fees += 2;
    const listing: Listing = {
      ...line,
      format: a,
      id: randomUUID(),
      opens: now,
      expires: now + day,
      price,
      seller: tx.peer(id),
      revision: 1,
    };
    x.sales.push(listing);
    tx.sales.push({ kind: 'listed', ref: listing.id, good: line.good, price, n: line.n, seller: id });
    note(tx, id, listing.id, say('dealings.listed', { good: thing(line.good) }), 2);
    return takes(say('dealings.lotHeld'), { ...moving(line), coins: 2 });
  }
  const l = x.sales.find((s) => s.id === a);
  requireRule(
    l && l.expires > now && l.seller.id !== id && l.format === op && String(l.revision) === b,
    'Tin đã đổi hoặc đã đóng',
  );
  requireRule(!paused.has(op), op === 'buy' ? 'Tạm ngừng mua ngay' : 'Tạm ngừng đặt giá');
  requireRule(!blocked(tx.get(id), id, tx.get(l.seller.id), l.seller.id), 'Chưa thể giao dịch');
  checkOther(tx, l.seller.id);
  if (op === 'buy') {
    debit(tx, id, l.price);
    l.leader = id;
    return settle(tx, l);
  }
  const price = integer(c, l.leader ? minimum(l) : l.price, 1000000);
  debit(tx, id, price - (l.leader === id ? l.price : 0));
  if (l.leader && l.leader !== id) {
    money(tx, l.leader).coins += l.price;
    note(tx, l.leader, l.id, say('dealings.outbid', { coins: l.price }));
  }
  l.leader = id;
  l.price = price;
  l.revision++;
  l.expires = Math.min(l.opens + day + 300000, Math.max(l.expires, now + 60000));
  note(tx, id, l.id, say('dealings.bidHeld', { coins: price }));
  return say('dealings.leading', { coins: price });
}
