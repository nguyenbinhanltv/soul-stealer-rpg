import type { Client } from 'pg';
import { DAILY_ASH } from '../../src/tower/rewards.ts';

/** What the other two modes and the tasks of the day bring a fighter of the open world: `tower/<run>`, `arena/<match>` and
 * `task/<day>/<kind>` in the journal. They
 * share one limit for the day, and the journal itself is what counts towards it, by the clock of the database. So no
 * second number can disagree with it. */
export const rewarded = (receipt: string) => 
  `(${receipt}.source LIKE 'tower/%' OR ${receipt}.source LIKE 'arena/%' OR ${receipt}.source LIKE 'task/%')`;
/** The data of a receipt says what came. The sentence is read where an older release wrote nothing beside it. */
export const ashIn = (receipt: string, detail = receipt + '.detail') =>
  `coalesce(CASE WHEN ${detail} IS NULL THEN substring(${receipt}.message from '\\+([0-9]+) tro') ELSE ${detail}#>>'{came,ash}' END::int,0)`;
export const dayOf = (receipt: string) => `date_trunc('day',${receipt}.at,'UTC')`;

/** Belongs to version 7 of the tables. One run is paid once, whoever hands it in. The second one is for older releases:
 * now the limit of the day has an index in tasks.ts. */
export const rewardSchema = `
CREATE UNIQUE INDEX IF NOT EXISTS world_tower_runs ON world_receipt(source) WHERE source LIKE 'tower/%';
CREATE INDEX IF NOT EXISTS world_rewards ON world_receipt(character_id,at) WHERE source LIKE 'tower/%' OR source LIKE 'arena/%';`;

/** How much ash this fighter may still get today. Only inside the transaction that pays it out. */
export async function leftToday(db: Client, fighter: string): Promise<number> {
  const {
    rows: [day],
  } = await db.query<{ paid: number }>(
    `SELECT coalesce(sum(${ashIn('r')}),0)::int AS paid FROM world_receipt r
     WHERE r.character_id=$1 AND ${rewarded('r')} AND r.at>=date_trunc('day',now(),'UTC')`,
    [fighter],
  );
  return Math.max(0, DAILY_ASH - day.paid);
}
