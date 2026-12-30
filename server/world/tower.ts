import type { Client } from 'pg';
import type { Hero } from '../../src/world/build';
import { eraseDays, requireRule } from '../../src/world/rules';
import { type Saying, brings, say, textOf } from '../../src/world/say';
import { ashFor, DAILY_ASH } from '../../src/tower/rewards';
import { blankProfile, farthestOf, fitting, grow, join, listsOf, OTHERS, readProfile, sameProfile, withLists, type Climb, type Farthest, type Proven, type Sent, type TowerProfile } from '../../src/tower/profile';
import { newest, readChoices, sameChoices, type Choices } from '../../src/tower/settings';
import { isDailyRun, RECEIPT_LASTS } from '../protocol.ts';
import type { Receipt } from '../receipt.ts';
import { digest, lately, note, settling, type Holder } from './accounts';
import { leftToday, rewardSchema } from './rewards';

/** What an account has of the Tower, whether it has a fighter or not. Everything hangs on the account and goes with it, so
 * an earlier release, which knows none of these tables, erases them together with whatever it erases.
 *
 * `closing` is for an account without a fighter that is to be deleted. Before the Tower there was nothing in one to wait
 * for. `before` and `after` are the whole profile before and after an import, so that it can be taken back exactly. The
 * page makes up the `id` of one, so it is known within the account only.
 *
 * `world_tower_run` says whose a run is, for as long as there can be a receipt for it. The journal says it too, but only of
 * those that a fighter was paid for. */
export const towerSchema = `
CREATE TABLE IF NOT EXISTS world_tower(
  account uuid PRIMARY KEY REFERENCES world_account(id) ON DELETE CASCADE, version int NOT NULL CHECK(version>0),
  profile jsonb NOT NULL, changed timestamptz NOT NULL DEFAULT now(), closing timestamptz
);
CREATE INDEX IF NOT EXISTS world_tower_closing ON world_tower(closing) WHERE closing IS NOT NULL;
CREATE TABLE IF NOT EXISTS world_tower_link(
  account uuid PRIMARY KEY REFERENCES world_account(id) ON DELETE CASCADE, player text UNIQUE NOT NULL,
  linked timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS world_tower_run(
  run uuid PRIMARY KEY, account uuid NOT NULL REFERENCES world_account(id) ON DELETE CASCADE, at timestamptz NOT NULL
);
CREATE TABLE IF NOT EXISTS world_tower_import(
  account uuid NOT NULL REFERENCES world_account(id) ON DELETE CASCADE, id uuid NOT NULL, version int NOT NULL,
  before jsonb NOT NULL, after jsonb NOT NULL, at timestamptz NOT NULL DEFAULT now(), undone timestamptz,
  PRIMARY KEY(account,id)
);
CREATE INDEX IF NOT EXISTS world_tower_imports ON world_tower_import(account,at);
CREATE TABLE IF NOT EXISTS world_settings(
  account uuid PRIMARY KEY REFERENCES world_account(id) ON DELETE CASCADE, choices jsonb NOT NULL,
  changed timestamptz NOT NULL DEFAULT now()
);${rewardSchema}`;

/** How long an import can be taken back. */
export const importDays = 30;
const pictures = 20;
const waiting = 'gate.eraseWaits';
const taken = 'gate.runTaken';
const ms = (at: string) => `floor(extract(epoch from ${at})*1000)::float8`;

/** What the page and the board call this account. It leads nobody back to the one who signs in. */
export const accountMark = (id: string) => digest('tower/' + id).slice(0, 32);

export type Kept = { version: number; profile: TowerProfile };
/** An import that can still be taken back. `later`: something else has been written since, and would go with it. */
export type Import = { id: string; at: number; until: number; later: boolean };
export type TowerView = Kept & {
  account: string;
  imports: Import[];
  choices: Choices;
  /** The clock that `choices` go by. */
  now: number;
  /** Ash of today from the Tower and the arena, and the most it can be. Nothing for an account without a fighter. */
  today?: { paid: number; most: number };
  /** Why nothing can be written now. The page keeps everything until it can be. */
  held?: string;
  said?: Saying[];
};

/** Version 0 is an account that nobody has written to. */
async function load(db: Client, account: string): Promise<Kept> {
  const {
    rows: [row],
  } = await db.query<{ version: number; profile: unknown }>('SELECT version,profile FROM world_tower WHERE account=$1', [account]);
  return row ? { version: row.version, profile: readProfile(row.profile) } : { version: 0, profile: blankProfile() };
}
/** The farthest run of an account alone, and as whom, for a page that asks for nothing else. */
export async function farthest(db: Client, account: string): Promise<Farthest | null> {
  const { rows } = await db.query<{ record: unknown; callings: unknown }>(
    "SELECT profile->'record' AS record,profile->'callings' AS callings FROM world_tower WHERE account=$1",
    [account],
  );
  const { record, callings } = readProfile(rows[0]);
  return farthestOf({ sword: record, fist: callings.fist?.record, seal: callings.seal?.record });
}
async function keep(db: Client, account: string, was: Kept, profile: TowerProfile): Promise<Kept> {
  if (sameProfile(was.profile, profile)) return was;
  const version = was.version + 1;
  await db.query(
    `INSERT INTO world_tower(account,version,profile) VALUES ($1,$2,$3)
     ON CONFLICT(account) DO UPDATE SET version=excluded.version,profile=excluded.profile,changed=now()`,
    [account, version, profile],
  );
  return { version, profile };
}
/** Whoever has just taken an account over writes nothing that would outlast giving it back, and nobody writes into one
 * that is about to be deleted. */
const heldBack = (me: Holder) => (me.until ? settling : me.leaving ? waiting : undefined);
function mayWrite(me: Holder) {
  const reason = heldBack(me);
  requireRule(!reason, reason);
}
export async function towerView(db: Client, me: Holder): Promise<TowerView> {
  const kept = await load(db, me.id);
  const { rows: imports } = await db.query<Import>(
    `SELECT id,${ms('at')} AS at,${ms(`at+interval '${importDays} days'`)} AS until,version<>$2 AS later FROM world_tower_import
     WHERE account=$1 AND undone IS NULL AND at>now()-interval '${importDays} days' ORDER BY at DESC,version DESC`,
    [me.id, kept.version],
  );
  const {
    rows: [own],
  } = await db.query<{ choices: unknown; now: number }>(
    `SELECT (SELECT choices FROM world_settings WHERE account=$1) AS choices,${ms('now()')} AS now`,
    [me.id],
  );
  const held = heldBack(me);
  return {
    ...kept,
    account: accountMark(me.id),
    imports,
    choices: readChoices(own.choices),
    now: own.now,
    ...(me.fighter && { today: { paid: DAILY_ASH - (await leftToday(db, me.fighter)), most: DAILY_ASH } }),
    ...(held && { held: textOf(say(held)), said: [say(held)] }),
  };
}

/** Somebody else has written meanwhile. `kept` is what is there now, for the page to join with and to try again. */
export type Written = { stale: boolean; kept: Kept };
/** Writes what a device has reached. Whatever only grows is joined here as well, so an old page or a wrong one cannot make
 * it less. The saved builds are as the device says: it has seen all of them, and whoever deletes one means it. Those for
 * which there is no room are left out, and the page sees in the answer which ones it has to keep for itself. */
export async function saveTower(db: Client, me: Holder, version: number, sent: Sent): Promise<Written> {
  mayWrite(me);
  const was = await load(db, me.id);
  if (was.version !== version) return { stale: true, kept: was };
  const next = fitting(withLists(grow(was.profile, sent), listsOf(sent)), was.profile);
  return { stale: false, kept: await keep(db, me.id, was, next) };
}
/** Joins the save of a device for the first time and keeps the picture from before. The page makes up `id`, so that an
 * order whose answer was lost can be given again. */
export async function importTower(db: Client, me: Holder, id: string, version: number, sent: Sent): Promise<Written> {
  mayWrite(me);
  const was = await load(db, me.id);
  const { rowCount: done } = await db.query('SELECT 1 FROM world_tower_import WHERE id=$1 AND account=$2', [id, me.id]);
  if (done) return { stale: false, kept: was };
  if (was.version !== version) return { stale: true, kept: was };
  const kept = await keep(db, me.id, was, fitting(join(was.profile, sent), was.profile));
  if (kept !== was) await picture(db, me.id, was, kept, id);
  return { stale: false, kept };
}
async function picture(db: Client, account: string, before: Kept, after: Kept, id?: string) {
  await db.query(
    'INSERT INTO world_tower_import(id,account,version,before,after) VALUES (coalesce($1::uuid,gen_random_uuid()),$2,$3,$4,$5)',
    [id ?? null, account, after.version, before.profile, after.profile],
  );
  // Nobody needs more of them, and somebody could make them all day.
  await db.query(
    `DELETE FROM world_tower_import WHERE account=$1 AND id NOT IN
     (SELECT id FROM world_tower_import WHERE account=$1 ORDER BY version DESC LIMIT ${pictures})`,
    [account],
  );
}
/** Takes the last import back: the account is exactly as it was before it. Only what the board has proven since stays,
 * because that came from no import. What is given up stays in the picture for as long as the picture is kept. */
export async function undoImport(db: Client, me: Holder, id: string, version: number): Promise<Written> {
  mayWrite(me);
  const was = await load(db, me.id);
  const {
    rows: [last],
  } = await db.query<{ id: string; before: unknown; undone: boolean }>(
    `SELECT id,before,undone IS NOT NULL AS undone FROM world_tower_import
     WHERE account=$1 AND (id=$2 OR undone IS NULL) AND at>now()-interval '${importDays} days'
     ORDER BY id=$2 AND undone IS NOT NULL DESC,at DESC,version DESC LIMIT 1`,
    [me.id, id],
  );
  requireRule(last?.id === id, say('gate.importUndo', { n: importDays }));
  // The answer to the first try was lost.
  if (last.undone) return { stale: false, kept: was };
  if (was.version !== version) return { stale: true, kept: was };
  const { proven, callings } = was.profile;
  const others = OTHERS.flatMap((id) => (callings[id]?.proven ? [[id, provenBy(callings[id].proven)] as const] : []));
  const next = grow(readProfile(last.before), { ...blankProfile(), ...(proven && provenBy(proven)), callings: Object.fromEntries(others) });
  await db.query('UPDATE world_tower_import SET undone=now(),after=$3 WHERE account=$1 AND id=$2', [me.id, id, was.profile]);
  return { stale: false, kept: await keep(db, me.id, was, next) };
}
/** The newest of each setting. `clock` is what the device believes the time to be. */
export async function saveChoices(db: Client, me: Holder, sent: unknown, clock: number) {
  mayWrite(me);
  const {
    rows: [own],
  } = await db.query<{ choices: unknown; now: number }>(
    `SELECT (SELECT choices FROM world_settings WHERE account=$1) AS choices,${ms('now()')} AS now`,
    [me.id],
  );
  const was = readChoices(own.choices),
    choices = newest(was, readChoices(sent, own.now, clock - own.now));
  if (!sameChoices(was, choices))
    await db.query(
      `INSERT INTO world_settings(account,choices) VALUES ($1,$2)
       ON CONFLICT(account) DO UPDATE SET choices=excluded.choices,changed=now()`,
      [me.id, choices],
    );
}

/** Whether the world believes what a receipt says of this account: it has to be for it, not too old, and for a run that no
 * other account has brought. The signature and the season are proven already. Whoever holds the key of a player gets a
 * receipt from the board for any account, so the first one that comes with a run has it, and another gets nothing for it,
 * neither ash nor a record. Then the player of the board belongs to this account and to no other. */
export async function checkReceipt(db: Client, me: Holder, run: Receipt | null): Promise<Receipt> {
  requireRule(run, 'gate.runWrong');
  requireRule(run.account === accountMark(me.id), 'gate.runOther');
  mayWrite(me);
  const {
    rows: [clock],
  } = await db.query<{ now: number }>(`SELECT ${ms('now()')} AS now`);
  requireRule(clock.now - run.at < RECEIPT_LASTS, 'gate.runOld');
  // The two servers have a clock each.
  requireRule(run.at - clock.now < 5 * 60_000, 'gate.runWrong');
  // The board signs none for a trial of the day (store.ts there), but an older one may have.
  requireRule(!isDailyRun(run.run), 'gate.runDaily');
  await db.query('INSERT INTO world_tower_run(run,account,at) VALUES ($1,$2,to_timestamp($3/1000.0)) ON CONFLICT DO NOTHING', [
    run.run,
    me.id,
    run.at,
  ]);
  const { rowCount: own } = await db.query('SELECT 1 FROM world_tower_run WHERE run=$1 AND account=$2', [run.run, me.id]);
  requireRule(own, taken);
  const { rowCount: linked } = await db.query('SELECT 1 FROM world_tower_link WHERE account=$1 AND player=$2', [me.id, run.player]);
  if (!linked) {
    await db.query('DELETE FROM world_tower_link WHERE account=$1 OR player=$2', [me.id, run.player]);
    await db.query('INSERT INTO world_tower_link(account,player) VALUES ($1,$2)', [me.id, run.player]);
  }
  return run;
}
/** Whether this fighter was paid for it already. If it was another one, the index would refuse it as well, but without a
 * word that anybody understands. */
export async function paidBefore(db: Client, run: string, fighter: string) {
  const {
    rows: [paid],
  } = await db.query<{ id: string }>(
    "SELECT character_id AS id FROM world_receipt WHERE source=$1 AND source LIKE 'tower/%'",
    ['tower/' + run],
  );
  requireRule(!paid || paid.id === fighter, taken);
  return !!paid;
}
/** What a run brings the fighter who may still get `left` today. */
export const worthOf = (run: Receipt, left: number) => Math.min(ashFor(run), left);
export const runCommand = ({ wave, season }: Receipt) => `tower:${wave}:${season}`;
/** Ash and nothing else. A run that brings none any more is written down too, so that nobody keeps it for tomorrow. */
export function payRun(h: Hero, run: Receipt, left: number): Saying {
  const ash = worthOf(run, left),
    floor = run.wave;
  h.ash += ash;
  if (ash) return brings(say('receipts.tower', { floor, ash }), { ash });
  return ashFor(run) ? say('receipts.towerFull', { floor, most: DAILY_ASH }) : say('receipts.towerBare', { floor });
}
/** What a run that was proven says of how far he has come. */
const provenBy = ({ wave, points, time, season, at }: Proven): Climb => ({ record: { wave, points, time }, proven: { wave, points, time, season, at } });
/** The farthest run that nobody has to take on trust, for what he fought as. */
export async function prove(db: Client, me: Holder, run: Receipt): Promise<Kept> {
  const was = await load(db, me.id),
    { calling = 'sword' } = run;
  const climb = provenBy(run);
  return keep(db, me.id, was, grow(was.profile, { ...blankProfile(), ...(calling === 'sword' ? climb : { callings: { [calling]: climb } }) }));
}

/** Brings together what two accounts have, before the first of them is gone. It can be taken back like an import: with a
 * code in the wrong hands it was not the owner who did it. Nobody can be asked here which builds are to stay, so all of
 * them do. This is the only way to more of them than KEPT: whatever a page orders goes through `fitting`. */
export async function joinTowers(db: Client, from: string, into: string) {
  const [given, was] = [await load(db, from), await load(db, into)];
  if (given.version) {
    const kept = await keep(db, into, was, join(was.profile, given.profile));
    if (kept !== was) await picture(db, into, was, kept);
  }
  const { rows } = await db.query<{ account: string; choices: unknown }>(
    'SELECT account,choices FROM world_settings WHERE account IN ($1,$2)',
    [from, into],
  );
  const [theirs, own] = [from, into].map((id) => readChoices(rows.find((r) => r.account === id)?.choices));
  const choices = newest(own, theirs);
  if (!sameChoices(own, choices))
    await db.query(
      'INSERT INTO world_settings(account,choices) VALUES ($1,$2) ON CONFLICT(account) DO UPDATE SET choices=excluded.choices,changed=now()',
      [into, choices],
    );
  await db.query('UPDATE world_tower_run SET account=$2 WHERE account=$1', [from, into]);
  // One account has one player of the board. The one that stays keeps its own.
  await db.query(
    `UPDATE world_tower_link SET account=$2 WHERE account=$1 AND NOT EXISTS (SELECT 1 FROM world_tower_link WHERE account=$2)`,
    [from, into],
  );
}

/** Starts the wait for an account without a fighter, if there is anything in it to wait for. */
export async function askClose(db: Client, me: Holder): Promise<number | undefined> {
  const {
    rows: [row],
  } = await db.query<{ at: number }>(
    `UPDATE world_tower SET closing=coalesce(closing,now()+interval '${eraseDays} days') WHERE account=$1 RETURNING ${ms('closing')} AS at`,
    [me.id],
  );
  if (!row) return;
  // Every device that can keep it today can do so until the last day.
  await db.query(
    `UPDATE world_account_device SET expires=greatest(expires,now()+interval '${eraseDays} days') WHERE account=$1 AND expires>now()`,
    [me.id],
  );
  await note(db, me, me.device, 'erase');
  return row.at;
}
export async function keepAccount(db: Client, me: Holder) {
  const { rowCount } = await db.query('UPDATE world_tower SET closing=NULL WHERE account=$1 AND closing IS NOT NULL', [me.id]);
  if (rowCount) await note(db, me, me.device, 'keep');
}
/** What the minute does: accounts whose wait is over go, and so do pictures that nobody can go back to and runs that nobody
 * can bring any more. As with a fighter, nobody loses anything while signing in is not possible, or right after the world
 * has been away for days. */
export async function tidyTowers(db: Client, signIn: boolean) {
  await db.query(`DELETE FROM world_tower_import WHERE at<=now()-interval '${importDays} days'`);
  // The day more is for two clocks that are apart.
  await db.query("DELETE FROM world_tower_run WHERE at<now()-$1*interval '1 millisecond'-interval '1 day'", [RECEIPT_LASTS]);
  // Whoever has made a fighter since wants to stay.
  await db.query(
    `UPDATE world_tower t SET closing=NULL FROM world_account a WHERE a.id=t.account AND t.closing IS NOT NULL AND a.fighter IS NOT NULL`,
  );
  await db.query(
    `UPDATE world_tower SET closing=now()+interval '7 days'
     WHERE closing<now()-interval '1 day' OR (NOT $1 AND closing<now()+interval '6 days')`,
    [signIn],
  );
  // Nor does anybody lose one that they can still have back.
  await db.query(
    `DELETE FROM world_account a USING world_tower t
     WHERE t.account=a.id AND a.fighter IS NULL AND t.closing<=now() AND NOT ${lately('a')}`,
  );
}
