/**
 * For the operator, when the one who has just signed in to take an account back may not be its owner. Also while the
 * world runs. `ref` is what the page of whoever was put out shows.
 *
 *   node world.mjs --account <ref>     what is known of the account, and its log
 *   node world.mjs --hand-over <ref>   gives it back to whoever had it before it was taken back
 */
import pg from 'pg';
import { requireRule } from '../../src/world/rules';
import { identityOwner, lately, note, settle, undoDays, type Identity } from './accounts';

type Disputed = Identity & {
  id: string;
  fighter: string | null;
  at: number | null;
  until: Date | null;
  codes: number;
  ousted: Identity | null;
};
async function find(db: pg.Client, ref: string) {
  requireRule(/^[0-9a-f]{8}$/i.test(ref), 'give the eight signs that the page shows');
  const { rows } = await db.query<Disputed>(
    `SELECT id,issuer,subject,fighter,floor(extract(epoch from moved)*1000)::float8 AS at,
      CASE WHEN ${lately('a')} THEN moved+interval '${undoDays} days' END AS until,
      (SELECT count(*)::int FROM world_account_code c WHERE c.account=a.id AND kept) AS codes,
      CASE WHEN ousted_subject IS NOT NULL THEN jsonb_build_object('issuer',ousted_issuer,'subject',ousted_subject) END AS ousted
     FROM world_account a WHERE left(id::text,8)=lower($1)`,
    [ref],
  );
  requireRule(rows.length === 1, rows.length ? 'more than one account has this number' : 'no account has this number');
  return rows[0];
}
/** Who signed in from where and when, as far as it is kept. Devices are named by the start of their code. */
export async function inspect(db: pg.Client, ref: string) {
  const a = await find(db, ref);
  const { rows } = await db.query<{ created: Date; kind: string; device: string | null }>(
    `SELECT created,kind,device FROM world_access WHERE owner=$2 UNION ALL
     SELECT created,kind,device FROM world_account_access WHERE account=$1 ORDER BY created`,
    [a.id, a.fighter],
  );
  return [
    ...rows.map((r) => [r.created.toISOString(), r.device?.slice(0, 8) ?? '-', r.kind].join('  ')),
    [
      a.fighter ? 'fighter ' + a.fighter : 'no fighter',
      a.codes + ' codes',
      a.until ? 'closed until ' + a.until.toISOString() : 'open',
      a.ousted ? 'can be handed over' : 'nobody to hand it over to',
    ].join(', '),
  ];
}
/** Only the one who had to give it back can get it, whoever asks for them. They have shown a good code before that, and
 * nobody else is known. It counts as a take-back in every other way, so the same order brings a mistake back. */
export async function handOver(db: pg.Client, ref: string) {
  const a = await find(db, ref);
  requireRule(a.ousted, 'nobody had to give this account back lately');
  const { rowCount } = await db.query(`SELECT 1 FROM world_account a WHERE issuer=$1 AND subject=$2 AND ${lately('a')}`, [
    a.ousted.issuer,
    a.ousted.subject,
  ]);
  requireRule(!rowCount && !(await identityOwner(db, a.ousted)), 'whoever would get it has another fighter or account by now');
  const fighter = await settle(db, a, a.ousted);
  await note(db, { id: a.id, fighter }, null, 'handover');
  return ['handed over, every session is over and every code void. Restart the world to end a game that is still open'];
}
export async function operate([order, ref = '']: string[], url = process.env.WORLD_DB) {
  if (!url) throw Error('Set WORLD_DB');
  const db = new pg.Client({ connectionString: url, connectionTimeoutMillis: 5000, statement_timeout: 5000 });
  await db.connect();
  try {
    await db.query('BEGIN');
    const said = await (order === '--hand-over' ? handOver : inspect)(db, ref);
    await db.query('COMMIT');
    return said;
  } finally {
    // Whatever was not committed goes with the connection.
    await db.end();
  }
}
