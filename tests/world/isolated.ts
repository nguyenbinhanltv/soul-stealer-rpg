import { randomUUID } from 'node:crypto';
import pg from 'pg';
import { WorldStore } from '../../server/world/store';
/** Lets a test move the clock of the world. It asks PostgreSQL for the time, so the schema gets a `now()` of its own. */
const clock = (schema: string) => `CREATE TABLE test_clock(shift interval NOT NULL); INSERT INTO test_clock VALUES ('0');
  CREATE FUNCTION now() RETURNS timestamptz LANGUAGE sql STABLE AS 'SELECT pg_catalog.now()+(SELECT shift FROM ${schema}.test_clock)'`;
export const setClock = (admin: pg.Client, at: number) =>
  admin.query('UPDATE test_clock SET shift=to_timestamp($1/1000.0)-pg_catalog.now()', [at]);

/** `reopen` may switch features, which players only see after a restart as well. With `clocked` the time is what `setClock`
 * says. */
export async function isolated(
  test: (current: () => WorldStore, reopen: (features?: string) => Promise<void>, admin: pg.Client) => Promise<void>,
  features = 'all',
  clocked = false,
) {
  const url = process.env.WORLD_TEST_DB!;
  const schema = 'world_' + randomUUID().replaceAll('-', '');
  const admin = new pg.Client({ connectionString: url });
  await admin.connect();
  await admin.query('CREATE SCHEMA ' + schema);
  const path = clocked ? schema + ',pg_catalog' : schema;
  await admin.query('SET search_path TO ' + path);
  if (clocked) await admin.query(clock(schema));
  const dsn = new URL(url);
  dsn.searchParams.set('options', '-c search_path=' + path);
  const make = () =>
    new WorldStore(
      dsn.href,
      (e) => {
        throw e;
      },
      features,
    );
  let db = make();
  try {
    await db.open();
    await test(
      () => db,
      async (next = features) => {
        features = next;
        await db.close();
        db = make();
        await db.open();
      },
      admin,
    );
  } finally {
    await db.close();
    await admin.query('DROP SCHEMA ' + schema + ' CASCADE');
    await admin.end();
  }
}
