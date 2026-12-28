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
export type Identity = { issuer: string; subject: string };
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
export type Login = {
  who: Identity;
  current: string;
  expected: string | null;
  label: string;
  create?: { hero: Hero; place: LocationState };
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
  const id = owner?.id ?? guest?.id ?? randomUUID();
  if (!owner && !guest) {
    requireRule(create, 'Chưa có kiếm sĩ');
    await db.query(`INSERT INTO world_character(id,session_key,session_until,hero,place) VALUES($1,$2,now(),$3,$4)`, [
      id,
      digest(secret()),
      create.hero,
      create.place,
    ]);
  }
  if (!owner) {
    await db.query('INSERT INTO world_identity(issuer,subject,owner) VALUES ($1,$2,$3)', [who.issuer, who.subject, id]);
    await db.query("UPDATE world_character SET hero=jsonb_set(hero,'{linked}','true'::jsonb) WHERE id=$1", [id]);
  }
  if (guest) {
    await db.query(
      `UPDATE world_character SET session_key=$2,session_until=now(),attempt_key=NULL,
   recovery_key=CASE WHEN id=$3 THEN NULL ELSE recovery_key END,
   recovery_until=CASE WHEN id=$3 THEN NULL ELSE recovery_until END WHERE id=$1`,
      [guest.id, digest(secret()), id],
    );
  }
  const token = secret(),
    device = randomUUID();
  await db.query('DELETE FROM world_device WHERE owner=$1 AND expires<=now()', [id]);
  await db.query('INSERT INTO world_device(id,owner,session_hash,label) VALUES ($1,$2,$3,$4)', [
    device,
    id,
    digest(token),
    label,
  ]);
  await db.query('INSERT INTO world_access(owner,device,kind) VALUES ($1,$2,$3)', [
    id,
    device,
    owner ? 'login' : guest ? 'link' : 'create',
  ]);
  // One person with two fighters. Nobody earns anything by helping themselves.
  if (guest && guest.id !== id)
    await db.query("INSERT INTO world_access(owner,device,kind) VALUES ($1,$2,'switch')", [guest.id, device]);
  return { token, id, device, prior: guest?.id, created: !owner && !guest };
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
  if (removed)
    await db.query("INSERT INTO world_access(owner,device,kind) VALUES ($1,$2,'revoke')", [removed.id, removed.device]);
  return removed;
}
