import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { readdirSync, readFileSync, rmSync } from 'node:fs';
import { connect, createServer, type AddressInfo, type Socket } from 'node:net';
import { setFlagsFromString } from 'node:v8';
import { runInNewContext } from 'node:vm';
import { build } from 'vite';
import { expect, it, vi } from 'vitest';
import { Books, checkWallets, Reader } from '../../server/world/books';
import { count, flow, recipes as known, type Kind } from '../../server/world/goods';
import type { HallRequest } from '../../server/world/hall';
import { mutation } from '../../server/world/region';
import { emptyMarket } from '../../server/world/exchange';
import { payRun } from '../../server/world/tower';
import { freshHero, grant, recipes, type Hero, type Recipe } from '../../src/world/build';
import { lightPrices } from '../../src/world/community';
import { features, journeyCommand, unlock } from '../../src/world/journey';
import { huntCredit, recordHunt } from '../../src/world/expedition';
import { lampPrice } from '../../src/world/heritage';
import { goods, type Good } from '../../src/world/market';
import { deposits, syncBench, techniques } from '../../src/world/workshop';
import { prizes } from '../../src/world/rift';
import { marks, places } from '../../src/world/shore';
import { isolated } from './isolated';
import { type Said, type Word, detailOf, say, textOf, thing } from '../../src/world/say';

const kinds: Kind[] = [...goods, 'stone', 'piece'];
const forge = { ...places.forge, area: 'shore' as const };
/** Knows every technique and owns enough of everything. */
function smith() {
  const h = freshHero('Uyển');
  unlock(h, [...features], 0);
  Object.assign(h, { xp: 73200, ash: 100000, linked: true, rootKnown: true });
  h.owned.push('sun', 'coal', 'link', 'form');
  h.journey!.story!.choices = [0, 0, 0, 0, 1];
  syncBench(h);
  const b = h.journey!.bench!;
  Object.assign(b, { learned: true, proof: true, grades: [3, 3, 3], skill: [999, 999, 999] });
  for (const good of goods) b.supply[good] = { free: 60, bound: 2 };
  return h;
}
function stockOf(h: Hero) {
  const b = h.journey!.bench!;
  const pieces = [...b.items, ...b.waiting].filter((i) => /^r\d/.test(i.id)).length;
  const chest = Object.fromEntries(goods.map((k) => [k, count(b, k)]));
  return { ...chest, stone: -b.spent, piece: pieces } as Record<Kind, number>;
}
/** What an order really changed, beside what the second book expects of it. */
function both(h: Hero, source: string, command: string, act: () => Said) {
  const old = structuredClone(h),
    was = stockOf(h),
    ash = h.ash,
    note = act(),
    message = textOf(note),
    now = stockOf(h);
  const change = Object.fromEntries(kinds.filter((k) => now[k] !== was[k]).map((k) => [k, now[k] - was[k]]));
  const want = flow(source, command, message, 'me', old.journey?.bench);
  expect(want, command + ' · ' + message).toEqual({ goods: change, ash: h.ash - ash });
  // Its data tells the same without a word of the sentence.
  expect(flow(source, command, '', 'me', old.journey?.bench, false, detailOf(note)), command).toEqual(want);
  return want;
}

it('expects of every order at the forge exactly what the forge takes and gives', () => {
  for (const [i, { id, cost }] of techniques.entries())
    if (Object.keys(cost).length) expect(known[i]).toEqual([id, cost]);
    else expect(known[i]).toBeUndefined();
  const h = smith(),
    b = h.journey!.bench!;
  const shop = (arg: string, where = forge as Parameters<typeof journeyCommand>[1], at = 1e9) =>
    both(h, 'cmd/x', 'path:shop:' + arg, () => journeyCommand(h, where, 'shop:' + arg, at));
  const piece = (op: string, id: string, tail = '') =>
    shop(op + ':' + id + ':' + b.items.find((i) => i.id === id)!.revision + tail);
  for (const i of techniques.keys()) if (known[i]) for (const n of [1, 5]) shop('make:' + i + ':' + n);
  for (const good of ['ore', 'reed', 'blank']) for (const n of [1, 5, 10]) shop('buy:' + good + ':' + n);
  for (const k of [0, 1, 2]) {
    b.grades[k] = 0;
    for (const grade of [1, 2, 3]) expect(shop('learn:' + k + ':' + grade).goods).not.toEqual({});
    shop('order:' + k + ':' + b.orders[k]);
  }
  h.xp = 73200;
  b.issued = 800;
  for (let n = 1; n <= 9; n++) expect(piece('raise', 'sun').goods.stone).toBeLessThan(0);
  expect(piece('line', 'sun', ':0:wide')).toEqual({ goods: {}, ash: 0 });
  expect(piece('line', 'sun', ':0:plain')).toEqual({ goods: {}, ash: 0 });
  expect(piece('line', 'sun', ':0:wide').goods).toEqual({ inscription: -1 });
  piece('line', 'sun', ':0:plain');
  b.supply.inscription = { free: 0, bound: 0 };
  expect(piece('line', 'sun', ':0:wide').ash).toBe(-30);
  piece('equip', 'sun');
  piece('protect', 'sun');
  shop('exchange');
  expect(piece('copy', 'sun').goods).toEqual({ blank: -3, piece: 1 });
  expect(piece('melt', b.items.find((i) => i.id.startsWith('r'))!.id).goods).toEqual({ blank: 1, piece: -1 });
  for (const good of ['seat', 'chime', 'frame', 'mold']) {
    expect(shop('decor:' + good + ':1').goods).toEqual({ [good]: -1 });
    expect(shop('decor:' + good + ':0').goods).toEqual({});
  }
  expect(shop('mould').ash).toBe(-120);
  shop('pattern:1');
  shop('pin:1');
  // The market keeps what is cut for one of its orders, so nothing enters the chest.
  for (const job of [undefined, { since: 0, nodes: [] as number[] }]) {
    h.journey!.wallet!.job = job;
    for (const i of [0, 3]) {
      const point = { ...marks('shore')[deposits[i].id], area: 'shore' as const };
      expect(shop('gather:' + i, point, job ? 2e9 : 1e9).goods).toEqual(job ? {} : { [i ? 'ore' : 'reed']: 1 });
    }
  }
});

it('knows every other price in ash and every reward, and takes an unknown use for nothing', () => {
  for (const id of Object.keys(recipes) as Recipe[]) {
    const h = smith();
    h.owned = (['link', 'sun', 'coal', 'anchor', 'form'] as Recipe[]).filter((o) => o !== id);
    // The receipt keeps the name that the page sends. There `shrine` is the stone where one wakes up again.
    const command = id === 'shrine' ? 'lantern' : id,
      buy = () => mutation(command)(h);
    expect(both(h, 'cmd/x', command, buy).ash).toBe(-recipes[id][1]);
    // The second time it is only put on.
    if (['sun', 'mist', 'coal', 'pearl'].includes(id)) expect(both(h, 'cmd/y', command, buy).ash).toBe(0);
  }
  const waker = smith();
  expect(both(waker, 'cmd/x', 'shrine', () => mutation('shrine', say('tidings.tabletKept'))(waker)).ash).toBe(0);
  for (let n = 0; n < 12; n++) {
    const h = smith();
    h.journey!.heritage!.lamps = n;
    const arg = 'memory:lamp:' + n;
    expect(both(h, 'cmd/x', 'path:' + arg, () => journeyCommand(h, forge, arg, 1)).ash).toBe(-lampPrice(n));
  }
  lightPrices.forEach((price, n) => {
    expect(flow('hall/me/x', 'guild:lamps:' + n, '', 'me')).toEqual({ goods: {}, ash: -price });
    // The others of the guild get a receipt of the same order and pay nothing.
    expect(flow('hall/me/x', 'guild:lamps:' + n, '', 'you')).toEqual({ goods: {}, ash: 0 });
  });
  expect(flow('hall/me/x', 'guild:give:blank', '', 'me').goods).toEqual({ blank: -1 });
  const h = smith();
  for (const kind of ['gate', 'boss', 'late', 'mob'] as const)
    for (let n = 0; n < 7; n++)
      both(h, 'drop/' + kind + n, kind, () => grant(h, { kind, source: kind + n }, () => (n % 2 ? 0.1 : 0.9)));
  // The bar of a rift says what it brings, and brings it.
  const filled = prizes.map((_, prize) => both(h, 'drop/rift' + prize, 'rift', () => grant(h, { kind: 'rift', source: 'rift' + prize, prize })).ash);
  expect(filled).toEqual(prizes.map((p) => p.ash ?? 0));
  h.journey!.hunt!.fraction = 4;
  const wild = { kind: 'mob', source: 'm', camp: 0, automatic: { run: 'r', start: 0, target: '' } } as never;
  both(h, 'drop/m', 'mob', () => huntCredit(h, wild, 1e9, () => 0.1));
  const trip = { id: 'me', run: 'r', start: 0, target: '', seconds: 900, waits: 0, passed: 0, gather: 'ore' } as never;
  both(h, 'hunt/r/900', 'hunt', () => recordHunt(h, trip, 1e9));
  // The Tower brings ash as far as the day allows, and a run that brings nothing is written down as well.
  const paid = ([[1, 210], [12, 210], [12, 20], [12, 0], [500, 210]] as const).map(
    ([wave, left], i) => both(h, 'tower/' + i, 'tower:' + wave + ':0', () => payRun(h, { wave } as never, left)).ash,
  );
  expect(paid).toEqual([0, 33, 20, 0, 210]);
  expect(flow('cmd/x', 'path:shop:gift', '+5 Phôi', 'me')).toEqual({ goods: {}, ash: 0 });
});

it('is told about every place of the game that changes ash', () => {
  // Fails for a new one: write it into server/world/goods.ts, then count it here.
  const found: Record<string, number> = {};
  for (const dir of ['src/world/', 'server/world/'])
    for (const name of readdirSync(dir)) {
      if (!name.endsWith('.ts')) continue;
      const n = readFileSync(dir + name, 'utf8').match(/\bh(ero)?\.ash\s*[-+]?=[^=]/g)?.length;
      if (n) found[dir + name] = n;
    }
  expect(found).toEqual({
    'src/world/build.ts': 2,
    'src/world/heritage.ts': 1,
    'src/world/hunts.ts': 1,
    'src/world/rift.ts': 1,
    'src/world/runs.ts': 1,
    'src/world/workshop.ts': 5,
    'server/world/guilds.ts': 1,
    'server/world/store.ts': 1,
    'server/world/tasks.ts': 1,
    'server/world/tower.ts': 1,
  });
});

it('closes the market while nobody could look for ten minutes, and tells the operator about an old look', async () => {
  let fail = false;
  const db = { query: async () => ({ rows: [{ x: null, available: '0' }] }) } as never;
  const books = new Books(async (job) => (fail ? Promise.reject(Error('away')) : job(db)));
  await books.look(0);
  books.check(0);
  fail = true;
  books.tend(true, async () => ({ id: 1, at: 0 }), 300000);
  await books.settled();
  books.check(300000);
  await books.settled();
  expect(() => books.check(600000)).toThrow(/đối soát/);
  await books.settled();
  expect(books.health(0)).toEqual({ ok: null, at: null, late: false });
});

it('looks once a day, a minute after the start if the last look is old or found something', async () => {
  const log = vi.spyOn(console, 'log').mockImplementation(() => {}),
    warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  try {
    const minute = 60000,
      hour = 60 * minute,
      looks: number[] = [];
    let now = 0,
      result: object | undefined = { unbalanced: false, even: true, goods: {} };
    const start = (last?: { id: number; at: number; ok: boolean; result: never }) => {
      const books = new Books(async () => {
        looks.push(now);
        if (!result) throw Error('away');
        return result as never;
      });
      books.resume(last, now);
      return async (until: number) => {
        looks.length = 0;
        for (; now <= until; now += minute) {
          books.tend(false, async () => ({ id: 1, at: now }), now);
          await books.settled();
        }
        return [...looks];
      };
    };
    expect(await start()(50 * hour)).toEqual([minute, 24 * hour + minute, 48 * hour + minute]);
    const at = now,
      row = { id: 1, at: at - 5 * hour, result: { goods: {} } as never };
    // Restarts in between neither add a look nor put one off.
    expect(await start({ ...row, ok: true })(at + 20 * hour)).toEqual([at + 19 * hour]);
    const again = now;
    expect(await start({ ...row, ok: false })(again + hour)).toEqual([again + minute]);
    result = undefined;
    const away = now;
    expect(await start()(away + 3 * hour)).toEqual([1, 61, 121].map((m) => away + m * minute));
    expect(warn).toHaveBeenCalledWith('World books not checked', 'away');
    expect(log).toHaveBeenCalledTimes(5);
  } finally {
    vi.restoreAllMocks();
  }
});

const url = process.env.WORLD_TEST_DB;
type Db = Parameters<Parameters<typeof isolated>[0]>;
/** A linked fighter at the forge with ore and a trade. */
async function fighter(current: Db[0], pg: Db[2], name: string) {
  const token = await current().create(name),
    { id } = await current().lookup(token),
    device = randomUUID();
  const read = async () => (await current().lookup(token)).hero;
  const order = async (cmd: string, act: (h: Hero) => Word) =>
    current().command(id, randomUUID(), cmd, (await read()).version, act);
  await order('seed', (h) => {
    h.linked = true;
    h.quests.push('lake');
    h.owned.push('link');
    Object.assign(h, { xp: 1200, ash: 100 });
    h.journey!.wallet!.coins = 40;
    h.journey!.bench!.grades = [1, 1, 1];
    h.journey!.bench!.supply.ore = { free: 9, bound: 0 };
    return '';
  });
  await pg.query(
    "insert into world_identity(issuer,subject,owner,created) values('test',$1,$2,now()-interval '4 days')",
    [id, id],
  );
  await pg.query("insert into world_device(id,owner,label,session_hash) values($1,$2,'Fixture',$3)", [
    device,
    id,
    randomUUID(),
  ]);
  const shop = (arg: string, then: (h: Hero) => void = () => {}) =>
    order('path:shop:' + arg, (h) => {
      const said = journeyCommand(h, forge, 'shop:' + arg, Date.now());
      then(h);
      return said;
    });
  const hall = async (cmd: string, key: string = randomUUID(), more: Partial<HallRequest> = {}) =>
    current().hall({
      ...{ cmd, id, key, device, dock: [id], near: [], version: (await read()).version },
      ...more,
    } as HallRequest);
  return { id, read, order, shop, hall };
}
const issue = (pg: Db[2], issued: number) =>
  pg.query("update world_hall set state=jsonb_set(state,'{exchange}',$1)", [{ ...emptyMarket(), issued }]);

it.skipIf(!url)('charges one rein on taming, none on replay or reselection, even across audit windows', () =>
  isolated(async (current, reopen, pg) => {
    const a = await fighter(current, pg, 'Mai');
    await issue(pg, 40);
    await a.order('seed', (h) => {
      h.journey!.story!.side.push(3);
      h.journey!.bench!.supply.reins = { free: 0, bound: 1 };
      return '';
    });
    await current().reconcile();
    expect(current().books.report).toMatchObject({ ok: true, goods: { reins: { opening: 1, closing: 1 } } });
    const version = (await a.read()).version;
    const tame = () => current().command(a.id, 'deer', 'path:pet:deer', version, (h) =>
      journeyCommand(h, { ...marks('lake').shrine, area: 'lake' }, 'pet:deer', Date.now()));
    await tame();
    await tame();
    const choose = () => a.order('path:pet:deer', (h) =>
      journeyCommand(h, { ...places.dock, area: 'shore' }, 'pet:deer', Date.now()));
    await choose();
    await reopen();
    expect((await a.read()).journey!.stable!.owned).toEqual(['deer']);
    await current().reconcile();
    expect(current().books.report).toMatchObject({
      ok: true, wrongReceipts: 0, goods: { reins: { opening: 1, used: 1, closing: 0, difference: 0 } },
    });
    await choose();
    await current().reconcile();
    expect(current().books.report).toMatchObject({ ok: true, wrongReceipts: 0, goods: { reins: { used: 0 } } });
    // A later receipt pretending to be another taming must still be caught.
    await a.order('path:pet:deer', (h) => {
      h.journey!.bench!.supply.reins!.bound++;
      return 'Đồng hành · Hươu tuyết';
    });
    expect(await checkWallets(pg)).toMatchObject({ unbalanced: true, wrongReceipts: 1 });
  }),
);

it.skipIf(!url)('finds a craft that wrote the wrong amount into its own receipt, every day until it is cleared', () =>
  isolated(async (current, reopen, pg) => {
    const alert = vi.spyOn(console, 'warn').mockImplementation(() => {}),
      line = vi.spyOn(console, 'log').mockImplementation(() => {});
    try {
      const a = await fighter(current, pg, 'Lâm');
      await issue(pg, 40);
      // The first look takes what is there for the opening stock.
      await current().reconcile();
      expect(current().books.report).toMatchObject({ ok: true, goods: { ore: { opening: 9, closing: 9, gained: 0 } } });
      expect(line).toHaveBeenCalledTimes(1);
      await a.shop('make:5:1');
      await a.shop('buy:ore:5');
      await current().reconcile();
      expect(current().books.report).toMatchObject({
        ...{ ok: true, wrongReceipts: 0, ash: { opening: 100, used: 25, gained: 0, closing: 75, difference: 0 } },
        goods: {
          ore: { opening: 9, gained: 5, used: 3, closing: 11, difference: 0 },
          silver: { opening: 0, gained: 1, used: 0, closing: 1, difference: 0 },
        },
      });
      // The hero and the receipt agree with each other, only not with the recipe.
      await a.shop('make:5:1', (h) => h.journey!.bench!.supply.silver!.free++);
      await a.order('path:shop:buy:reed:1', (h) => {
        h.ash -= 4;
        h.journey!.bench!.supply.reed = { free: 0, bound: 1 };
        return '1 Đốt trúc khóa · −5 tro';
      });
      const refs: string[] = [];
      expect(await checkWallets(pg, { refs })).toMatchObject({
        ...{ unexplainedStock: 0, unexplainedAsh: 0, difference: 0, wrongReceipts: 2, unbalanced: true, even: false },
        goods: { silver: { opening: 1, gained: 1, closing: 3, difference: 1 }, ore: { used: 3, difference: 0 } },
        ash: { opening: 75, used: 5, closing: 71, difference: 1 },
      });
      expect(refs).toHaveLength(2);
      expect(refs[0]).toMatch(new RegExp('^' + a.id + ' cmd/'));
      expect(alert).not.toHaveBeenCalled();
      await current().reconcile();
      expect(alert).toHaveBeenCalledTimes(1);
      const [title, detail] = alert.mock.calls[0];
      expect(title).toBe('ALERT World books differ');
      expect(JSON.parse(detail)).toMatchObject({ ok: false, wrongReceipts: 2, goods: { silver: { difference: 1 } } });
      // The log leaves the house more easily than the database does.
      expect(detail).not.toContain(a.id);
      const { rows } = await pg.query('SELECT ok,settled,result FROM world_audit ORDER BY id');
      expect(rows.map((r) => [r.ok, r.settled])).toEqual([[true, true], [true, true], [false, false]]);
      expect(rows[2].result.refs).toEqual(refs);
      // Another process starts from the same line, and tomorrow says the same again.
      await reopen();
      expect(current().books.health()).toMatchObject({ ok: false, late: false });
      await a.shop('make:5:1');
      await current().reconcile();
      expect(current().books.report).toMatchObject({
        ...{ ok: false, wrongReceipts: 2 },
        goods: { silver: { difference: 1 } },
      });
      // After somebody has looked into it the next look goes on from there.
      await pg.query('UPDATE world_audit SET settled=true WHERE id=(SELECT max(id) FROM world_audit)');
      await a.shop('make:5:1');
      await current().reconcile();
      expect(current().books.report).toMatchObject({
        ...{ ok: true, wrongReceipts: 0 },
        goods: { silver: { opening: 4, gained: 1, closing: 5, difference: 0 } },
      });
      expect(current().books.health()).toMatchObject({ ok: true, late: false });
      expect(current().books.health(Date.now() + 3 * 86400000)).toMatchObject({ ok: true, late: true });
    } finally {
      vi.restoreAllMocks();
    }
  }),
);

it.skipIf(!url)('follows goods through the market, and does not take a change by hand for a trade', () =>
  isolated(async (current, _reopen, pg) => {
    vi.spyOn(console, 'log').mockImplementation(() => {});
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    try {
      const [a, b] = [await fighter(current, pg, 'Lâm'), await fighter(current, pg, 'Yên')];
      await issue(pg, 80);
      await current().reconcile();
      await a.hall('market:sell:buy:ore:3:10');
      await a.hall('market:sell:buy:ore:2:10');
      await current().reconcile();
      expect(current().books.report!.goods.ore).toEqual({
        ...{ opening: 18, gained: 0, used: 0, closing: 18, held: 5, difference: 0 },
      });
      const [first, last] = (await a.hall('read')).view!.market!.own;
      await b.hall('market:buy:' + first.id + ':1');
      await a.hall('market:cancel:' + last.id);
      // An order of the market keeps what is cut for it and gives it back when it is dropped.
      await a.hall('market:order');
      await a.order('path:shop:gather:3', (h) => {
        h.journey!.wallet!.job!.nodes.push(3);
        return 'Quặng · Đã dành cho đơn thợ 1/3';
      });
      await a.hall('market:drop');
      await current().reconcile();
      expect(current().books.report).toMatchObject({
        ...{ ok: true, wrongReceipts: 0, difference: 0 },
        goods: { ore: { opening: 18, gained: 1, used: 0, closing: 19, held: 0, difference: 0 } },
      });
      const { rows } = await pg.query(
        "SELECT changes->'moved' AS moved FROM world_hall_log WHERE op LIKE 'market:%' ORDER BY id",
      );
      expect(rows.map((r) => r.moved.map((m: { n: number }) => m.n))).toEqual([[-3], [-2], [3], [2], [], [1]]);
      // Goods that lie at the market belong to the balance as well.
      await a.hall('market:sell:buy:ore:4:10');
      await pg.query("UPDATE world_hall SET state=jsonb_set(state,'{exchange,sales,0,n}','6')");
      await current().reconcile();
      expect(current().books.report).toMatchObject({
        ...{ ok: false },
        goods: { ore: { closing: 21, held: 6, difference: 2 } },
      });
      // What a release did that wrote down no movements is taken as it is.
      await pg.query("UPDATE world_hall_log SET changes=changes-'moved' WHERE op LIKE 'market:%'");
      await pg.query("UPDATE world_hall SET state=jsonb_set(state,'{exchange,sales,0,n}','4')");
      expect(await checkWallets(pg)).toMatchObject({ unbalanced: false, goods: { ore: { closing: 19, held: 4 } } });
    } finally {
      vi.restoreAllMocks();
    }
  }),
);

it.skipIf(!url)('knows what a guild order takes, whatever an altered client writes behind it', () =>
  isolated(async (current, _reopen, pg) => {
    vi.spyOn(console, 'log').mockImplementation(() => {});
    try {
      const a = await fighter(current, pg, 'Hạ');
      await a.order('seed', (h) => {
        h.ash = 1000;
        h.journey!.bench!.supply.blank = { free: 0, bound: 5 };
        return '';
      });
      await issue(pg, 40);
      await a.hall('guild:create:0:Lửa');
      await pg.query("UPDATE world_hall SET state=jsonb_set(state,'{guilds,0,stage}','1')");
      await current().reconcile();
      for (const cmd of ['give:blank', 'give:blank:', 'give:blank:x:y', 'lamps:0', 'lamps:1:x'])
        await a.hall('guild:' + cmd);
      expect(await checkWallets(pg)).toMatchObject({
        ...{ unbalanced: false, wrongReceipts: 0, ash: { used: lightPrices[0] + lightPrices[1], difference: 0 } },
        goods: { blank: { used: 3, difference: 0 } },
      });
    } finally {
      vi.restoreAllMocks();
    }
  }),
);

it.skipIf(!url)('gives up a look whose connection went silent, and keeps no answer of an earlier one', async () => {
  const dsn = new URL(url!),
    port = +dsn.port,
    sockets: Socket[] = [];
  let silent = false;
  const between = createServer((near) => {
    const far = connect(port, dsn.hostname);
    for (const [from, to] of [[near, far], [far, near]]) {
      sockets.push(from);
      from.on('error', () => {}).on('data', (part) => silent || to.write(part));
    }
  });
  await once(between.listen(0, '127.0.0.1'), 'listening');
  dsn.port = String((between.address() as AddressInfo).port);
  const reader = new Reader(dsn.href, 200);
  try {
    const answers: WeakRef<object>[] = [];
    for (let i = 0; i < 5; i++)
      answers.push(new WeakRef(await reader.read(async (db) => (await db.query('SELECT 1')).rows)));
    setFlagsFromString('--expose-gc');
    const collect = runInNewContext('gc') as () => void;
    await vi.waitFor(() => {
      collect();
      expect(answers.filter((r) => r.deref())).toHaveLength(0);
    });
    const lost = reader.read((db) => {
      silent = true;
      return db.query('SELECT 1');
    });
    await expect(lost).rejects.toThrow('timeout');
  } finally {
    reader.close();
    for (const s of sockets) s.destroy();
    between.close();
  }
});

it.skipIf(!url)('never lets saving wait for a look at the books', () =>
  isolated(async (current, reopen, pg) => {
    vi.spyOn(console, 'log').mockImplementation(() => {});
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    try {
      const a = await fighter(current, pg, 'Lâm');
      await issue(pg, 40);
      // Holds up the look for as long as this transaction stands, and nothing else.
      await pg.query('BEGIN');
      await pg.query('LOCK TABLE world_audit IN ACCESS EXCLUSIVE MODE');
      let done = false;
      const look = current()
        .reconcile()
        .then(() => (done = true));
      await a.shop('make:5:1');
      await a.hall('market:sell:buy:ore:1:10');
      await current().maintain();
      expect(done).toBe(false);
      await pg.query('COMMIT');
      await look;
      expect(current().books.report!.ok).toBe(true);
      const readers = `SELECT 1 FROM pg_stat_activity
        WHERE application_name='world-books' AND datname=current_database()`;
      await vi.waitFor(async () => expect((await pg.query(readers)).rowCount).toBe(0));
      // A pod that ends does not wait for one either.
      await pg.query('BEGIN');
      await pg.query('LOCK TABLE world_audit IN ACCESS EXCLUSIVE MODE');
      const cut = current().reconcile();
      const start = Date.now();
      await current().close();
      await cut;
      expect(Date.now() - start).toBeLessThan(2000);
      expect(warn).toHaveBeenLastCalledWith('World books not checked', 'Closed');
      await pg.query('ROLLBACK');
      expect((await pg.query('SELECT 1 FROM world_audit')).rowCount).toBe(1);
      await reopen().catch(() => {});
    } finally {
      vi.restoreAllMocks();
    }
  }),
);

it.skipIf(!url)('shows support the same last answer without another look, and nobody else', () =>
  isolated(async (current, _reopen, pg) => {
    vi.spyOn(console, 'log').mockImplementation(() => {});
    const staff = process.env.WORLD_SUPPORT_IDS;
    try {
      const [a, b] = [await fighter(current, pg, 'Lâm'), await fighter(current, pg, 'Yên')];
      process.env.WORLD_SUPPORT_IDS = a.id;
      await issue(pg, 80);
      await current().books.look();
      await current().reconcile();
      const { coins, report } = current().books;
      const plant = "UPDATE world_character SET hero=jsonb_set(hero,'{journey,wallet,coins}','41') WHERE id=$1";
      await pg.query(plant, [b.id]);
      const seen = (await a.hall('read')).view!.market!;
      expect(seen.audit).toEqual(coins);
      expect(seen.audit).toMatchObject({ available: 80, difference: 0 });
      expect(seen.books).toEqual(report);
      const other = (await b.hall('read')).view!.market!;
      expect(other.audit ?? other.books).toBeUndefined();
      await current().books.look();
      await expect(b.hall('market:sell:buy:ore:1:10')).rejects.toThrow(/đối soát/);
    } finally {
      if (staff === undefined) delete process.env.WORLD_SUPPORT_IDS;
      else process.env.WORLD_SUPPORT_IDS = staff;
      vi.restoreAllMocks();
    }
  }),
);

it.skipIf(!url)('makes up for goods once, with two people from support and never above what was delivered', () =>
  isolated(async (current, reopen, pg) => {
    const { WORLD_SUPPORT_IDS: staff, WORLD_MARKET_PAUSE: pause } = process.env;
    vi.spyOn(console, 'log').mockImplementation(() => {});
    try {
      const people = [];
      for (const name of ['Hạ', 'Lâm', 'Yên', 'Bình']) people.push(await fighter(current, pg, name));
      const [a, b, c, d] = people;
      process.env.WORLD_SUPPORT_IDS = [a.id, b.id, c.id].join(',');
      await issue(pg, 160);
      await current().reconcile();
      await d.hall('market:sell:buy:ore:3:10');
      const [sale] = (await d.hall('read')).view!.market!.own;
      await a.hall('market:buy:' + sale.id + ':1');
      const ore = async () => (await a.read()).journey!.bench!.supply.ore!.free;
      expect(await ore()).toBe(12);
      const [got] = (await a.read()).journey!.wallet!.history;
      expect(got).toMatchObject({ id: sale.id, parcel: { lines: [{ good: 'ore', n: 3 }] } });
      // Whoever sold it received coins and no goods.
      await expect(d.hall('review:missing:' + sale.id + ':1')).rejects.toThrow();
      for (const odd of ['3', '-1', ''])
        await expect(a.hall('review:missing:' + sale.id + ':' + odd), odd).rejects.toThrow();
      await a.hall('review:missing:' + sale.id + ':1');
      await expect(a.hall('review:missing:' + sale.id + ':1')).rejects.toThrow();
      const [ticket] = (await b.hall('read')).view!.cases!;
      expect(ticket).toMatchObject({
        target: { id: a.id },
        parcel: { ref: sale.id, question: 1, lines: [{ good: 'ore', n: 3 }] },
      });
      // One person alone cannot close it as if it were a report.
      await expect(b.hall('safe:resolve:' + ticket.id)).rejects.toThrow();
      const offer = 'review:offer:' + ticket.id + ':0:ore:';
      const wrong = ['0:ore:4', '0:ore:0', '0:ore:1.5', '0:ore:-1', '0:ore:', '0:ore', '0:gem:1', '0:stone:1', '3:ore:1'];
      for (const odd of wrong)
        await expect(b.hall('review:offer:' + ticket.id + ':' + odd), odd).rejects.toThrow();
      await expect(a.hall(offer + 2)).rejects.toThrow();
      await expect(d.hall(offer + 2)).rejects.toThrow();
      const { proposal } = (await b.hall(offer + 2)).view!.cases![0].parcel!;
      await expect(c.hall(offer + 1)).rejects.toThrow(/đang chờ/);
      const accept = 'review:accept:' + ticket.id + ':' + proposal!.code;
      await expect(b.hall(accept)).rejects.toThrow();
      await expect(a.hall(accept)).rejects.toThrow();
      await expect(c.hall(accept + 'x')).rejects.toThrow();
      process.env.WORLD_MARKET_PAUSE = 'refund';
      await expect(c.hall(accept)).rejects.toThrow(/ngừng/);
      delete process.env.WORLD_MARKET_PAUSE;
      // The case repeats what the wallet showed. The ledger decides.
      const claim = async (n: number) =>
        pg.query("UPDATE world_hall SET state=jsonb_set(state,'{cases,0,parcel,proposal,n}',$1)", [n]);
      await claim(9);
      await expect(c.hall(accept)).rejects.toThrow('Lần giao gốc không khớp');
      await claim(2);
      expect(await ore()).toBe(12);
      const both = await Promise.allSettled([c.hall(accept, 'approval'), c.hall(accept, 'approval')]);
      expect(both.map((r) => r.status)).toEqual(['fulfilled', 'fulfilled']);
      await reopen();
      await c.hall(accept, 'approval');
      await expect(c.hall(accept)).rejects.toThrow();
      expect(await ore()).toBe(14);
      const { history } = (await a.read()).journey!.wallet!;
      expect(history[0].note).toBe('Bù hàng · +2 ' + textOf(thing('ore')) + ' · Giao thiếu · Phiếu ' + ticket.id.slice(0, 8));
      expect(history[1].parcel!.review).toBe('repaid');
      await expect(a.hall('review:missing:' + sale.id + ':1')).rejects.toThrow();
      const { rows } = await pg.query(
        "SELECT changes->'adjustment' AS a FROM world_hall_log WHERE changes?'adjustment'",
      );
      expect(rows).toEqual([
        {
          a: expect.objectContaining({
            ...{ id: [a.id, sale.id, 'ore'].join('/'), owner: a.id, good: 'ore' as Good, n: 2 },
            ...{ caseId: ticket.id, proposedBy: b.id, approvedBy: c.id, reason: 0 },
          }),
        },
      ]);
      // The same delivery a second time, although the wallet and the board have forgotten it.
      await pg.query(
        `UPDATE world_character SET hero=jsonb_set(hero,'{journey,wallet,history,1,parcel}',
          '{"lines":[{"good":"ore","n":3}]}') WHERE id=$1`,
        [a.id],
      );
      await a.hall('review:missing:' + sale.id + ':0');
      const [again] = (await b.hall('read')).view!.cases!;
      const second = (await b.hall('review:offer:' + again.id + ':0:ore:1')).view!.cases![0].parcel!.proposal!;
      await expect(c.hall('review:accept:' + again.id + ':' + second.code)).rejects.toThrow('đã được bù');
      await c.hall('review:reject:' + again.id);
      expect((await a.read()).journey!.wallet!.history[0].note).toMatch(/^Đã đối chiếu · Hàng đã giao đủ/);
      await current().reconcile();
      expect(current().books.report).toMatchObject({
        ...{ ok: true, difference: 0, wrongReceipts: 0, other: 0 },
        goods: { ore: { opening: 36, gained: 2, used: 0, closing: 38, difference: 0 } },
      });
      const audit = await checkWallets(pg);
      expect(audit).toMatchObject({ correctedGoods: 2, bookedRefunds: 0, conflicts: 0, unbalanced: false });
      // One that nobody else has approved, or with more than was delivered, is a conflict for the audit.
      const twist = (path: string, value: unknown) =>
        pg.query("UPDATE world_hall_log SET changes=jsonb_set(changes,$1,$2) WHERE changes?'adjustment'", [
          '{adjustment,' + path + '}',
          JSON.stringify(value),
        ]);
      await twist('approvedBy', b.id);
      expect(await checkWallets(pg)).toMatchObject({ conflicts: 1, unbalanced: true });
      await twist('approvedBy', c.id);
      await twist('n', 4);
      expect(await checkWallets(pg)).toMatchObject({ conflicts: 1, unbalanced: true });
    } finally {
      for (const [k, v] of Object.entries({ WORLD_SUPPORT_IDS: staff, WORLD_MARKET_PAUSE: pause }))
        if (v === undefined) delete process.env[k];
        else process.env[k] = v;
      vi.restoreAllMocks();
    }
  }),
);

it.skipIf(!url)('makes up for each kind of goods in one delivery, and lets a lost question be asked again', () =>
  isolated(async (current, _reopen, pg) => {
    const { WORLD_SUPPORT_IDS: staff } = process.env;
    vi.spyOn(console, 'log').mockImplementation(() => {});
    try {
      const people = [];
      for (const name of ['Hạ', 'Lâm', 'Yên']) people.push(await fighter(current, pg, name));
      const [a, b, c] = people;
      process.env.WORLD_SUPPORT_IDS = [b.id, c.id].join(',');
      await issue(pg, 120);
      await b.order('seed', (h) => {
        h.journey!.bench!.supply.reed = { free: 9, bound: 0 };
        return '';
      });
      await current().reconcile();
      const pair = [a, b].map((p, i) => [p.id, { x: i, z: 0, epoch: 'e' + i }] as const),
        ready = { dock: [a.id, b.id], live: Object.fromEntries(pair) };
      const trade = async (p: typeof a, cmd: string) => {
        const other = p === a ? b : a,
          deal = (await p.hall('read', undefined, ready)).view!.market!.mine;
        const start = 'market:trade:' + cmd.replace('*', deal ? deal.id + ':' + deal.revision : '');
        return p.hall(start, undefined, { ...ready, close: [other.id], near: [other.id] });
      };
      await trade(b, 'start:' + a.id);
      await trade(a, 'accept:*');
      await trade(b, 'add:*:ore:3');
      await trade(b, 'add:*:reed:2');
      await trade(a, 'pay:*:20');
      for (const op of ['lock:*', 'finish:*']) for (const p of [a, b]) await trade(p, op);
      const [got] = (await a.read()).journey!.wallet!.history,
        chest = async () => (await a.read()).journey!.bench!.supply;
      expect(got.parcel).toEqual({ lines: [{ good: 'ore', n: 3 }, { good: 'reed', n: 2 }] });
      expect(await chest()).toMatchObject({ ore: { free: 12 }, reed: { free: 2 } });
      const missing = 'review:missing:' + got.id + ':0';
      expect((await a.hall('read')).view!.market!.asked).toEqual([]);
      expect((await a.hall(missing)).view!.market!.asked).toEqual([got.id]);
      await expect(a.hall(missing)).rejects.toThrow('Chọn một lần nhận hàng');
      // The release before takes the case for a report, and one person of support closes it there.
      await pg.query("UPDATE world_hall SET state=jsonb_set(state,'{cases}','[]')");
      expect((await a.hall('read')).view!.market!.asked).toEqual([]);
      await a.hall(missing);
      const cases = async () => (await c.hall('read')).view!.cases!,
        [{ id }] = await cases();
      const offer = 'review:offer:' + id + ':0:',
        agree = async () => c.hall('review:accept:' + id + ':' + (await cases())[0].parcel!.proposal!.code);
      await b.hall(offer + 'ore:3');
      await agree();
      // The other kind is still open, the first one is not.
      expect((await cases())[0].parcel).toMatchObject({ repaid: ['ore'] });
      expect((await cases())[0].parcel!.proposal).toBeUndefined();
      expect((await a.read()).journey!.wallet!.history[1].parcel!.review).toBe('open');
      await expect(b.hall(offer + 'ore:1')).rejects.toThrow('Bù nhiều nhất');
      await b.hall(offer + 'reed:2');
      await agree();
      expect(await cases()).toEqual([]);
      expect(await chest()).toMatchObject({ ore: { free: 15 }, reed: { free: 4 } });
      expect((await a.read()).journey!.wallet!.history[2].parcel!.review).toBe('repaid');
      await expect(a.hall(missing)).rejects.toThrow('Chọn một lần nhận hàng');
      const audit = await checkWallets(pg);
      expect(audit).toMatchObject({ correctedGoods: 5, conflicts: 0, wrongReceipts: 0, unbalanced: false });
    } finally {
      if (staff === undefined) delete process.env.WORLD_SUPPORT_IDS;
      else process.env.WORLD_SUPPORT_IDS = staff;
      vi.restoreAllMocks();
    }
  }),
);

it.skipIf(!url)('leaves no name of an erased fighter in a question about goods, and the books stay in balance', () =>
  isolated(async (current, _reopen, pg) => {
    const { WORLD_SUPPORT_IDS: staff } = process.env;
    vi.spyOn(console, 'log').mockImplementation(() => {});
    try {
      const name = 'Quỳnh Dao',
        a = await fighter(current, pg, name),
        b = await fighter(current, pg, 'Lâm'),
        c = await fighter(current, pg, 'Yên');
      process.env.WORLD_SUPPORT_IDS = [b.id, c.id].join(',');
      await issue(pg, 120);
      await current().reconcile();
      const refs = [];
      for (const n of [2, 3, 1]) {
        await b.hall('market:sell:buy:ore:' + n + ':10');
        const [{ id }] = (await b.hall('read')).view!.market!.own;
        await a.hall('market:buy:' + id + ':1');
        await a.hall('review:missing:' + id + ':0');
        refs.push(id);
      }
      const cases = async () => (await c.hall('read')).view!.cases!;
      const [first, second] = await cases();
      await c.hall('review:offer:' + first.id + ':0:ore:2');
      await b.hall('review:accept:' + first.id + ':' + (await cases())[0].parcel!.proposal!.code);
      await b.hall('review:reject:' + second.id);
      expect(await cases()).toHaveLength(1);
      await current().erase(a.id);
      await pg.query('UPDATE world_character SET erase_at=now() WHERE id=$1', [a.id]);
      await current().maintain();
      const { rows: tables } = await pg.query('SELECT tablename FROM pg_tables WHERE schemaname=current_schema()');
      for (const { tablename } of tables) {
        const { rows } = await pg.query(`SELECT t FROM ${tablename} t WHERE t::text LIKE '%${name}%'`);
        expect(rows, tablename).toEqual([]);
      }
      expect(await cases()).toEqual([]);
      await current().reconcile();
      expect(current().books.report).toMatchObject({ ok: true, wrongReceipts: 0, goods: { ore: { closing: 12 } } });
      expect(await checkWallets(pg)).toMatchObject({ correctedGoods: 2, conflicts: 0, unbalanced: false });
    } finally {
      if (staff === undefined) delete process.env.WORLD_SUPPORT_IDS;
      else process.env.WORLD_SUPPORT_IDS = staff;
      vi.restoreAllMocks();
    }
  }),
);

it.skipIf(!url)('tells about a difference beside the health of the pod, which stays as it is', () =>
  isolated(async (current, reopen, pg) => {
    const outDir = 'artifacts/books-health';
    await build({
      ...{ configFile: false, publicDir: false, logLevel: 'silent' },
      build: { ssr: 'server/world/main.ts', target: 'node24', outDir, emptyOutDir: true },
    });
    vi.spyOn(console, 'log').mockImplementation(() => {});
    await current().reconcile();
    await pg.query('UPDATE world_audit SET ok=false');
    await current().close();
    const dsn = new URL(url!);
    dsn.searchParams.set('options', '-c search_path=' + (await pg.query('SELECT current_schema() AS s')).rows[0].s);
    const child = spawn(process.execPath, [outDir + '/main.js'], {
      stdio: ['ignore', 'pipe', 'inherit'],
      env: {
        ...process.env,
        ...{ WORLD_DB: dsn.href, WORLD_ORIGIN: 'http://127.0.0.1:1', WORLD_PORT: '0', WORLD_FEATURES: '' },
      },
    });
    const gone = once(child, 'exit');
    try {
      let said = '';
      child.stdout.on('data', (part) => (said += part));
      await vi.waitFor(() => expect(said).toMatch(/ready on 127\.0\.0\.1:\d+/), 10000);
      const port = /ready on 127\.0\.0\.1:(\d+)/.exec(said)![1];
      const ask = async (path: string) => {
        const answer = await fetch('http://127.0.0.1:' + port + path);
        return [answer.status, await answer.json()];
      };
      const books = { ok: false, at: expect.stringMatching(/^\d{4}-/), late: false };
      expect(await ask('/healthz')).toEqual([200, { ready: true, books }]);
      expect((await ask('/readyz'))[0]).toBe(200);
      expect((await ask('/metrics'))[1]).toMatchObject({ books });
    } finally {
      vi.restoreAllMocks();
      child.kill('SIGTERM');
      await gone;
      rmSync(outDir, { recursive: true, force: true });
      await reopen();
    }
  }),
);
