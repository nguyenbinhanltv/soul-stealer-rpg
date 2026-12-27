import { expect, it } from 'vitest';
import { randomUUID } from 'node:crypto';
import { features, unlock } from '../../src/world/journey';
import { freshHero } from '../../src/world/build';
import { add, lot, work } from '../../src/world/workshop';
import { marketLock, day, wornFinery } from '../../src/world/market';
import { marks, origin } from '../../src/world/shore';
import { Hall, newHall, type Person, type HallRequest } from '../../server/world/hall';
import { balance, verifyMarket, emptyMarket, auditMarket, Books } from '../../server/world/exchange';
import { isolated } from './isolated';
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
        cmd: id ? 'market:' + op : 'sweep',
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
it.skipIf(!process.env.WORLD_TEST_DB)(
  'reconciles after concurrent purchases, ACK loss, restart and a one-coin discrepancy',
  () =>
    isolated(async (current, reopen, pg) => {
      const amounts = [20, 160, 160];
      const clients = await Promise.all(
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
          await pg.query(
            "insert into world_identity(issuer,subject,owner,created) values('test',$1,$2,now()-interval '4 days')",
            [id, id],
          );
          const read = async () => (await current().lookup(token)).hero;
          const call = async (cmd: string, key: string = randomUUID(), version?: number) => {
            const r: HallRequest = {
              id,
              key,
              cmd: 'market:' + cmd,
              version: version ?? (await read()).version,
              near: [],
              dock: [id],
            };
            return current().hall(r);
          };
          return { id, read, call };
        }),
      );
      const [a, b, c] = clients;
      await pg.query("update world_hall set state=jsonb_set(state,'{exchange}',$1)", [{ ...emptyMarket(), issued: 340 }]);
      const sale = await a.call('sell:buy:blank:1:100', 'list');
      const buy = 'buy:' + sale.view!.market!.own[0].id + ':1';
      const result = await Promise.allSettled([b.call(buy, 'buy'), c.call(buy, 'buy')]);
      expect(result.filter((x) => x.status === 'fulfilled')).toHaveLength(1);
      const winner = result[0].status === 'fulfilled' ? b : c;
      await reopen();
      await winner.call(buy, 'buy', 1);
      expect((await a.read()).journey!.wallet!.coins).toBe(113);
      const {
        rows: [row],
      } = await pg.query('select state from world_hall');
      expect((await auditMarket(pg, row.state.exchange)).difference).toBe(0);
      await pg.query("update world_character set hero=jsonb_set(hero,'{journey,wallet,coins}','114') where id=$1", [a.id]);
      expect((await auditMarket(pg, row.state.exchange)).difference).toBe(1);
      // Checked within the last minute, so ask again as a server that has just started.
      await reopen();
      await expect(a.call('style:0')).rejects.toThrow(/đối soát/);
    }),
);

it('adds up every wallet once a minute instead of for every order, and looks again soon after a difference', async () => {
  let scans = 0,
    coins = 40;
  const db = { query: async () => (scans++, { rows: [{ available: String(coins) }] }) } as unknown as import('pg').Client;
  const books = new Books(),
    x = { ...emptyMarket(), issued: 40 };
  for (let t = 0; t < 60000; t += 1000) await books.check(db, x, t);
  expect(scans).toBe(1);
  coins = 41;
  await expect(books.check(db, x, 60000)).rejects.toThrow(/đối soát/);
  coins = 40;
  await expect(books.check(db, x, 61000)).rejects.toThrow(/đối soát/);
  expect(scans).toBe(2);
  await books.check(db, x, 65000);
  expect(scans).toBe(3);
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
