import { expect, it, vi } from 'vitest';
import { randomUUID } from 'node:crypto';
import { EventEmitter } from 'node:events';
import { readFile } from 'node:fs/promises';
import { WebSocket } from 'ws';
import type pg from 'pg';
import { features, unlock } from '../../src/world/journey';
import { freshHero, type Hero } from '../../src/world/build';
import { add, deposits, lot, work } from '../../src/world/workshop';
import { marketLock, day, goods, minimum, orderPoints, remaining, reserveHarvest, stands, wornFinery, type SaleView } from '../../src/world/market';
import { marks, origin } from '../../src/world/shore';
import { social } from '../../src/world/community';
import type { Reply } from '../../src/world/protocol';
import { WorldGame } from '../../server/world/game';
import { Region } from '../../server/world/region';
import { initial, type WorldStore } from '../../server/world/store';
import { Hall, newHall, type Person, type HallRequest } from '../../server/world/hall';
import { balance, verifyMarket, emptyMarket, auditMarket, Books } from '../../server/world/exchange';
import { isolated } from './isolated';
import { spoken } from './spoken';
function fixture(values = [20, 160, 0]) {
  const ids = ['a', 'b', 'c'],
    data = newHall(),
    x = (data.exchange = emptyMarket());
  x.issued = values.reduce((a, b) => a + b, 0);
  let now = 10 * day;
  const people = new Map<string, Person>(
    ids.map((id, i) => {
      const h = freshHero(id);
      h.linked = true;
      h.quests.push('lake');
      h.xp = 1200;
      h.owned.push('link');
      unlock(h, [...features], 0);
      h.journey!.wallet!.coins = values[i];
      add(h.journey!.bench!, 'blank', 3, false);
      add(h.journey!.bench!, 'ore', 9, true);
      return [id, { id, hero: h, linked_at: 0 }];
    }),
  );
  const live = Object.fromEntries(ids.map((id) => [id, { ...origin, epoch: id }]));
  function action(id: string, op: string) {
    const tx = new Hall(
      data,
      people,
      {
        id,
        key: randomUUID(),
        cmd: !id ? 'sweep' : op.startsWith('safe:') ? op : 'market:' + op,
        version: 0,
        dock: ids,
        near: ids,
        close: ids.filter((i) => i !== id),
        live,
      },
      now,
    );
    const start = balance(tx);
    const result = tx.perform();
    verifyMarket(tx, start);
    return result;
  }
  const get = (id: string) => people.get(id)!.hero;
  const wallet = (id: string) => get(id).journey!.wallet!;
  const blank = (id: string) => lot(get(id).journey!.bench!, 'blank').free;
  const coins = () => ids.map((id) => wallet(id).coins);
  const exchange = (id: string, op: string, extra = '') =>
    action(id, 'trade:' + op + ':' + x.deals[0].id + ':' + x.deals[0].revision + extra);
  return { people, action, exchange, x, coins, wallet, blank, live, get, advance: (ms: number) => (now += ms) };
}
it('pays only new hand harvest at two different nodes and respects the moving week', () => {
  const { action, wallet, get, advance } = fixture([0, 0, 0]),
    h = get('a'),
    w = wallet('a');
  const gather = (i: number, t: number) =>
    work(h, { area: 'shore', ...marks('shore')[i ? 'bridge' : 'grove'] }, 'gather:' + i, t);
  expect(marketLock(h, 0, 3 * day - 1)).not.toBe('');
  for (let i = 0; i < 6; i++) {
    action('a', 'order');
    const t = (10 + i) * day;
    gather(0, t);
    gather(0, t + day / 8);
    gather(0, t + day / 4);
    expect(w.job?.nodes).toEqual([0, 0]);
    add(h.journey!.bench!, 'reed', 8, false);
    expect(() => action('a', 'deliver')).toThrow();
    gather(1, t + day / 2);
    action('a', 'deliver');
    advance(day);
  }
  expect(w.coins).toBe(300);
  expect(() => action('a', 'order')).toThrow();
  advance(day);
  action('a', 'order');
  action('a', 'drop');
  expect(w.job).toBeUndefined();
});
it('reconciles 180 into 113 + 60 + 7 and never transfers locked lots', () => {
  const { action, coins, x, blank } = fixture();
  expect(() => action('a', 'sell:buy:ore:1:100')).toThrow();
  action('a', 'sell:buy:blank:2:100');
  const arg = 'buy:' + x.sales[0].id + ':1';
  expect(() => action('a', arg)).toThrow();
  action('b', arg);
  expect(coins()).toEqual([113, 60, 0]);
  expect(x.fees).toBe(7);
  expect(blank('b')).toBe(5);
  expect(blank('a')).toBe(1);
  expect(() => action('b', arg)).toThrow();
});
it('refunds prior bidder, prices a self-raise by difference, extends only inside the deadline, then clears once', () => {
  const { action, coins, x, advance } = fixture([2, 150, 200]);
  action('a', 'sell:bid:blank:1:100');
  const l = x.sales[0],
    bid = 'bid:' + l.id + ':';
  advance(day - 30000);
  action('b', bid + '1:100');
  expect(coins()[1]).toBe(50);
  expect(l.expires - l.opens).toBe(day + 30000);
  expect(() => action('c', bid + '2:104')).toThrow();
  expect(() => action('a', 'cancel:' + l.id)).toThrow();
  action('c', bid + '2:110');
  expect(coins()).toEqual([0, 150, 90]);
  advance(60000);
  action('', '');
  action('', '');
  expect(coins()).toEqual([104, 150, 90]);
  expect(x.fees).toBe(8);
  const next = fixture([2, 150, 200]);
  next.action('a', 'sell:bid:blank:1:55');
  const self = 'bid:' + next.x.sales[0].id + ':';
  next.action('b', self + '1:55');
  next.action('b', self + '2:100');
  expect(next.coins()[1]).toBe(50);
});
it('closes a lot five minutes after its end at the latest, however long two bidders go on', () => {
  const { action, coins, x, blank, advance } = fixture([2, 100, 100]);
  action('a', 'sell:bid:blank:1:10');
  const [l] = x.sales,
    end = l.expires,
    raise = (id: string) => action(id, ['bid', l.id, l.revision, l.leader ? minimum(l) : l.price].join(':'));
  let late = -10000;
  advance(day + late);
  for (let i = 0; late < 300000; i++) {
    raise('bc'[i % 2]);
    expect(l.expires - end).toBe(Math.min(late + 60000, 300000));
    late += 50000;
    advance(50000);
  }
  // Seven bids, the last ten seconds before the end that no bid moves any more.
  expect(l).toMatchObject({ revision: 8, leader: 'b', price: 16 });
  advance(300000 - late - 1);
  action('', '');
  expect(x.sales).toHaveLength(1);
  advance(1);
  expect(() => raise('c')).toThrow('đã đóng');
  action('', '');
  expect(x.sales).toHaveLength(0);
  expect(coins()).toEqual([15, 84, 100]);
  expect([blank('a'), blank('b'), blank('c')]).toEqual([2, 4, 3]);
});
it('refuses a sixth listing, a seventh kind of goods and coins from both sides without touching anything', () => {
  const { action, exchange, x, people, get } = fixture([100, 100, 0]);
  for (const good of goods) add(get('a').journey!.bench!, good, 6, false);
  const refuse = (order: () => unknown, reason: string) => {
    const state = () => JSON.stringify([x, [...people.values()].map((p) => p.hero)]),
      before = state();
    expect(order).toThrow(reason);
    expect(state()).toBe(before);
  };
  for (let i = 0; i < 5; i++) action('a', 'sell:' + (i % 2 ? 'bid' : 'buy') + ':blank:1:9');
  refuse(() => action('a', 'sell:buy:blank:1:9'), 'Đang có năm tin');
  action('a', 'cancel:' + x.sales[0].id);
  action('a', 'sell:buy:ore:1:9');
  refuse(() => action('a', 'sell:buy:ore:1:9'), 'Đang có năm tin');
  action('a', 'trade:start:b');
  exchange('b', 'accept');
  for (const good of goods.slice(0, 6)) exchange('a', 'add', ':' + good + ':1');
  refuse(() => exchange('a', 'add', ':' + goods[6] + ':1'), 'sáu dòng khác loại');
  exchange('a', 'clear');
  exchange('a', 'add', ':ore:1');
  refuse(() => exchange('a', 'add', ':ore:1'), 'sáu dòng khác loại');
  exchange('b', 'pay', ':20');
  refuse(() => exchange('a', 'pay', ':20'), 'Chỉ một bên');
  exchange('b', 'clear');
  exchange('a', 'pay', ':20');
  refuse(() => exchange('b', 'pay', ':20'), 'Chỉ một bên');
});
it('clears consent on edits, holds items and fees, cancels on session replacement and cannot reuse a confirmation', () => {
  const { action, exchange, x, coins, blank, live } = fixture([10, 10, 0]);
  action('a', 'trade:start:b');
  exchange('b', 'accept');
  exchange('a', 'add', ':blank:2');
  exchange('b', 'add', ':blank:2');
  exchange('a', 'lock');
  expect(coins()[0]).toBe(9);
  const d = x.deals[0],
    revision = d.revision;
  exchange('b', 'clear');
  expect(d.locked).toEqual([false, false]);
  expect(coins()[0]).toBe(10);
  expect(() => action('a', 'trade:lock:' + d.id + ':' + revision)).toThrow();
  exchange('b', 'add', ':blank:2');
  exchange('a', 'lock');
  exchange('b', 'lock');
  exchange('b', 'finish');
  expect(coins()).toEqual([9, 9, 0]);
  expect(() => exchange('b', 'finish')).toThrow();
  live.a.epoch = 'fresh';
  action('', '');
  expect(x.deals).toHaveLength(0);
  expect(coins()).toEqual([10, 10, 0]);
  expect(blank('a')).toBe(3);
  expect(blank('b')).toBe(3);
});
it.each([
  ['its 90 seconds pass', (f) => f.advance(90000)],
  ['one walks away', (f) => (f.live.b.x += 5.1)],
  ['one goes offline', (f) => delete (f.live as Partial<typeof f.live>).b],
  ['one blocks the other', (f) => f.action('b', 'safe:block:a')],
  ['one is restricted', (f) => (social(f.get('a'))!.restricted = Infinity)],
] as [string, (f: ReturnType<typeof fixture>) => unknown][])('returns everything held in a trade when %s', (_, end) => {
  const f = fixture([100, 10, 0]),
    { action, exchange, x, coins, blank, wallet } = f;
  action('a', 'trade:start:b');
  exchange('b', 'accept');
  exchange('a', 'pay', ':60');
  exchange('b', 'add', ':blank:2');
  exchange('a', 'lock');
  action('', '');
  expect(coins()).toEqual([40, 10, 0]);
  expect(blank('b')).toBe(1);
  end(f);
  action('', '');
  expect(x.deals).toHaveLength(0);
  expect(coins()).toEqual([100, 10, 0]);
  expect([blank('a'), blank('b')]).toEqual([3, 3]);
  expect(wallet('a').deal ?? wallet('b').deal).toBeUndefined();
});
it('binds an invited player to a trade only once they accept it', () => {
  const { action, exchange, x, wallet, blank, advance } = fixture([10, 10, 10]);
  action('a', 'trade:start:b');
  expect(wallet('a').deal).toBe(x.deals[0].id);
  expect(wallet('b').deal).toBeUndefined();
  expect(() => action('c', 'trade:start:b')).toThrow('đang trao đổi');
  // Not answering costs nothing, not even a line that pushes a receipt out of the book.
  advance(90000);
  expect(spoken(action('b', 'trade:cancel:' + x.deals[0].id))).toBe('Lời mời trao đổi đã khép');
  expect(wallet('a').deal).toBeUndefined();
  expect([wallet('a').history, wallet('b').history]).toEqual([[], []]);
  action('a', 'trade:start:b');
  action('b', 'trade:start:c');
  expect(wallet('a').deal).toBeUndefined();
  expect(x.deals.map((d) => d.members.map((m) => m.id))).toEqual([['b', 'c']]);
  exchange('c', 'accept');
  expect(wallet('c').deal).toBe(x.deals[0].id);
  expect(wallet('b').deal).toBe(x.deals[0].id);
  exchange('c', 'add', ':blank:1');
  action('b', 'trade:cancel:' + x.deals[0].id);
  expect(wallet('c').deal ?? wallet('b').deal).toBeUndefined();
  expect(blank('c')).toBe(3);
});
it('commits two final confirmations on the identical offer and one sale fee', () => {
  const { action, exchange, x, coins, blank } = fixture([0, 160, 0]);
  action('a', 'trade:start:b');
  exchange('b', 'accept');
  exchange('a', 'add', ':blank:1');
  exchange('b', 'pay', ':100');
  exchange('a', 'lock');
  exchange('b', 'lock');
  exchange('a', 'finish');
  exchange('b', 'finish');
  expect(coins()).toEqual([95, 60, 0]);
  expect(blank('b')).toBe(4);
  expect(x.fees).toBe(5);
});
function pause(value?: string) {
  if (value === undefined) delete process.env.WORLD_MARKET_PAUSE;
  else process.env.WORLD_MARKET_PAUSE = value;
}
it('pauses each function alone and still gives back what is held', () => {
  const before = process.env.WORLD_MARKET_PAUSE;
  try {
    const names = ['orders', 'sell', 'buy', 'bid', 'trade'];
    const messages = ['đơn thợ', 'đăng tin', 'mua ngay', 'đặt giá', 'trao tay'].map((s) => 'Tạm ngừng ' + s);
    for (const [i, name] of names.entries()) {
      pause();
      const { action, exchange, x, coins, blank, wallet, advance } = fixture([100, 100, 200]);
      action('a', 'sell:buy:blank:1:20');
      action('a', 'sell:bid:blank:1:20');
      const [shop, auction] = x.sales.map((l) => l.id);
      action('b', 'bid:' + auction + ':1:30');
      action('a', 'trade:start:c');
      exchange('c', 'accept');
      exchange('c', 'pay', ':50');
      const orders = [
        () => action('b', 'order'),
        () => action('b', 'sell:buy:blank:1:9'),
        () => action('c', 'buy:' + shop + ':1'),
        () => action('c', 'bid:' + auction + ':2:40'),
        () => exchange('a', 'add', ':blank:1'),
      ];
      pause(name);
      for (const [k, order] of orders.entries())
        if (k === i) expect(order, name).toThrow(messages[i]);
        else expect(order, name + ' · ' + names[k]).not.toThrow();
      const sold = i !== 2,
        price = i === 3 ? 30 : 40;
      if (!sold) action('a', 'cancel:' + shop);
      advance(day);
      action('', '');
      expect(x.sales).toHaveLength(0);
      expect(x.deals).toHaveLength(0);
      expect(wallet('a').deal ?? wallet('c').deal).toBeUndefined();
      expect(coins()[2]).toBe(200 - (sold ? 20 : 0) - (i === 3 ? 0 : 40));
      expect(coins()[1]).toBe(100 - (i === 1 ? 0 : 2) - (i === 3 ? 30 : 0));
      expect(coins()[0]).toBe(96 + (sold ? 19 : 0) + price - 2);
      expect(blank('a') + blank('b') + blank('c')).toBe(9);
    }
  } finally {
    pause(before);
  }
});
it('returns coins and goods in time after every feature was switched off', () => {
  const { action, exchange, x, coins, blank, get, people, advance } = fixture([100, 100, 100]);
  action('a', 'sell:buy:blank:1:20');
  action('b', 'sell:bid:blank:1:20');
  action('c', 'bid:' + x.sales[1].id + ':1:30');
  action('a', 'trade:start:b');
  exchange('b', 'accept');
  exchange('a', 'pay', ':60');
  exchange('b', 'add', ':blank:2');
  for (const { hero } of people.values()) unlock(hero, [], 0);
  action('', '');
  expect(x.deals).toHaveLength(0);
  expect(coins()).toEqual([98, 98, 70]);
  expect(blank('b')).toBe(2);
  expect(() => action('a', 'cancel:' + x.sales[0].id)).toThrow('Chưa mở tính năng');
  advance(day);
  action('', '');
  expect(x.sales).toHaveLength(0);
  expect(coins()).toEqual([98, 98 + 28, 70]);
  expect([blank('a'), blank('b'), blank('c')]).toEqual([3, 2, 4]);
  unlock(get('a'), [...features], 0);
  action('a', 'sell:buy:blank:3:20');
});
it('tells an invited player at once and leaves what they are doing alone', async () => {
  const asked: HallRequest[] = [],
    heroes = new Map<string, Hero>();
  const store = {
    restore: async () => null,
    restoreGate: async () => null,
    hall: async (r: HallRequest) => {
      asked.push(r);
      // The same request once more is answered from the log and changes nobody.
      const again = asked.filter((o) => o.key === r.key).length > 1;
      const rows = r.cmd === 'read' || again ? [] : [{ id: r.id, hero: heroes.get(r.id)!, message: 'Đã mời trao đổi' }];
      return { rows, view: { at: asked.length }, message: 'Đã mời trao đổi' };
    },
  };
  const fail = vi.fn();
  const game = new WorldGame(store as unknown as WorldStore, fail, 4, async (boot, emit) => {
    const region = new Region(boot, emit);
    return { send: (m) => region.handle(m), ask: async (q) => region.ask(q), dispose: () => {} };
  });
  await game.open();
  const enter = (id: string) => {
    const socket = new EventEmitter(),
      replies: Reply[] = [],
      send = (payload: string | Uint8Array) => typeof payload === 'string' && replies.push(JSON.parse(payload));
    const ws = Object.assign(socket, { readyState: WebSocket.OPEN, bufferedAmount: 0, send, close: () => {} });
    const hero = freshHero(id);
    unlock(hero, [...features], 0);
    heroes.set(id, hero);
    game.join(ws as unknown as WebSocket, { id, hero, place: initial(), receipt: '' }, false, '');
    const { epoch } = replies.find((r) => r.op === 'welcome')!;
    replies.length = 0;
    let seq = 0;
    const act = (arg: string, key = 'k') =>
      socket.emit('message', JSON.stringify({ op: 'action', id: key, epoch, seq: ++seq, version: 0, arg }));
    return { hero, replies, act };
  };
  const [a, b, c] = ['An', 'Hạ', 'Lam'].map(enter);
  social(c.hero)!.muted.push('An');
  a.act('hall:market:trade:start:Hạ');
  await vi.waitFor(() => expect(b.replies.some((r) => r.op === 'hall')).toBe(true));
  const notice = b.replies.find((r) => r.op === 'notice');
  expect(notice?.message).toContain('An mời trao đổi');
  expect(asked).toHaveLength(2);
  expect(asked[1]).toMatchObject({ id: 'Hạ', cmd: 'read' });
  for (const field of ['near', 'close'] as const) expect(asked[1][field]).toEqual(['An', 'Lam']);
  expect(c.replies.some((r) => r.op === 'notice' || r.op === 'hall')).toBe(false);
  const told = () => b.replies.filter((r) => r.op === 'notice').length;
  a.act('hall:market:trade:start:Hạ');
  await vi.waitFor(() => expect(asked).toHaveLength(3));
  social(b.hero)!.blocks.push({ id: 'An', name: 'An' });
  a.act('hall:market:trade:start:Hạ', 'other');
  await vi.waitFor(() => expect(asked).toHaveLength(4));
  await new Promise((r) => setTimeout(r, 5));
  expect([told(), asked.length]).toEqual([1, 4]);
  expect(fail).not.toHaveBeenCalled();
});
it('keeps a first tap only while its lot is unchanged and names the time left in hours', () => {
  const row = (id: string, over: Partial<SaleView> = {}) => ({ id, revision: 2, bid: false, ...over }) as SaleView;
  const v = { sales: [row('x')], led: [row('y')], own: [row('z'), row('w', { bid: true })] };
  for (const order of ['', 'drop', 'style:1', 'sell:buy:ore:1:9', 'buy:x:2', 'bid:y:2:30', 'cancel:z'])
    expect(stands(order, v), order).toBe(true);
  for (const order of ['buy:x:1', 'bid:y:1:30', 'buy:gone:2', 'cancel:w', 'cancel:x'])
    expect(stands(order, v), order).toBe(false);
  expect(remaining(day)).toBe('24 giờ');
  expect(remaining(1333 * 60000)).toBe('22 giờ 13 phút');
  expect(remaining(59.2 * 60000)).toBe('1 giờ');
  expect(remaining(30000)).toBe('1 phút');
  expect(remaining(-5)).toBe('0 phút');
});
/** Linked players at the dock with one free blank each, and the coins they hold already issued. */
async function traders(current: () => WorldStore, db: pg.Client, amounts: number[]) {
  const players = await Promise.all(
    amounts.map(async (n, i) => {
      const token = await current().create(['Yên', 'Lâm', 'An'][i]),
        { id } = await current().lookup(token);
      await current().command(id, 'seed', 'seed', 0, (h) => {
        h.linked = true;
        h.quests.push('lake');
        h.journey!.wallet!.coins = n;
        add(h.journey!.bench!, 'blank', 1, false);
        return '';
      });
      await db.query(
        "insert into world_identity(issuer,subject,owner,created) values('test',$1,$2,now()-interval '4 days')",
        [id, id],
      );
      return { id, read: async () => (await current().lookup(token)).hero };
    }),
  );
  const ids = players.map((p) => p.id),
    live = Object.fromEntries(ids.map((id) => [id, { ...origin, epoch: id }]));
  const issued = amounts.reduce((a, b) => a + b, 0);
  await db.query("update world_hall set state=jsonb_set(state,'{exchange}',$1)", [{ ...emptyMarket(), issued }]);
  const book = async () => (await db.query("select state->'exchange' x from world_hall")).rows[0].x;
  const clients = players.map(({ id, read }) => ({
    id,
    read,
    wallet: async () => (await read()).journey!.wallet!,
    call: async (cmd: string, key: string = randomUUID(), version?: number) => {
      const r: HallRequest = {
        id,
        key,
        cmd: 'market:' + cmd,
        version: version ?? (await read()).version,
        near: [],
        close: ids.filter((i) => i !== id),
        dock: ids,
        live,
      };
      return current().hall(r);
    },
  }));
  return { clients, live, book, difference: async () => (await auditMarket(db, await book())).difference };
}
it.skipIf(!process.env.WORLD_TEST_DB)(
  'reconciles after concurrent purchases, ACK loss, restart and a one-coin discrepancy',
  () =>
    isolated(async (current, reopen, pg) => {
      const { clients, book, difference } = await traders(current, pg, [20, 160, 160]);
      const [a, b, c] = clients;
      const sale = await a.call('sell:buy:blank:1:100', 'list');
      const buy = 'buy:' + sale.view!.market!.own[0].id + ':1';
      const result = await Promise.allSettled([b.call(buy, 'buy'), c.call(buy, 'buy')]);
      expect(result.filter((x) => x.status === 'fulfilled')).toHaveLength(1);
      const [winner, loser] = result[0].status === 'fulfilled' ? [b, c] : [c, b];
      await reopen();
      await winner.call(buy, 'buy', 1);
      expect((await a.wallet()).coins).toBe(113);
      expect(await difference()).toBe(0);
      const kept = (await loser.call('sell:buy:blank:1:9')).view!.market!.own[0].id;
      const due = (await winner.call('sell:bid:blank:2:10')).view!.market!.own[0].id;
      await a.call('bid:' + due + ':1:10');
      await pg.query("update world_character set hero=jsonb_set(hero,'{journey,wallet,coins}','104') where id=$1", [
        a.id,
      ]);
      expect(await difference()).toBe(1);
      // Checked within the last minute, so ask again as a server that has just started.
      await reopen();
      await expect(a.call('style:0')).rejects.toThrow(/đối soát/);
      // What was agreed before the difference still comes to its end.
      await loser.call('cancel:' + kept);
      await pg.query("update world_hall set state=jsonb_set(state,'{exchange,sales,0,expires}','1')");
      await current().maintain();
      expect((await book()).sales).toEqual([]);
      expect([(await loser.wallet()).coins, (await winner.wallet()).coins]).toEqual([158, 58 + 9]);
      expect(lot((await loser.read()).journey!.bench!, 'blank').free).toBe(1);
      expect(lot((await a.read()).journey!.bench!, 'blank').free).toBe(2);
      expect(await difference()).toBe(1);
      await expect(a.call('style:0')).rejects.toThrow(/đối soát/);
    }),
);
it.skipIf(!process.env.WORLD_TEST_DB)('pays a craft order once when it is handed in again after a restart', () =>
  isolated(async (current, reopen, pg) => {
    const { clients, book } = await traders(current, pg, [10]);
    const [a] = clients;
    const script = new URL('../../scripts/verify/world-audit.mjs', import.meta.url).href;
    const { checkWallets } = await import(/* @vite-ignore */ script);
    const audit = async () => {
      const { issued, available, difference, missing, unbalanced } = await checkWallets(pg);
      return { issued, available, difference, missing, unbalanced };
    };
    const change = async (key: string, apply: Parameters<WorldStore['command']>[4]) =>
      current().command(a.id, key, 'test', (await a.read()).version, apply);
    await change('ready', (h) => {
      h.xp = 1200;
      h.owned.push('link');
      return '';
    });
    await a.call('order');
    for (const [k, i] of [0, 0, 1].entries())
      await change('gather-' + k, (h) =>
        work(h, { area: 'shore', ...marks('shore')[i ? 'bridge' : 'grove'] }, 'gather:' + i, (k + 1) * day),
      );
    expect((await a.wallet()).job?.nodes).toEqual([0, 0, 1]);
    const { version } = await a.read();
    // The same request comes twice at once, and again after the reply was lost and the service has restarted.
    const [first, second] = await Promise.all([a.call('deliver', 'give', version), a.call('deliver', 'give', version)]);
    expect(first.message).toBe('+50 đồng · 1/6 đơn');
    const paid = { hero: await a.read(), book: await book() };
    expect(paid.hero.journey!.wallet!.coins).toBe(60);
    await reopen();
    const again = await a.call('deliver', 'give', version);
    expect([second.message, again.message]).toEqual([first.message, first.message]);
    await expect(a.call('deliver')).rejects.toThrow('Cần 3 nguyên liệu');
    expect({ hero: await a.read(), book: await book() }).toEqual(paid);
    expect(await audit()).toEqual({ issued: 60, available: 60, difference: 0, missing: 0, unbalanced: false });
    const { rows } = await pg.query("select actor from world_hall_log where op='market:deliver'");
    expect(rows).toEqual([{ actor: a.id }]);
  }),
);
it.skipIf(!process.env.WORLD_TEST_DB)('stops a rollback at whatever the version before cannot give back', () =>
  isolated(async (current, _reopen, pg) => {
    const script = await readFile(new URL('../../scripts/k3s.sh', import.meta.url), 'utf8');
    const query = /\\if :hall\n([^\\]+)\\else\nSELECT '([^']+)';/.exec(script)!,
      held = async () => Object.values((await pg.query(query[1])).rows[0])[0];
    expect(await held()).toBe(query[2]);
    expect(script).toContain(`[ "$held" = '${query[2]}' ]`);
    const { clients } = await traders(current, pg, [10, 10, 10]);
    await clients[2].call('sell:buy:blank:1:9');
    await clients[0].call('trade:start:' + clients[1].id);
    expect(await held()).toBe('1 lots, 1 trades');
  }),
);
it('keeps goods out of an order that the released version could not read', () => {
  const h = freshHero('An');
  unlock(h, [...features], 0);
  h.journey!.wallet!.job = { since: 1, nodes: [] };
  for (let i = orderPoints; i < deposits.length; i++) expect(reserveHarvest(h, i)).toBe(false);
  expect(deposits.length).toBeGreaterThan(orderPoints);
  expect([0, 7, 0].map((i) => reserveHarvest(h, i))).toEqual([true, true, true]);
  expect(h.journey!.wallet!.job.nodes).toEqual([0, 7, 0]);
});
it.skipIf(!process.env.WORLD_TEST_DB)('pays a direct trade once when the last confirmation is sent again', () =>
  isolated(async (current, reopen, pg) => {
    const { clients, book, difference } = await traders(current, pg, [10, 160]);
    const [a, b] = clients;
    await a.call('trade:start:' + b.id);
    const step = async (who: typeof a, op: string, extra = '', key?: string) => {
      const d = (await book()).deals[0];
      return who.call('trade:' + op + ':' + d.id + ':' + d.revision + extra, key);
    };
    await step(b, 'accept');
    await step(a, 'add', ':blank:1');
    await step(b, 'pay', ':100');
    await step(a, 'lock');
    await step(b, 'lock');
    await step(b, 'finish');
    const d = (await book()).deals[0],
      last = 'trade:finish:' + d.id + ':' + d.revision;
    const { version } = await a.read();
    const [first, second] = await Promise.all([a.call(last, 'last', version), a.call(last, 'last', version)]);
    expect(second.message).toBe(first.message);
    const blanks = async (who: typeof a) => lot((await who.read()).journey!.bench!, 'blank').free;
    const end = async () => ({
      coins: [(await a.wallet()).coins, (await b.wallet()).coins],
      blanks: [await blanks(a), await blanks(b)],
      held: [(await a.wallet()).deal, (await b.wallet()).deal],
      book: await book(),
    });
    const paid = await end();
    expect(paid).toMatchObject({ coins: [105, 60], blanks: [0, 2], book: { fees: 5, deals: [] } });
    expect(paid.held).toEqual([undefined, undefined]);
    await reopen();
    expect((await a.call(last, 'last', version)).message).toBe(first.message);
    await expect(a.call(last)).rejects.toThrow('không còn hiệu lực');
    await expect(b.call(last)).rejects.toThrow('không còn hiệu lực');
    expect(await end()).toEqual(paid);
    expect(await difference()).toBe(0);
  }),
);
it.skipIf(!process.env.WORLD_TEST_DB)('takes one of two equal bids and settles it once after the service stopped', () =>
  isolated(async (current, reopen, pg) => {
    const { clients, book, difference } = await traders(current, pg, [20, 160, 160]);
    const [a, b, c] = clients;
    const id = (await a.call('sell:bid:blank:1:100')).view!.market!.own[0].id,
      bid = 'bid:' + id + ':1:100';
    const result = await Promise.allSettled([b.call(bid), c.call(bid)]);
    expect(result.map((r) => r.status).sort()).toEqual(['fulfilled', 'rejected']);
    const [winner, loser] = result[0].status === 'fulfilled' ? [b, c] : [c, b];
    expect((await book()).sales).toMatchObject([{ leader: winner.id, price: 100, revision: 2 }]);
    expect([(await winner.wallet()).coins, (await loser.wallet()).coins]).toEqual([60, 160]);
    // The end passes while nothing runs.
    await pg.query("update world_hall set state=jsonb_set(state,'{exchange,sales,0,expires}','1')");
    await reopen();
    await expect(loser.call('bid:' + id + ':2:105')).rejects.toThrow('đã đóng');
    for (let i = 0; i < 2; i++) {
      await current().maintain();
      expect(await book()).toMatchObject({ fees: 7, sales: [] });
      const all = [a, winner, loser];
      expect(await Promise.all(all.map(async (p) => (await p.wallet()).coins))).toEqual([113, 60, 160]);
      const blanks = all.map(async (p) => lot((await p.read()).journey!.bench!, 'blank').free);
      expect(await Promise.all(blanks)).toEqual([0, 2, 1]);
    }
    expect((await winner.wallet()).history.filter((r) => r.id === id)).toHaveLength(2);
    expect(await difference()).toBe(0);
  }),
);

it('adds up every wallet once a minute instead of for every order, and looks again soon after a difference', async () => {
  let scans = 0,
    coins = 40;
  const x = { ...emptyMarket(), issued: 40 },
    query = async () => (scans++, { rows: [{ x, available: String(coins) }] }),
    db = { query } as unknown as import('pg').Client;
  const books = new Books((job) => job(db)),
    // It runs beside the orders, so the answer is there for the next one.
    check = async (t: number) => {
      books.tend(true, async () => ({ id: 1, at: t }), t);
      await books.settled();
      books.check(t);
    };
  expect(() => books.check(-1)).toThrow(/đối soát/);
  await books.settled();
  scans = 0;
  await books.look(0);
  for (let t = 0; t < 60000; t += 1000) await check(t);
  expect(scans).toBe(1);
  coins = 41;
  await expect(check(60000)).rejects.toThrow(/đối soát/);
  coins = 40;
  await expect(check(61000)).rejects.toThrow(/đối soát/);
  expect(scans).toBe(2);
  await check(65000);
  expect(scans).toBe(3);
  expect(books.coins).toMatchObject({ issued: 40, available: 40, difference: 0, at: 65000 });
});

it('keeps purchased trim separate from trade goods and never charges for equipping it', () => {
  const { action, wallet, get, x } = fixture([340, 0, 0]);
  const hero = get('a');
  for (const k of [0, 1, 2, 3]) {
    expect(() => action('a', 'show:' + k)).toThrow();
    action('a', 'style:' + k);
    expect(wornFinery(hero, k)).toBe(true);
    expect(() => action('a', 'style:' + k)).toThrow();
    action('a', 'hide:' + k);
    expect(wornFinery(hero, k)).toBe(false);
    expect(() => action('a', 'hide:' + k)).toThrow();
    action('a', 'show:' + k);
    expect(wornFinery(hero, k)).toBe(true);
    expect(wornFinery(get('b'), k)).toBe(false);
  }
  expect(wallet('a').coins).toBe(0);
  expect(x.fees).toBe(340);
  expect(wallet('a').hidden).toEqual([]);
  hero.journey!.active = false;
  expect(wornFinery(hero, 2)).toBe(false);
  expect(wallet('a').cosmetics).toEqual([0, 1, 2, 3]);
});
it('does not tell a buyer why the seller may not trade', () => {
  const { action, x, get } = fixture([500, 500, 0]);
  action('a', 'sell:buy:blank:1:100');
  const [sale] = x.sales;
  get('a').journey!.friends!.restricted = Infinity;
  const buy = () => action('b', 'buy:' + sale.id + ':' + sale.revision);
  expect(buy).toThrow('Người này chưa trao đổi được');
  delete get('a').journey!.friends!.restricted;
  get('b').journey!.friends!.restricted = Infinity;
  expect(buy).toThrow('Đang bị hạn chế trao đổi');
});
