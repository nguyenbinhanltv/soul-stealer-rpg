/** A brief database stall freezes play in both regions, without killing the gateway or repeating a purchase. */
import { strict as assert } from 'node:assert';
import { setTimeout as wait } from 'node:timers/promises';
import { serve, temporaryDatabase, until } from './world-fixture.mjs';
import { read } from './world-bots.mjs';
import { distance, origin } from '../../src/world/shore.ts';
import { key, neutral } from '../../src/world/protocol.ts';

const image = process.argv[2];
const db = await temporaryDatabase({ withServer: !!image });
const sockets = [];
let server,
  locked = false;
try {
  server = await serve(db, { image });
  const status = async (path) => (await fetch(server.api + path)).status;
  assert.equal(await status('/readyz'), 200);
  for (const area of ['shore', 'lake']) {
    const guest = await server.create(area, { ...origin, area });
    if (area === 'shore')
      await db.connection.query(
        `UPDATE world_character SET hero=hero || '{"xp":180,"ash":36,"rootKnown":true}'::jsonb WHERE id=$1`,
        [guest.id],
      );
    const bot = await server.connect(guest, (b, m) => {
      read(b, m);
      if (m.op === 'saving') (b.states ??= []).push(m.active);
    });
    sockets.push(bot);
  }
  const [a, b] = sockets;
  await db.connection.query('BEGIN');
  locked = true;
  await db.connection.query('LOCK TABLE world_receipt IN ACCESS EXCLUSIVE MODE');
  a.act('link', 'forge-once');
  await until(() => sockets.every((v) => v.states?.[0] === true), 'No pause before query timeout', 3600);
  assert.equal(await status('/healthz'), 200);
  assert.equal(await status('/readyz'), 503);
  assert.equal((await server.session(null)).status, 503);
  const metrics = await server.metrics();
  assert.equal(metrics.accepting, false);
  assert(metrics.pending >= 1 && metrics.oldestMs >= 2000);
  assert.equal(a.hero.ash, 36);
  assert.equal(a.receipts, 0);
  await wait(160);
  const ticks = sockets.map((v) => v.frame.tick);
  b.send({ op: 'input', data: { ...neutral(), x: 1, keys: key.dash } });
  a.act('link', 'another-command');
  await wait(250);
  assert.deepEqual(
    sockets.map((v) => v.frame.tick),
    ticks,
  );
  await db.connection.query('ROLLBACK');
  locked = false;
  await until(() => sockets.every((v, i) => v.states?.length === 2 && v.frame.tick > ticks[i] + 20), 'No clean resume');
  assert.equal(await status('/readyz'), 200);
  assert.equal(a.receipts, 1);
  assert.equal(a.hero.ash, 0);
  assert.deepEqual(a.hero.owned, ['link']);
  assert.equal((await db.connection.query('SELECT count(*)::int AS n FROM world_receipt')).rows[0].n, 1);
  for (const v of sockets) {
    assert.deepEqual(v.states, [true, false]);
    assert.equal(v.epochs, 1);
    assert(distance(v.mePose, origin) < 0.05);
  }
  console.log(
    'Two regions paused, liveness kept, readiness restored, one forge receipt, no buffered dash',
    metrics.oldestMs,
    'ms',
  );
} finally {
  if (locked) await db.connection.query('ROLLBACK').catch(() => {});
  for (const v of sockets) v.ws.terminate();
  try {
    await server?.stop();
  } finally {
    await db.dispose();
  }
}
