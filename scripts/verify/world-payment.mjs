/** Interrupt the isolated gateway before and after paying a real gate encounter. */
import { strict as assert } from 'node:assert';
import { once } from 'node:events';
import { serve, temporaryDatabase, until } from './world-fixture.mjs';
import { drive, read, radius } from './world-bots.mjs';
import { places } from '../../src/world/shore.ts';

const db = await temporaryDatabase();
const sql = (q, args) => db.connection.query(q, args);
const accounts = [];
const start = performance.now();
function checkpoint(stage) {
  console.log(
    stage,
    Math.round((performance.now() - start) / 1000) + 's',
    bots.map(({ hero, frame }) => [frame?.gate.layer, frame?.gate.hp, frame?.gate.left, frame?.gate.credit, hero?.xp]),
  );
}
let server,
  bots = [],
  timer,
  holding = false;
async function interrupt() {
  clearInterval(timer);
  const child = server.child;
  assert(child?.pid && child.exitCode === null, 'Only the isolated gateway can be interrupted');
  const exit = once(child, 'exit');
  child.kill('SIGKILL');
  const [, signal] = await exit;
  assert.equal(signal, 'SIGKILL');
  server = undefined;
  for (const b of bots) b.ws.terminate();
  bots = [];
}
async function join() {
  server ??= await serve(db);
  for (const guest of accounts) bots.push(await server.connect(guest, read));
  timer = setInterval(
    () =>
      bots.forEach((b, i) => {
        if (!b.hero.bag.pouch.length) drive(b, i, 'gate');
      }),
    50,
  );
}
const receipts = async () =>
  (await sql('SELECT character_id,source,command,xp,ash,revision::int FROM world_receipt ORDER BY character_id,revision')).rows;
const characters = async () => (await sql('SELECT id,hero FROM world_character ORDER BY id')).rows;
try {
  server = await serve(db);
  for (const [i, name] of ['An', 'Bình'].entries()) {
    accounts.push(await server.create(name, radius(places.gate, i * 2.4, 2.4), ['shrine', 'bridge', 'bamboo']));
  }
  await sql(`CREATE FUNCTION pause_receipt() RETURNS trigger LANGUAGE plpgsql AS $$
    BEGIN PERFORM pg_advisory_xact_lock(8217031); RETURN NEW; END $$;
    CREATE TRIGGER hold_payment BEFORE INSERT ON world_receipt FOR EACH ROW
    WHEN (NEW.command IN ('gate','late')) EXECUTE FUNCTION pause_receipt();
    SELECT pg_advisory_lock(8217031)`);
  holding = true;
  await join();
  await until(() => bots[0].frame.gate.phase === 'fight', 'Missing gate event', bots[0].frame?.areaPreview ? 45000 : 30000);
  checkpoint('Gate opened [layer, HP, seconds left, marks, XP]');
  // The three layers share a single clock. Use the remaining encounter time,
  // including for the third layer, then allow the final write to reach Postgres.
  const timeLeft = () => (bots[0].frame.gate.left + 5) * 1000;
  await until(() => bots[0].frame.gate.layer === 3, 'Did not reach layer three', timeLeft(), 100);
  checkpoint('Third layer');
  await until(
    async () => (await sql("SELECT 1 FROM pg_locks WHERE locktype='advisory' AND objid=8217031 AND NOT granted")).rowCount,
    'No transaction about to pay',
    timeLeft(),
    30,
  );
  checkpoint('Gate transaction blocked');
  const before = await characters();
  const ledger = await receipts();
  const state = (await sql("SELECT state FROM world_region WHERE area='shore'")).rows[0].state;
  const prior = state.gate;
  const visible = bots.map((b) => b.hero);
  await interrupt();
  await sql('SELECT pg_advisory_unlock(8217031)');
  holding = false;
  await sql('DROP TRIGGER hold_payment ON world_receipt');
  assert.equal(prior.phase, 'fight');
  assert.equal(prior.layer, 3);
  assert.deepEqual(await receipts(), ledger);
  assert.deepEqual(await characters(), before);
  // A fallen player can clear camps on the way back. Verify the earlier
  // kills independently. Gate summons spawn after the gate and must pay nothing.
  const gateNumber = Number(state.mobs.find((m) => m.kind === 'gate').id.slice(1));
  assert.equal(before.length, 2);
  for (const { id, hero } of before) {
    assert.deepEqual(hero, visible[accounts.findIndex((a) => a.id === id)]);
    const kills = ledger.filter((r) => r.character_id === id);
    assert.equal(hero.xp, kills.length);
    assert.equal(hero.version, kills.length);
    assert.equal(hero.ash, kills.at(-1)?.ash ?? 0);
    assert.equal(hero.bag.pouch.length, 0);
    for (const [i, r] of kills.entries()) {
      assert.equal(r.command, 'mob');
      const spawn = r.source.match(/\/shore\/m(\d+)\/\d+$/);
      assert(spawn && Number(spawn[1]) < gateNumber, 'Gate summons must not give XP');
      assert.equal(r.revision, i + 1);
      assert.equal(r.xp, i + 1);
    }
    console.log(hero.name, 'prior camp kills:', kills.length, 'XP:', hero.xp, 'ash:', hero.ash);
  }
  console.log('Before commit: no partial payout. Restoring layer', prior.layer, 'with', prior.hp, 'HP');
  await join();
  await until(() => bots.every((b) => b.hero.bag.pouch.length === 1), 'Gate payout did not recover', 70000);
  const saved = await receipts();
  // A recovering player may kill another shore mob before the gate falls.
  // Prove the original ledger is intact, then account for each additional drop independently.
  assert.equal(new Set(saved.map((r) => r.character_id + '/' + r.source)).size, saved.length);
  assert(saved.every((r) => accounts.some((a) => a.id === r.character_id)));
  const heroes = bots.map((b) => b.hero);
  for (const [i, h] of heroes.entries()) {
    const id = accounts[i].id;
    const base = { ...before.find((c) => c.id === id).hero };
    const original = ledger.filter((r) => r.character_id === id);
    const rows = saved.filter((r) => r.character_id === id);
    assert.deepEqual(rows.slice(0, original.length), original);
    assert.equal(rows.at(-1).command, 'gate');
    for (const drop of rows.slice(original.length, -1)) {
      assert.equal(drop.command, 'mob');
      const spawn = drop.source.match(/\/shore\/m(\d+)\/\d+$/);
      assert(spawn && Number(spawn[1]) < gateNumber, 'Gate summons must not give XP after recovery');
      assert.equal(drop.xp, ++base.xp);
      assert.equal(drop.revision, ++base.version);
      assert([base.ash, base.ash + 1].includes(drop.ash));
      base.ash = drop.ash;
    }
    const grants = saved.filter((r) => r.character_id === id && r.command === 'gate');
    assert.equal(grants.length, 1);
    const [r] = grants;
    assert.equal(r.source, 'drop/' + prior.id);
    assert.equal(r.xp, base.xp + 60);
    assert.equal(r.ash, base.ash + 12);
    assert.equal(r.revision, base.version + 1);
    assert.equal(h.xp, r.xp);
    assert.equal(h.ash, r.ash);
    assert.equal(h.version, r.revision);
    assert.equal(h.quests.includes('gate'), true);
    assert.equal(h.misses + h.seals, 1);
    assert.equal(h.bag.pouch.length, 1);
    assert.equal(h.bag.pouch[0].source, prior.id);
  }
  for (let i = 0; i < 2; i++) {
    await interrupt();
    await join();
    assert.equal(bots[0].frame.gate.phase, 'rest');
    assert.deepEqual(
      bots.map((b) => b.hero),
      heroes,
    );
    assert.deepEqual(await receipts(), saved);
  }
  console.log('After commit: one receipt, XP, ash, seal attempt and one pattern per player through two restarts.');
} catch (error) {
  checkpoint('Failed');
  console.error(error);
  throw error;
} finally {
  clearInterval(timer);
  for (const b of bots) b.ws.terminate();
  try {
    // A failed assertion must not leave our own barrier blocking the drain.
    if (holding) await sql('SELECT pg_advisory_unlock(8217031)');
    await server?.stop();
  } finally {
    await db.dispose();
  }
}
