import { createHash, randomBytes, randomUUID } from 'node:crypto';
import type { Client } from 'pg';
import type { Carried } from '../../src/net/account';
import { current, requireRule, strength, type Hero } from '../../src/world/build';
import { enabled } from '../../src/world/journey';
import { hasStature, profile } from '../../src/world/progression';
import { applied } from '../../src/world/workshop';
import { withdrawOrders } from './guilds';
import { askClose, joinTowers } from './tower';
import type { LocationState } from './store';

export const accountSchema = `
CREATE TABLE IF NOT EXISTS world_identity(
  issuer text NOT NULL, subject text NOT NULL,
  owner uuid UNIQUE NOT NULL REFERENCES world_character(id), created timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY(issuer,subject)
);
CREATE TABLE IF NOT EXISTS world_device(
  id uuid PRIMARY KEY, owner uuid NOT NULL REFERENCES world_identity(owner), session_hash text UNIQUE NOT NULL,
  label text NOT NULL, created timestamptz NOT NULL DEFAULT now(), seen timestamptz NOT NULL DEFAULT now(),
  expires timestamptz NOT NULL DEFAULT now()+interval '30 days'
);
CREATE INDEX IF NOT EXISTS world_devices ON world_device(owner,expires);
CREATE TABLE IF NOT EXISTS world_access(
 owner uuid NOT NULL REFERENCES world_character(id), device uuid, kind text NOT NULL, created timestamptz NOT NULL DEFAULT now()
);`;
/** An account without a fighter in it, for whoever only wants to be known. `world_identity` stays the truth about who has
 * which fighter, and with one the sessions and the log are in `world_device` and `world_access`: an earlier release knows
 * only those. Before there is a fighter they are kept here, and move over the moment there is one. `fighter` repeats the
 * owner of the identity. That way it shows afterwards whom an earlier release has erased. */
export const ownSchema = `
CREATE TABLE IF NOT EXISTS world_account(
  id uuid PRIMARY KEY, issuer text NOT NULL, subject text NOT NULL, fighter uuid UNIQUE REFERENCES world_character(id),
  created timestamptz NOT NULL DEFAULT now(), moved timestamptz, former_issuer text, former_subject text,
  UNIQUE(issuer,subject)
);
CREATE INDEX IF NOT EXISTS world_account_formers ON world_account(former_subject) WHERE former_subject IS NOT NULL;
CREATE TABLE IF NOT EXISTS world_account_device(
  id uuid PRIMARY KEY, account uuid NOT NULL REFERENCES world_account(id) ON DELETE CASCADE, session_hash text UNIQUE NOT NULL,
  label text NOT NULL, created timestamptz NOT NULL DEFAULT now(), seen timestamptz NOT NULL DEFAULT now(),
  expires timestamptz NOT NULL DEFAULT now()+interval '30 days'
);
CREATE INDEX IF NOT EXISTS world_account_devices ON world_account_device(account);
CREATE TABLE IF NOT EXISTS world_account_code(
  hash text PRIMARY KEY, account uuid NOT NULL REFERENCES world_account(id) ON DELETE CASCADE,
  batch uuid NOT NULL, kept boolean NOT NULL DEFAULT false, created timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS world_account_codes ON world_account_code(account);
CREATE TABLE IF NOT EXISTS world_account_ousted(
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), account uuid NOT NULL REFERENCES world_account(id) ON DELETE CASCADE,
  issuer text NOT NULL, subject text NOT NULL, ousted_at timestamptz NOT NULL DEFAULT now(), UNIQUE(account,issuer,subject)
);
CREATE TABLE IF NOT EXISTS world_account_ended(
  session_hash text PRIMARY KEY, account uuid NOT NULL REFERENCES world_account(id) ON DELETE CASCADE,
  issuer text NOT NULL, subject text NOT NULL
);
CREATE INDEX IF NOT EXISTS world_account_endings ON world_account_ended(account);
CREATE TABLE IF NOT EXISTS world_account_access(
  account uuid NOT NULL REFERENCES world_account(id) ON DELETE CASCADE, device uuid, kind text NOT NULL,
  created timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS world_account_accesses ON world_account_access(account);`;
/** A code in the wrong hands moves an account as well as one in the right hands, and nobody can tell which it was. So for
 * these days after an account was `moved`, whoever had it before can undo it, and whoever has it now can do nothing that
 * would outlast that: no staff rights, nothing given away or decided for a guild, nothing erased, no new codes. The clock
 * is the database's. Taking it back settles the quarrel: from then on no old code and no other sign-in moves it again. */
export const undoDays = 3;
export const lately = (account: string) => `coalesce(${account}.moved>now()-interval '${undoDays} days',false)`;
const until = (account: string) => ms(`${account}.moved+interval '${undoDays} days'`);
/** Whoever has lost an account and cannot sign in to have it back stays known for so long, because only an operator can
 * still hand it to them. That time is counted from the moment they lost it, and whatever happens to the account afterwards
 * changes nothing about it: with new codes and more accounts at the provider a thief could otherwise make the owner
 * forgotten. Nor can they end it by erasing the fighter. That takes as many days again, and until it is done there is
 * somebody to give back. */
export const oustedDays = 30;
/** For `o` who has lost `a`. */
export const knownOusted = `(o.ousted_at>now()-interval '${oustedDays} days'
 OR EXISTS (SELECT 1 FROM world_character c WHERE c.id=a.fighter AND c.erase_at IS NOT NULL))`;
/** So many seconds apart the running world asks which sessions of those who play are still there. */
export const lookEvery = 10;
/** Every transaction of the world begins with this, and that of the operator beside it as well. So one never sees half of
 * the other, and an order that has checked its session cannot be overtaken by the end of it. */
export const inTurn = 'BEGIN; SELECT pg_advisory_xact_lock(812091, 2)';
/** Those of these sessions that are over, wherever they were ended. `moved`: the account has gone to somebody else. */
export const overSessions = async (db: Client, sessions: string[]) =>
  (
    await db.query<{ session: string; moved: boolean }>(
      `SELECT session,EXISTS (SELECT 1 FROM world_account_ended e WHERE e.session_hash=session) AS moved
       FROM unnest($1::text[]) AS s(session)
       WHERE NOT EXISTS (SELECT 1 FROM world_device d WHERE d.session_hash=session AND d.expires>now())
        AND NOT EXISTS (SELECT 1 FROM world_character c WHERE c.session_key=session AND c.session_until>now())`,
      [sessions],
    )
  ).rows;
/** A set of codes that nobody has said to have kept is good for an hour, or it could lie about for ever without its owner
 * knowing of it. */
const fresh = (code: string) => `${code}.created>now()-interval '1 hour'`;
const works = (code: string) => `(${code}.kept OR ${fresh(code)})`;
/** Said instead of doing any of that. */
export const settling = 'Tài khoản vừa được lấy lại nên việc này khóa trong ba ngày.';
const changed = 'Tài khoản vừa thay đổi. Hãy đăng nhập lại.';
/** Milliseconds, as the page counts them. */
function ms(at: string) {
  return `floor(extract(epoch from ${at})*1000)::float8`;
}
export type Identity = { issuer: string; subject: string };
/** Told to whoever wants to take a lost account over to one that has a fighter already. */
export const taken = 'Tài khoản này đã có nhân vật. Hãy chọn tài khoản khác.';
export const same = (a: Identity, b: Identity) => a.issuer === b.issuer && a.subject === b.subject;
/** `session` is the digest that the tables know the session by. */
export type Device = { device?: string; expires?: number; session?: string };
export const digest = (s: string) => createHash('sha256').update(s).digest('hex');
export const secret = () => randomBytes(32).toString('hex');
/** Whose session $1 is, one index probe for a signed-in device and one for a guest.
 * Asking for either in one condition would read every character for each visitor. */
export const session = `(SELECT owner AS id,id AS device,expires FROM world_device WHERE session_hash=$1 AND expires>now()
 UNION ALL SELECT id,NULL::uuid,session_until FROM world_character WHERE session_key=$1 AND session_until>now()) k`;
export const sessionColumns = `k.device, ${ms('k.expires')} AS expires`;
export const accountName = (agent = '') => {
  const os = /Android/.test(agent)
    ? 'Android'
    : /iPhone|iPad/.test(agent)
      ? 'iOS'
      : /Macintosh/.test(agent)
        ? 'macOS'
        : /Windows/.test(agent)
          ? 'Windows'
          : 'Web';
  return (
    os +
    ' · ' +
    (/Edg/.test(agent)
      ? 'Edge'
      : /Firefox/.test(agent)
        ? 'Firefox'
        : /Chrome|CriOS/.test(agent)
          ? 'Chrome'
          : /Safari/.test(agent)
            ? 'Safari'
            : 'Trình duyệt')
  );
};
export const summary = (h: Hero, p: LocationState) => ({
  name: h.name,
  rank: profile(h)?.title,
  xp: h.xp,
  area: p.area,
  calling: h.calling,
  passed: h.journey?.active ? h.journey.book.passed : undefined,
});
/** What this fighter has on them, for the lobby and the pages of the Tower, which only show it. */
export function carried(h: Hero): Carried {
  const { weapon, charm } = current(h),
    levels = applied(h);
  return {
    weapon: { model: weapon, level: levels.weapon },
    charm: { model: charm, level: levels.charm },
    ash: h.ash,
    ...(enabled(h, 'market') && { coins: h.journey?.wallet?.coins ?? 0 }),
    ...(hasStature(h) && { might: strength(h).total }),
  };
}
export async function identityOwner(db: Client, who: Identity) {
  const {
    rows: [found],
  } = await db.query<{ id: string; hero: Hero; place: LocationState }>(
    `SELECT c.id,c.hero,c.place FROM world_character c
 JOIN world_identity i ON i.owner=c.id WHERE i.issuer=$1 AND i.subject=$2`,
    [who.issuer, who.subject],
  );
  return found;
}
/** Brings the accounts in line with the identities. For one fighter right after they were linked, and at every start for
 * all of them. The first start fills the table, and later ones catch up with whatever an earlier release has done. */
export async function align(db: Client, fighter: string | null = null) {
  // Their identity went with them, and so does everything that hung on their account.
  if (!fighter)
    await db.query(
      `DELETE FROM world_account a WHERE fighter IS NOT NULL AND NOT EXISTS
       (SELECT 1 FROM world_identity i WHERE i.owner=a.fighter AND i.issuer=a.issuer AND i.subject=a.subject)`,
    );
  await db.query(
    `INSERT INTO world_account(id,issuer,subject,fighter,created)
     SELECT gen_random_uuid(),issuer,subject,owner,created FROM world_identity i
     WHERE ($1::uuid IS NULL OR owner=$1) AND NOT EXISTS (SELECT 1 FROM world_account a WHERE a.fighter=i.owner)
     ON CONFLICT(issuer,subject) DO UPDATE SET fighter=excluded.fighter WHERE world_account.fighter IS NULL`,
    [fighter],
  );
  await db.query(
    `WITH a AS (SELECT id,fighter FROM world_account WHERE fighter IS NOT NULL AND ($1::uuid IS NULL OR fighter=$1)),
     d AS (DELETE FROM world_account_device d USING a WHERE d.account=a.id
       RETURNING d.id,a.fighter,d.session_hash,d.label,d.created,d.seen,d.expires),
     l AS (DELETE FROM world_account_access l USING a WHERE l.account=a.id RETURNING a.fighter,l.device,l.kind,l.created),
     moved AS (INSERT INTO world_device(id,owner,session_hash,label,created,seen,expires) SELECT * FROM d)
     INSERT INTO world_access(owner,device,kind,created) SELECT * FROM l`,
    [fighter],
  );
}
/** Whose account a session belongs to, with a fighter or without. `recent`: they signed in moments ago. */
export type Holder = Identity & {
  id: string;
  fighter: string | null;
  device: string;
  recent: boolean;
  /** Those that somebody has said to have kept. A set that never arrived counts for nothing. */
  codes: number;
  /** When these codes were made. */
  made: number | null;
  /** When a set was made that nobody has said to have kept, and that still works. */
  waiting: number | null;
  /** The account has just been moved. Until then that can be undone. */
  until: number | null;
  /** By signing in where it was before, and not only with another code. */
  former: boolean;
  /** It has been moved, that is over, and there is no code left for the next time. */
  due: boolean;
  /** When the fighter will be erased, or the account itself if it has none. */
  leaving: number | null;
  /** As in `Account`. */
  renewed?: boolean;
};
const holderColumns = `a.id,a.issuer,a.subject,a.fighter,d.id AS device,
 d.created>now()-interval '10 minutes' AND NOT ${lately('a')} AS recent,
 (SELECT count(*)::int FROM world_account_code c WHERE c.account=a.id AND c.kept) AS codes,
 (SELECT ${ms('max(created)')} FROM world_account_code c WHERE c.account=a.id AND c.kept) AS made,
 (SELECT ${ms('max(created)')} FROM world_account_code c WHERE c.account=a.id AND NOT c.kept AND ${fresh('c')}) AS waiting,
 CASE WHEN ${lately('a')} THEN ${until('a')} END AS until, a.former_subject IS NOT NULL AS former,
 a.moved IS NOT NULL AND NOT ${lately('a')} AND NOT EXISTS
  (SELECT 1 FROM world_account_code c WHERE c.account=a.id AND c.kept) AS due,
 CASE WHEN a.fighter IS NULL THEN (SELECT ${ms('t.closing')} FROM world_tower t WHERE t.account=a.id)
  ELSE (SELECT ${ms('c.erase_at')} FROM world_character c WHERE c.id=a.fighter) END AS leaving`;
export async function holder(db: Client, token: string) {
  const {
    rows: [found],
  } = await db.query<Holder>(
    `SELECT ${holderColumns} FROM world_device d JOIN world_account a ON a.fighter=d.owner
     WHERE d.session_hash=$1 AND d.expires>now() UNION ALL
     SELECT ${holderColumns} FROM world_account_device d JOIN world_account a ON a.id=d.account
     WHERE d.session_hash=$1 AND d.expires>now()`,
    [digest(token)],
  );
  return found;
}
export const note = (db: Client, { id, fighter }: Pick<Holder, 'id' | 'fighter'>, device: string | null, kind: string) =>
  fighter
    ? db.query('INSERT INTO world_access(owner,device,kind) VALUES ($1,$2,$3)', [fighter, device, kind])
    : db.query('INSERT INTO world_account_access(account,device,kind) VALUES ($1,$2,$3)', [id, device, kind]);
/** A new session, in the table where the others of this account are. */
async function admit(db: Client, account: Pick<Holder, 'id' | 'fighter'>, label: string, kind: string) {
  const token = secret(),
    device = randomUUID(),
    [table, column, id] = account.fighter
      ? ['world_device', 'owner', account.fighter]
      : ['world_account_device', 'account', account.id];
  await db.query(`DELETE FROM ${table} WHERE ${column}=$1 AND expires<=now()`, [id]);
  await db.query(`INSERT INTO ${table}(id,${column},session_hash,label) VALUES ($1,$2,$3,$4)`, [
    device,
    id,
    digest(token),
    label,
  ]);
  await note(db, account, device, kind);
  return { token, device };
}
type Newborn = { hero: Hero; place: LocationState };
/** A fighter nobody can reach yet, not even as a guest. */
async function born(db: Client, { hero, place }: Newborn) {
  const id = randomUUID();
  await db.query(`INSERT INTO world_character(id,session_key,session_until,hero,place) VALUES($1,$2,now(),$3,$4)`, [
    id,
    digest(secret()),
    hero,
    place,
  ]);
  return id;
}
async function bind(db: Client, who: Identity, id: string) {
  await db.query('INSERT INTO world_identity(issuer,subject,owner) VALUES ($1,$2,$3)', [who.issuer, who.subject, id]);
  await db.query("UPDATE world_character SET hero=jsonb_set(hero,'{linked}','true'::jsonb) WHERE id=$1", [id]);
  await align(db, id);
}
/** The one fighter of an account that is signed in without one. */
export async function enlist(db: Client, token: string, create: Newborn) {
  const me = await holder(db, token);
  requireRule(me, 'Phiên đã hết hạn. Hãy tải lại trang.');
  requireRule(!me.fighter, 'Tài khoản đã có nhân vật.');
  const id = await born(db, create);
  await bind(db, me, id);
  await note(db, { id: me.id, fighter: id }, me.device, 'create');
  return id;
}
/** Without look-alikes: no i, l, o and u. */
const letters = '0123456789abcdefghjkmnpqrstvwxyz';
export const codesInSet = 8;
/** What somebody has typed as a code of their account, with a slip of the eye forgiven. */
export function readCode(typed: unknown) {
  if (typeof typed !== 'string') return;
  const code = typed.toLowerCase().replace(/[\s-]/g, '').replace(/o/g, '0').replace(/[il]/g, '1');
  return code.length === 20 && [...code].every((c) => letters.includes(c)) ? code : undefined;
}
/** A new set. Only here can anybody read it, the tables keep digests. It works at once, for whoever writes it down and is
 * cut off then. But it can get lost on the way, so the set before works as well until somebody says that they kept this
 * one, and without that this one ends after an hour. */
export async function renewCodes(db: Client, me: Holder) {
  requireRule(!me.until, settling);
  // A hundred random bits each, so a digest without salt gives nothing away.
  const codes = Array.from({ length: codesInSet }, () => Array.from(randomBytes(20), (b) => letters[b & 31]).join('')),
    set = randomUUID();
  await db.query('DELETE FROM world_account_code WHERE account=$1 AND NOT kept', [me.id]);
  await db.query('INSERT INTO world_account_code(hash,account,batch) SELECT unnest($1::text[]),$2,$3', [
    codes.map(digest),
    me.id,
    set,
  ]);
  await note(db, me, me.device, 'codes');
  return { set, codes: codes.map((c) => c.toUpperCase().match(/.{4}/g)!.join('-')) };
}
/** From here on this set counts, and no other one works. */
export async function keepCodes(db: Client, me: Holder, set: string) {
  requireRule(!me.until, settling);
  const { rowCount } = await db.query(
    `UPDATE world_account_code c SET kept=true WHERE account=$1 AND batch=$2 AND ${works('c')}`,
    [me.id, set],
  );
  requireRule(rowCount, 'Bộ mã này đã hết hạn hoặc vừa bị thay. Hãy tạo bộ mới.');
  const old = await db.query('DELETE FROM world_account_code WHERE account=$1 AND batch<>$2', [me.id, set]);
  if (old.rowCount) await note(db, me, me.device, 'renew');
}
/** Makes a set void that nobody has kept. Also while somebody else can still have the account back, because that would
 * make every code void anyway. */
export async function voidCodes(db: Client, me: Holder) {
  const { rowCount } = await db.query('DELETE FROM world_account_code WHERE account=$1 AND NOT kept', [me.id]);
  if (rowCount) await note(db, me, me.device, 'void');
}
/** What was begun in a guild after `at` ends with this move, because it may not have been the owner who wished it. Null
 * for an account that nobody but its first holder has had. */
type Moving = Identity & { id: string; at: number | null };
/** Gives an account to another identity, and ends every session of it. `former` can undo that for some days. */
async function move(db: Client, account: Moving, to: Identity, former?: Identity) {
  const { id, at } = account;
  // They may have signed in first and got a new account. On one without a fighter hang its sessions and what it has of the
  // Tower. Whoever adds something to an account has to bring the two together here.
  await db.query(
    `INSERT INTO world_account_ended(session_hash,account,issuer,subject)
     SELECT d.session_hash,$3,a.issuer,a.subject FROM world_account_device d JOIN world_account a ON a.id=d.account
     WHERE a.issuer=$1 AND a.subject=$2 AND a.id<>$3 AND d.expires>now() ON CONFLICT(session_hash) DO NOTHING`,
    [to.issuer, to.subject, id],
  );
  const {
    rows: [other],
  } = await db.query<{ id: string }>('SELECT id FROM world_account WHERE issuer=$1 AND subject=$2 AND id<>$3', [
    to.issuer,
    to.subject,
    id,
  ]);
  if (other) {
    await joinTowers(db, other.id, id);
    await db.query('DELETE FROM world_account WHERE id=$1', [other.id]);
  }
  await db.query(
    'UPDATE world_account SET issuer=$2,subject=$3,former_issuer=$4,former_subject=$5,moved=now() WHERE id=$1',
    [id, to.issuer, to.subject, former?.issuer, former?.subject],
  );
  // The link counts as new, so trading waits three days again. With a stolen code nothing can be carried off at once.
  const {
    rows: [link],
  } = await db.query<{ owner: string }>(
    'UPDATE world_identity SET issuer=$3,subject=$4,created=now() WHERE issuer=$1 AND subject=$2 RETURNING owner',
    [account.issuer, account.subject, to.issuer, to.subject],
  );
  const fighter = link?.owner ?? null;
  // Whoever sat there has to learn why, so what is left of their session is enough to be told. It says whose it was, or
  // the owner with a second device would read the same as the thief.
  await db.query(
    `WITH d AS (DELETE FROM world_device WHERE owner=$2::uuid RETURNING session_hash),
     b AS (DELETE FROM world_account_device WHERE account=$1 RETURNING session_hash)
     INSERT INTO world_account_ended(session_hash,account,issuer,subject)
     SELECT session_hash,$1,$3,$4 FROM d UNION ALL SELECT session_hash,$1,$3,$4 FROM b ON CONFLICT(session_hash) DO NOTHING`,
    [id, fighter, account.issuer, account.subject],
  );
  if (fighter && at !== null) await withdrawOrders(db, fighter, at);
  return fighter;
}
/** Writes down for the operator who has lost this account. */
const oust = (db: Client, id: string, who: Identity) =>
  db.query(
    `INSERT INTO world_account_ousted(account,issuer,subject) VALUES ($1,$2,$3)
     ON CONFLICT(account,issuer,subject) DO UPDATE SET ousted_at=now()`,
    [id, who.issuer, who.subject],
  );
/** Gives an account back for good. Whoever signs in where it was has the better proof: with that account they could have
 * made new codes all along, while a set of codes is mostly stolen as a whole. So no code of it works any more, and whoever
 * is out now has nobody but the operator to turn to. The operator uses it as well, for somebody else than the one who could
 * still sign in to have it back. That way ends here, so they are written down with the moment that their own page gives. */
export async function settle(db: Client, account: Moving, to: Identity) {
  await db.query(
    `INSERT INTO world_account_ousted(account,issuer,subject,ousted_at)
     SELECT id,former_issuer,former_subject,moved FROM world_account a
     WHERE id=$1 AND former_subject IS NOT NULL AND ${lately('a')} AND (former_issuer,former_subject)<>($2,$3)
     ON CONFLICT(account,issuer,subject) DO UPDATE SET ousted_at=excluded.ousted_at`,
    [account.id, to.issuer, to.subject],
  );
  const fighter = await move(db, account, to);
  await db.query('DELETE FROM world_account_code WHERE account=$1', [account.id]);
  await db.query('DELETE FROM world_account_ousted WHERE account=$1 AND issuer=$2 AND subject=$3', [
    account.id,
    to.issuer,
    to.subject,
  ]);
  await oust(db, account.id, account);
  return fighter;
}
/** For somebody who can no longer sign in where they used to. The code says which account, `who` is what they have just
 * signed in with instead. Whoever held the account until now is out, on every device. */
export async function recoverAccount(db: Client, req: { who: Identity; code: string; label: string; current: string }) {
  const { who, code, label, current } = req;
  // Said before the code is looked at, or this would tell a right one from a wrong one.
  requireRule(!(await identityOwner(db, who)), taken);
  const settled = await db.query(`SELECT 1 FROM world_account a WHERE issuer=$1 AND subject=$2 AND ${lately('a')}`, [
    who.issuer,
    who.subject,
  ]);
  // That account would have to go, and somebody else may still want it back.
  requireRule(!settled.rowCount, 'Tài khoản này vừa lấy lại một tài khoản khác. Hãy chọn tài khoản khác.');
  const {
    rows: [spent],
  } = await db.query<Moving & { batch: string; former?: Identity }>(
    `DELETE FROM world_account_code c USING world_account a WHERE c.hash=$1 AND a.id=c.account AND ${works('c')}
     RETURNING a.id,a.issuer,a.subject,c.batch,${ms('a.moved')} AS at,
      CASE WHEN ${lately('a')} AND a.former_subject IS NOT NULL
      THEN jsonb_build_object('issuer',a.former_issuer,'subject',a.former_subject) END AS former`,
    [digest(code)],
  );
  if (!spent) return;
  const { id, batch } = spent;
  // Whoever types one of a set has it.
  await db.query('UPDATE world_account_code SET kept=true WHERE account=$1 AND batch=$2', [id, batch]);
  if (current) await endDevice(db, current);
  // With a second stolen code nobody pushes out the one who had the account before the first.
  const former = spent.former ?? spent;
  const fighter = await (spent.former && same(former, who)
    ? // The one who had it before. Signing in would have done the same.
      settle(db, spent, who)
    : move(db, spent, who, same(former, who) ? undefined : former));
  // The one who was put out by it has no way back by signing in, and could be the owner with another account.
  if (spent.former && !same(former, who)) await oust(db, id, spent);
  return { ...(await admit(db, { id, fighter }, label, 'recover')), fighter };
}
type Lost = Identity & { id: string; fighter: string | null; at: number; until: number };
/** The account that somebody has just lost to a recovery code, for as long as they can have it back. Not when they have
 * another fighter by now, or an account that somebody else may still want back. */
export async function lostBy(db: Client, who: Identity) {
  const {
    rows: [lost],
  } = await db.query<Lost>(
    `SELECT a.id,a.issuer,a.subject,a.fighter,${ms('a.moved')} AS at,${until('a')} AS until FROM world_account a
     WHERE a.former_issuer=$1 AND a.former_subject=$2 AND ${lately('a')} AND NOT EXISTS
      (SELECT 1 FROM world_account o WHERE o.issuer=$1 AND o.subject=$2 AND (o.fighter IS NOT NULL OR ${lately('o')}))
     ORDER BY a.fighter IS NULL,a.moved DESC LIMIT 1`,
    [who.issuer, who.subject],
  );
  return lost;
}
/** Takes it back, for somebody who has been told of it. Anybody else is asked to sign in once more, and sees it then. */
async function undo(db: Client, who: Identity, told: boolean) {
  const lost = await lostBy(db, who);
  requireRule(!!lost === told, changed);
  if (!lost) return;
  // It stays closed for three more days. If that sign-in was stolen as well, the operator has that long to look into it.
  return { id: lost.id, fighter: await settle(db, lost, who) };
}
/** What somebody can do whose account has changed hands. `back`: it is theirs, and only this session is over. `former`:
 * sign in as before, or type another code. `code`: only that, or the operator. `operator`: nobody else can help. */
export type Moved = { at: number; until: number; way: 'back' | 'former' | 'code' | 'operator'; ref?: string };
/** For a session that a move has ended, and for whoever has signed in with an account at the provider that has lost one.
 * `ref` is what the operator finds it by. Only those get it who the operator can give the account to: a holder who
 * reported it would be asking for somebody else. */
export async function movedFrom(db: Client, token: string): Promise<Moved | undefined> {
  const {
    rows: [lost],
  } = await db.query<{
    ref: string;
    holds: boolean;
    former: boolean;
    code: boolean;
    moved: number;
    until: number | null;
    out: number | null;
    known: number;
  }>(
    `WITH s AS (SELECT account,issuer,subject FROM world_account_ended WHERE session_hash=$1 UNION ALL
      SELECT o.account,o.issuer,o.subject FROM world_account_device d JOIN world_account me ON me.id=d.account
      JOIN world_account_ousted o ON o.issuer=me.issuer AND o.subject=me.subject AND o.account<>me.id
      WHERE d.session_hash=$1 AND d.expires>now())
     SELECT left(a.id::text,8) AS ref,(s.issuer,s.subject)=(a.issuer,a.subject) AS holds,
      coalesce((s.issuer,s.subject)=(a.former_issuer,a.former_subject),false) AS former,
      EXISTS (SELECT 1 FROM world_account_code c WHERE c.account=a.id AND c.kept AND c.created<o.ousted_at) AS code,
      ${ms('a.moved')} AS moved,CASE WHEN ${lately('a')} THEN ${until('a')} END AS until,
      ${ms('o.ousted_at')} AS out,${ms(`o.ousted_at+interval '${oustedDays} days'`)} AS known
     FROM s JOIN world_account a ON a.id=s.account
     LEFT JOIN world_account_ousted o ON o.account=a.id AND o.issuer=s.issuer AND o.subject=s.subject AND ${knownOusted}
     ORDER BY o.ousted_at DESC NULLS LAST LIMIT 1`,
    [digest(token)],
  );
  if (!lost) return;
  const { ref, moved, until: end, out, known } = lost;
  if (lost.holds || lost.former) return end ? { at: moved, until: end, way: lost.holds ? 'back' : 'former' } : undefined;
  if (out === null) return;
  // Theirs are still good, unless they were all made void or somebody has made new ones since.
  return lost.code && end ? { at: out, until: end, way: 'code', ref } : { at: out, until: known, way: 'operator', ref };
}
/** Once nothing can be undone any more, nobody needs to know who had an account before. And codes that nobody kept are gone
 * after their hour. */
export async function tidyAccounts(db: Client) {
  await db.query(`DELETE FROM world_account_code c WHERE NOT ${works('c')}`);
  await db.query(
    `UPDATE world_account a SET former_issuer=NULL,former_subject=NULL WHERE former_subject IS NOT NULL AND NOT ${lately('a')}`,
  );
  await db.query(`DELETE FROM world_account_ousted o USING world_account a WHERE a.id=o.account AND NOT ${knownOusted}`);
  // The number for the operator stays on their page for as long as the operator can do something with it.
  await db.query(
    `DELETE FROM world_account_ended e USING world_account a WHERE a.id=e.account AND NOT ${lately('a')} AND NOT EXISTS
     (SELECT 1 FROM world_account_ousted o WHERE o.account=e.account AND o.issuer=e.issuer AND o.subject=e.subject)`,
  );
}
/** Whether what this fighter has could still be somebody else's. */
export const unsettled = async (db: Client, fighter: string) =>
  !!(await db.query(`SELECT 1 FROM world_account a WHERE fighter=$1 AND ${lately('a')}`, [fighter])).rowCount;
/** Deletes an account that never had a fighter, with its sessions, codes and log. One with a fighter goes with them. It does
 * not matter who had to give it back: nothing is left in it that signing in would not make again. Unless they have played
 * the Tower, and then it waits as long as a fighter does. Answers when it will go. */
export async function closeAccount(db: Client, token: string) {
  const me = await holder(db, token);
  requireRule(me && !me.fighter, 'Tài khoản vừa thay đổi. Hãy tải lại trang.');
  requireRule(!me.until, settling);
  const at = await askClose(db, me);
  if (!at) await db.query('DELETE FROM world_account WHERE id=$1', [me.id]);
  return at;
}
export type Login = {
  who: Identity;
  current: string;
  expected: string | null;
  label: string;
  /** They were told that a code has moved their account away, and want it back. */
  undo?: boolean;
  create?: Newborn;
};
export async function finishLogin(db: Client, req: Login) {
  const { current, expected, who, create, label } = req;
  const undone = await undo(db, who, !!req.undo);
  const owner = await identityOwner(db, who);
  requireRule((owner?.id ?? null) === expected, changed);
  const {
    rows: [guest],
  } = await db.query<{ id: string; recoverable: boolean }>(
    `SELECT id,recovery_until>now() AS recoverable FROM world_character
 WHERE session_key=$1 AND session_until>now() AND NOT EXISTS(SELECT 1 FROM world_identity i WHERE i.owner=world_character.id) FOR UPDATE`,
    [digest(current)],
  );
  requireRule(!current || guest, 'Phiên khách đã đổi. Đăng nhập lại.');
  if (guest && owner) requireRule(guest.recoverable, 'Tạo mã khôi phục cho khách trước khi đổi kiếm sĩ.');
  let id = owner?.id ?? guest?.id;
  if (!id) {
    requireRule(create, 'Chưa có kiếm sĩ');
    id = await born(db, create);
  }
  if (!owner) await bind(db, who, id);
  if (guest) {
    await db.query(
      `UPDATE world_character SET session_key=$2,session_until=now(),attempt_key=NULL,
   recovery_key=CASE WHEN id=$3 THEN NULL ELSE recovery_key END,
   recovery_until=CASE WHEN id=$3 THEN NULL ELSE recovery_until END WHERE id=$1`,
      [guest.id, digest(secret()), id],
    );
  }
  const kind = undone ? 'undo' : owner ? 'login' : guest ? 'link' : 'create';
  const { token, device } = await admit(db, { id, fighter: id }, label, kind);
  // One person with two fighters. Nobody earns anything by helping themselves.
  if (guest && guest.id !== id)
    await db.query("INSERT INTO world_access(owner,device,kind) VALUES ($1,$2,'switch')", [guest.id, device]);
  return { token, id, device, prior: guest?.id, created: !owner && !guest, undone: !!undone };
}
/** Signs in without a fighter. The first time makes the account. */
export async function signUp(db: Client, who: Identity, label: string, told = false) {
  requireRule(!(await identityOwner(db, who)), changed);
  const undone = await undo(db, who, told);
  if (undone) return { ...(await admit(db, undone, label, 'undo')), fighter: undone.fighter };
  const {
    rows: [made],
  } = await db.query<{ id: string }>(
    'INSERT INTO world_account(id,issuer,subject) VALUES ($1,$2,$3) ON CONFLICT(issuer,subject) DO NOTHING RETURNING id',
    [randomUUID(), who.issuer, who.subject],
  );
  const {
    rows: [{ id }],
  } = await db.query<{ id: string }>('SELECT id FROM world_account WHERE issuer=$1 AND subject=$2', [who.issuer, who.subject]);
  return { ...(await admit(db, { id, fighter: null }, label, made ? 'account' : 'login')), fighter: null };
}
export async function endDevice(db: Client, token: string, which?: string) {
  if (which && !/^[a-f0-9-]{36}$/.test(which)) return;
  const {
    rows: [removed],
  } = await db.query<{ id: string; device: string; current: boolean }>(
    `DELETE FROM world_device d USING world_device me
 WHERE me.session_hash=$1 AND me.expires>now() AND d.owner=me.owner AND d.id=COALESCE($2::uuid,me.id)
 RETURNING d.owner AS id,d.id AS device,d.id=me.id AS current`,
    [digest(token), which ?? null],
  );
  if (removed) {
    await db.query("INSERT INTO world_access(owner,device,kind) VALUES ($1,$2,'revoke')", [removed.id, removed.device]);
    return removed;
  }
  // No fighter to name here, so there is nobody to take out of the world either.
  const {
    rows: [bare],
  } = await db.query<{ account: string; device: string; current: boolean }>(
    `DELETE FROM world_account_device d USING world_account_device me
     WHERE me.session_hash=$1 AND me.expires>now() AND d.account=me.account AND d.id=COALESCE($2::uuid,me.id)
     RETURNING d.account,d.id AS device,d.id=me.id AS current`,
    [digest(token), which ?? null],
  );
  if (!bare) return;
  await note(db, { id: bare.account, fighter: null }, bare.device, 'revoke');
  return { id: '', device: bare.device, current: bare.current };
}
