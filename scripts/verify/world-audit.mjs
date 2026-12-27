import pg from 'pg';
import assert from 'node:assert/strict';

export async function checkWallets(db) {
  await db.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
  try {
    const {
      rows: [state],
    } = await db.query("select state->'exchange' as x from world_hall where slot=1");
    const x = state?.x ?? { issued: 0, fees: 0, sales: [], deals: [] };
    const {
      rows: [sum],
    } = await db.query(`select coalesce(sum((hero#>>'{journey,wallet,coins}')::bigint),0) as amount,
  count(*) filter(where (hero#>>'{journey,wallet,coins}')::bigint<0) as invalid from world_character`);
    const {
      rows: [log],
    } =
      await db.query(`select count(*) as broken from world_hall_log l cross join lateral jsonb_array_elements(l.changes->'users') u
  where not exists (select 1 from world_receipt r where r.character_id=(u->>'id')::uuid and r.revision=(u->>'revision')::bigint
    and r.source='hall/'||coalesce(l.actor::text,'')||'/'||l.request)`);
    const held =
      x.sales.reduce((sum, l) => sum + (l.leader ? l.price : 0), 0) +
      x.deals.flatMap((d) => d.gifts).reduce((sum, o) => sum + o.coins + o.fee, 0);
    const available = Number(sum.amount);
    const difference = available + held + x.fees - x.issued;
    const unbalanced =
      !Number.isSafeInteger(difference) || difference !== 0 || Number(log.broken) > 0 || Number(sum.invalid) > 0;
    return {
      issued: x.issued,
      available,
      held,
      fees: x.fees,
      difference,
      negative: Number(sum.invalid),
      missing: Number(log.broken),
      unbalanced,
    };
  } finally {
    await db.query('ROLLBACK');
  }
}
if (import.meta.main) {
  assert(process.env.WORLD_DB, 'Set WORLD_DB to a read-only database connection');
  const client = new pg.Client({ connectionString: process.env.WORLD_DB, statement_timeout: 20000 });
  try {
    await client.connect();
    const audit = await checkWallets(client);
    console.log(JSON.stringify(audit));
    if (audit.unbalanced) process.exitCode = 1;
  } finally {
    await client.end();
  }
}
