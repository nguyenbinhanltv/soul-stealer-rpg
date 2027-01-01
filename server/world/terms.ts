import type { Client } from 'pg';
import type { Calling } from '../../src/world/callings';
import { early, type Ladder } from '../../src/world/ranks';
import { honourFor, isHonour, markOf, type Deed, type Honour, type Seasons } from '../../src/world/terms';
import type { Receipt } from '../receipt';
import { matchesOf } from './ranked';
import { latestAt, termAt, type Term, type TermName } from '../terms';

/** The number of these tables, only added to what is there. `world_rank_term` is the calendar of the Tower and of the arena
 * (docs/mmorpg/seasons.md), and an operator writes it (order.ts): the server begins no season and ends none. */
export const termsVersion = 12;
/** Both tables hang on the account and go with it, so an earlier release erases them with whatever it erases. A climb is
 * there for everybody whose run was proven in a season, an honour for whoever has asked after its end. `worn`: whether it is
 * to be shown with the name, or null as long as its owner has not said so. */
export const termsSchema = `
ALTER TABLE world_rank_term ADD COLUMN IF NOT EXISTS name jsonb;
CREATE TABLE IF NOT EXISTS world_term_climb(
  account uuid NOT NULL REFERENCES world_account(id) ON DELETE CASCADE, term integer NOT NULL CHECK (term>0),
  calling text NOT NULL, wave integer NOT NULL, points integer NOT NULL, time float8 NOT NULL, at timestamptz NOT NULL,
  PRIMARY KEY(account,term,calling)
);
CREATE TABLE IF NOT EXISTS world_term_honour(
  account uuid NOT NULL REFERENCES world_account(id) ON DELETE CASCADE, term integer NOT NULL CHECK (term>0),
  mode text NOT NULL CHECK (mode IN ('tower','arena')), title text NOT NULL, reached integer NOT NULL,
  worn boolean, at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(account,term,mode)
);`;

const ms = (at: string) => `floor(extract(epoch FROM ${at})*1000)::float8`;

/** The whole calendar and the time, by the clock of the database, which everything here goes by. */
export async function calendarOf(db: Client): Promise<{ now: number; terms: Term[] }> {
  const { rows } = await db.query<{ now: number; number: number | null; begins: number; ends: number; name: TermName | null }>(
    `SELECT ${ms('now()')} AS now,number,${ms('begins')} AS begins,${ms('ends')} AS ends,name
     FROM (SELECT) AS clock LEFT JOIN world_rank_term ON true ORDER BY begins`,
  );
  const terms = rows.flatMap(({ number, begins, ends, name }) => (number ? [{ number, begins, ends, ...(name && { name }) }] : []));
  return { now: rows[0].now, terms };
}

/** A run counts for the season in which the board has taken it in, however late its receipt comes. The board has its own
 * boards. This is only what the account gets something for, so it is written after every check of the receipt. */
export async function climb(db: Client, account: string, { wave, points, time, at, calling = 'sword' }: Receipt) {
  const term = termAt((await calendarOf(db)).terms, at);
  if (!term) return;
  await db.query(
    `INSERT INTO world_term_climb AS c(account,term,calling,wave,points,time,at) VALUES ($1,$2,$3,$4,$5,$6,to_timestamp($7/1000.0))
     ON CONFLICT(account,term,calling) DO UPDATE SET wave=excluded.wave,points=excluded.points,time=excluded.time,at=excluded.at
     WHERE (excluded.wave,excluded.points,-excluded.time)>(c.wave,c.points,-c.time)`,
    [account, term.number, calling, wave, points, time, at],
  );
}

/** What somebody has reached in the seasons that are over and has nothing for yet, or something lower: a receipt can come
 * days after the end. A title of the arena needs as many matches as it does there. */
const fought = (mode: Deed, of: Ladder) => `
  UNION ALL SELECT term,'${mode}',max(rating_after) FROM (
    SELECT term,rating_after,row_number() OVER (PARTITION BY term ORDER BY at,match) AS played
    FROM ${matchesOf(of)} WHERE fighter=$2 AND why IS NULL AND term>0) m
  WHERE played>=${early.matches} GROUP BY term`;
const due = `
WITH best AS (
  SELECT term,'tower' AS mode,max(wave) AS reached FROM world_term_climb WHERE account=$1 GROUP BY term${fought('arena', 'own')}${fought('even', 'even')})
SELECT best.term,best.mode,reached FROM best JOIN world_rank_term t ON t.number=best.term AND t.ends<=now()
WHERE NOT EXISTS (SELECT 1 FROM world_term_honour h
  WHERE h.account=$1 AND h.term=best.term AND h.mode=best.mode AND h.reached>=best.reached)`;
/** Gives what is due. Nothing has to be done at the end of a season: whoever comes gets it then, once, however often and from
 * however many sides they ask, and it is never taken back. */
export async function giveHonours(db: Client, account: string, fighter: string | null) {
  const { rows } = await db.query<{ term: number; mode: Deed; reached: number }>(due, [account, fighter]);
  const given = rows.flatMap((r) => {
    const title = honourFor(r.mode, r.reached);
    return title ? [{ ...r, title }] : [];
  });
  if (!given.length) return 0;
  const { rowCount } = await db.query(
    `INSERT INTO world_term_honour AS h(account,term,mode,title,reached)
     SELECT $1,term,mode,title,reached FROM jsonb_to_recordset($2::jsonb) AS q(term int,mode text,title text,reached int)
     ON CONFLICT(account,term,mode) DO UPDATE SET title=excluded.title,reached=excluded.reached WHERE excluded.reached>h.reached`,
    [account, JSON.stringify(given)],
  );
  return rowCount ?? 0;
}

/** What somebody sees of the seasons. Without an account it is the calendar alone. */
export async function seasonsOf(db: Client, bring: Deed[], me?: { id: string; fighter: string | null }): Promise<Seasons> {
  const { now, terms } = await calendarOf(db),
    calendar = { now, terms, bring };
  if (!me) return calendar;
  await giveHonours(db, me.id, me.fighter);
  const latest = latestAt(terms, now)?.number;
  const {
    rows: [best],
  } = await db.query<{ term: number; wave: number; calling: Calling }>(
    'SELECT term,wave,calling FROM world_term_climb WHERE account=$1 AND term=$2 ORDER BY wave DESC,points DESC,time LIMIT 1',
    [me.id, latest ?? null],
  );
  const { rows } = await db.query<{ term: number; mode: string; title: string; worn: boolean | null }>(
    "SELECT term,mode,title,worn FROM world_term_honour WHERE account=$1 ORDER BY term DESC,array_position(ARRAY['tower','arena','even'],mode)",
    [me.id],
  );
  const worn = rows.find((r) => r.worn && isHonour(r)),
    honours = rows.map(({ term, mode, title, worn }) => ({ term, mode, title, ...(worn === false && { off: true as const }) })).filter(isHonour);
  return { ...calendar, ...(best && { best }), ...(honours.length && { honours }), ...(worn && { worn: markOf(worn as Honour) }) };
}
/** Shows one of them with the name, by its mark, or none. One that nobody was given changes nothing but to show none. */
export const wear = (db: Client, account: string, mark: string | null) =>
  db.query(
    "UPDATE world_term_honour SET worn=(mode||'-'||term=$2) IS TRUE WHERE account=$1 AND worn IS DISTINCT FROM ((mode||'-'||term=$2) IS TRUE)",
    [account, mark],
  );

/** Brings together what two accounts have, before the first of them is gone. */
export async function joinTerms(db: Client, from: string, into: string) {
  await db.query(
    `INSERT INTO world_term_climb AS c(account,term,calling,wave,points,time,at)
     SELECT $2,term,calling,wave,points,time,at FROM world_term_climb WHERE account=$1
     ON CONFLICT(account,term,calling) DO UPDATE SET wave=excluded.wave,points=excluded.points,time=excluded.time,at=excluded.at
     WHERE (excluded.wave,excluded.points,-excluded.time)>(c.wave,c.points,-c.time)`,
    [from, into],
  );
  await db.query(
    `INSERT INTO world_term_honour AS h(account,term,mode,title,reached,at)
     SELECT $2,term,mode,title,reached,at FROM world_term_honour WHERE account=$1
     ON CONFLICT(account,term,mode) DO UPDATE SET title=excluded.title,reached=excluded.reached WHERE excluded.reached>h.reached`,
    [from, into],
  );
}
