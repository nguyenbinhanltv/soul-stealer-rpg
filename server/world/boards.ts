import { createHash } from 'node:crypto';
import type { Client } from 'pg';
import type { Hero } from '../../src/world/build';
import { shown, type BoardView, type Look, type Race, type RealmLine, type TimeLine } from '../../src/world/boards';
import { blocked } from '../../src/world/community';
import { expeditions, ticketHours, type Passage } from '../../src/world/runs';
import type { Read } from './books';

/** The number of these tables. Nothing else depends on it, so whoever finds it taken takes the next. */
export const boardsVersion = 10;
/** `world_board_realm`: the tu vi of everybody who has some, and since when. `world_board_stage`: the fights won in
 * dungeons that are not through yet. `world_board_time`: the best time of each party. */
export const boardsSchema = `
CREATE TABLE IF NOT EXISTS world_board_realm(
 owner uuid PRIMARY KEY REFERENCES world_character(id), xp int NOT NULL CHECK(xp>0), reached timestamptz NOT NULL
);
CREATE INDEX IF NOT EXISTS world_board_realm_order ON world_board_realm(xp DESC,reached,owner);
CREATE TABLE IF NOT EXISTS world_board_stage(
 ticket text NOT NULL, step int NOT NULL, who text NOT NULL, party uuid[] NOT NULL, ticks int NOT NULL,
 at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(ticket,step)
);
CREATE TABLE IF NOT EXISTS world_board_time(
 kind text NOT NULL, hard boolean NOT NULL, people int NOT NULL, who text NOT NULL, party uuid[] NOT NULL,
 ticks int NOT NULL CHECK(ticks>0), at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(kind,hard,people,who)
);
CREATE INDEX IF NOT EXISTS world_board_time_order ON world_board_time(kind,hard,people,ticks,at);
`;

type Risen = { id: string; xp: number; at: number };
type Reader = { id: string; hero: Hero };
const whole = (at: string) => `floor(extract(epoch FROM ${at})*1000)::float8`;

/** One fight of a dungeon is won. The time of the whole counts for those who were in every fight of one ticket, from the
 * first to the last: a door that somebody else went through has a time of its own or none. It is called in the transaction
 * that pays for the fight, and a repeated one changes nothing. */
export async function cleared(db: Client, e: Passage) {
  const { id, kind, hard, step, members } = e.ticket,
    { length } = expeditions[kind].fights,
    ticks = e.proof?.[e.earned[0]]?.ticks;
  if (!e.won || !ticks) return;
  const who = createHash('sha256').update([...members].sort().join()).digest('hex').slice(0, 32);
  await db.query(
    `INSERT INTO world_board_stage(ticket,step,who,party,ticks) VALUES ($1,$2,$3,$4,$5) ON CONFLICT DO NOTHING`,
    [id, step, who, e.earned, ticks],
  );
  if (step < length - 1) return;
  const { rows } = await db.query<{ who: string; party: string[]; ticks: number }>(
    'DELETE FROM world_board_stage WHERE ticket=$1 RETURNING who,party,ticks',
    [id],
  );
  const party = e.earned.filter((one) => rows.every((r) => r.party.includes(one)));
  if (rows.length < length || !party.length || rows.some((r) => r.who !== who)) return;
  await db.query(
    `INSERT INTO world_board_time AS t(kind,hard,people,who,party,ticks) VALUES ($1,$2,$3,$4,$5,$6)
     ON CONFLICT(kind,hard,people,who) DO UPDATE SET party=excluded.party,ticks=excluded.ticks,at=excluded.at
     WHERE excluded.ticks<t.ticks`,
    [kind, hard, members.length, who, party, rows.reduce((sum, r) => sum + r.ticks, 0)],
  );
}

/** Takes somebody off every board. A time stays with the others who have it. */
export async function leaveBoards(db: Client, id: string) {
  await db.query('DELETE FROM world_board_realm WHERE owner=$1', [id]);
  await db.query('DELETE FROM world_board_stage WHERE $1=ANY(party)', [id]);
  await db.query('UPDATE world_board_time SET party=array_remove(party,$1) WHERE $1=ANY(party)', [id]);
  await db.query("DELETE FROM world_board_time WHERE party='{}'");
}

/** Those who were erased and still stand on a board, for the release before this one knows of none. */
async function leftBehind(db: Client) {
  const { rows } = await db.query<{ owner: string }>(
    `SELECT DISTINCT owner FROM world_access WHERE kind='erased' AND (owner IN (SELECT owner FROM world_board_realm)
     OR owner IN (SELECT unnest(party) FROM world_board_time) OR owner IN (SELECT unnest(party) FROM world_board_stage))`,
  );
  return rows.map((r) => r.owner);
}
/** What was taken back, or has changed again meanwhile, is not what the fighter has, and is passed over. */
const put = (db: Client, rows: Risen[]) =>
  db.query(
    `INSERT INTO world_board_realm AS b(owner,xp,reached)
     SELECT r.id,r.xp,to_timestamp(r.at/1000) FROM jsonb_to_recordset($1::jsonb) AS r(id uuid,xp int,at float8)
     JOIN world_character c ON c.id=r.id AND (c.hero->>'xp')::int=r.xp WHERE r.xp>0
     ON CONFLICT(owner) DO UPDATE SET xp=excluded.xp,reached=excluded.reached WHERE b.xp<>excluded.xp`,
    [JSON.stringify(rows)],
  );
/** One order on the connection that saves. */
type Run = (job: (db: Client) => Promise<unknown>) => Promise<unknown>;
/** So many are looked through at once, and at most so many written in one order. Whatever else is saved goes in between. */
const portion = 500;

/** The boards are written once for each fight that is won and once a minute, and whoever reads them reads only that. */
export class Boards {
  private readonly read: Read;
  /** Whose tu vi has changed since the last minute. */
  private risen = new Map<string, Risen>();
  /** Nobody has yet looked for what changed while nothing was written down here: before the feature, beside another
   * release or in the last minute of the world before. */
  private behind = true;
  constructor(read: Read) {
    this.read = read;
  }
  rose(id: string, xp: number) {
    this.risen.set(id, { id, xp, at: Date.now() });
  }
  forget(id: string) {
    this.risen.delete(id);
  }
  async tend(run: Run) {
    const { risen } = this;
    this.risen = new Map();
    try {
      await run(async (db) => {
        if (risen.size) await put(db, [...risen.values()]);
        // The ticket has run out, so nobody will win the rest of it.
        await db.query(`DELETE FROM world_board_stage WHERE at<now()-interval '${2 * ticketHours} hours'`);
      });
    } catch (e) {
      this.risen = new Map([...risen, ...this.risen]);
      throw e;
    }
    if (this.behind) await this.read((db) => this.catchUp(db, run));
  }
  /** Goes through everybody once after a start. It reads over a connection of its own, and what a portion has written stays
   * when a later one fails, so the next try has less to do. */
  private async catchUp(db: Client, run: Run) {
    for (const id of await leftBehind(db)) await run((own) => leaveBoards(own, id));
    for (let last = '00000000-0000-0000-0000-000000000000'; ; ) {
      const { rows } = await db.query<Risen & { missed: boolean }>(
        `SELECT h.id,h.xp,h.missed,
          CASE WHEN h.missed THEN ${whole('coalesce((SELECT min(r.at) FROM world_receipt r WHERE r.character_id=h.id AND r.xp=h.xp),h.created)')} END AS at
         FROM (SELECT c.id,c.created,c.xp,c.xp>0 AND c.xp IS DISTINCT FROM b.xp AS missed
          FROM (SELECT id,created,(hero->>'xp')::int AS xp FROM world_character WHERE id>$1 ORDER BY id LIMIT ${portion}) c
          LEFT JOIN world_board_realm b ON b.owner=c.id) h ORDER BY h.id`,
        [last],
      );
      const missed = rows.filter((r) => r.missed);
      if (missed.length) await run((own) => put(own, missed));
      if (rows.length < portion) break;
      last = rows.at(-1)!.id;
    }
    this.behind = false;
  }
}

/** One board as this reader sees it. Whoever is blocked, by either of the two, has no name on it. */
export const look = (db: Client, me: Reader, of: Look): Promise<BoardView> => (of === 'realm' ? realms(db, me) : times(db, me, of));

type Person = { id: string; hero: Hero };
async function peopleOf(db: Client, me: Reader, ids: string[]) {
  const { rows } = await db.query<Person>(
    `SELECT id,jsonb_build_object('name',hero->'name','journey',jsonb_build_object('book',hero#>'{journey,book}',
      'friends',jsonb_build_object('blocks',coalesce(hero#>'{journey,friends,blocks}','[]')))) AS hero
     FROM world_character WHERE id=ANY($1)`,
    [[...new Set(ids)]],
  );
  return new Map(rows.filter((p) => p.id === me.id || !blocked(me.hero, me.id, p.hero, p.id)).map((p) => [p.id, p.hero]));
}
/** Two who had the same at the same moment share a place. */
const placed = <T extends { at: number }>(rows: T[], same: (r: T) => number) =>
  rows.map((r) => ({ r, place: rows.findIndex((o) => same(o) === same(r) && o.at === r.at) + 1 }));

async function realms(db: Client, me: Reader): Promise<BoardView> {
  type Row = { owner: string; xp: number; at: number };
  const columns = `owner,xp,${whole('reached')} AS at`;
  const { rows } = await db.query<Row>(`SELECT ${columns} FROM world_board_realm ORDER BY xp DESC,reached,owner LIMIT ${shown}`);
  const {
    rows: [{ total }],
  } = await db.query<{ total: number }>('SELECT count(*)::int AS total FROM world_board_realm');
  const people = await peopleOf(db, me, [...rows.map((r) => r.owner), me.id]);
  const line = ({ owner, xp }: Row, place: number): RealmLine | undefined => {
    const hero = people.get(owner);
    if (hero) return { place, name: hero.name, xp, passed: hero.journey?.book?.passed ?? 0, ...(owner === me.id && { you: true }) };
  };
  const lines = placed(rows, (r) => r.xp).flatMap(({ r, place }) => line(r, place) ?? []);
  let own: RealmLine | undefined;
  if (!lines.some((l) => l.you)) {
    const {
      rows: [mine],
    } = await db.query<Row & { place: number }>(
      `SELECT ${columns},(SELECT count(*)::int+1 FROM world_board_realm o WHERE o.xp>m.xp OR (o.xp=m.xp AND o.reached<m.reached)) AS place
       FROM world_board_realm m WHERE owner=$1`,
      [me.id],
    );
    own = mine && line(mine, mine.place);
  }
  return { of: 'realm', total, rows: lines, own };
}

async function times(db: Client, me: Reader, of: Race): Promise<BoardView> {
  type Row = { party: string[]; ticks: number; at: number };
  const race = [of.kind, of.hard, of.people],
    here = 'kind=$1 AND hard=$2 AND people=$3',
    columns = `party,ticks,${whole('at')} AS at`;
  const { rows } = await db.query<Row>(
    `SELECT ${columns} FROM world_board_time WHERE ${here} ORDER BY ticks,world_board_time.at,who LIMIT ${shown}`,
    race,
  );
  let mine: (Row & { place: number }) | undefined;
  if (!rows.some((r) => r.party.includes(me.id)))
    ({
      rows: [mine],
    } = await db.query<Row & { place: number }>(
      `SELECT ${columns},(SELECT count(*)::int+1 FROM world_board_time o WHERE ${here} AND (o.ticks<m.ticks OR (o.ticks=m.ticks AND o.at<m.at))) AS place
       FROM world_board_time m WHERE ${here} AND $4=ANY(party) ORDER BY ticks,m.at LIMIT 1`,
      [...race, me.id],
    ));
  const people = await peopleOf(db, me, [...rows, ...(mine ? [mine] : [])].flatMap((r) => r.party));
  const line = ({ party, ticks }: Row, place: number): TimeLine | undefined => {
    const names = party.flatMap((id) => people.get(id)?.name ?? []);
    if (names.length) return { place, names, people: of.people, ticks, ...(party.includes(me.id) && { you: true }) };
  };
  return {
    of,
    rows: placed(rows, (r) => r.ticks).flatMap(({ r, place }) => line(r, place) ?? []),
    own: mine && line(mine, mine.place),
  };
}
