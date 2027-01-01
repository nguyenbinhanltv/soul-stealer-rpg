/** A data-only handoff between two disposable Postgres fixtures. No SQL or connection information in the file. */
import assert from 'node:assert/strict';
import { createHash, randomBytes } from 'node:crypto';
import { mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { serve } from './world-fixture.mjs';

const format = 'hon-kiem-restore-1';
const sha = (v) => createHash('sha256').update(v).digest('hex');
const sequences = ['world_audit_id_seq', 'world_hall_log_id_seq'];
async function positions(db) {
  const result = {};
  for (const seq of sequences) result[seq] = (await db.query('SELECT last_value, is_called FROM ' + seq)).rows[0];
  return result;
}

function checkFixture(tables) {
  assert.equal(tables.world_character.length, 1);
  assert.equal(tables.world_identity.length, 1);
  assert.equal(tables.world_device.length, 0);
  assert.equal(tables.world_access.length, 0);
  assert.equal(tables.world_account_device.length, 0);
  const person = JSON.parse(tables.world_character[0]);
  const owner = JSON.parse(tables.world_identity[0]);
  assert.equal(owner.issuer, 'example');
  assert.equal(owner.subject, 'generated');
  assert.equal(owner.owner, person.id);
  assert.equal(person.hero.name, 'Gió');
  assert.equal(person.session_key, 'disabled');
  assert.equal(Date.parse(person.session_until), 0);
  for (const key of ['attempt_key', 'attempt_until', 'recovery_key', 'recovery_until']) assert.equal(person[key], null);
  // One account with this fighter and one without any. Their codes are no digests, so nothing opens them.
  const accounts = tables.world_account.map((row) => JSON.parse(row));
  assert.deepEqual(
    accounts.map((a) => [a.issuer, a.subject, a.fighter]).sort(),
    [['example', 'generated', person.id], ['example', 'tower', null]],
  );
  assert.deepEqual(
    tables.world_account_code.map((row) => JSON.parse(row).hash).sort(),
    ['disabled-generated', 'disabled-tower'],
  );
  assert.deepEqual(accounts.map((a) => a.former_subject).sort(), ['before', null]);
  assert.deepEqual(tables.world_account_ended.map((row) => JSON.parse(row).session_hash), ['disabled']);
  assert.deepEqual(tables.world_account_ousted.map((row) => JSON.parse(row).subject), ['out']);
  // Both have a Tower that was made up here, and the player of the board is no digest of anybody.
  const towers = ['world_tower', 'world_tower_run', 'world_tower_import', 'world_settings'].map((name) => tables[name].map((row) => JSON.parse(row).account).sort());
  for (const owners of towers) assert.deepEqual(owners, accounts.map((a) => a.id).sort());
  assert.deepEqual(tables.world_tower_link.map((row) => JSON.parse(row).player).sort(), ['player of generated', 'player of tower']);
  const honours = tables.world_term_honour.map((row) => JSON.parse(row).account);
  assert(honours.length === 2 && honours.every((id) => accounts.some((a) => a.id === id)));
  assert.deepEqual(tables.world_browser.map((row) => JSON.parse(row).browser), ['disabled']);
  return person.id;
}

export async function exportFixture(db, data) {
  const tables = { ...data, world_character: data.world_character.map((row) => {
    const p = JSON.parse(row);
    return JSON.stringify({ ...p, session_key: 'disabled', session_until: '1970-01-01T00:00:00+00:00',
      recovery_key: null, recovery_until: null, attempt_key: null, attempt_until: null });
  }),
  // Making the fighter has left the number of a browser. It is a digest of nothing but chance, and stays here all the same.
  world_browser: data.world_browser.filter((row) => JSON.parse(row).browser === 'disabled') };
  checkFixture(tables);
  const bytes = Buffer.from(JSON.stringify({
    format, platform: process.platform, arch: process.arch, tables, positions: await positions(db),
  }));
  mkdirSync('artifacts/world-check', { recursive: true });
  writeFileSync('artifacts/world-check/restore-fixture.json', bytes);
  console.log('Disposable recovery fixture SHA-256', sha(bytes));
}

export async function importFixture(target, snapshot, file, expected) {
  assert.match(expected, /^[a-f0-9]{64}$/, 'Supply the SHA-256 from the originating run');
  assert(statSync(file).size < 4 * 1024 * 1024, 'Fixture unexpectedly large');
  const bytes = readFileSync(file);
  assert.equal(sha(bytes), expected, 'Fixture does not match the originating run');
  const data = JSON.parse(bytes);
  assert.equal(data.format, format);
  const id = checkFixture(data.tables);
  // Only use a schema created here. All identifiers come from that schema or the two constants above.
  const bootstrap = await serve(target, { features: 'all,account,tower' });
  await bootstrap.stop();
  const db = target.connection;
  const names = Object.keys(await snapshot(db));
  assert.deepEqual(Object.keys(data.tables).sort(), [...names].sort());
  assert.deepEqual(Object.keys(data.positions).sort(), sequences);
  await db.query('BEGIN');
  try {
    await db.query('TRUNCATE ' + names.join(',') + ' RESTART IDENTITY');
    const first = ['world_character', 'world_identity', 'world_account'];
    for (const name of [...first, ...names.filter(k => !first.includes(k))]) {
      const rows = data.tables[name];
      assert(Array.isArray(rows) && rows.every(r => typeof r === 'string'));
      await db.query('INSERT INTO ' + name + ' SELECT * FROM json_populate_recordset(NULL::' + name + ', $1::json)',
        ['[' + rows.join(',') + ']']);
    }
    for (const name of sequences) {
      const { last_value, is_called } = data.positions[name];
      await db.query('SELECT setval($1, $2, $3)', [name, last_value, is_called]);
    }
    assert.deepEqual(await positions(db), data.positions);
    const restored = await snapshot(db);
    for (const name of names) {
      // Character JSON was re-serialized to drop the session. Compare values there, exact text for the other tables.
      const normalize = rows => name === 'world_character' ? rows.map(r => JSON.parse(r)) : rows;
      assert.deepEqual(normalize(restored[name]), normalize(data.tables[name]), 'Changed rows in ' + name);
    }
    // Mint an ephemeral guest session only inside this isolated database after comparing every table.
    const token = randomBytes(32).toString('hex');
    await db.query("UPDATE world_character SET session_key=$1, session_until=now()+interval '1 hour' WHERE id=$2",
      [sha(token), id]);
    await db.query('COMMIT');
    return { id, cookie: 'hk_world=' + token, source: data.platform + '/' + data.arch };
  } catch (error) {
    await db.query('ROLLBACK');
    throw error;
  }
}
