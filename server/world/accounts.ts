import { createHash, randomBytes, randomUUID } from 'node:crypto';
import type { Client } from 'pg';
import { requireRule, type Hero } from '../../src/world/build';
import { profile } from '../../src/world/progression';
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
  created timestamptz NOT NULL DEFAULT now(), UNIQUE(issuer,subject)
);
CREATE TABLE IF NOT EXISTS world_account_device(
  id uuid PRIMARY KEY, account uuid NOT NULL REFERENCES world_account(id) ON DELETE CASCADE, session_hash text UNIQUE NOT NULL,
  label text NOT NULL, created timestamptz NOT NULL DEFAULT now(), seen timestamptz NOT NULL DEFAULT now(),
  expires timestamptz NOT NULL DEFAULT now()+interval '30 days'
);
CREATE INDEX IF NOT EXISTS world_account_devices ON world_account_device(account);
CREATE TABLE IF NOT EXISTS world_account_code(
  hash text PRIMARY KEY, account uuid NOT NULL REFERENCES world_account(id) ON DELETE CASCADE,
  created timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS world_account_codes ON world_account_code(account);
CREATE TABLE IF NOT EXISTS world_account_access(
  account uuid NOT NULL REFERENCES world_account(id) ON DELETE CASCADE, device uuid, kind text NOT NULL,
  created timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS world_account_accesses ON world_account_access(account);`;
export type Identity = { issuer: string; subject: string };
/** Told to whoever wants to take a lost account over to one that has a fighter already. */
export const taken = 'Tài khoản này đã có nhân vật. Hãy chọn tài khoản khác.';
export const same = (a: Identity, b: Identity) => a.issuer === b.issuer && a.subject === b.subject;
export type Device = { device?: string; expires?: number };
export const digest = (s: string) => createHash('sha256').update(s).digest('hex');
export const secret = () => randomBytes(32).toString('hex');
/** Whose session $1 is, one index probe for a signed-in device and one for a guest.
 * Asking for either in one condition would read every character for each visitor. */
export const session = `(SELECT owner AS id,id AS device,expires FROM world_device WHERE session_hash=$1 AND expires>now()
 UNION ALL SELECT id,NULL::uuid,session_until FROM world_character WHERE session_key=$1 AND session_until>now()) k`;
export const sessionColumns = `k.device, floor(extract(epoch from k.expires)*1000)::float8 AS expires`;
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
export const summary = (h: Hero, p: LocationState) => ({ name: h.name, rank: profile(h)?.title, xp: h.xp, area: p.area });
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
  codes: number;
  /** When these codes were made. */
  made: number | null;
};
const holderColumns = `a.id,a.issuer,a.subject,a.fighter,d.id AS device,d.created>now()-interval '10 minutes' AS recent,
 (SELECT count(*)::int FROM world_account_code c WHERE c.account=a.id) AS codes,
 (SELECT floor(extract(epoch from max(created))*1000)::float8 FROM world_account_code c WHERE c.account=a.id) AS made`;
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
const note = (db: Client, { id, fighter }: Pick<Holder, 'id' | 'fighter'>, device: string, kind: string) =>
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
/** A new set in place of the old one. Only here can anybody read them, the tables keep digests. */
export async function renewCodes(db: Client, me: Holder) {
  // A hundred random bits each, so a digest without salt gives nothing away.
  const codes = Array.from({ length: codesInSet }, () => Array.from(randomBytes(20), (b) => letters[b & 31]).join(''));
  await db.query('DELETE FROM world_account_code WHERE account=$1', [me.id]);
  await db.query('INSERT INTO world_account_code(hash,account) SELECT unnest($1::text[]),$2', [codes.map(digest), me.id]);
  await note(db, me, me.device, 'codes');
  return codes.map((c) => c.toUpperCase().match(/.{4}/g)!.join('-'));
}
/** For somebody who can no longer sign in where they used to. The code says which account, `who` is what they have just
 * signed in with instead. Whoever held the account until now is out, on every device. */
export async function recoverAccount(db: Client, req: { who: Identity; code: string; label: string; current: string }) {
  const { who, code, label, current } = req;
  // Said before the code is looked at, or this would tell a right one from a wrong one.
  requireRule(!(await identityOwner(db, who)), taken);
  const {
    rows: [spent],
  } = await db.query<Identity & { id: string }>(
    `DELETE FROM world_account_code c USING world_account a WHERE c.hash=$1 AND a.id=c.account
     RETURNING a.id,a.issuer,a.subject`,
    [digest(code)],
  );
  if (!spent) return;
  const { id } = spent;
  if (current) await endDevice(db, current);
  // They may have signed in first and got a new account. Nothing hangs on one without a fighter but its sessions.
  // Whoever adds something to an account has to bring the two together here.
  await db.query('DELETE FROM world_account WHERE issuer=$1 AND subject=$2 AND id<>$3', [who.issuer, who.subject, id]);
  await db.query('UPDATE world_account SET issuer=$2,subject=$3 WHERE id=$1', [id, who.issuer, who.subject]);
  await db.query('DELETE FROM world_account_device WHERE account=$1', [id]);
  // The link counts as new, so trading waits three days again. With a stolen code nothing can be carried off at once.
  const {
    rows: [moved],
  } = await db.query<{ owner: string }>(
    'UPDATE world_identity SET issuer=$3,subject=$4,created=now() WHERE issuer=$1 AND subject=$2 RETURNING owner',
    [spent.issuer, spent.subject, who.issuer, who.subject],
  );
  const fighter = moved?.owner ?? null;
  if (fighter) await db.query('DELETE FROM world_device WHERE owner=$1', [fighter]);
  return { ...(await admit(db, { id, fighter }, label, 'recover')), fighter };
}
/** Deletes an account that never had a fighter, with its sessions, codes and log. One with a fighter goes with them. */
export async function closeAccount(db: Client, token: string) {
  const { rowCount } = await db.query(
    `DELETE FROM world_account a USING world_account_device d
     WHERE d.session_hash=$1 AND d.expires>now() AND a.id=d.account AND a.fighter IS NULL`,
    [digest(token)],
  );
  requireRule(rowCount, 'Tài khoản vừa thay đổi. Hãy tải lại trang.');
}
export type Login = {
  who: Identity;
  current: string;
  expected: string | null;
  label: string;
  create?: Newborn;
};
export async function finishLogin(db: Client, req: Login) {
  const { current, expected, who, create, label } = req;
  const owner = await identityOwner(db, who);
  requireRule((owner?.id ?? null) === expected, 'Tài khoản vừa thay đổi. Hãy đăng nhập lại.');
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
  const { token, device } = await admit(db, { id, fighter: id }, label, owner ? 'login' : guest ? 'link' : 'create');
  // One person with two fighters. Nobody earns anything by helping themselves.
  if (guest && guest.id !== id)
    await db.query("INSERT INTO world_access(owner,device,kind) VALUES ($1,$2,'switch')", [guest.id, device]);
  return { token, id, device, prior: guest?.id, created: !owner && !guest };
}
/** Signs in without a fighter. The first time makes the account. */
export async function signUp(db: Client, who: Identity, label: string) {
  requireRule(!(await identityOwner(db, who)), 'Tài khoản vừa thay đổi. Hãy đăng nhập lại.');
  const {
    rows: [made],
  } = await db.query<{ id: string }>(
    'INSERT INTO world_account(id,issuer,subject) VALUES ($1,$2,$3) ON CONFLICT(issuer,subject) DO NOTHING RETURNING id',
    [randomUUID(), who.issuer, who.subject],
  );
  const {
    rows: [{ id }],
  } = await db.query<{ id: string }>('SELECT id FROM world_account WHERE issuer=$1 AND subject=$2', [who.issuer, who.subject]);
  return admit(db, { id, fighter: null }, label, made ? 'account' : 'login');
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
