import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import type pg from 'pg';
import { expect, it, vi } from 'vitest';
import type { HallData } from '../../server/world/hall';
import { gone } from '../../server/world/erase';
import { leftToday } from '../../server/world/rewards';
import type { Hero } from '../../src/world/build';
import { DAILY_ASH } from '../../src/tower/rewards';
import { textOf, type Detail, type Saying } from '../../src/world/say';
import { isolated } from './isolated';
import { checkWallets, gather, names, play } from './ledger';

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

/** Every row of every table that still has the name in it. */
async function named(db: pg.Client, name: string) {
  const { rows: tables } = await db.query('select tablename from pg_tables where schemaname=current_schema()');
  const found: string[] = [];
  for (const { tablename } of tables)
    for (const { row } of (await db.query(`select t::text as row from ${tablename} t where t::text like '%${name}%'`)).rows)
      found.push(tablename + ' ' + row);
  return found;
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
    const beside = await db.query<{ id: string; source: string; detail: object }>(
        'select character_id as id,source,detail from world_receipt where detail is not null',
      ),
      orders = await db.query("select id,changes->'said' as said from world_hall_log where changes?'said'");

    await current().erase(a);
    const lapse = () => db.query("update world_character set erase_at=now()-interval '1 second' where id=$1", [a]);
    await lapse();
    const look = () => {
      Reflect.set(current(), 'cleared', 0);
      return current().maintain();
    };
    await look();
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

    // A release from before the codes erases the sentences only. The next look by this one does the rest.
    for (const { id, source, detail } of beside.rows)
      await db.query('update world_receipt set detail=$3 where character_id=$1 and source=$2', [id, source, detail]);
    for (const { id, said } of orders.rows)
      await db.query("update world_hall_log set changes=jsonb_set(changes,'{said}',$2) where id=$1", [id, JSON.stringify(said)]);
    expect((await named(db, names[0])).length).toBeGreaterThan(5);
    await look();
    expect(await named(db, names[0])).toEqual([]);
    expect(await checkWallets(db)).toMatchObject({ unbalanced: false, wrongReceipts: 0 });
  }),
  60_000,
);
