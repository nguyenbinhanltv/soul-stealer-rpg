/** Recovery drill for disposable fixtures only. No cluster context, database DSN or player data from the environment. */
import { execFileSync } from 'node:child_process';
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, symlinkSync } from 'node:fs';
import { resolve } from 'node:path';
import { running, temporaryDatabase, serve, until } from './world-fixture.mjs';
import { checkWallets } from './world-audit.mjs';
import { exportFixture, importFixture } from './world-restore-fixture.mjs';

const git = (...args) => execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
/** Build the version players run now, to show that it can still open what this version writes. HK_RELEASES names others,
 * with commas between them, to take the way there and back with each. */
function released(name) {
  let commit;
  try {
    commit = name ? git('rev-parse', name) : running(git);
    // The clone of CI holds only what it was asked for, and after a rollback nobody could name this commit before.
    if (git('rev-parse', '--is-shallow-repository') === 'true')
      git('fetch', '--no-tags', '--depth', '1', 'origin', commit);
    git('cat-file', '-e', commit + '^{commit}');
  } catch (e) {
    if (name) throw e;
    return;
  }
  const dir = resolve('artifacts/released', commit),
    main = dir + '/artifacts/world/main.mjs';
  if (!existsSync(main)) {
    mkdirSync(dir, { recursive: true });
    // Keep the reference build out of subsequent test discovery, including colocated tests in src/.
    const paths = ['server', 'src', 'scripts', 'package.json', 'tsconfig.json', ':!*.test.*'];
    const files = execFileSync('git', ['archive', commit, '--', ...paths], { maxBuffer: 256 * 1024 * 1024 });
    execFileSync('tar', ['-x'], { cwd: dir, input: files });
    if (!existsSync(dir + '/node_modules')) symlinkSync(resolve('node_modules'), dir + '/node_modules', 'junction');
    execFileSync(process.execPath, ['scripts/world-build.mjs'], { cwd: dir, stdio: ['ignore', 'ignore', 'inherit'] });
  }
  return { commit, main };
}
const baseline = released(),
  others = (process.env.HK_RELEASES ?? '').split(',').filter(Boolean).map(released);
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
/** What it has of the Tower, which the released version may not know at all. */
const towers = ['world_tower', 'world_tower_link', 'world_tower_run', 'world_tower_import', 'world_settings'];
/** Playing for a place in the arena, which it may not know either. */
const ranks = ['world_rank', 'world_rank_match', 'world_rank_term', 'world_rank_even', 'world_rank_even_match', 'world_arena_guest', 'world_browser'];
/** What the seasons have left with somebody. */
const terms = ['world_term_climb', 'world_term_honour'];
/** Every visit from a browser that has no number yet gets one, and this check brings none along: what was there before. */
const numbered = (now, before) => now.world_browser.filter((row) => before.world_browser.includes(row));
const since = (start) => Math.round(performance.now() - start);
const summary = {};
let source, copy, server;
const stop = async () => {
  const previous = server;
  server = undefined;
  await previous?.stop();
};
/** Somebody who has a bit of everything, made by this version or by the one at `path`. */
async function seed(path) {
  server = await serve(source, { features: path ? 'all' : 'all,account,tower', path });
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
  if (!path || h.journey.relics) Object.assign(h.journey.relics, { won: [0, 1], taken: [1], forest: 7 });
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
  if (!path) {
    await seedTowers(sql, player.id);
    await seedRanks(sql, player.id);
    await seedTerms(sql, player.id);
    await seedTask(sql, player.id);
  }
  return player;
}
/** The second term runs, and the first one has left a title. One match has counted and brought ash, and one was left before it
 * began. */
async function seedRanks(sql, fighter) {
  await sql(`insert into world_rank_term(number,begins,ends) values
    (1,now()-interval '60 days',now()-interval '4 days'),(2,now()-interval '3 days',now()+interval '53 days')`);
  await sql(
    `insert into world_rank(fighter,term,board,rating,played,won,drawn)
     select $1,term,board,rating,played,played/2,1 from (values (1,'all',1214,9),(1,'sword',1190,9),(2,'all',1032,1),(2,'sword',1032,1)) v(term,board,rating,played)`,
    [fighter],
  );
  await sql(
    `insert into world_rank_match(match,fighter,account,opponent,opposed,term,calling,why,rating_before,rating_after,left_it,at)
     select gen_random_uuid(),$1,a.id,gen_random_uuid(),null,2,'sword',why,1000,rated,why is not null,now()-interval '2 days'
     from world_account a,(values (null,1032),('unfought',1000)) v(why,rated) where a.fighter=$1`,
    [fighter],
  );
  // The same fighter with equal numbers, who came with an account alone.
  await sql(
    `insert into world_rank_even(fighter,term,board,rating,played,won,drawn)
     select $1,term,board,rating,played,played/2,1 from (values (1,'all',1108,6),(1,'seal',1108,6),(2,'all',968,1),(2,'fist',968,1)) v(term,board,rating,played)`,
    [fighter],
  );
  await sql(
    `insert into world_rank_even_match(match,fighter,account,opponent,term,calling,rating_before,rating_after)
     select gen_random_uuid(),$1,id,gen_random_uuid(),2,'fist',1000,968 from world_account where fighter=$1`,
    [fighter],
  );
  await sql('insert into world_arena_guest(fighter) values ($1)', [fighter]);
  await sql("insert into world_browser(fighter,browser) values ($1,'disabled')", [fighter]);
  await sql(
    `insert into world_receipt(character_id,source,command,message,revision,xp,ash)
     select id,'arena/'||(select match from world_rank_match where why is null),'ranked','Võ Đài · +20 tro',(hero->>'version')::int+1,(hero->>'xp')::int,(hero->>'ash')::int+20
     from world_character where id=$1`,
    [fighter],
  );
  await sql(
    "update world_character set hero=hero||jsonb_build_object('ash',(hero->>'ash')::int+20,'version',(hero->>'version')::int+1) where id=$1",
    [fighter],
  );
}
/** The first season has a name and has left a title, which is shown. In the second one somebody has climbed. */
async function seedTerms(sql, fighter) {
  await sql(`update world_rank_term set name='{"vi":"Mùa thứ nhất","en":"Season One"}' where number=1`);
  await sql(
    `insert into world_term_climb(account,term,calling,wave,points,time,at)
     select id,term,calling,wave,wave*100,90.5,now() from world_account,(values (1,'sword',21),(2,'fist',13)) v(term,calling,wave) where fighter=$1`,
    [fighter],
  );
  await sql(
    `insert into world_term_honour(account,term,mode,title,reached,worn)
     select id,1,mode,title,reached,worn from world_account,(values ('tower','watch3',21,true),('even','river',1108,false)) v(mode,title,reached,worn) where fighter=$1`,
    [fighter],
  );
}
/** A task of some day that has brought its ash. It is a line of the journal and nothing else. */
async function seedTask(sql, fighter) {
  const said = { code: 'tasks.paid', params: { task: { code: 'tasks.wins' }, ash: 20 } };
  await sql(
    `insert into world_receipt(character_id,source,command,message,revision,xp,ash,detail)
     select id,'task/20800/wins','task','Việc trong ngày: Thắng trận · +20 tro',(hero->>'version')::int+1,(hero->>'xp')::int,(hero->>'ash')::int+20,$2
     from world_character where id=$1`,
    [fighter, { said: [said], came: { ash: 20 } }],
  );
  await sql(
    "update world_character set hero=hero||jsonb_build_object('ash',(hero->>'ash')::int+20,'version',(hero->>'version')::int+1) where id=$1",
    [fighter],
  );
}
/** One account with a fighter and one without. Each has a Tower, an import to take back, a player of the board and settings,
 * and a run of the first one has brought its ash. */
async function seedTowers(sql, fighter) {
  const profile = (wave) => ({ record: { wave, points: wave * 100, time: 90 }, days: [20000] });
  await sql(
    "insert into world_tower(account,version,profile,closing) select id,2,$1,case when fighter is null then now()+interval '9 days' end from world_account",
    [profile(8)],
  );
  await sql(
    'insert into world_tower_import(id,account,version,before,after) select gen_random_uuid(),id,2,$1,$2 from world_account',
    [profile(3), profile(8)],
  );
  await sql("insert into world_tower_link(account,player) select id,'player of '||subject from world_account");
  await sql('insert into world_tower_run(run,account,at) select gen_random_uuid(),id,now() from world_account');
  await sql('insert into world_settings(account,choices) select id,$1 from world_account', [{ language: { at: 5, value: 'en' } }]);
  await sql(
    `insert into world_receipt(character_id,source,command,message,revision,xp,ash)
     select id,'tower/seed','tower:8:0','Tháp Vô Hạn · tầng 8 · +21 tro',(hero->>'version')::int+1,(hero->>'xp')::int,(hero->>'ash')::int+21
     from world_character where id=$1`,
    [fighter],
  );
  await sql(
    "update world_character set hero=hero||jsonb_build_object('ash',(hero->>'ash')::int+21,'version',(hero->>'version')::int+1) where id=$1",
    [fighter],
  );
}
/** A copy as a backup makes it, and nothing left of the source. Without Docker the server copies by itself: that shows
 * everything but the backup, so CI has to have been there too. */
async function carry() {
  if (source.copy) {
    const other = await source.copy();
    await source.dispose();
    source = undefined;
    return other;
  }
  const start = performance.now();
  const dump = run(source, ['pg_dump', '--no-owner', '--no-acl', '-U', 'postgres', '-Fc', 'postgres']);
  summary.backupMs = since(start);
  summary.bytes = dump.byteLength;
  await source.dispose();
  source = undefined;
  const other = await temporaryDatabase();
  const options = ['--exit-on-error', '--single-transaction', '--no-owner', '--no-privileges', '-U', 'postgres', '-d', 'postgres'];
  run(other, ['pg_restore', ...options], dump);
  dump.fill(0);
  return other;
}
/** A column that a release adds to the rows of another one holds nothing in them. Nobody pays for it at the start either:
 * the rows are not written anew. */
const filled = (lines) =>
  lines.map((line) => JSON.stringify(Object.fromEntries(Object.entries(JSON.parse(line)).filter(([, v]) => v !== null)))).sort();
const same = (now, was, but = []) => {
  for (const [k, v] of Object.entries(was))
    if (!but.includes(k)) assert.ok(JSON.stringify(filled(now[k])) === JSON.stringify(filled(v)), 'Changed records in ' + k);
};
/** The world goes on while a server is open, and every stop writes down when that was. The state itself has to stay. */
const still = (tables) => {
  const quiet = (row) => JSON.stringify({ ...JSON.parse(row), tick: 0, at: '' });
  return { ...tables, world_gate: tables.world_gate.map(quiet), world_region: tables.world_region.map(quiet) };
};
/** Since when each feature is open. A release may bring new ones; those there were keep their day. */
const sinceThen = (tables, was) => ({ ...tables, world_opening: tables.world_opening.filter((row) => was.world_opening.includes(row)) });
/** Where the rows of the journal lie. A row that was written anew has moved. */
const lying = async (db) => (await db.query('select ctid::text as at from world_receipt order by character_id,revision')).rows.map((r) => r.at);
const receiptsOf = async (db) => {
  const { rows } = await db.query("select source,message,to_jsonb(r)->'detail' as detail from world_receipt r where source like 'hall/%' order by revision");
  return rows.map((r) => r.message + (r.detail ? ' (data)' : ''));
};
/** Releases from before the codes write a sentence alone. */
const coded = (commit) => {
  try {
    git('cat-file', '-e', commit + ':src/world/say.ts');
    return true;
  } catch {
    return false;
  }
};
let trades = 0;
/** One listing put up or taken back by whichever release `path` names. */
async function trade(db, player, path, cmd) {
  server = await serve(db, { path, features: 'all' });
  const actor = await server.connect(player),
    free = actor.hero.journey.bench.supply.ore.free;
  const { rows } = await db.connection.query("select state#>>'{exchange,sales,0,id}' as id from world_hall");
  actor.act('hall:market:' + (cmd ?? 'cancel:' + rows[0].id), 'forward-' + ++trades);
  await until(() => actor.hero.journey.bench.supply.ore.free !== free || actor.message, 'order not committed');
  assert.notEqual(actor.hero.journey.bench.supply.ore.free, free, actor.message);
  actor.ws.close();
  await stop();
}
/** The way there: a copy of what the released version has written, opened by this one, and then by the released one once
 * more. Nobody and nothing is lost on it, and only tables are added. */
async function forward({ commit, main }) {
  source = await temporaryDatabase();
  const player = await seed(main);
  const was = still(await snapshot(source.connection));
  const books = await checkWallets(source.connection);
  copy = await carry();
  const lay = await lying(copy.connection);
  // What a start writes down by itself.
  const own = ['world_migration', 'world_audit'];
  // As long as accounts are closed a release alone does not take the step to the Tower. It waits for a backup.
  if (!towers.some((k) => k in was)) {
    server = await serve(copy, { features: 'all' });
    await stop();
    const waiting = still(await snapshot(copy.connection));
    assert.deepEqual(towers.filter((k) => k in waiting), []);
    const versions = waiting.world_migration.map((row) => JSON.parse(row).version);
    assert(!versions.includes(7) && versions.includes(8) && versions.includes(9));
    same(sinceThen(waiting, was), was, own);
    summary.waits = true;
  }
  server = await serve(copy, { features: 'all,account,tower' });
  await stop();
  const now = still(await snapshot(copy.connection));
  same(sinceThen(now, was), was, own);
  assert.deepEqual(await lying(copy.connection), lay, 'The journal was written anew');
  const way = { version: [was, now].map((t) => Math.max(...t.world_migration.map((row) => JSON.parse(row).version))) };
  way.added = Object.keys(now).filter((k) => !(k in was));
  assert.deepEqual(await checkWallets(copy.connection), books);
  server = await serve(copy, { path: main, features: 'all' });
  await stop();
  same(still(await snapshot(copy.connection)), now, own);
  assert.deepEqual(await checkWallets(copy.connection), books);
  // Both releases write into the same journal, one after the other. Each reads what the other one left. This one always
  // keeps the data beside the sentence. The released one does as well, unless it is from before the codes.
  await trade(copy, player);
  await trade(copy, player, main, 'sell:bid:ore:1:20');
  await trade(copy, player);
  way.journal = await receiptsOf(copy.connection);
  const [kept, returned] = ['Đã giữ lô trong 24 giờ' + (coded(commit) ? ' (data)' : ''), 'Đã hoàn lô hàng (data)'];
  assert.deepEqual(way.journal, [kept, returned, kept, returned]);
  const mixed = await checkWallets(copy.connection);
  assert.deepEqual([mixed.unbalanced, mixed.wrongReceipts, mixed.difference], [false, 0, 0]);
  (summary.forward ??= {})[commit.slice(0, 7)] = JSON.stringify(way);
  await copy.dispose();
  copy = undefined;
}
try {
  const [mode, file, expected] = process.argv.slice(2);
  assert(!mode || mode === '--from-fixture' || mode === '--export-fixture', 'Unknown recovery mode');
  if (!mode) for (const release of [baseline, ...others]) if (release) await forward(release);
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
  copy = await carry();
  const restored = await snapshot(copy.connection);
  assert.deepEqual(Object.keys(restored), Object.keys(before));
  same(restored, before);
  summary.tables = Object.keys(before).length;
  summary.carryAndCompareMs = since(start);
  const check = await checkWallets(copy.connection);
  assert.deepEqual(check, audit);
  summary.rollback = false;
  summary.reopened = [];
  // Exercise the public subset as well as both extremes. Read the effective flags from the old server.
  for (const features of baseline ? ['', 'realm,classes', 'all'] : []) {
    server = await serve(copy, { path: baseline.main, provider: { WORLD_FEATURES: features } });
    // They came with an account alone. A release that knows of that keeps them to the arena, until they hand in an invitation.
    const { arenaOnly } = (await server.session(undefined, player.cookie)).body;
    if (arenaOnly) assert.equal((await server.session({ action: 'invite' }, player.cookie)).status, 200);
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
    if (arenaOnly) {
      assert.deepEqual(opened.world_arena_guest, []);
      opened.world_arena_guest = before.world_arena_guest;
      // The next one finds the copy as it was.
      for (const row of before.world_arena_guest)
        await copy.connection.query('insert into world_arena_guest select * from json_populate_record(null::world_arena_guest, $1)', [row]);
    }
    opened.world_browser = numbered(opened, before);
    for (const k of ['world_receipt', 'world_hall_log', ...accounts, ...towers, ...ranks, ...terms])
      assert.deepEqual(opened[k], before[k], 'Changed rows in ' + k + ' with ' + features);
    assert.deepEqual(await checkWallets(copy.connection), audit);
    summary.reopened.push(features || 'none');
    summary.rollback = baseline.commit.slice(0, 7);
  }
  server = await serve(copy, { features: 'all,account,tower,season' });
  // They came with an account alone. That still keeps them to the arena, until they hand in an invitation.
  assert.equal((await server.session(undefined, player.cookie)).body.arenaOnly, true);
  assert.equal((await server.session({ action: 'invite' }, player.cookie)).status, 200);
  const next = await server.connect(player);
  const after = await snapshot(copy.connection);
  for (const k of [...accounts, ...towers, ...ranks, ...terms])
    assert.deepEqual(k === 'world_browser' ? numbered(after, before) : after[k], k === 'world_arena_guest' ? [] : before[k], 'Changed rows in ' + k);
  // Where they stand is read from what came back, and both limits still know of the matches.
  const place = await (await fetch(server.api + '/world/ranks?board=all&page=mine', { headers: { Cookie: player.cookie } })).json();
  assert.deepEqual([place.term, place.total, place.you.place, place.you.rating], [2, 1, 1, 1032]);
  const { terms: seasons } = await (await fetch(server.api + '/world/terms')).json();
  assert.deepEqual(seasons.map(({ number, name }) => [number, name?.vi]), [[1, 'Mùa thứ nhất'], [2, undefined]]);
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
    'Clean source destroyed, its ' + (process.env.HK_POSTGRES ? 'copy' : 'dump') + ' opened by this version and the released one', summary);
} finally {
  try {
    await stop();
  } finally {
    await Promise.all([source?.dispose(), copy?.dispose()]);
  }
}
