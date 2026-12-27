/** Exercise the real ledger and restore into an independent, disposable PostgreSQL server. */
import { strict as assert } from 'node:assert';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { performance } from 'node:perf_hooks';
import { writeFileSync } from 'node:fs';
import { pipeline } from 'node:stream/promises';
import { setTimeout as wait } from 'node:timers/promises';
import { createServer } from 'node:net';
import { build } from 'vite';
import { temporaryDatabase, serve } from './world-fixture.mjs';

const seconds = Number(process.env.HK_WRITE_SECONDS || 300);
assert(Number.isInteger(seconds) && seconds > 0);
await build({
  configFile: false,
  publicDir: false,
  build: {
    ssr: 'server/world/store.ts',
    target: 'node24',
    outDir: 'artifacts/world-storage',
    emptyOutDir: true,
    rollupOptions: { output: { entryFileNames: 'store.mjs' } },
  },
});
const { WorldStore } = await import('../../artifacts/world-storage/store.mjs');
const tables = ['world_character', 'world_receipt', 'world_gate', 'world_region', 'world_crossing'];
async function verify(a, b) {
  for (const name of tables) {
    const query =
      'SELECT count(*) AS n,md5(string_agg(row_to_json(t)::text, chr(10) ORDER BY row_to_json(t)::text)) AS content FROM ' +
      name +
      ' t';
    const x = await a.connection.query(query),
      y = await b.connection.query(query);
    assert.deepEqual(x.rows, y.rows, 'Different backup contents in ' + name);
  }
}
async function dump(a, b) {
  const source = spawn('docker', ['exec', a.container, 'pg_dump', '-U', 'postgres', '-Fc', 'postgres'], {
    stdio: ['ignore', 'pipe', 'inherit'],
  });
  const dest = spawn('docker', ['exec', '-i', b.container, 'pg_restore', '-U', 'postgres', '-d', 'postgres', '--exit-on-error'], {
    stdio: ['pipe', 'ignore', 'inherit'],
  });
  const [[out], [into]] = await Promise.all([once(source, 'exit'), once(dest, 'exit'), pipeline(source.stdout, dest.stdin)]);
  assert.equal(out, 0);
  assert.equal(into, 0);
}
async function rollback(db, cookie) {
  if (!process.env.HK_OLD_WORLD) return false;
  // The previous release did not report the bound port for port zero.
  const socket = createServer();
  socket.listen(0, '127.0.0.1');
  await once(socket, 'listening');
  const port = socket.address().port;
  socket.close();
  await once(socket, 'close');
  const old = await serve(db, { port, path: process.env.HK_OLD_WORLD });
  try {
    const result = await old.session(null, cookie);
    assert.equal(result.body.name, 'Tú 0');
    const c = await old.connect({ cookie });
    assert(c.frame.full || c.frames > 1);
    c.ws.close();
  } finally {
    await old.stop();
  }
  return true;
}
const db = await temporaryDatabase();
let duplicate, store, failure;
const error = (e) => {
  failure = e;
};
const durations = [];
const pct = (values, p) => Math.round(values[Math.ceil(p * values.length) - 1] * 100) / 100;
const run = async () => {
  store = new WorldStore(db.url, error);
  await store.open();
  const ids = [],
    positions = [],
    totals = new Map();
  let cookie;
  for (let i = 0; i < 20; i++) {
    const token = await store.create('Tú ' + i);
    if (i === 0) cookie = 'hk_world=' + token;
    const a = await store.lookup(token);
    ids.push(a.id);
    totals.set(a.id, { xp: 0, version: 0 });
    positions.push([a.id, a.place]);
  }
  const n = seconds * 30;
  const jobs = [];
  let peakQueue = 0,
    last;
  const start = performance.now();
  for (let i = 0; i < n; i++) {
    const target = start + (1000 * i) / 30;
    if (performance.now() < target) await wait(target - performance.now());
    const recipients = i % 1800 === 0 ? ids : [ids[i % 20]];
    const event = { grants: {} };
    if (recipients.length > 1)
      event.gate = {
        phase: 'rest',
        end: 14400,
        layer: 1,
        cracks: 0,
        marks: {},
        id: '',
        breath: 0,
        broken: false,
        opens: 0,
        hp: 0,
        max: 0,
        shards: 0,
      };
    for (const id of recipients) {
      event.grants[id] = { kind: recipients.length > 1 ? 'gate' : 'mob', source: 'bench/' + i, family: 'slash' };
      const x = totals.get(id);
      x.xp += recipients.length > 1 ? 60 : 1;
      x.version++;
    }
    const begin = performance.now();
    jobs.push(
      store.persist([event], i * 2, positions).then((rows) => {
        assert.equal(rows.length, recipients.length);
        durations.push(performance.now() - begin);
      }),
    );
    peakQueue = Math.max(peakQueue, store.pending);
    last = event;
    if (i && i % 1800 === 0) console.log('Committed', store.committed, 'transactions including setup');
  }
  await Promise.all(jobs);
  const elapsed = (performance.now() - start) / 1000;
  if (failure) throw failure;
  const rows = await db.connection.query('SELECT id,hero FROM world_character');
  for (const { id, hero } of rows.rows) {
    assert.equal(hero.xp, totals.get(id).xp);
    assert.equal(hero.version, totals.get(id).version);
  }
  await store.close();
  store = null;
  duplicate = await temporaryDatabase();
  const before = performance.now();
  await dump(db, duplicate);
  const restoredIn = performance.now() - before;
  await verify(db, duplicate);
  const rolledBack = await rollback(duplicate, cookie);
  store = new WorldStore(duplicate.url, error);
  await store.open();
  await store.settle(last, n * 2);
  const restored = await duplicate.connection.query('SELECT id,hero FROM world_character');
  for (const { id, hero } of restored.rows) {
    assert.equal(hero.xp, totals.get(id).xp);
    assert.equal(hero.version, totals.get(id).version);
  }
  const {
    rows: [{ receipts }],
  } = await duplicate.connection.query('SELECT count(*)::int AS receipts FROM world_receipt');
  assert.equal(
    receipts,
    [...totals.values()].reduce((s, value) => s + value.version, 0),
  );
  await store.close();
  store = null;
  const current = await serve(duplicate);
  try {
    const c = await current.connect({ cookie });
    assert.equal(c.hero.version, totals.get(c.me).version);
    assert.equal(c.hero.xp, totals.get(c.me).xp);
    c.ws.close();
  } finally {
    await current.stop();
  }
  durations.sort((a, b) => a - b);
  const result = {
    transactions: n,
    receipts,
    seconds: Math.round(elapsed * 100) / 100,
    tps: Math.round((n / elapsed) * 100) / 100,
    peakQueue,
    p50: pct(durations, 0.5),
    p95: pct(durations, 0.95),
    p99: pct(durations, 0.99),
    max: pct(durations, 1),
    restoreMs: Math.round(restoredIn),
    rolledBack,
  };
  console.log('Ledger and independent restore', result);
  writeFileSync('artifacts/world-storage/result.json', JSON.stringify(result, null, 2));
  assert(result.p95 <= 500 && result.tps >= 29.9);
};
try {
  await run();
} finally {
  try {
    await store?.close();
  } finally {
    await db.dispose();
    await duplicate?.dispose();
  }
}
