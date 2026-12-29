import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import type pg from 'pg';
import { expect, it, vi } from 'vitest';
import type { HallData } from '../../server/world/hall';
import { gone } from '../../server/world/erase';
import { leftToday } from '../../server/world/rewards';
import type { Hero } from '../../src/world/build';
import { features, unlock } from '../../src/world/journey';
import { DAILY_ASH } from '../../src/tower/rewards';
import { say, textOf, type Detail, type Saying } from '../../src/world/say';
import { isolated } from './isolated';
import { checkWallets, gather, names, play, type WorldStore } from './ledger';

type Row = Record<string, unknown>;
type Kept = { commit: string; ids: string[]; audit: Row; rows: Record<string, Row[]> };
/** What `scripts/verify/world-ledger.mjs` had the release play that ran before the codes, and the one before that. Some
 * days earlier, so that the day which is played on it is always another one. */
const kept = (commit: string): Kept =>
  JSON.parse(readFileSync(`tests/world/ledger-${commit}.json`, 'utf8').replaceAll('2026-12-29', '2026-12-19'));
const releases = ['5ee3786', '72268fd'];
/** Puts those rows into tables as they were then. */
async function load(db: pg.Client, { rows }: Kept) {
  await db.query('alter table world_receipt drop column detail');
  await db.query('truncate ' + Object.keys(rows).join(',') + ' cascade');
  const first = ['world_character', 'world_identity'];
  for (const table of [...first, ...Object.keys(rows).filter((t) => !first.includes(t))])
    await db.query(`insert into ${table} select * from jsonb_populate_recordset(null::${table},$1)`, [
      JSON.stringify(rows[table].map((r) => (table === 'world_character' ? { ...r, session_key: randomUUID() } : r))),
    ]);
  await db.query("select setval('world_hall_log_id_seq',(select max(id) from world_hall_log))");
  await db.query("select setval('world_audit_id_seq',(select max(id) from world_audit))");
}
/** Without what the clock alone changes. */
const still = ({ index: _, until: __, ...rest }: Row) => rest;
const audit = async (db: pg.Client) => still(await checkWallets(db));
const quiet = () => vi.spyOn(console, 'log').mockImplementation(() => {});
const receipts = async (db: pg.Client, more = '') =>
  (
    await db.query<{ id: string; source: string; command: string; message: string; detail: Detail | null }>(
      'select character_id as id,source,command,message,detail from world_receipt ' + more,
    )
  ).rows;
const undated = (line: string) => line.replace(/^\d{4}-\d\d-\d\d · /, '');
const url = process.env.WORLD_TEST_DB;

it.skipIf(!url)('writes the same sentences as the releases before, with the data beside every one', () =>
  isolated(async (current, _reopen, db) => {
    quiet();
    const ids = await gather(current(), db);
    await current().reconcile();
    await play(current(), db, ids, 0);
    // Codes and references are new each time, and so is what lies in the ashes. These lines once had wider gaps.
    const plain = (text: string) =>
      text
        .replace(/[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}|\b[0-9a-f]{8}\b/g, '#')
        .replaceAll('   ·   ', ' · ')
        .replace(/^((?:boss|gate|mob) \| .*? tro) · .*/, '$1');
    const lines = (rows: { id: unknown; command: unknown; message: unknown }[], of: string[]) =>
      of.map((id) => rows.filter((r) => r.id === id).map((r) => plain(r.command + ' | ' + r.message)));
    const now = await receipts(db, 'order by revision');
    const old = kept(releases[1]);
    const then = old.rows.world_receipt
      .map((r) => ({ id: r.character_id, command: r.command, message: r.message, revision: r.revision as number }))
      .sort((a, b) => a.revision - b.revision);
    expect(lines(now, ids)).toEqual(lines(then, old.ids));
    const played = now.filter((r) => r.command !== 'seed' && r.message);
    expect(played.length).toBeGreaterThan(75);
    for (const { command, message, detail } of played) expect(textOf(detail!.said), command).toBe(message);
    // The same in the book of the guild, in the wallets and among the last fights.
    const books = (state: HallData, heroes: Hero[]) => [
      state.guilds[0].log.map(undated),
      ...heroes.map((h) => [h.journey!.wallet!.history.map((x) => plain(x.note)), h.journey!.record!.last.map((x) => x.summary)]),
    ];
    const { rows } = await db.query('select id,hero from world_character');
    const { state } = (await db.query('select state from world_hall')).rows[0];
    expect(books(state, ids.map((id) => rows.find((r) => r.id === id).hero))).toEqual(
      books(
        old.rows.world_hall[0].state as HallData,
        old.ids.map((id) => old.rows.world_character.find((r) => r.id === id)!.hero as Hero),
      ),
    );
  }),
  60_000,
);

it.skipIf(!url).each(releases)('counts on in a ledger that %s began, from the data where there is some', (commit) =>
  isolated(async (current, reopen, db) => {
    quiet();
    const old = kept(commit);
    await load(db, old);
    await reopen();
    expect(await audit(db)).toMatchObject(still(old.audit));
    await play(current(), db, old.ids, 1);
    const both = await audit(db);
    expect(both).toMatchObject({ unbalanced: false, wrongReceipts: 0, difference: 0 });
    const half = await receipts(db, "where command<>'seed' and message<>''");
    const coded = half.filter((r) => r.detail).length;
    expect([half.length - coded, coded].every((n) => n > 70)).toBe(true);

    await db.query('create temporary table was as select character_id,source,message,detail from world_receipt');
    const back = () =>
      db.query('update world_receipt r set message=w.message,detail=w.detail from was w where w.character_id=r.character_id and w.source=r.source');
    // A sentence is not read where there is data, whatever it says.
    await db.query("update world_receipt set message='+999 tro · +1 Quặng · Đã mở · −1 món' where detail is not null");
    expect(await audit(db)).toEqual(both);
    await back();
    // The release before knows only the sentences, and they tell the same.
    await db.query('update world_receipt set detail=null');
    expect(await audit(db)).toEqual(both);
    await back();
    // Neither may say what did not happen.
    const one = "where source=(select min(source) from world_receipt where source like 'drop/%boss0' and detail is ";
    for (const [change, which] of [
      ["detail=jsonb_set(detail,'{came,ash}','13')", 'not null)'],
      ["message=replace(message,'+12 tro','+13 tro')", 'null)'],
    ]) {
      expect((await db.query(`update world_receipt set ${change} ${one}${which}`)).rowCount).toBe(1);
      expect(await audit(db)).toMatchObject({ unbalanced: true, wrongReceipts: 1 });
      await back();
    }
    expect(await audit(db)).toEqual(both);
  }),
  60_000,
);

it.skipIf(!url)('counts what the Tower brought today in both kinds of receipts, and lets nobody have more', () =>
  isolated(async (current, reopen, db) => {
    quiet();
    const old = kept(releases[1]);
    await load(db, old);
    await reopen();
    await db.query("update world_receipt set at=now() where source like 'tower/%'");
    const [a] = old.ids;
    expect(await leftToday(db, a)).toBe(DAILY_ASH - 59);
    await play(current(), db, old.ids, 1);
    expect(await leftToday(db, a)).toBe(DAILY_ASH - 118);
    await db.query("update world_receipt set detail=jsonb_set(detail,'{came,ash}','200') where command='tower:12:0' and detail is not null");
    expect(await checkWallets(db)).toMatchObject({ richDays: 1, unbalanced: true });
  }),
  60_000,
);

/** Notes what is said of somebody. The answer leaves it, after this release has erased them, as one from before the codes
 * would have: that one writes its own words for the name into every sentence and beside every number, and knows neither the
 * data, nor the copy of a line that is kept with it, nor the mark that nothing is left to do. */
async function remembered(db: pg.Client, name: string) {
  const words = 'Kiếm sĩ đã rời',
    book = async () => (await db.query('select state from world_hall')).rows[0].state as HallData;
  await db.query('create temporary table beside as select character_id,source,detail from world_receipt');
  await db.query("create temporary table answers as select id,changes->'said' as said from world_hall_log");
  await db.query('create temporary table keepers as select id,replace(hero::text,$1,$2)::jsonb as hero from world_character where hero->>\'name\'<>$1', [name, words]);
  const told = (await book()).guilds.map((g) =>
    g.told!.map(({ line, said }) => ({ line, said: JSON.parse(JSON.stringify(said).replaceAll(name, words)) as Saying[] })),
  );
  return async () => {
    await db.query('update world_receipt r set detail=b.detail from beside b where b.character_id=r.character_id and b.source=r.source');
    await db.query("update world_hall_log l set changes=jsonb_set(l.changes,'{said}',a.said) from answers a where a.id=l.id and a.said is not null");
    for (const [table, column, type] of [
      ['world_receipt', 'message', 'text'],
      ['world_hall_log', 'result', 'text'],
      ['world_character', 'receipt', 'text'],
      ['world_character', 'hero', 'jsonb'],
      ['world_hall', 'state', 'jsonb'],
      ['world_match', 'detail', 'jsonb'],
    ])
      await db.query(`update ${table} set ${column}=replace(${column}::text,$1,$2)::${type}`, [gone, words]);
    await db.query('update world_character c set hero=k.hero from keepers k where k.id=c.id');
    const state = await book();
    state.guilds.forEach((g, i) => (g.told = told[i]));
    await db.query('update world_hall set state=$1', [state]);
    await db.query("delete from world_access where kind='forgotten'");
    return words;
  };
}
/** Every row of every table that still has the name in it. */
async function named(db: pg.Client, name: string) {
  const { rows: tables } = await db.query('select tablename from pg_tables where schemaname=current_schema()');
  const found: string[] = [];
  for (const { tablename } of tables)
    for (const { row } of (await db.query(`select t::text as row from ${tablename} t where t::text like '%${name}%'`)).rows)
      found.push(tablename + ' ' + row);
  return found;
}
/** Erases them now. The answer is the look that this release takes at its books every minute. */
async function erased(store: WorldStore, db: pg.Client, id: string) {
  await store.erase(id);
  await db.query("update world_character set erase_at=now()-interval '1 second' where id=$1", [id]);
  const look = () => {
    Reflect.set(store, 'cleared', 0);
    return store.maintain();
  };
  await look();
  return look;
}
it.skipIf(!url).each(releases)('takes a name out of both halves of a ledger that %s began', (commit) =>
  isolated(async (current, reopen, db) => {
    quiet();
    const old = kept(commit),
      [a, b] = old.ids;
    await load(db, old);
    await reopen();
    await play(current(), db, old.ids, 1);
    const book = async () => ((await db.query('select state from world_hall')).rows[0].state as HallData).guilds[0];
    const hero = async (id: string): Promise<Hero> => (await db.query('select hero from world_character where id=$1', [id])).rows[0].hero;
    const lines = (await book()).log.map(undated);
    expect(lines.filter((l) => l.includes(names[0])).length).toBeGreaterThan(14);
    const read = async () =>
      (await current().hall({ id: b, key: randomUUID(), cmd: 'read', version: 0, near: [], dock: old.ids })).view!;
    // The page gets both kinds in the order of the book. What an older release wrote is only a sentence.
    const { told, guild } = await read();
    expect(guild!.told).toBeUndefined();
    expect(told!.map((said, i) => said && textOf(said) === undated(guild!.log[i]))).toEqual([
      ...lines.slice(0, -11).map(() => true),
      ...Array.from({ length: 11 }, () => null),
    ]);
    const older = await remembered(db, names[0]);
    const look = await erased(current(), db, a);
    expect(await named(db, names[0])).toEqual([]);
    expect(await checkWallets(db)).toMatchObject({ unbalanced: false, wrongReceipts: 0, difference: 0 });
    const after = await book();
    expect(after.log.map(undated)).toEqual(lines.map((l) => l.replaceAll(names[0], gone)));
    const said = (await read()).told!;
    expect(said[0]).toEqual([{ code: 'dealings.invited', params: { who: { id: b, name: names[1] }, target: { code: 'things.gone' } } }]);
    expect(said.filter(Boolean).map((s) => textOf(s!))).toEqual(after.log.slice(0, -11).map(undated));
    const notes = (await hero(b)).journey!.wallet!.history.filter((x) => x.note.includes(gone));
    expect(notes.map((x) => !!x.said)).toEqual([true, false]);
    expect(textOf(notes[0].said as Saying[])).toBe(notes[0].note);
    const invited = await receipts(db, `where character_id='${b}' and command like 'guild:invite:%' order by revision`);
    expect(invited.map((r) => [r.message, r.detail && textOf(r.detail.said)])).toEqual([
      ...[1, 2].map(() => ['Bách mời ' + gone, null]),
      ['Bách mời ' + gone, 'Bách mời ' + gone],
    ]);

    // One from before the codes erases the sentences only. The next look by this one does the rest, and only once.
    const words = await older();
    expect((await named(db, names[0])).length).toBeGreaterThan(5);
    await look();
    expect([await named(db, names[0]), await named(db, words)]).toEqual([[], []]);
    expect(await book()).toEqual(after);
    expect((await read()).told).toEqual(said);
    expect(await checkWallets(db)).toMatchObject({ unbalanced: false, wrongReceipts: 0 });
    const rows = async () => (await db.query('select * from world_hall_log order by id')).rows;
    const [log, marks] = [await rows(), await db.query("select 1 from world_access where kind='forgotten'")];
    expect(marks.rowCount).toBe(1);
    await look();
    expect((await rows()).slice(0, log.length)).toEqual(log);
  }),
  60_000,
);

it.skipIf(!url)('takes out also the name of somebody of whom only others have ever spoken', () =>
  isolated(async (current, _reopen, db) => {
    quiet();
    const [, b] = await gather(current(), db),
      name = 'Diệp Hà',
      { id } = await current().lookup(await current().create(name));
    await current().command(id, 'seed', 'seed', 0, (h) => {
      unlock(h, [...features], 0);
      h.linked = true;
      h.quests.push('lake', 'shrine', 'warden');
      return say('receipts.jobPinned');
    });
    const order = async (cmd: string) => {
      const { version } = (await db.query('select hero from world_character where id=$1', [b])).rows[0].hero as Hero;
      return current().hall({ id: b, key: randomUUID(), cmd, version, near: [id], close: [id], dock: [b, id], live: {} });
    };
    await order('guild:create:1:Miên Sơn');
    await order('guild:invite:' + id);
    const older = await remembered(db, name);
    const look = await erased(current(), db, id);
    expect(await named(db, name)).toEqual([]);
    const words = await older();
    // In the journal of whoever has asked, in the ledger of the hall and in the book of the guild.
    expect((await named(db, name)).map((row) => row.split(' ')[0]).sort()).toEqual(['world_hall', 'world_hall_log', 'world_receipt']);
    await look();
    expect([await named(db, name), await named(db, words)]).toEqual([[], []]);
    const { view } = await order('read');
    expect(view!.told![0]).toEqual([{ code: 'dealings.invited', params: { who: { id: b, name: names[1] }, target: { code: 'things.gone' } } }]);
    const [asked] = await receipts(db, "where command='guild:invite:" + id + "'");
    expect([asked.message, textOf(asked.detail!.said)]).toEqual(['Bách mời ' + gone, 'Bách mời ' + gone]);
  }),
  60_000,
);
