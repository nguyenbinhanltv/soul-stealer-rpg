/** Two local gateway pauses, with a disposable store. No production connections or external PIDs. */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { setTimeout as wait } from 'node:timers/promises';
import { serve, temporaryDatabase, until } from './world-fixture.mjs';
import { origin, places } from '../../src/world/shore.ts';

assert(process.platform !== 'win32', 'Needs POSIX stop and continue signals');
assert(!process.env.WORLD_DB && !process.env.WORLD_TEST_DB && !process.env.HK_WORLD_IMAGE);
const db = await temporaryDatabase();
const sockets = [];
let server,
  locked = false;
try {
  server = await serve(db);
  const { child } = server;
  assert(child && child.pid !== process.pid);
  const guest = await server.create('Khê', origin);
  await db.connection.query(
    `UPDATE world_character SET hero=hero || '{"xp":180,"ash":36,"rootKnown":true}'::jsonb WHERE id=$1`,
    [guest.id],
  );
  const a = await server.connect(guest);
  sockets.push(a);
  await until(async () => (await server.metrics()).regions.shore?.pid);
  const ids = async () => {
    const { regions } = await server.metrics();
    return [regions.shore?.pid, regions.lake?.pid];
  };
  const regions = await ids();
  assert(regions.every(Number.isSafeInteger));

  await db.connection.query('BEGIN');
  locked = true;
  await db.connection.query('LOCK TABLE world_receipt IN ACCESS EXCLUSIVE MODE');
  a.act('link', 'forge-once');
  await until(
    async () =>
      (await db.connection.query(`SELECT 1 FROM pg_locks WHERE relation='world_receipt'::regclass AND NOT granted`))
        .rowCount,
    'No purchase waiting for the receipt lock',
  );
  // Keep PostgreSQL running: its result should be in transit well before the deadline.
  child.kill('SIGSTOP');
  try {
    await db.connection.query('ROLLBACK');
    locked = false;
    await wait(10800);
  } finally {
    child.kill('SIGCONT');
  }
  await until(() => a.receipts === 1, 'Purchase did not settle', 4000);
  assert.equal(a.hero.ash, 0);
  assert.deepEqual(a.hero.owned, ['link']);
  assert.equal(a.epochs, 1);
  assert.equal((await db.connection.query('SELECT count(*)::int AS n FROM world_receipt')).rows[0].n, 1);
  await until(async () => (await fetch(server.api + '/readyz')).ok);
  assert.deepEqual(await ids(), regions);
  console.log('Write after 10.8 s gateway pause: one receipt, no restart');

  const b = await server.connect(await server.create('Giang', places.ferry, ['ferry']));
  sockets.push(b);
  const [shore] = regions;
  const verify = () => {
    const command = execFileSync('ps', ['-o', 'ppid=,command=', '-p', String(shore)], { encoding: 'utf8' }).trim();
    assert.equal(Number(command.split(/\s+/)[0]), child.pid);
    assert(command.endsWith('--region shore'));
  };
  // Hold the source just long enough for a real freeze request to queue.
  verify();
  process.kill(shore, 'SIGSTOP');
  try {
    try {
      b.act('travel');
      await wait(200);
      child.kill('SIGSTOP');
    } finally {
      verify();
      process.kill(shore, 'SIGCONT');
    }
    await wait(5600);
  } finally {
    child.kill('SIGCONT');
  }
  await until(() => b.frame?.area === 'lake', 'Lost ferry answer', 4500);
  assert.deepEqual(await ids(), regions);
  assert.equal(b.epochs, 2);
  assert.equal(
    (await db.connection.query("SELECT count(*)::int AS n FROM world_crossing WHERE status='committed'")).rows[0].n,
    1,
  );
  console.log('Ferry after 5.6 s gateway pause: one transfer, both workers intact');
} finally {
  if (locked) await db.connection.query('ROLLBACK').catch(() => {});
  for (const v of sockets) v.ws.terminate();
  try {
    await server?.stop();
  } finally {
    await db.dispose();
  }
}
