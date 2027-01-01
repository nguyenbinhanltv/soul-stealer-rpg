import type { Client } from 'pg';
import type { Calling } from '../../src/world/callings';
import {
  after,
  boardPage,
  early,
  gapOf,
  ladderOf,
  ladders,
  lockedUntil,
  locks,
  mightIn,
  perOpponent,
  placed,
  rating,
  remembered,
  scoreOf,
  titleAt,
  worthOf,
  type BoardId,
  type BoardLine,
  unproven,
  type Ladder,
  type Place,
  type RankBoard,
  type Standing,
  type Verdict,
  type Why,
} from '../../src/world/ranks';
import type { Match, Side } from '../../src/world/versus';
import type { TermName } from '../terms';
import { leftToday } from './rewards';

/** Where each ladder is kept, and its matches beside it. They are tables of their own because a release from before the second
 * ladder reads and writes the first one without asking which it is. */
const tables: Record<Ladder, string> = { own: 'world_rank', even: 'world_rank_even' };
export const matchesOf = (of: Ladder) => tables[of] + '_match';
const ladder = (of: Ladder) => `
CREATE TABLE IF NOT EXISTS ${tables[of]}(
  fighter uuid NOT NULL REFERENCES world_character(id), term integer NOT NULL CHECK (term>=0),
  board text NOT NULL CHECK (board IN ('all','sword','fist','seal')), rating integer NOT NULL,
  played integer NOT NULL, won integer NOT NULL, drawn integer NOT NULL, at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY(fighter,term,board)
);
CREATE INDEX IF NOT EXISTS ${tables[of]}_board ON ${tables[of]}(term,board,rating DESC,at,fighter);
-- One line for each side of a match that was for the place. \`why\` says why it did not count. \`left_it\` is whoever gave it
-- up, also before it had begun: then there is no result, only this one has a line, and it says 'unfought'.
CREATE TABLE IF NOT EXISTS ${matchesOf(of)}(
  match uuid NOT NULL, fighter uuid NOT NULL REFERENCES world_character(id), account uuid,
  opponent uuid NOT NULL, opposed uuid, term integer, calling text NOT NULL, why text,
  rating_before integer NOT NULL, rating_after integer NOT NULL, left_it boolean NOT NULL DEFAULT false,
  at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(match,fighter)
);
CREATE INDEX IF NOT EXISTS ${tables[of]}_matches ON ${matchesOf(of)}(fighter,at);
CREATE INDEX IF NOT EXISTS ${tables[of]}_accounts ON ${matchesOf(of)}(account,at) WHERE account IS NOT NULL;`;

/** Version 9 of the tables, only added to what is there. They know a fighter by the number and never by the name.
 * `world_rank_term` is the calendar of the Tower too (terms.ts), and an operator writes it: the server starts no term and
 * ends none. Two of them cannot overlap. Term 0 is the trial before the first one. */
export const rankSchema = `
CREATE TABLE IF NOT EXISTS world_rank_term(
  number integer PRIMARY KEY CHECK (number>0), begins timestamptz NOT NULL, ends timestamptz NOT NULL,
  CHECK (ends>begins), EXCLUDE USING gist (tstzrange(begins,ends) WITH &&)
);${ladder('own')}`;

/** The number of the tables for the ladder of equal numbers. It stands after those of the seasons, whose honours it opens to
 * a third way to get one. A release from before shows none of that and changes none of it. */
export const evenVersion = 13;
/** `world_arena_guest`: who came with an account alone, and is only let into the arena. `world_browser`: in which browsers
 * somebody has been signed in, each by a hash, because two accounts of one person get two devices there. */
export const evenSchema = `${ladder('even')}
CREATE TABLE IF NOT EXISTS world_arena_guest(
  fighter uuid PRIMARY KEY REFERENCES world_character(id), at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS world_browser(
  fighter uuid NOT NULL REFERENCES world_character(id), browser text NOT NULL, at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY(fighter,browser)
);
CREATE INDEX IF NOT EXISTS world_browser_shared ON world_browser(browser);
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid='world_term_honour'::regclass AND contype='c'
    AND pg_get_constraintdef(oid) LIKE '%''even''%') THEN
    ALTER TABLE world_term_honour DROP CONSTRAINT IF EXISTS world_term_honour_mode_check,
      ADD CONSTRAINT world_term_honour_mode_check CHECK (mode IN ('tower','arena','even'));
  END IF;
END $$;`;

const recent = `now()-interval '${remembered} hours'`;
/** For so many days it is known who has played in a browser. The browser forgets its own number after as many. */
export const browserDays = 90;
const known = `now()-interval '${browserDays} days'`;
/** Somebody has come in this browser, of which only a hash is kept. Once a day is enough to remember it. */
export const seenIn = (db: Client, id: string, browser: string) =>
  db.query(
    `INSERT INTO world_browser AS b(fighter,browser) VALUES ($1,$2)
     ON CONFLICT(fighter,browser) DO UPDATE SET at=now() WHERE b.at<now()-interval '1 day'`,
    [id, browser],
  );
const ms = (at: string) => `floor(extract(epoch FROM ${at})*1000)::float8`;

type Term = { number: number; ends?: number; name?: TermName | null };
/** The term that runs, or the trial while there has never been one. Nothing between two of them. */
async function running(db: Client): Promise<Term | undefined> {
  const { rows } = await db.query<{ number: number; ends: number; name: TermName | null; on: boolean }>(
    `SELECT number,name,${ms('ends')} AS ends,ends>now() AS on FROM world_rank_term WHERE begins<=now() ORDER BY begins DESC LIMIT 1`,
  );
  const [last] = rows;
  if (!last) return { number: 0 };
  return last.on ? last : undefined;
}
/** The one before it that somebody can have brought a title from. */
const former = async (db: Client, now?: Term) =>
  (
    await db.query<{ number: number }>(
      'SELECT number FROM world_rank_term WHERE ends<=now() AND ($1::int IS NULL OR number<>$1) ORDER BY ends DESC LIMIT 1',
      [now?.number ?? null],
    )
  ).rows[0]?.number;

type Row = { fighter: string; board: BoardId; rating: number; played: number };
const fresh = { rating: rating.first, played: 0 };
const placesOf = async (db: Client, of: Ladder, ids: string[], term: number) =>
  (
    await db.query<Row>(`SELECT fighter,board,rating,played FROM ${tables[of]} WHERE fighter=ANY($1) AND term=$2`, [ids, term])
  ).rows;
const at = (rows: Row[], fighter: string, board: BoardId) =>
  rows.find((r) => r.fighter === fighter && r.board === board) ?? fresh;

/** Where somebody stands on one of the ladders, and until when they are kept from the next match for having left some. Leaving
 * counts on both together, or whoever is kept from one would go on with the other. */
export async function standingOf(db: Client, id: string, of: Ladder): Promise<Standing> {
  const term = await running(db),
    before = await former(db, term),
    own = term ? await placesOf(db, of, [id], term.number) : [],
    last = before === undefined ? [] : await placesOf(db, of, [id], before);
  const {
    rows: [leaves],
  } = await db.query<{ n: number; last: number | null }>(
    `SELECT count(*)::int AS n,${ms('max(at)')} AS last FROM (${ladders
      .map((l) => `SELECT at FROM ${matchesOf(l)} WHERE fighter=$1 AND left_it AND at>${recent}`)
      .join(' UNION ALL ')}) AS gone`,
    [id],
  );
  const { rating: points, played } = at(own, id, 'all'),
    until = lockedUntil(leaves.n, leaves.last ?? 0),
    title = at(last, id, 'all');
  const callings = own.filter((r): r is Row & { board: Calling } => r.board !== 'all');
  return {
    term: term?.number ?? null,
    ...(term?.ends && { ends: term.ends }),
    ...(term?.name && { called: term.name }),
    ...{ rating: points, played },
    ...(callings.length && { own: Object.fromEntries(callings.map((r) => [r.board, { rating: r.rating, played: r.played }])) }),
    ...(until > Date.now() && { until }),
    costs: locks[Math.min(leaves.n, locks.length - 1)],
    ...(placed(title) && { former: title.rating }),
  };
}

/** Two who are one person, or share one computer: seen on one device, or in one browser. Somebody who signs in gets a new
 * device each time, so two accounts of one person have none in common, only the browser. Such a pair can still fight, only not
 * for the place. */
export const oneDevice = async (db: Client, a: string, b: string) =>
  !!(
    await db.query(
      `(SELECT 1 FROM world_access a JOIN world_access b ON a.device=b.device WHERE a.owner=$1 AND b.owner=$2 LIMIT 1)
       UNION ALL
       (SELECT 1 FROM world_browser a JOIN world_browser b ON a.browser=b.browser
        WHERE a.fighter=$1 AND b.fighter=$2 AND a.at>${known} AND b.at>${known} LIMIT 1)`,
      [a, b],
    )
  ).rowCount;
const accountsOf = async (db: Client, ids: string[]) =>
  new Map(
    (await db.query<{ fighter: string; id: string }>('SELECT fighter,id FROM world_account WHERE fighter=ANY($1)', [ids])).rows.map(
      (r) => [r.fighter, r.id],
    ),
  );
/** How often these two have changed each other's points on this ladder within a day, also with another fighter of the same
 * account. */
async function met(db: Client, of: Ladder, [a, b]: [string, string], accounts: Map<string, string>) {
  const {
    rows: [{ n }],
  } = await db.query<{ n: number }>(
    `SELECT count(DISTINCT match)::int AS n FROM ${matchesOf(of)}
     WHERE why IS NULL AND at>${recent}
      AND (fighter=$1 OR account=$2) AND (opponent=$3 OR opposed=$4)`,
    [a, accounts.get(a) ?? null, b, accounts.get(b) ?? null],
  );
  return n;
}
async function whyNot(
  db: Client,
  of: Ladder,
  ids: [string, string],
  accounts: Map<string, string>,
  term?: Term,
): Promise<Why | undefined> {
  if (!term) return 'closed';
  const [a, b] = ids.map((id) => accounts.get(id));
  if (!a || !b) return 'unlinked';
  if (a === b || (await oneDevice(db, ...ids))) return 'same';
  if ((await met(db, of, ids, accounts)) >= perOpponent) return 'often';
}

/** Changes the places of the two who have fought this match, and says what the match is worth to each. Only inside the
 * transaction that writes the match for the first time, so the same result can never count twice. The ash is only named
 * here. It is paid through the journal like every other. */
export async function judge(db: Client, m: Match): Promise<Map<string, Verdict>> {
  const of = ladderOf(m),
    ids = m.members.map((p) => p.id) as [string, string],
    term = await running(db),
    accounts = await accountsOf(db, ids),
    why = await whyNot(db, of, ids, accounts, term),
    // Without a term nobody has points. The page then only says why.
    places = term ? await placesOf(db, of, ids, term.number) : [],
    callings = ids.map((_, i) => m.callings?.[i] ?? 'sword') as [Calling, Calling],
    // With equal numbers nobody is stronger, whatever they have earned outside.
    might = of === 'even' ? ([1, 1] as const) : mightIn(m),
    verdicts = new Map<string, Verdict>(),
    changed: object[] = [],
    lines: object[] = [];
  for (const side of [0, 1] as Side[]) {
    const [id, other] = [ids[side], ids[1 - side]],
      [mine, theirs] = [callings[side], callings[1 - side]],
      left = m.forfeited === id,
      score = scoreOf(m, side),
      gap = gapOf(might[side], might[1 - side]),
      share = of === 'even' && at(places, other, 'all').played < early.matches ? unproven : 1;
    const move = (board: BoardId, against: BoardId) => {
      const { rating: from, played } = at(places, id, board);
      if (why) return { from, to: from, played };
      const to = after({ mine: from, theirs: at(places, other, against).rating, gap, score, played, share });
      changed.push({ fighter: id, term: term!.number, board, rating: to, won: +(score === 1), drawn: +(score === 0.5) });
      return { from, to, played };
    };
    const { from, to, played } = move('all', 'all'),
      own = move(mine, theirs),
      worth = why ? 0 : worthOf(m, side),
      ash = worth && Math.min(worth, await leftToday(db, id));
    verdicts.set(id, {
      ...(why && { why }),
      ...{ from, to },
      ...(!why && { own: { calling: mine, from: own.from, to: own.to }, ...(played < early.matches && { early: true as const }) }),
      ...(ash ? { ash } : !why && { bare: left ? ('left' as const) : worth ? ('full' as const) : ('short' as const) }),
    });
    lines.push({
      ...{ match: m.id, fighter: id, account: accounts.get(id), opponent: other, opposed: accounts.get(other) },
      ...{ term: term?.number, calling: mine, why, rating_before: from, rating_after: to, left_it: left },
    });
  }
  if (changed.length)
    await db.query(
      `INSERT INTO ${tables[of]} AS r(fighter,term,board,rating,played,won,drawn)
       SELECT fighter,term,board,rating,1,won,drawn FROM jsonb_to_recordset($1::jsonb)
        AS q(fighter uuid,term int,board text,rating int,won int,drawn int)
       ON CONFLICT(fighter,term,board) DO UPDATE SET rating=excluded.rating,played=r.played+1,won=r.won+excluded.won,
        drawn=r.drawn+excluded.drawn,at=now()`,
      [JSON.stringify(changed)],
    );
  await write(db, of, lines);
  return verdicts;
}
const write = (db: Client, of: Ladder, lines: object[]) =>
  db.query(
    `INSERT INTO ${matchesOf(of)}(match,fighter,account,opponent,opposed,term,calling,why,rating_before,rating_after,left_it)
     SELECT match,fighter,account,opponent,opposed,term,calling,why,rating_before,rating_after,left_it
     FROM jsonb_to_recordset($1::jsonb) AS q(match uuid,fighter uuid,account uuid,opponent uuid,opposed uuid,term int,
      calling text,why text,rating_before int,rating_after int,left_it boolean) ON CONFLICT DO NOTHING`,
    [JSON.stringify(lines)],
  );
/** Somebody has gone before the match began. It has no result and changes no points, but whoever could look at an opponent
 * and go would only ever meet those they like. */
export async function leave(db: Client, of: Ladder, match: string, id: string, opponent: string, calling: Calling) {
  const term = await running(db),
    { rating: points } = term ? at(await placesOf(db, of, [id], term.number), id, 'all') : fresh;
  await write(db, of, [
    {
      ...{ match, fighter: id, opponent, term: term?.number, calling, why: 'unfought', left_it: true },
      ...{ rating_before: points, rating_after: points },
    },
  ]);
}

type Line = Omit<BoardLine, 'you' | 'calling' | 'title'> & { fighter: string; calling: Calling | null; overall: Place | null };
/** Everybody has one title, that of the general board, and on the board of a calling everybody is of that one. */
const line = ({ fighter, calling, overall, ...rest }: Line, on: Ladder, board: BoardId, me?: string): BoardLine => ({
  ...rest,
  calling: board === 'all' ? (calling ?? 'sword') : board,
  ...(overall && placed(overall) && { title: titleAt(overall.rating, on) }),
  ...(fighter === me && { you: true as const }),
});
const columns = (rank: string) => `r.fighter,r.rating,r.played,r.won,r.drawn,c.hero->>'name' AS name,c.hero->>'calling' AS calling,
  (SELECT jsonb_build_object('rating',a.rating,'played',a.played) FROM ${rank} a
   WHERE a.fighter=r.fighter AND a.term=r.term AND a.board='all') AS overall`;
/** One page of a board, and the own line wherever that is. After a term its board stays until the next one begins. `page`
 * counts from 0, and `mine` is the one that the own line is on. `of` is an earlier term, whose board is kept for ever. */
export async function boardOf(
  db: Client,
  on: Ladder,
  board: BoardId,
  page: number | 'mine',
  me?: string,
  of?: number,
): Promise<RankBoard> {
  const rank = tables[on],
    term = await running(db),
    latest = term?.number ?? (await former(db)) ?? 0,
    // One that has not begun has no board, and one that nobody knows neither.
    number = of && (await db.query('SELECT 1 FROM world_rank_term WHERE number=$1 AND begins<=now()', [of])).rowCount ? of : latest;
  const {
    rows: [own],
  } = await db.query<Line>(
    `SELECT ${columns(rank)},(SELECT count(*)::int+1 FROM ${rank} b WHERE b.term=r.term AND b.board=r.board
      AND b.rating>=r.rating AND (b.rating>r.rating OR (b.at,b.fighter)<(r.at,r.fighter))) AS place
     FROM ${rank} r JOIN world_character c ON c.id=r.fighter WHERE r.fighter=$1 AND r.term=$2 AND r.board=$3`,
    [me ?? null, number, board],
  );
  const {
    rows: [{ total }],
  } = await db.query<{ total: number }>(`SELECT count(*)::int AS total FROM ${rank} WHERE term=$1 AND board=$2`, [number, board]);
  const wanted = page === 'mine' ? Math.floor(((own?.place ?? 1) - 1) / boardPage) : page,
    skipped = Math.max(0, Math.min(wanted, Math.ceil(total / boardPage) - 1)) * boardPage;
  const { rows } = await db.query<Line>(
    `SELECT ${columns(rank)},$3::int+(row_number() OVER (ORDER BY r.rating DESC,r.at,r.fighter))::int AS place
     FROM (SELECT * FROM ${rank} WHERE term=$1 AND board=$2 ORDER BY rating DESC,at,fighter LIMIT ${boardPage} OFFSET $3) r
     JOIN world_character c ON c.id=r.fighter ORDER BY r.rating DESC,r.at,r.fighter`,
    [number, board, skipped],
  );
  return {
    ...{ board, term: number, total },
    ...(term?.ends && number === term.number && { ends: term.ends }),
    rows: rows.map((r) => line(r, on, board, me)),
    ...(own && { you: line(own, on, board, me) }),
  };
}

/** Everything in here that hangs on the number of a fighter. */
const theirs = [...ladders.flatMap((of) => [tables[of], matchesOf(of)]), 'world_arena_guest', 'world_browser'];
/** How many stand on each ladder of the trial, which the first term wipes. */
export const onTrial = async (db: Client) =>
  (
    await db.query<Record<Ladder, number>>(
      `SELECT ${ladders.map((of) => `(SELECT count(DISTINCT fighter)::int FROM ${tables[of]} WHERE term=0) AS ${of}`).join(',')}`,
    )
  ).rows[0];
/** The points of the trial end with it. A release from before these tables does not know of them when it erases somebody, and
 * marks them as finished all the same, so whoever is erased and still in here is taken out now. */
export async function tidyRanks(db: Client) {
  for (const of of ladders)
    await db.query(`DELETE FROM ${tables[of]} WHERE term=0 AND EXISTS (SELECT 1 FROM world_rank_term WHERE begins<=now())`);
  await db.query(`DELETE FROM world_browser WHERE at<=${known}`);
  const { rows } = await db.query<{ owner: string }>(
    `SELECT DISTINCT owner FROM world_access a WHERE kind='erased'
      AND (${theirs.map((table) => `EXISTS (SELECT 1 FROM ${table} WHERE fighter=a.owner)`).join(' OR ')}) LIMIT 20`,
  );
  for (const { owner } of rows) await forgetRank(db, owner);
}
/** Whoever is erased stands on no board. The others keep their own lines, with a number that leads to nobody. */
export async function forgetRank(db: Client, id: string) {
  for (const table of theirs) await db.query(`DELETE FROM ${table} WHERE fighter=$1`, [id]);
  for (const of of ladders) await db.query(`UPDATE ${matchesOf(of)} SET opposed=NULL WHERE opponent=$1`, [id]);
}
