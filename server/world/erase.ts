import { randomUUID } from 'node:crypto';
import type { Client } from 'pg';
import { freshHero, type Hero } from '../../src/world/build';
import { eraseDays, requireRule } from '../../src/world/rules';
import { readSaid, textOf, thing } from '../../src/world/say';
import { digest, secret, settling, unsettled } from './accounts';
import { leaveBoards } from './boards';
import { keepTold, toldOf } from './guilds';
import { dayOf as dayIn, type Guild } from '../../src/world/community';
import type { HallData } from './hall';
import { forgetRank } from './ranked';
import { initial } from './store';

/** What stands in a kept book in place of a name. */
export const gone = textOf(thing('gone'));
/** What releases from before the codes write there. */
const goneBefore = 'Kiếm sĩ đã rời';
export const eraseSchema = `
ALTER TABLE world_character ADD COLUMN IF NOT EXISTS erase_at timestamptz;
CREATE INDEX IF NOT EXISTS world_erasures ON world_character(erase_at) WHERE erase_at IS NOT NULL;
CREATE INDEX IF NOT EXISTS world_accesses ON world_access(owner,created);`;

/** Whatever another player still waits for has to be finished first. A guild only counts while guilds are open. With
 * them closed nobody can leave one, so the fighter is taken out of it at the end of the wait. */
export function ties(data: HallData, id: string, guilds: boolean) {
  const g = guilds && data.guilds.find((g) => g.members.some((m) => m.id === id)),
    x = data.exchange;
  if (g)
    return g.owner !== id
      ? 'gate.eraseLeaveGuild'
      : g.members.length > 1
        ? 'gate.eraseHandGuild'
        : 'gate.eraseCloseGuild';
  if (x?.deals.some((d) => d.members.some((m) => m.id === id))) return 'gate.eraseEndDeal';
  if (x?.sales.some((s) => s.seller.id === id || s.leader === id)) return 'gate.eraseMarket';
}
/** Gives the new name to every copy of this person that carries their code. Where they stand in something that was said, a
 * line of the dictionary takes their place, so that it is read in the language of whoever reads it. */
export function forget(value: unknown, id: string): boolean {
  if (!value || typeof value !== 'object') return false;
  let found = false;
  const it = value as Record<string, unknown>;
  if (it.id === id && typeof it.name === 'string' && it.name !== gone) {
    it.name = gone;
    found = true;
  }
  if (typeof it.code === 'string' && it.params && typeof it.params === 'object') {
    const params = it.params as Record<string, unknown>;
    for (const [key, p] of Object.entries(params))
      if (p && typeof p === 'object' && 'name' in p && 'id' in p && p.id === id) {
        params[key] = thing('gone');
        found = true;
      }
  }
  for (const v of Object.values(it)) found = forget(v, id) || found;
  return found;
}
const first = /^guild:(create|join|exhibit|leave|invite|role|notice|offer|elect|agree|give|greet|dye|lamps)(:|$)/,
  named = /^guild:(accept|expel):/,
  last = /^(guild:(invite|role|offer|elect)|teach:reply):/;
/** The answer to an order without the name of `id`. Names are not unique and may be any word, so the order itself has to
 * say that this fighter stands at the start or at the end of the sentence. */
export function forgetAnswer(text: string, name: string, id: string, actor: string | null, op: string) {
  const target = op.split(':')[2] === id;
  if (((actor === id && first.test(op)) || (target && named.test(op))) && text.startsWith(name + ' '))
    text = gone + text.slice(name.length);
  if (target && last.test(op) && text.endsWith(' ' + name)) text = text.slice(0, -name.length) + gone;
  return text;
}
type Order = { id: string; actor: string | null; request: string; op: string; result: string; said?: unknown; at: number };
const dayOf = (ms: number) => new Date(ms).toISOString().slice(0, 10) + ' · ';
/** A line in the book of a guild that says whom it is about is written anew. One from before the codes is only text: each
 * order says which line it wrote on which day and, for the way into a guild, in which book. Exactly those lines are
 * changed, so those of a namesake stay. */
export function forgetLines(guilds: Pick<Guild, 'id' | 'name' | 'log' | 'told'>[], orders: Order[], name: string, id: string) {
  const inside = new Map<string, string>(),
    invited = new Map<string, string>(),
    theirs = new Set<string>();
  let gave = { day: '', n: 0 };
  // The order is stamped a moment before the line is written, which may be the next day already.
  const days = (at: number) => new Set([dayOf(at), dayOf(at + 10000)]);
  for (const { actor, op, result, at } of [...orders].sort((a, b) => a.at - b.at)) {
    const [, verb, where] = op.split(':'),
      own = actor === id && op.startsWith('guild:');
    if (own && (verb === 'apply' || verb === 'join')) theirs.add(where);
    if (own && verb === 'create') theirs.add(result.slice((name + ' lập bang ').length));
    // Whoever comes back into a guild on the same day starts a new line.
    if ((verb === 'accept' && where === id) || (own && (verb === 'create' || verb === 'join'))) gave = { day: '', n: 0 };
    if (own && verb === 'give') {
      const n = Number(/ góp (\d+) điểm/.exec(result)?.[1] ?? 0);
      for (const day of days(at)) {
        // One line holds everything given that day.
        gave = { day, n: n + (gave.day === day ? gave.n : 0) };
        inside.set(day + name + ' góp ' + gave.n + ' điểm', day + gone + ' góp ' + gave.n + ' điểm');
      }
      continue;
    }
    const from = op === 'sweep' ? name + ' tiếp quản bang' : result,
      to = op === 'sweep' ? gone + ' tiếp quản bang' : forgetAnswer(result, name, id, actor, op);
    if (from !== to) for (const day of days(at)) (verb === 'invite' && !own ? invited : inside).set(day + from, day + to);
  }
  for (const g of guilds) {
    // A release from before the codes has changed the line and the name that is said beside it, but not the copy of the line
    // by which the two are found.
    for (const t of g.told ?? []) if (!g.log.includes(t.line)) t.line = dayIn(t.line) + textOf(t.said);
    const mine = theirs.has(g.id) || theirs.has(g.name),
      told = toldOf(g);
    g.log = g.log.map((l, i) => {
      const said = told[i];
      if (said) return forget(said, id) ? dayIn(l) + textOf(said) : l;
      return (mine && inside.get(l)) || invited.get(l) || l;
    });
    if (g.told) keepTold(g, told);
  }
}
/** Orders of theirs, those that name them, and the sweeps that made them the head of a guild. */
const ordersOf = async (db: Client, id: string) =>
  (
    await db.query<Order>(
      `SELECT id,actor,request,op,result,changes->'said' AS said,(extract(epoch from at)*1000)::float8 AS at FROM world_hall_log
       WHERE actor=$1::uuid OR op LIKE $2 OR changes->>'said' LIKE $2 OR (op='sweep' AND changes->'users' @> $3::jsonb)`,
      [id, '%' + id + '%', JSON.stringify([{ id }])],
    )
  ).rows;
/** The answers that name them, in the ledger, in the journal of whoever gave the order and as their last saved line. */
async function forgetAnswers(db: Client, orders: Order[], name: string, id: string) {
  const answers = orders.flatMap(({ id: row, actor, request, op, result, said }) => {
    const named = !!said && forget(said, id),
      known = named ? readSaid(said) : undefined;
    const text = known ? textOf(known) : said && !named ? result : forgetAnswer(result, name, id, actor, op);
    if (text === result && !named) return [];
    return [{ id: row, actor, source: 'hall/' + actor + '/' + request, result, text, said: named ? said : null }];
  });
  if (!answers.length) return;
  const q = `jsonb_to_recordset($1::jsonb) AS q(id bigint,actor uuid,source text,result text,text text,said jsonb)`,
    list = [JSON.stringify(answers)];
  const put = (column: string) =>
    `CASE WHEN q.said IS NULL OR ${column} IS NULL THEN ${column} ELSE jsonb_set(${column},'{said}',q.said) END`;
  await db.query(`UPDATE world_hall_log l SET result=q.text,changes=${put('l.changes')} FROM ${q} WHERE l.id=q.id`, list);
  await db.query(
    `UPDATE world_receipt r SET message=q.text,detail=${put('r.detail')} FROM ${q}
     WHERE r.character_id=q.actor AND r.source=q.source AND r.message=q.result`,
    list,
  );
  await db.query(`UPDATE world_character c SET receipt=q.text FROM ${q} WHERE c.id=q.actor AND c.receipt=q.result`, list);
}
/** The audit looks for a receipt behind every order of the hall, so those stay without words. */
const emptyReceipts = (db: Client, id: string) =>
  db.query(
    `UPDATE world_receipt SET message='',inventory=NULL,detail=NULL,xp=0,ash=0 WHERE character_id=$1 AND source LIKE 'hall/%'`,
    [id],
  );
/** Takes a fighter out of a guild that could not be left. The book goes on with whoever stands next. */
export function resign(data: HallData, id: string) {
  const g = data.guilds.find((g) => g.members.some((m) => m.id === id));
  if (!g) return;
  g.members = g.members.filter((m) => m.id !== id);
  g.takers = g.takers?.filter((i) => i !== id);
  if (g.successor?.id === id) delete g.successor;
  if (g.successor?.voters) g.successor.voters = g.successor.voters.filter((v) => v !== id);
  if (!g.members.length) data.guilds = data.guilds.filter((o) => o !== g);
  else if (g.owner === id) {
    const next = [...g.members].sort((a, b) => b.rank - a.rank || a.since - b.since)[0];
    next.rank = 3;
    g.owner = next.id;
    delete g.successor;
    return next;
  }
}
const hall = async (db: Client): Promise<HallData> =>
  (await db.query('SELECT state FROM world_hall WHERE slot=1 FOR UPDATE')).rows[0].state;
const keepHall = (db: Client, data: HallData) => db.query('UPDATE world_hall SET state=$1 WHERE slot=1', [data]);
const note = (db: Client, id: string, kind: 'erase' | 'keep' | 'erased' | 'forgotten') =>
  db.query('INSERT INTO world_access(owner,kind) VALUES ($1,$2)', [id, kind]);

/** Takes the name out of every book that others keep, and out of what the hall writes down for all. `name` is what stands
 * there so far. */
async function forgetName(db: Client, data: HallData, name: string, id: string) {
  const orders = await ordersOf(db, id),
    like = '%' + id + '%';
  forgetLines(data.guilds, orders, name, id);
  forget(data, id);
  await keepHall(db, data);
  // Names in what other players keep. An older trade is written into the wallet without a code, so the ledger says which.
  const { rows: trades } = await db.query<{ ref: string; other: string }>(
    `SELECT DISTINCT split_part(l.op,':',4) AS ref, u->>'id' AS other
     FROM world_hall_log l CROSS JOIN LATERAL jsonb_array_elements(l.changes->'users') u
     WHERE l.op LIKE 'market:trade:finish:%' AND l.changes->'users' @> $1::jsonb AND u->>'id'<>$2`,
    [JSON.stringify([{ id }]), id],
  );
  const { rows: others } = await db.query<{ id: string; hero: Hero }>(
    `SELECT id,hero FROM world_character WHERE id<>$1 AND (hero::text LIKE $2 OR id=ANY($3::uuid[])) ORDER BY id FOR UPDATE`,
    [id, like, trades.map((t) => t.other)],
  );
  for (const o of others) {
    // The copy on the shelf of the guild goes with whoever lent it.
    const guild = o.hero.journey?.friends?.guild,
      lent = !!guild?.shown?.some((e) => e.id === id);
    if (lent) guild!.shown = guild!.shown!.filter((e) => e.id !== id);
    let changed = lent;
    for (const h of o.hero.journey?.wallet?.history ?? [])
      if (h.said) {
        if (!forget(h.said, id)) continue;
        h.note = textOf(h.said);
        changed = true;
      } else if (trades.some((t) => t.other === o.id && t.ref === h.id) && h.note.includes(' · ' + name + ' · ')) {
        h.note = h.note.replace(' · ' + name + ' · ', ' · ' + gone + ' · ');
        changed = true;
      }
    changed = forget(o.hero, id) || changed;
    if (changed) await db.query('UPDATE world_character SET hero=$2 WHERE id=$1', [o.id, o.hero]);
  }
  const { rows: matches } = await db.query('SELECT id,detail FROM world_match WHERE detail::text LIKE $1', [like]);
  for (const m of matches)
    if (forget(m.detail, id)) await db.query('UPDATE world_match SET detail=$2 WHERE id=$1', [m.id, m.detail]);

  await forgetAnswers(db, orders, name, id);
  await db.query(
    `UPDATE world_hall_log SET changes=jsonb_set(changes,'{closed,target,name}',to_jsonb($2::text))
     WHERE changes#>>'{closed,target,id}'=$1`,
    [id, gone],
  );
}
/** A release from before the codes changes the sentences and does not know of the data beside them, where the name then
 * stays, also when only others have ever named this person. So whatever is not marked as finished is gone over once more. */
export async function forgetRest(db: Client) {
  const {
    rows: [left],
  } = await db.query<{ owner: string }>(
    `SELECT owner FROM world_access a WHERE kind='erased'
     AND NOT EXISTS (SELECT 1 FROM world_access b WHERE b.owner=a.owner AND b.kind='forgotten') LIMIT 1`,
  );
  if (!left) return;
  await forgetName(db, await hall(db), goneBefore, left.owner);
  await emptyReceipts(db, left.owner);
  await db.query("UPDATE world_character SET hero=jsonb_set(hero,'{name}',to_jsonb($2::text)) WHERE id=$1", [left.owner, gone]);
  await note(db, left.owner, 'forgotten');
}

/** Starts the wait. With `dry` it only says what is in the way. */
export async function askErase(db: Client, id: string, guilds: boolean, dry = false) {
  requireRule(!(await unsettled(db, id)), settling);
  const data = await hall(db);
  const reason = ties(data, id, guilds);
  requireRule(!reason, reason);
  if (dry) return;
  const {
    rows: [row],
  } = await db.query<{ at: number }>(
    `UPDATE world_character SET erase_at=coalesce(erase_at,now()+interval '${eraseDays} days'),
     session_until=CASE WHEN session_until>now() THEN greatest(session_until,now()+interval '${eraseDays} days') ELSE session_until END,
     recovery_until=CASE WHEN recovery_until>now() THEN greatest(recovery_until,now()+interval '${eraseDays} days') ELSE recovery_until END
     WHERE id=$1 RETURNING floor(extract(epoch from erase_at)*1000)::float8 AS at`,
    [id],
  );
  requireRule(row, 'gate.unknownFighter');
  // Every way back that works today has to work until the last day.
  await db.query(
    `UPDATE world_device SET expires=greatest(expires,now()+interval '${eraseDays} days') WHERE owner=$1 AND expires>now()`,
    [id],
  );
  // Nobody may let them into a guild while they wait.
  let moved = false;
  for (const g of data.guilds) {
    const { requests, invited } = g;
    g.requests = requests.filter((p) => p.id !== id);
    g.invited = invited.filter((i) => i !== id);
    moved ||= g.requests.length !== requests.length || g.invited.length !== invited.length;
  }
  if (moved) await keepHall(db, data);
  await note(db, id, 'erase');
  return row.at;
}
export async function keepHero(db: Client, id: string) {
  const { rowCount } = await db.query('UPDATE world_character SET erase_at=NULL WHERE id=$1 AND erase_at IS NOT NULL', [id]);
  if (rowCount) await note(db, id, 'keep');
}
/** Who has waited long enough. The next try is a day away, written down before this one starts, so neither a mistake nor
 * a crash comes back at once or keeps the others waiting. */
export async function nextErasure(db: Client, signIn: boolean) {
  // Without sign-in a linked fighter cannot be kept, and with the world away nobody can. Then a week is left to come back.
  await db.query(
    `UPDATE world_character c SET erase_at=now()+interval '7 days' WHERE erase_at<now()-interval '1 day'
     OR (NOT $1 AND erase_at<now()+interval '6 days' AND EXISTS(SELECT 1 FROM world_identity i WHERE i.owner=c.id))`,
    [signIn],
  );
  const {
    rows: [due],
  } = await db.query<{ id: string }>(
    `UPDATE world_character SET erase_at=now()+interval '1 day'
     WHERE id=(SELECT id FROM world_character WHERE erase_at<=now() ORDER BY erase_at LIMIT 1) RETURNING id`,
  );
  return due?.id;
}
/** The own journal of an erased fighter, some lines at a time, so that a long one holds nobody up. */
export async function clearJournals(db: Client, limit = 5000) {
  const { rowCount } = await db.query(
    `DELETE FROM world_receipt WHERE ctid=ANY(ARRAY(SELECT r.ctid FROM world_access a JOIN world_receipt r ON r.character_id=a.owner
     WHERE a.kind='erased' AND r.source NOT LIKE 'hall/%' LIMIT $1))`,
    [limit],
  );
  return rowCount === limit;
}
/** Takes away everything about one person that is only theirs. The books that others and the audit depend on stay, with
 * the code of the fighter and without the name. Answers what became of the request. */
export async function erase(db: Client, id: string, guilds: boolean): Promise<'erased' | 'kept' | 'held'> {
  const data = await hall(db);
  const {
    rows: [row],
  } = await db.query<{ hero: Hero; played: boolean }>(
    `SELECT hero, coalesce((SELECT at FROM world_receipt WHERE character_id=c.id AND
      (source NOT LIKE 'hall/%' OR source LIKE 'hall/'||c.id||'/%') ORDER BY revision DESC LIMIT 1)>
      (SELECT max(created) FROM world_access WHERE owner=c.id AND kind='erase')+interval '10 minutes',false) AS played
     FROM world_character c WHERE id=$1 AND erase_at<=now()+interval '1 day' FOR UPDATE`,
    [id],
  );
  if (!row) return 'kept';
  // An earlier release lets a waiting fighter play. Whoever came back that way has not left.
  if (row.played) {
    await keepHero(db, id);
    return 'kept';
  }
  if (ties(data, id, guilds)) return 'held';
  const { hero } = row,
    coins = hero.journey?.wallet?.coins ?? 0,
    x = data.exchange;
  // Coins leave the world like a fee, so the sum of all wallets still fits what was given out.
  if (coins) {
    requireRule(x, 'gate.marketBookMissing');
    const previous = { fees: x.fees, issued: x.issued };
    x.fees += coins;
    await db.query("INSERT INTO world_hall_log(request,op,result,changes) VALUES ($1,'erase','Đã xóa kiếm sĩ',$2)", [
      randomUUID(),
      { users: [], previous, fees: x.fees, issued: x.issued },
    ]);
  }
  const chief = resign(data, id);
  data.cases = data.cases.filter((c) => c.target.id !== id);
  if (chief)
    await db.query(
      `UPDATE world_character SET hero=jsonb_set(hero,'{journey,friends,guild,rank}','3')
       WHERE id=$1 AND hero#>'{journey,friends,guild}' IS NOT NULL`,
      [chief.id],
    );
  await forgetName(db, data, hero.name, id);
  await leaveBoards(db, id);

  // What was only theirs. The rest of the journal follows in `clearJournals`.
  await emptyReceipts(db, id);
  await forgetRank(db, id);
  await db.query(
    'DELETE FROM world_account WHERE fighter=$1 OR (issuer,subject) IN (SELECT issuer,subject FROM world_identity WHERE owner=$1)',
    [id],
  );
  await db.query(
    `UPDATE world_account SET former_issuer=NULL,former_subject=NULL
     WHERE (former_issuer,former_subject) IN (SELECT issuer,subject FROM world_identity WHERE owner=$1)`,
    [id],
  );
  for (const table of ['world_account_ousted', 'world_account_ended'])
    await db.query(
      `DELETE FROM ${table} WHERE (issuer,subject) IN (SELECT issuer,subject FROM world_identity WHERE owner=$1)`,
      [id],
    );
  await db.query('DELETE FROM world_device WHERE owner=$1', [id]);
  await db.query('DELETE FROM world_identity WHERE owner=$1', [id]);
  await db.query('DELETE FROM world_access WHERE owner=$1', [id]);
  await db.query(
    `UPDATE world_character SET hero=$2,place=$3,receipt='',session_key=$4,session_until=now(),recovery_key=NULL,
     recovery_until=NULL,attempt_key=NULL,attempt_until=NULL,erase_at=NULL WHERE id=$1`,
    [id, { ...freshHero(gone), version: hero.version }, initial(), digest(secret())],
  );
  await note(db, id, 'erased');
  await note(db, id, 'forgotten');
  return 'erased';
}
