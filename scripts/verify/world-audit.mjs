import pg from 'pg';
import { inflation } from '../../server/world/economy.ts';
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
    const refunds = x.refunds ?? 0;
    const {
      rows: [totals],
    } = await db.query(`SELECT coalesce(sum((changes#>>'{adjustment,amount}')::bigint),0) AS refunded,
    count(*) filter (where changes#>>'{adjustment,proposedBy}' = changes#>>'{adjustment,approvedBy}'
      or changes#>>'{adjustment,owner}' in (changes#>>'{adjustment,proposedBy}',changes#>>'{adjustment,approvedBy}')) AS conflict
    FROM world_hall_log WHERE changes?'adjustment'`);
    const {
      rows: [clock],
    } = await db.query('SELECT now() AS at');
    const { rows: events } = await db.query(`SELECT at,actor,op,changes-'users' AS changes FROM world_hall_log
     WHERE at>=now()-interval '28 days' AND (op LIKE 'market:%' OR op='erase' OR changes?'sales' OR changes?'adjustment') ORDER BY at,id`);
    const index = inflation(events, clock.at.getTime());
    const {
      rows: [inventory],
    } = await db.query(`WITH items AS (
      SELECT id, item->>'id' AS code FROM world_character CROSS JOIN LATERAL
      jsonb_array_elements(coalesce(hero#>'{journey,bench,items}','[]')||coalesce(hero#>'{journey,bench,waiting}','[]')) item
    ), negative AS (
      SELECT 1 FROM world_character CROSS JOIN LATERAL jsonb_each(coalesce(hero#>'{journey,bench,supply}','{}')) material
      WHERE (material.value->>'free')::int<0 OR (material.value->>'bound')::int<0
    ) SELECT (SELECT count(*) FROM (SELECT id,code FROM items GROUP BY id,code HAVING count(*)>1 OR code IS NULL) a) AS duplicates,
      (SELECT count(*) FROM negative) AS invalid`);
    // Every change of pieces, materials or spent stones leaves a receipt with the whole bench.
    // The hero must still say the same.
    const {
      rows: [bench],
    } = await db.query(`SELECT count(*) AS compared, count(*) FILTER (WHERE
      (now->'items',now->'waiting',now->'supply',now->'spent') IS DISTINCT FROM
      (last->'items',last->'waiting',last->'supply',last->'spent')) AS changed
      FROM world_character c CROSS JOIN LATERAL (SELECT c.hero#>'{journey,bench}' AS now,r.inventory AS last
        FROM world_receipt r WHERE r.character_id=c.id AND r.inventory?'items' ORDER BY revision DESC LIMIT 1) b
      WHERE NOT EXISTS (SELECT 1 FROM world_access a WHERE a.owner=c.id AND a.kind='erased')`);
    const held =
      x.sales.reduce((sum, l) => sum + (l.leader ? l.price : 0), 0) +
      x.deals.flatMap((d) => d.gifts).reduce((sum, o) => sum + o.coins + o.fee, 0);
    const available = Number(sum.amount);
    const difference = available + held + x.fees - x.issued - refunds;
    const unbalanced =
      !Number.isSafeInteger(difference) ||
      difference !== 0 ||
      Number(totals.refunded) !== refunds ||
      Number(totals.conflict) > 0 ||
      Number(inventory.duplicates) > 0 ||
      Number(inventory.invalid) > 0 ||
      Number(bench.changed) > 0 ||
      Number(log.broken) > 0 ||
      Number(sum.invalid) > 0;
    return {
      issued: x.issued,
      available,
      held,
      fees: x.fees,
      difference,
      refunds,
      bookedRefunds: Number(totals.refunded),
      conflicts: Number(totals.conflict),
      duplicateItems: Number(inventory.duplicates),
      negativeMaterials: Number(inventory.invalid),
      benches: Number(bench.compared),
      unexplainedStock: Number(bench.changed),
      index,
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
