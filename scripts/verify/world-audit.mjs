import assert from 'node:assert/strict';
import pg from 'pg';
import { checkWallets } from '../../server/world/books.ts';

export { checkWallets };
/** --refs also names the wrong receipts, as fighter and source. Keep that output with whoever runs the server. */
if (import.meta.main) {
  assert(process.env.WORLD_DB, 'Set WORLD_DB to a read-only database connection');
  const client = new pg.Client({ connectionString: process.env.WORLD_DB, statement_timeout: 60000 });
  try {
    await client.connect();
    const refs = process.argv.includes('--refs') ? [] : undefined;
    const audit = await checkWallets(client, { refs });
    console.log(JSON.stringify({ ...audit, refs }));
    if (audit.unbalanced) process.exitCode = 1;
  } finally {
    await client.end();
  }
}
