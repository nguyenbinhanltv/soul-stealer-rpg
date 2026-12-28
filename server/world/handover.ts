/**
 * For the operator, when the one who has just signed in to take an account back may not be its owner. Also while the
 * world runs. `ref` is what the page of whoever was put out shows.
 *
 *   node world.mjs --account <ref>            what is known of the account, its log and who was put out
 *   node world.mjs --hand-over <ref> [who]    gives it back to one of those, named only where there is more than one
 */
import pg from 'pg';
import { requireRule } from '../../src/world/rules';
import { keepHero } from './erase';
import {
  identityOwner,
  inTurn,
  knownOusted,
  lately,
  lookEvery,
  note,
  settle,
  undoDays,
  type Identity,
} from './accounts';

type Ousted = Identity & { id: string; at: Date };
type Disputed = Identity & {
  id: string;
  fighter: string | null;
  at: number | null;
  until: Date | null;
  codes: number;
  ousted: Ousted[];
};
const signs = /^[0-9a-f]{8}$/i;
async function find(db: pg.Client, ref: string): Promise<Disputed> {
  requireRule(signs.test(ref), 'give the eight signs that the page shows');
  const { rows } = await db.query<Disputed>(
    `SELECT id,issuer,subject,fighter,floor(extract(epoch from moved)*1000)::float8 AS at,
      CASE WHEN ${lately('a')} THEN moved+interval '${undoDays} days' END AS until,
      (SELECT count(*)::int FROM world_account_code c WHERE c.account=a.id AND kept) AS codes
     FROM world_account a WHERE left(id::text,8)=lower($1)`,
    [ref],
  );
  requireRule(rows.length === 1, rows.length ? 'more than one account has this number' : 'no account has this number');
  // Whoever got it back with a code meanwhile has it already.
  const { rows: ousted } = await db.query<Ousted>(
    `SELECT o.id,o.issuer,o.subject,o.ousted_at AS at FROM world_account_ousted o JOIN world_account a ON a.id=o.account
     WHERE a.id=$1 AND ${knownOusted} AND (o.issuer,o.subject)<>(a.issuer,a.subject) ORDER BY o.ousted_at`,
    [rows[0].id],
  );
  return { ...rows[0], ousted };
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
    ].join(', '),
    ...(a.ousted.length
      ? a.ousted.map((o) => 'can be handed over to ' + o.id.slice(0, 8) + ', put out ' + o.at.toISOString())
      : ['nobody to hand it over to']),
  ];
}
/** Only one who had to give it back can get it, whoever asks for them. They have shown a good code before that, and nobody
 * else is known. It counts as a take-back in every other way, so the same order brings a mistake back. */
export async function handOver(db: pg.Client, ref: string, who?: string) {
  const a = await find(db, ref);
  requireRule(a.ousted.length, 'nobody had to give this account back lately');
  requireRule(who === undefined || signs.test(who), 'give the eight signs that --account shows');
  const [to, other] = a.ousted.filter((o) => !who || o.id.startsWith(who.toLowerCase()));
  requireRule(to, 'nobody with this number had to give it back');
  requireRule(!other, 'more than one had to give it back. Name one as well, as --account shows them');
  const { rowCount } = await db.query(`SELECT 1 FROM world_account a WHERE issuer=$1 AND subject=$2 AND ${lately('a')}`, [
    to.issuer,
    to.subject,
  ]);
  requireRule(!rowCount && !(await identityOwner(db, to)), 'whoever would get it has another fighter or account by now');
  const fighter = await settle(db, a, to);
  // Whoever wished them to be erased is out now. The owner may not have signed in before it is due.
  if (fighter) await keepHero(db, fighter);
  await note(db, { id: a.id, fighter }, null, 'handover');
  return [`handed over, every code is void and every session over. A game that is open ends within ${lookEvery} seconds`];
}
export async function operate([order, ref = '', who]: string[], url = process.env.WORLD_DB) {
  if (!url) throw Error('Set WORLD_DB');
  const db = new pg.Client({
    connectionString: url,
    connectionTimeoutMillis: 5000,
    statement_timeout: 5000,
    // The world waits for this one, so it must not stand still in the middle.
    idle_in_transaction_session_timeout: 2000,
  });
  await db.connect();
  try {
    await db.query(order === '--hand-over' ? inTurn : 'BEGIN READ ONLY');
    const said = await (order === '--hand-over' ? handOver(db, ref, who) : inspect(db, ref));
    await db.query('COMMIT');
    return said;
  } finally {
    // Whatever was not committed goes with the connection.
    await db.end();
  }
}
