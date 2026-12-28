import { randomUUID } from 'node:crypto';
import pg from 'pg';
import { WorldStore } from '../../server/world/store';
/** `reopen` may switch features, which players only see after a restart as well. */
export async function isolated(
  test: (current: () => WorldStore, reopen: (features?: string) => Promise<void>, admin: pg.Client) => Promise<void>,
  features = 'all',
) {
  const url = process.env.WORLD_TEST_DB!;
  const schema = 'world_' + randomUUID().replaceAll('-', '');
  const admin = new pg.Client({ connectionString: url });
  await admin.connect();
  await admin.query('CREATE SCHEMA ' + schema);
  await admin.query('SET search_path TO ' + schema);
  const dsn = new URL(url);
  dsn.searchParams.set('options', '-c search_path=' + schema);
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
