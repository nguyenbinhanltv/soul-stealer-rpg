/** Days of three fighters who touch everything that the books, the erasing and the history of a guild look for. In here
 * is only what the releases share, because `scripts/verify/world-ledger.mjs` lets an earlier one play them as well and
 * keeps the rows. So nothing may know of the codes. */
import { randomUUID } from 'node:crypto';
import type pg from 'pg';
import { checkWallets } from '../../server/world/books';
import { emptyMarket } from '../../server/world/exchange';
import { mutation } from '../../server/world/region';
import { WorldStore } from '../../server/world/store';
import { freshHero, type Hero } from '../../src/world/build';
import { features, journeyCommand, unlock } from '../../src/world/journey';
import { goods } from '../../src/world/market';
import { marks, origin, places } from '../../src/world/shore';
import { deposits, syncBench } from '../../src/world/workshop';

export { checkWallets, WorldStore };
/** The release of 5ee3786 has no Tower on the account. */
const [tower] = Object.values(
  import.meta.glob<typeof import('../../server/world/tower')>('../../server/world/tower.ts', { eager: true }),
);
/** The first one leaves in the tests, so this name stands nowhere else. */
export const names = ['Quỳnh Dao', 'Bách', 'Cầm'];
/** Sources that nobody can order: they come out of a region or from the board. */
type Write = (actions: object[]) => Promise<unknown>;

export async function gather(store: WorldStore, db: pg.Client): Promise<string[]> {
  const ids: string[] = [];
  for (const name of names) {
    const { id } = await store.lookup(await store.create(name));
    ids.push(id);
    await store.command(id, 'seed', 'seed', 0, (h) => {
      const seed = freshHero(name);
      unlock(seed, [...features], 0);
      Object.assign(seed, { xp: 73200, ash: 9000, linked: true, rootKnown: true, version: h.version });
      seed.quests.push('lake', 'shrine', 'warden');
      seed.owned.push('mist');
      seed.journey!.story!.side.push(3);
      const b = seed.journey!.bench!;
      Object.assign(b, { learned: true, proof: true, grades: [1, 1, 1], skill: [999, 999, 999], issued: 900 });
      for (const good of goods) b.supply[good] = { free: 60, bound: 20 };
      syncBench(seed);
      b.items.find((i) => i.model === 'mist')!.level = 9;
      seed.journey!.wallet!.coins = 100;
      seed.journey!.heritage!.keeps = [0, 1];
      seed.journey!.heritage!.display = 0;
      Object.assign(h, seed);
      return 'Chuẩn bị';
    });
    await db.query("insert into world_identity(issuer,subject,owner,created) values('test',$1,$2,now()-interval '9 days')", [id, id]);
  }
  await db.query("update world_hall set state=jsonb_set(state,'{exchange}',$1)", [{ ...emptyMarket(), issued: 100 * ids.length }]);
  return ids;
}
/** `n` counts the days. Nothing on a later one needs that the same release has played the ones before. */
export async function play(store: WorldStore, db: pg.Client, ids: string[], n: number) {
  const [a, b, c] = ids,
    day = 'day' + n,
    live = Object.fromEntries(ids.map((id) => [id, { ...origin, epoch: id }]));
  const read = async (id: string): Promise<Hero> => (await db.query('select hero from world_character where id=$1', [id])).rows[0].hero;
  const order = async (id: string, cmd: string, act: Parameters<WorldStore['command']>[4]) =>
    store.command(id, randomUUID(), cmd, (await read(id)).version, act);
  const change = async (id: string, act: (h: Hero) => void) =>
    order(id, 'seed', (h) => {
      act(h);
      return 'Chuẩn bị';
    });
  const site = (at: { x: number; z: number }) => ({ x: at.x, z: at.z, area: 'shore' as const });
  const walk = (cmd: string, at = site(places.forge)) => order(a, 'path:' + cmd, (h) => journeyCommand(h, at, cmd, Date.now() + n));
  const piece = async (op: string, id: string, tail = '') =>
    walk('shop:' + op + ':' + id + ':' + (await read(a)).journey!.bench!.items.find((i) => i.id === id)!.revision + tail);
  const hall = async (id: string, cmd: string) => {
    const near = ids.filter((other) => other !== id);
    return store.hall({ id, key: randomUUID(), cmd, version: (await read(id)).version, near, close: near, dock: ids, live });
  };

  // The forge, the shop and what stands there.
  for (const id of [['link', 'sun', 'sun'], ['coal', 'anchor', 'sun']][n % 2]) await order(a, id, mutation(id));
  for (const i of [0, 3]) await walk('shop:gather:' + (i + n), site(marks('shore')[deposits[i + n].id]));
  for (const cmd of ['make:5:1', 'buy:ore:5', 'buy:blank:1', 'learn:1:2', ['decor:chime:1', 'decor:frame:1'][n % 2], 'exchange'])
    if (cmd !== 'learn:1:2' || !n) await walk('shop:' + cmd);
  if (n) await walk('shop:decor:chime:0');
  for (let i = 0; i < 2; i++) await piece('raise', 'sun');
  await piece('copy', 'sun');
  await piece('melt', (await read(a)).journey!.bench!.items.find((i) => /^r\d/.test(i.id))!.id);
  await walk('memory:lamp:' + n, site(places.forge));

  // What the road, a hunt that plays itself, a room and the Tower bring.
  const grants = (kind: 'mob' | 'boss' | 'gate', i: number, more = {}) => ({
    grants: { [a]: { kind, source: day + kind + i, camp: 0, ...more } },
  });
  const trip = { id: a, run: day, waits: 0, passed: 0 };
  const trail = { id: randomUUID(), grade: 0 as const, number: 42, members: [a, b] };
  const events = [
    ...[0, 1, 2, 3].map((i) => grants('mob', i)),
    ...[grants('boss', 0), grants('gate', 0), grants('mob', 9, { automatic: { run: day, seconds: 2 } })],
    ...[{ grants: {}, hunt: { ...trip, seconds: 300, gather: 'reed' as const } }, { grants: {}, hunt: { ...trip, seconds: 600, gather: 'ore' as const } }],
    ...[{ grants: {}, trail }, ...[0, 1, 2, 3, 4].map((stage) => ({ grants: {}, trail: { ...trail, stage, earned: [a, b] } }))],
    { grants: {}, passage: { ticket: { id: randomUUID(), seed: 4, v: 1 as const, kind: 'kiln' as const, step: 0, hard: false, members: [b], expires: Date.now() + 86400000 }, won: true, earned: [b] } },
    {
      grants: {},
      match: {
        ...{ id: randomUUID(), war: false, members: [{ id: a, name: names[0] }, { id: b, name: names[1] }] },
        ...{ score: [3, 1] as [number, number], winner: 0 as const, duration: 60, objectives: [0, 0] as [number, number] },
      },
    },
  ];
  await store.persist(events, 1, []);
  const run = (wave: number) => ({ run: randomUUID(), wave, points: 1, time: 60, kills: 1, season: 0, player: '', account: '', at: Date.now() });
  const write = (Reflect.get(store, 'write') as Write).bind(store);
  for (const [wave, left] of tower ? [[12, 210], [30, 20], [3, 210], [40, 0]] : []) {
    const reached = run(wave);
    await write([
      { id: a, source: 'tower/' + reached.run, command: tower.runCommand(reached), version: null, apply: (h: Hero) => tower.payRun(h, reached, left) },
    ]);
  }

  // A guild that the first one comes into and leaves again.
  if (!n) await hall(b, 'guild:create:1:Miên Sơn');
  const { state } = (await db.query('select state from world_hall')).rows[0],
    guild = state.guilds[0].id;
  await db.query("update world_hall set state=jsonb_set(state,'{guilds,0,stage}','2')");
  if (!n) {
    await hall(c, 'guild:apply:' + guild);
    await hall(b, 'guild:accept:' + c);
  }
  // The day before has ended with an invitation.
  if (!n) await hall(b, 'guild:invite:' + a);
  await hall(a, 'guild:join:' + guild);
  await hall(b, 'guild:role:' + a + ':1');
  for (const cmd of ['give:blank', 'give:blank', 'lamps:' + n, 'exhibit', 'hours:me:4']) await hall(a, 'guild:' + cmd);
  // Whoever has just come back holds no lamp of the guild yet, so what it gives in light needs a blow or two.
  await change(b, (h) => (h.journey!.friends!.lamps = 1));
  await hall(b, 'guild:give:light');

  // Coins and goods change hands.
  const mine = async () => (await hall(b, 'read')).view!.market!.mine!;
  await hall(a, 'market:trade:start:' + b);
  const { id: ref } = await mine();
  const step = async (id: string, op: string, rest = '') =>
    hall(id, 'market:trade:' + op + ':' + ref + ':' + (await mine()).revision + rest);
  await step(b, 'accept');
  await step(a, 'add', ':ore:2');
  await step(b, 'pay', ':20');
  for (const op of ['lock', 'finish']) for (const id of [a, b]) await step(id, op);
  await hall(a, 'market:sell:buy:ore:3:10');
  await hall(a, 'market:sell:buy:reed:2:10');
  const [first, last] = (await hall(a, 'read')).view!.market!.own;
  await hall(b, 'market:buy:' + first.id + ':1');
  await hall(a, 'market:cancel:' + last.id);

  // An answer to a lesson, and a word to whoever comes along.
  const lesson = { v: 1 as const, form: 0, tip: 0, loan: 'base' as const, key: day },
    letter = (id: string, name: string) => ({ peer: { id, name }, lesson, accepted: true, solved: 90 });
  await change(a, (h) => (h.journey!.school!.sent = { peer: { id: c, name: names[2] }, lesson, accepted: true }));
  await change(c, (h) => (h.journey!.school!.received = letter(a, names[0])));
  await hall(c, 'teach:reply:' + a);
  await hall(a, 'guild:leave');
  await hall(b, 'guild:invite:' + a);
}
/** The rows as they lie there, without the way back into any of the fighters. */
export async function rowsOf(db: pg.Client): Promise<Record<string, object[]>> {
  const { rows: tables } = await db.query(
    "select tablename as t from pg_tables where schemaname=current_schema() and tablename like 'world\\_%' order by 1",
  );
  const all: Record<string, object[]> = {};
  for (const { t } of tables) {
    const { rows } = await db.query(`select to_jsonb(x)-'session_key'-'attempt_key'-'recovery_key' as r from ${t} x`);
    if (rows.length) all[t] = rows.map((r) => r.r);
  }
  return all;
}
