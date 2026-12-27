/** Interrupt only child processes in a disposable world, before and during a crossing and in a dungeon. */
import { strict as assert } from 'node:assert';
import { setTimeout as wait } from 'node:timers/promises';
import { temporaryDatabase, serve, until } from './world-fixture.mjs';
import { origin, places, lakePlaces } from '../../src/world/shore.ts';
import { unpack } from '../../src/world/protocol.ts';

const db = await temporaryDatabase();
const sql = (statement, args = []) => db.connection.query(statement, args);
let server;
const sockets = [];
try {
  server = await serve(db);
  const guests = [];
  for (const name of ['Hoa', 'Phong']) guests.push(await server.create(name, places.ferry, ['ferry']));
  const witness = await server.create('An');
  const watch = (b, m) => {
    if (m.op !== 'frame') return;
    if (m.full) b.slots = new Map();
    m.actors.forEach((v, i) => b.slots.set(m.slots[i], unpack(v)));
    for (const [slot, x, z] of m.motion) Object.assign(b.slots.get(slot), { x: x / 100, z: z / 100 });
    b.pos = [...b.slots.values()].find((p) => p.id === b.me);
  };
  for (const guest of [...guests, witness]) sockets.push(await server.connect(guest, watch));
  const [a, b, w] = sockets;
  a.act('team:invite-' + b.me);
  await until(() => b.team?.invite);
  b.act('team:accept');
  await until(() => a.team.members.length === 2);
  await until(async () => (await server.metrics()).regions.lake?.pid);
  async function check(area, owner) {
    const { rows } = await sql('SELECT place FROM world_character WHERE id=ANY($1::uuid[])', [guests.map((g) => g.id)]);
    assert.equal(rows.length, 2);
    for (const { place } of rows) {
      assert.equal(place.owner, owner);
      assert.equal(place.area, area);
    }
    for (const bot of [a, b]) {
      assert.equal(bot.frame.area, area);
      assert.deepEqual(
        bot.team.members.map((p) => p.id),
        guests.map((g) => g.id),
      );
    }
    assert.equal(w.epochs, 1, 'Other players on shore should stay in the same session');
  }
  const blocked = async (pattern) => {
    await sql('SELECT pg_stat_clear_snapshot()');
    return !!(
      await sql(
        `SELECT 1 FROM pg_stat_activity WHERE datname=current_database() AND pid<>pg_backend_pid()
     AND query ILIKE $1 AND wait_event_type='Lock'`,
        [pattern],
      )
    ).rowCount;
  };
  await sql('BEGIN');
  await sql('LOCK TABLE world_crossing IN ACCESS EXCLUSIVE MODE');
  const before = w.frames;
  a.act('travel');
  await until(() => blocked('%INSERT INTO world_crossing%'), 'No reservation');
  const old = await server.crash('lake');
  await until(async () => (await server.metrics()).restarts.lake === 1);
  await sql('COMMIT');
  await until(async () => {
    const m = await server.metrics();
    return m.regions.lake && m.regions.lake.pid !== old;
  });
  assert(w.frames > before);
  await check('shore', 1);
  assert.equal((await sql('SELECT status FROM world_crossing')).rows[0].status, 'cancelled');

  // Use a test-only lock after the conditional owner update and before COMMIT.
  await sql(`CREATE FUNCTION stall_change() RETURNS trigger LANGUAGE plpgsql AS $$
    BEGIN PERFORM pg_advisory_xact_lock(504201); RETURN NEW; END; $$;
    CREATE TRIGGER before_commit AFTER UPDATE OF place ON world_character
    FOR EACH ROW WHEN (OLD.place->>'area' <> NEW.place->>'area') EXECUTE FUNCTION stall_change()`);
  await sql('SELECT pg_advisory_lock(504201)');
  a.act('travel');
  await until(() => blocked('%UPDATE world_character SET place=%'), 'No pending change of owner');
  await server.crash('lake');
  await until(async () => (await server.metrics()).restarts.lake === 2);
  await sql('SELECT pg_advisory_unlock(504201)');
  await until(() => [a, b].every((u) => u.frame?.area === 'lake'), 'Passengers did not arrive');
  await check('lake', 2);
  await until(async () => (await server.metrics()).regions.lake?.population === 2);
  const epochs = a.epochs;
  await server.crash('lake');
  await until(() => a.epochs > epochs && a.frame && b.frame);
  await check('lake', 2);
  for (let i = 0; i < 90; i++) {
    let moved = 0;
    for (const bot of [a, b]) {
      const dx = lakePlaces.ferry.x - bot.pos.x,
        dz = lakePlaces.ferry.z - bot.pos.z;
      const d = Math.max(1, Math.hypot(dx, dz));
      if (d > 3) moved++;
      bot.send({ op: 'input', data: { x: d > 3 ? dx / d : 0, z: d > 3 ? dz / d : 0, keys: 0 } });
    }
    if (!moved) break;
    await wait(50);
  }
  a.act('travel');
  await until(() => [a, b].every((u) => u.frame?.area === 'shore'), 'Return crossing failed');
  await check('shore', 3);
  const { rows } = await sql('SELECT status FROM world_crossing ORDER BY expires');
  assert.deepEqual(
    rows.map((r) => r.status),
    ['cancelled', 'committed', 'committed'],
  );
  console.log('Team transferred both ways after three isolated process failures. No extra owner or stale session.');

  // A dungeon lives only in the worker of the shore. The door is saved, the fight and its room are not.
  for (const s of sockets.splice(0)) s.ws.close();
  await server.stop();
  server = await serve(db, { features: 'all' });
  const diver = await server.connect(await server.create('Lam', {}, ['warden', 'lake']));
  sockets.push(diver);
  const enter = async () => {
    const { version } = diver.hero;
    diver.act('run:kiln:0:solo:lead:vi');
    await until(() => diver.frame?.run?.kind === 'kiln' && diver.hero.version > version, 'No entry');
    return diver.hero.journey.runs.tickets.kiln;
  };
  const door = await enter(),
    { xp, ash } = diver.hero,
    session = diver.epochs;
  await wait(3000);
  await server.crash('shore');
  await until(() => diver.epochs > session && diver.frame, 'No return after the shore stopped', 20000);
  assert(!diver.frame.run, 'The fight must not go on in a new worker');
  assert.equal((await server.metrics()).restarts.shore, 1);
  const saved = (await sql('SELECT hero,place FROM world_character WHERE id=$1', [diver.me])).rows[0];
  assert.deepEqual(saved.hero.journey.runs.tickets.kiln, door);
  assert.deepEqual([saved.hero.xp, saved.hero.ash], [xp, ash]);
  assert.equal(saved.place.area, 'shore');
  assert(Math.hypot(saved.place.x - origin.x, saved.place.z - origin.z) < 6, 'Not back at the dock');
  const { rowCount } = await sql("SELECT 1 FROM world_receipt WHERE character_id=$1 AND command='won'", [diver.me]);
  assert.equal(rowCount, 0);
  assert.equal((await enter()).step, door.step);
  console.log('A worker stopped in a dungeon leaves the player at the dock with the same door and no payment.');
} finally {
  await sql('ROLLBACK; SELECT pg_advisory_unlock_all()').catch(() => {});
  for (const s of sockets) s.ws.close();
  try {
    await server?.stop();
  } finally {
    await db.dispose();
  }
}
