import { randomUUID } from 'node:crypto';
import pg from 'pg';
import { WorldStore } from '../../server/world/store';
export async function isolated(
  test: (current: () => WorldStore, reopen: () => Promise<void>, admin: pg.Client) => Promise<void>,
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
      'all',
    );
  let db = make();
  try {
    await db.open();
    await test(
      () => db,
      async () => {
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
