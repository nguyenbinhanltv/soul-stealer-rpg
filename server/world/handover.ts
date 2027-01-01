/**
 * For the operator, when the one who has just signed in to take an account back may not be its owner. Also while the
 * world runs. `ref` is what the page of whoever was put out shows.
 *
 *   node world.mjs --account <ref>          what is known of the account, its log and who was put out
 *   node world.mjs --hand-over <ref> <who>  gives it to one of those, by the eight signs that --account shows for them
 *   node world.mjs --season …               when the seasons are (order.ts)
 *   node world.mjs --rename …               another name for a fighter (rename.ts)
 */
import pg from 'pg';
import { keepHero } from './erase';
import { isMeant, season } from './order';
import { rename } from './rename';
import {
  identityOwner,
  inTurn,
  knownOusted,
  lately,
  lookEvery,
  note,
  same,
  settle,
  undoDays,
  type Identity,
} from './accounts';

type Ousted = Identity & { id: string; at: Date };
type Disputed = Identity & {
  id: string;
  fighter: string | null;
  until: Date | null;
  codes: number;
  /** Somebody can still have it back by signing in, for as long as it is closed. */
  former: boolean;
  ousted: Ousted[];
};
/** Said to the operator alone. */
function must(ok: unknown, why: string): asserts ok {
  if (!ok) throw Error(why);
}
const signs = /^[0-9a-f]{8}$/i;
const named = (o: Ousted) => o.id.slice(0, 8);
async function find(db: pg.Client, ref: string): Promise<Disputed> {
  must(signs.test(ref), 'give the eight signs that the page shows');
  const { rows } = await db.query<Disputed>(
    `SELECT id,issuer,subject,fighter,
      CASE WHEN ${lately('a')} THEN moved+interval '${undoDays} days' END AS until,
      former_subject IS NOT NULL AND ${lately('a')} AS former,
      (SELECT count(*)::int FROM world_account_code c WHERE c.account=a.id AND kept) AS codes
     FROM world_account a WHERE left(id::text,8)=lower($1)`,
    [ref],
  );
  must(rows.length === 1, rows.length ? 'more than one account has this number' : 'no account has this number');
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
    ...(a.former ? ['somebody can still take it back by signing in, until ' + a.until!.toISOString()] : []),
    ...(a.ousted.length
      ? a.ousted.map((o) => 'can be handed over to ' + named(o) + ', put out ' + o.at.toISOString())
      : ['nobody to hand it over to']),
  ];
}
/** Only one who has lost it can get it, whoever asks for them. They have shown before that it was theirs, with a sign-in or
 * a good code, and nobody else is known. It counts as a take-back in every other way. So whoever has it now is one of those
 * afterwards, and so is somebody who could still have signed in to have it back: a mistake can be put right.
 *
 * The operator always says who gets it. Without that, the same order given twice would give the account back to the one it
 * was just taken from. */
export async function handOver(db: pg.Client, ref: string, who = '') {
  const a = await find(db, ref);
  must(a.ousted.length, 'nobody had to give this account back lately');
  must(signs.test(who), 'say who gets it, with the eight signs that --account shows for them');
  const [to, other] = a.ousted.filter((o) => o.id.startsWith(who.toLowerCase()));
  must(to, 'nobody with this number had to give it back. See --account for who has it now');
  must(!other, 'more than one has this number');
  const { rowCount } = await db.query(`SELECT 1 FROM world_account a WHERE issuer=$1 AND subject=$2 AND ${lately('a')}`, [
    to.issuer,
    to.subject,
  ]);
  must(!rowCount && !(await identityOwner(db, to)), 'whoever would get it has another fighter or account by now');
  // Every order that waits and was given since they lost it, however often the account has moved in the meantime.
  const fighter = await settle(db, { ...a, at: +to.at }, to);
  // Whoever wished them to be erased is out now. The owner may not have signed in before it is due.
  if (fighter) await keepHero(db, fighter);
  await note(db, { id: a.id, fighter }, null, 'handover');
  const out = (await find(db, ref)).ousted.find((o) => same(o, a))!;
  return [
    `handed over to ${named(to)}. ${named(out)} had it until now and is out`,
    `every code is void and every session over. A game that is open ends within ${lookEvery} seconds`,
  ];
}
export const orders = ['--account', '--hand-over', '--season', '--rename'];
export async function operate([order, ...rest]: string[], url = process.env.WORLD_DB) {
  if (!url) throw Error('Set WORLD_DB');
  const [ref = '', who] = rest,
    writes = order === '--hand-over' || (order === '--season' && isMeant(rest)) || (order === '--rename' && who !== undefined);
  const db = new pg.Client({
    connectionString: url,
    connectionTimeoutMillis: 5000,
    statement_timeout: 5000,
    // The world waits for this one, so it must not stand still in the middle.
    idle_in_transaction_session_timeout: 2000,
  });
  await db.connect();
  try {
    await db.query(writes ? inTurn : 'BEGIN READ ONLY');
    const said = await (order === '--season'
      ? season(db, rest)
      : order === '--rename'
        ? rename(db, rest)
        : order === '--hand-over'
          ? handOver(db, ref, who)
          : inspect(db, ref));
    await db.query('COMMIT');
    return said;
  } finally {
    // Whatever was not committed goes with the connection.
    await db.end();
  }
}
