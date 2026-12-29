/** What the process of the arena carries: every room taken, as many people waiting as there is a place for, all of them over
 * real sockets against an isolated database. Before that the arena alone, without a clock or a network and with far more
 * matches, and the queue alone with far more people. The share of a processor and the usual time of a tick are what counts.
 * The slowest ticks grow as well while something else keeps the machine busy. Not all of them do: the news about everybody
 * goes out with some ticks and costs the more the more people there are, so the share is taken of all ticks together, and the
 * longest are told as well. A tick may take 16 ms.
 *
 * node scripts/verify/world-arena-load.mjs [--rooms=4,8,16] [--seconds=30] [--alone=32,128] [--queue=50,200,800] [--log=name]
 * An empty list leaves that part out. */
import { strict as assert } from 'node:assert';
import { appendFileSync, mkdirSync } from 'node:fs';
import { cpus, loadavg } from 'node:os';
import { setTimeout as wait } from 'node:timers/promises';
import { parseArgs } from 'node:util';
import { createServer } from 'vite';
import { serve, temporaryDatabase, until } from './world-fixture.mjs';
import { read } from './world-bots.mjs';
import { key } from '../../src/world/protocol.ts';

const { values } = parseArgs({
    options: {
      rooms: { type: 'string', default: '4,8,16' },
      seconds: { type: 'string', default: '30' },
      alone: { type: 'string', default: '32,128' },
      queue: { type: 'string', default: '50,200,800' },
      log: { type: 'string', default: 'arena-' + Date.now() },
    },
  }),
  list = (text) => text.split(',').filter(Boolean).map(Number),
  [ladder, crowds, halls, seconds] = [list(values.rooms), list(values.queue), list(values.alone), Number(values.seconds)];
assert([...ladder, ...crowds, ...halls, seconds].every((n) => Number.isSafeInteger(n) && n > 0) && /^[\w-]+$/.test(values.log));
/** The arena takes in so many for each match, and closes its door above these. See load.ts. */
const crowd = 4,
  most = { cpu: 0.7, tick: 12 };
const pct = (all, p) => (all.length ? [...all].sort((a, b) => a - b)[Math.ceil(all.length * p) - 1] : 0),
  round = (n, k = 100) => Math.round(n * k) / k;

/** Walks up to the other one and never stops striking. Outside a match they look for the next one. */
function play(bot) {
  const { mePose: me, frame } = bot;
  if (!me || !frame) return;
  if (!frame.duel) {
    if (bot.arena && !bot.arena.search && !bot.arena.match && frame.tick - (bot.sought ?? -120) >= 120) {
      bot.sought = frame.tick;
      bot.act('vs:open:slash:desk');
    }
    return;
  }
  const foe = [...bot.slots.values()].find((a) => a.id !== bot.me && a.kind === 'ronin');
  if (!foe) return;
  const [x, z] = [foe.x - me.x, foe.z - me.z],
    far = Math.hypot(x, z),
    go = far > 1.6 ? 1 / far : 0;
  const keys = !frame.cast && far < 5 ? key.cast : foe.warn >= frame.tick && !frame.dash ? key.dash : key.slash;
  bot.send({ op: 'input', data: { x: round(x * go, 1000), z: round(z * go, 1000), keys } });
}

async function stage(rooms) {
  const db = await temporaryDatabase();
  const people = rooms * crowd,
    bots = [];
  let server, timer;
  try {
    server = await serve(db, {
      features: 'all',
      provider: { WORLD_LIMIT: String(people + 1), WORLD_ARENA_LIMIT: String(rooms), WORLD_ADDRESS_HEADER: 'x-from' },
    });
    for (let i = 0; i < people; i++) {
      const from = '10.1.' + (i >> 8) + '.' + (i % 256),
        acc = await server.create('Đ' + i, { area: 'shore' }, ['lake', 'ferry'], from);
      await db.connection.query('UPDATE world_character SET hero=hero || $2::jsonb WHERE id=$1', [
        acc.id,
        JSON.stringify({ linked: true, xp: 6000, calling: ['sword', 'fist', 'seal'][i % 3] }),
      ]);
      const bot = await server.connect(
        acc,
        (b, m) => {
          read(b, m);
          if (m.op === 'arena') b.arena = m.view;
        },
        { arena: true },
      );
      bots.push(bot);
    }
    timer = setInterval(() => bots.forEach(play), 50);
    await until(() => bots.filter((b) => b.frame?.duel).length === 2 * rooms, 'Not every room is taken', 40000);
    const samples = [],
      busy = [],
      waiting = [],
      start = performance.now();
    for (const b of bots) b.up = b.down = b.frames = 0;
    let late = 0;
    for (let s = 1; s <= seconds; s++) {
      await wait(Math.max(0, start + 1000 * s - performance.now()));
      late = Math.max(late, performance.now() - start - 1000 * s);
      for (const b of bots) assert.equal(b.ws.readyState, 1, 'Dropped socket');
      samples.push(await server.metrics());
      busy.push(bots.filter((b) => b.frame.duel).length / 2);
      waiting.push(bots.filter((b) => b.arena?.search).length);
    }
    const passed = (performance.now() - start) / 1000,
      of = (pick) => samples.map(pick),
      last = samples.at(-1).arena;
    assert.equal(last.population, people);
    assert.equal(samples.at(-1).restarts.arena, 0);
    const { rows } = await db.connection.query('SELECT count(*)::int AS n FROM world_match');
    return {
      ...{ rooms, people, seconds },
      busy: round(pct(busy, 0.5)),
      waiting: pct(waiting, 0.5),
      cpu50: round(pct(of((m) => m.arena.cpu), 0.5), 1000),
      cpu95: round(pct(of((m) => m.arena.cpu), 0.95), 1000),
      gateway50: round(pct(of((m) => m.cpu), 0.5), 1000),
      tick50: round(last.duration.p50),
      tick95: round(last.duration.p95),
      tick99: round(last.duration.p99),
      longest: round(last.duration.max),
      // The second that was nearly the worst, and the ticks thrown away because the process stood still for half a second.
      rate: round(pct(of((m) => m.arena.rate), 0.05)),
      missed: last.missed - samples[0].arena.missed,
      dispatch95: round(samples.at(-1).dispatch.p95),
      rss: Math.round(last.rss / 1048576),
      frames: round(Math.min(...bots.map((b) => b.frames)) / passed),
      down: Math.round(Math.max(...bots.map((b) => b.down)) / passed),
      results: rows[0].n,
      driverLate: Math.round(late),
    };
  } finally {
    clearInterval(timer);
    for (const b of bots) b.ws.close();
    try {
      await server?.stop();
    } finally {
      await db.dispose();
    }
  }
}

/** The simulation and the frames of everybody, as the process does them, for half a minute of the game. A frame goes out
 * with every fourth tick, so that one is told apart. */
function alone({ Arena, freshHero, unlock, features }, rooms) {
  let sent = 0;
  const arena = new Arena({ area: 'arena', limit: rooms }, (m) => {
      if (m.op === 'frames') for (const u of m.updates) sent += u.payload?.length ?? 0;
    }),
    ids = Array.from({ length: rooms * crowd }, (_, i) => 'p' + i),
    seat = (id, i) => {
      const hero = freshHero(id, ['sword', 'fist', 'seal'][i % 3]);
      Object.assign(hero, { linked: true, xp: 6000 });
      unlock(hero, [...features], 0);
      return { id, hero, place: { area: 'lake', x: 0, z: 0, auto: false }, epoch: id, connected: true };
    },
    order = (id, arg, seq) => arena.handle({ op: 'action', id, request: { epoch: id, seq, id: 'a' + seq, arg, version: 0 }, party: [] });
  arena.handle({ op: 'join', seats: ids.map(seat) });
  ids.forEach((id) => order(id, 'vs:open:slash:desk', 1));
  const drive = (id) => {
    const bout = arena.match(id);
    if (!bout) return;
    const [me, foe] = [...bout.fighters.values()].map((a) => a.p).sort((a) => (a.id === id ? -1 : 1)),
      [x, z] = [foe.x - me.x, foe.z - me.z],
      far = Math.hypot(x, z),
      go = far > 1.6 ? 1 / far : 0;
    arena.handle({ op: 'input', id, seq: 2, data: { x: x * go, z: z * go, keys: far < 5 && bout.z.t >= me.cast ? key.cast : key.slash } });
  };
  const usual = [],
    framed = [];
  let fighting = 0;
  for (let t = 1; t <= 60 * 45; t++) {
    if (t % 3 === 0) ids.forEach(drive);
    const at = performance.now();
    arena.step();
    const took = performance.now() - at;
    // Not before every room is taken and everybody has met.
    if (t < 60 * 15) continue;
    (t % 4 ? usual : framed).push(took);
    fighting += arena.taken / (60 * 30 + 1);
  }
  const all = [...usual, ...framed];
  return {
    ...{ rooms, people: ids.length, taken: round(fighting) },
    usual: round(pct(usual, 0.5)),
    framed: round(pct(framed, 0.5)),
    framed95: round(pct(framed, 0.95)),
    tick99: round(pct(all, 0.99)),
    longest: round(Math.max(...all)),
    share: round((all.reduce((sum, took) => sum + took, 0) / all.length) * 0.06, 1000),
    megabytes: round(sent / 45 / 1e6),
  };
}

/** So many who all wait for a room, so that every look at them pairs everybody and begins nothing. It is the most work there
 * is: whoever has found a match is not looked at again. */
function queues({ Queue }) {
  return crowds.map((people) => {
    const seekers = new Map(
        Array.from({ length: people }, (_, i) => ['p' + i, { rating: 0, might: 1000 + ((i * 7919) % 500), session: true, ready: true, busy: false }]),
      ),
      queue = new Queue(
        (id) => seekers.get(id),
        () => true,
      );
    for (const id of seekers.keys()) queue.seek(id, { arms: { blade: 'slash' }, even: false, party: [] }, 0);
    const looks = [];
    for (let i = 0; i < 100; i++) {
      const at = performance.now();
      queue.sweep(1500);
      const pairs = queue.match(1500);
      looks.push(performance.now() - at);
      assert(pairs.length > people / 2.5, 'Hardly anybody is paired');
    }
    return { waiting: people, ms: round(pct(looks, 0.5)), ms95: round(pct(looks, 0.95)) };
  });
}

mkdirSync('artifacts/world-load', { recursive: true });
const path = 'artifacts/world-load/' + values.log + '.jsonl';
const keep = (row) => appendFileSync(path, JSON.stringify({ at: new Date().toISOString(), ...row }) + '\n');
console.log(cpus()[0].model.trim(), 'x', cpus().length, loadavg()[0] ? 'load ' + round(loadavg()[0]) : '');
const loader = await createServer({
  configFile: false,
  server: { middlewareMode: true, watch: null, hmr: false, ws: false },
  optimizeDeps: { noDiscovery: true },
});
const code = Object.assign(
  {},
  ...(await Promise.all(
    ['/server/world/arena.ts', '/server/world/queue.ts', '/src/world/build.ts', '/src/world/journey.ts'].map((file) => loader.ssrLoadModule(file)),
  ).finally(() => loader.close())),
);
for (const rows of [queues(code), halls.map((rooms) => alone(code, rooms))]) {
  rows.forEach(keep);
  if (rows.length) console.table(rows);
}
const stages = [];
for (const rooms of ladder) {
  const row = await stage(rooms);
  row.fits = row.cpu95 <= most.cpu && row.tick95 <= most.tick && !row.missed;
  keep(row);
  stages.push(row);
  console.log(JSON.stringify(row));
}
if (stages.length) console.table(stages, ['rooms', 'people', 'waiting', 'cpu50', 'cpu95', 'tick95', 'longest', 'rate', 'missed', 'gateway50', 'rss', 'down', 'fits']);
