/** Recovery drill for disposable fixtures only. No cluster context, database DSN or player data from the environment. */
import { execFileSync } from 'node:child_process';
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, symlinkSync } from 'node:fs';
import { resolve } from 'node:path';
import { running, temporaryDatabase, serve, until } from './world-fixture.mjs';
import { checkWallets } from './world-audit.mjs';
import { exportFixture, importFixture } from './world-restore-fixture.mjs';

const git = (...args) => execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
/** Build the version players run now, to show that it can still open what this version writes. */
function released() {
  let commit;
  try {
    commit = running(git);
    // The clone of CI holds only what it was asked for, and after a rollback nobody could name this commit before.
    if (git('rev-parse', '--is-shallow-repository') === 'true')
      git('fetch', '--no-tags', '--depth', '1', 'origin', commit);
    git('cat-file', '-e', commit + '^{commit}');
  } catch {
    return;
  }
  const dir = resolve('artifacts/released', commit),
    main = dir + '/artifacts/world/main.mjs';
  if (!existsSync(main)) {
    mkdirSync(dir, { recursive: true });
    // Keep the reference build out of subsequent test discovery, including colocated tests in src/.
    const paths = ['server', 'src', 'scripts', 'package.json', 'tsconfig.json', ':!*.test.*'];
    const files = execFileSync('git', ['archive', commit, '--', ...paths], { maxBuffer: 256 * 1024 * 1024 });
    execFileSync('tar', ['-x', '-C', dir], { input: files });
    if (!existsSync(dir + '/node_modules')) symlinkSync(resolve('node_modules'), dir + '/node_modules');
    execFileSync(process.execPath, ['scripts/world-build.mjs'], { cwd: dir, stdio: ['ignore', 'ignore', 'inherit'] });
  }
  return { commit, main };
}
const baseline = released();
if (process.env.CI) assert(baseline, 'The released version was not fetched');
const snapshot = async (db) => {
  const tables = (
    await db.query(
      "select tablename from pg_tables where schemaname='public' and tablename like 'world_%' order by tablename",
    )
  ).rows;
  const data = {};
  for (const { tablename: k } of tables) {
    assert.match(k, /^world_[a-z_]+$/);
    data[k] = (await db.query('SELECT row_to_json(t)::text AS line FROM ' + k + ' t ORDER BY 1')).rows.map((r) => r.line);
  }
  return data;
};
const run = (db, argv, input = undefined) =>
  execFileSync('docker', ['exec', ...(input ? ['-i'] : []), db.container, ...argv], { input, maxBuffer: 64 * 1024 * 1024 });
/** What an account is made of. Neither release changes any of it by being started. */
const parts = ['code', 'access', 'device', 'ended', 'ousted'];
const accounts = ['world_identity', 'world_account', ...parts.map((k) => 'world_account_' + k)];
const since = (start) => Math.round(performance.now() - start);
const summary = {};
let source, copy, server;
const stop = async () => {
  const previous = server;
  server = undefined;
  await previous?.stop();
};
async function seed() {
  server = await serve(source, { features: 'all' });
  const player = await server.create('Gió', {}, ['shrine', 'lake', 'ferry', 'warden']);
  const sql = (q, args = []) => source.connection.query(q, args);
  const h = (await sql('select hero from world_character where id=$1', [player.id])).rows[0].hero;
  h.xp = 72500;
  h.journey.book.passed = 2;
  h.linked = true;
  h.journey.wallet.coins = 50;
  h.journey.heritage.keeps = [0, 1];
  h.journey.bench.supply.ore = { free: 3, bound: 1 };
  h.journey.bench.waiting = [
    { id: 'local-waiting', level: 3, model: 'sun', revision: 1, guarded: true, lines: ['plain'], bound: true },
  ];
  h.journey.school.best[0] = 400;
  Object.assign(h.journey.relics, { won: [0, 1], taken: [1], forest: 7 });
  h.presets[0].robe = 'ember';
  await sql('update world_character set hero=$1 where id=$2', [h, player.id]);
  await sql(
    "insert into world_identity(issuer,subject,owner,created) values('example','generated',$1,now()-interval '5 days')",
    [player.id],
  );
  await sql(
    `insert into world_account(id,issuer,subject,fighter,created)
     values(gen_random_uuid(),'example','generated',$1,now()-interval '5 days'),(gen_random_uuid(),'example','tower',null,now())`,
    [player.id],
  );
  await sql(
    "insert into world_account_code(hash,account,batch,kept) select 'disabled-'||subject,id,gen_random_uuid(),true from world_account",
  );
  // Somebody has just moved the second one with a code, and the wait after it is part of what a backup has to bring back.
  await sql(
    "update world_account set moved=now(),former_issuer='example',former_subject='before' where subject='tower'",
  );
  await sql("insert into world_account_ended(session_hash,account,issuer,subject) select 'disabled',id,'example','out' from world_account where subject='tower'");
  await sql("insert into world_account_ousted(account,issuer,subject) select id,'example','out' from world_account where subject='tower'");
  await sql("insert into world_account_access(account,kind) select id,'account' from world_account where fighter is null");
  await sql("UPDATE world_hall SET state=jsonb_set(state,'{exchange}',$1)", [{ issued: 50, fees: 0, deals: [], sales: [] }]);
  const actor = await server.connect(player);
  actor.act('hall:market:sell:bid:ore:2:20', 'restore-listing');
  await until(() => actor.hero.journey.wallet.coins === 48, 'listing not committed');
  actor.ws.close();
  await stop();
  return player;
}
try {
  const [mode, file, expected] = process.argv.slice(2);
  assert(!mode || mode === '--from-fixture' || mode === '--export-fixture', 'Unknown recovery mode');
  const startSource = performance.now();
  source = await temporaryDatabase();
  const imported = mode === '--from-fixture';
  const player = imported ? await importFixture(source, snapshot, file, expected) : await seed();
  if (imported) {
    summary.origin = player.source;
    summary.destination = process.platform + '/' + process.arch;
    summary.importAndCompareMs = since(startSource);
  }
  const before = await snapshot(source.connection);
  const audit = await checkWallets(source.connection);
  assert.equal(audit.unbalanced, false);
  assert.equal(audit.available, 48);
  assert.equal(audit.fees, 2);
  assert.ok(before.world_hall_log.length && before.world_receipt.length);
  if (!imported && (mode === '--export-fixture' || process.env.GITHUB_EVENT_NAME === 'pull_request'))
    await exportFixture(source.connection, before);
  const start = performance.now();
  const dump = run(source, ['pg_dump', '--no-owner', '--no-acl', '-U', 'postgres', '-Fc', 'postgres']);
  summary.backupMs = since(start);
  summary.bytes = dump.byteLength;
  await source.dispose();
  source = undefined;
  const ready = performance.now();
  copy = await temporaryDatabase();
  run(
    copy,
    [
      'pg_restore',
      '--exit-on-error',
      '--single-transaction',
      '--no-owner',
      '--no-privileges',
      '-U',
      'postgres',
      '-d',
      'postgres',
    ],
    dump,
  );
  dump.fill(0);
  const restored = await snapshot(copy.connection);
  assert.deepEqual(Object.keys(restored), Object.keys(before));
  for (const [k, v] of Object.entries(before))
    assert.ok(JSON.stringify(restored[k]) === JSON.stringify(v), 'Changed records in ' + k);
  summary.tables = Object.keys(before).length;
  summary.restoreAndCompareMs = since(ready);
  const check = await checkWallets(copy.connection);
  assert.deepEqual(check, audit);
  summary.rollback = false;
  summary.reopened = [];
  // Exercise the public subset as well as both extremes. Read the effective flags from the old server.
  for (const features of baseline ? ['', 'realm,classes', 'all'] : []) {
    server = await serve(copy, { path: baseline.main, provider: { WORLD_FEATURES: features } });
    const guest = await server.connect(player);
    assert.equal(guest.hero.xp, 72500);
    assert.equal(guest.hero.journey.book.passed, 2);
    const j = guest.hero.journey;
    assert.equal(j.active, features !== '');
    if (features === 'all') assert(j.features.includes('market') && j.features.includes('classes'));
    else assert.deepEqual(j.features, features ? features.split(',') : []);
    assert.equal(j.wallet.coins, 48);
    assert.deepEqual(j.bench.supply.ore, { free: 1, bound: 1 });
    assert.equal(j.bench.waiting[0].level, 3);
    assert.deepEqual(j.relics, { won: [0, 1], taken: [1], own: [], forest: 7 });
    assert.equal(guest.hero.presets[0].robe, 'ember');
    guest.ws.close();
    await stop();
    const opened = await snapshot(copy.connection);
    for (const k of ['world_receipt', 'world_hall_log', ...accounts])
      assert.deepEqual(opened[k], before[k], 'Changed rows in ' + k + ' with ' + features);
    assert.deepEqual(await checkWallets(copy.connection), audit);
    summary.reopened.push(features || 'none');
    summary.rollback = baseline.commit.slice(0, 7);
  }
  server = await serve(copy, { features: 'all,account' });
  const next = await server.connect(player);
  const after = await snapshot(copy.connection);
  for (const k of accounts) assert.deepEqual(after[k], before[k], 'Changed rows in ' + k);
  assert.equal(next.hero.journey.wallet.coins, 48);
  assert.equal(next.hero.journey.heritage.keeps.length, 2);
  assert.equal(next.hero.journey.school.best[0], 400);
  assert.equal(next.hero.journey.bench.waiting[0].level, 3);
  assert.deepEqual(next.hero.journey.relics, { won: [0, 1], taken: [1], own: [], forest: 7 });
  assert.equal(next.hero.journey.bench.supply.ore.free, 1);
  const state = async () => (await copy.connection.query('select state from world_hall')).rows[0].state;
  const listing = (await state()).exchange.sales[0];
  assert.equal(listing.seller.id, player.id);
  next.act('hall:market:sell:bid:ore:2:20', 'restore-listing');
  await until(() => next.message || next.receipts > 0, 'duplicate acknowledgment');
  assert.equal((await state()).exchange.sales.length, 1);
  next.act('hall:market:cancel:' + listing.id, 'restore-return');
  await until(() => next.hero.journey.bench.supply.ore.free === 3, 'escrow not returned');
  assert.equal(next.hero.journey.bench.supply.ore.bound, 1);
  next.ws.close();
  await stop();
  const final = await checkWallets(copy.connection);
  assert.equal(final.unbalanced, false);
  assert.equal(final.wrongReceipts, 0);
  assert.equal(final.available, audit.available);
  assert.equal(final.fees, audit.fees);
  assert.equal((await state()).exchange.sales.length, 0);
  summary.difference = final.difference;
  summary.missing = final.missing;
  summary.returned = next.hero.journey.bench.supply.ore.free;
  summary.totalMs = since(start);
  if (imported) summary.endToEndMs = since(startSource);
  console.log(imported ? 'Transferred fixture verified, local dump and rollback complete' :
    'Clean source destroyed, restored on a fresh container on the same host', summary);
} finally {
  try {
    await stop();
  } finally {
    await Promise.all([source?.dispose(), copy?.dispose()]);
  }
}
