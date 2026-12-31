/** Keeps the best run of every player, for all time, for each season, for each week, for the trial of each day and for each number of rules sworn in Tầng Kiếp, among everybody and among those of his calling, in one SQLite file. */
import { createHash, randomBytes, randomInt, randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import { CALLINGS, CODE, DAILY, isDailyRun, isOfTerms, isOfTrials, isOfVows, PAGE, readSelf, RECEIPT_LASTS, selfOf, VOWS, type Board, type BoardRow, type Calling, type ExportLine, type Fate, type Pass, type Place, type RunDetails, type RunResult, type Self, type Span, type Standing } from './protocol.ts';
import { latestAt, termAt, UNHEARD_AFTER, type Calendar, type Term, type TermName } from './terms.ts';

const SCHEMA = `
  CREATE TABLE IF NOT EXISTS runs (
    id TEXT PRIMARY KEY,
    started INTEGER NOT NULL,
    player TEXT
  ) WITHOUT ROWID;
  CREATE INDEX IF NOT EXISTS runs_by_age ON runs (started);
  CREATE TABLE IF NOT EXISTS bests (
    player TEXT NOT NULL,
    span TEXT NOT NULL,
    name TEXT NOT NULL,
    wave INTEGER NOT NULL,
    points INTEGER NOT NULL,
    kills INTEGER NOT NULL,
    time REAL NOT NULL,
    at INTEGER NOT NULL,
    PRIMARY KEY (player, span)
  ) WITHOUT ROWID;
  CREATE INDEX IF NOT EXISTS bests_in_order ON bests (span, wave DESC, points DESC, time, at, player);

  CREATE TABLE IF NOT EXISTS trials (
    id TEXT PRIMARY KEY,
    player TEXT NOT NULL,
    name TEXT NOT NULL,
    wave INTEGER NOT NULL,
    points INTEGER NOT NULL,
    kills INTEGER NOT NULL,
    time REAL NOT NULL,
    at INTEGER NOT NULL,
    rules TEXT NOT NULL,
    longest INTEGER NOT NULL,
    tape BLOB NOT NULL,
    tries INTEGER NOT NULL DEFAULT 0,
    doubt TEXT
  );
  CREATE TABLE IF NOT EXISTS links (key TEXT PRIMARY KEY, player TEXT NOT NULL) WITHOUT ROWID;
  CREATE TABLE IF NOT EXISTS passes (code TEXT PRIMARY KEY, player TEXT NOT NULL, until INTEGER NOT NULL) WITHOUT ROWID;
  CREATE TABLE IF NOT EXISTS salts (salt TEXT PRIMARY KEY) WITHOUT ROWID;

  CREATE TABLE IF NOT EXISTS proofs (
    id TEXT PRIMARY KEY,
    player TEXT NOT NULL,
    wave INTEGER NOT NULL,
    points INTEGER NOT NULL,
    kills INTEGER NOT NULL,
    time REAL NOT NULL,
    at INTEGER NOT NULL
  ) WITHOUT ROWID;
  CREATE INDEX IF NOT EXISTS proofs_by_age ON proofs (at);

  CREATE TABLE IF NOT EXISTS terms (number INTEGER PRIMARY KEY, begins INTEGER NOT NULL, ends INTEGER NOT NULL, name TEXT) WITHOUT ROWID;
  CREATE TABLE IF NOT EXISTS calendar (one INTEGER PRIMARY KEY CHECK (one = 1), heard INTEGER NOT NULL, open INTEGER NOT NULL) WITHOUT ROWID;

`;
/**
 * What the tables above have gained since they first went live. Only ever add to them, and never what an older server
 * would trip over: during a release both have the file open for a moment.
 */
const LATER = [
  /** The version of the game the run is played with. Null for tickets from before there were replays. */
  ['runs', 'rules', 'TEXT'],
  /** The version that the server came with when it gave the ticket out. Null from one that did not write it down. */
  ['runs', 'own', 'TEXT'],
  /** The points the replay came to. A line that an older server has written over since does not have them any more. */
  ['bests', 'proven', 'INTEGER'],
  ['bests', 'details', 'TEXT'],
  /** The day of the trial it was, or null. */
  ['trials', 'day', 'TEXT'],
  /** What he says he fought as, and what he had sworn (`Self`). Null from a server that did not ask. The one of the release before finds
   * another calling than that in a run of Tầng Kiếp, so it refuses what it would enter among the usual ones. */
  ['trials', 'calling', 'TEXT'],
  /** What he fought as. It follows from the details, so it is right for every line that an older server has written or writes over. */
  ['bests', 'calling', "TEXT AS (coalesce(json_extract(details, '$.calling'), 'sword')) VIRTUAL"],
  /** The same of a run that can be turned into a receipt. Null from a server for which everybody was the swordsman. */
  ['proofs', 'calling', 'TEXT'],
  /** How many rules of Tầng Kiếp he had sworn, or null if that was none. */
  ['proofs', 'sworn', 'INTEGER'],
] as const;

const IN_ORDER = 'wave DESC, points DESC, time, at, player';
/** Rows that stand before the given one. */
const AHEAD = '(wave, points) > (:wave, :points) OR (wave = :wave AND points = :points AND (time, at, player) < (:time, :at, :player))';
const LINE = 'player, span, name, wave, points, kills, time, at, proven, details';
/** Where he has a line already, the better one stays. */
const OR_BETTER = `
  ON CONFLICT (player, span) DO UPDATE
  SET wave = excluded.wave, points = excluded.points, kills = excluded.kills, time = excluded.time, at = excluded.at,
      proven = excluded.proven, details = excluded.details
  WHERE (excluded.wave, excluded.points, -excluded.time) > (wave, points, -time)`;

const HOUR = 3600_000;
const DAY = 24 * HOUR;
const TICKET_LASTS = DAY;
/** Refused runs are kept this long, for whoever wants to know why. */
const DOUBTS_LAST = 7 * DAY;
const WEEKS_KEPT = 52;
/** Boards of trials, with that of today. */
const DAYS_KEPT = 30;
/** In the database each of them is called by its day, after this. */
const OF_DAY = 'day-';
/** And the board of a season by its number, after this. No server throws these away, however old they are or it is. */
const OF_TERM = 'term-';
/** And the board of those who had sworn as many rules of Tầng Kiếp by their number, after this. For an older server it is that of a
 * calling it does not know, which it shows nowhere and leaves as it is, and so is that of a calling among them: `fist:sworn:2`. */
const OF_VOWS = 'sworn:';
/**
 * The board of one calling is called like the one of everybody, after the name of the calling: `sword:all`, `sword:day-2026-12-24`.
 * An older server takes that for none of its boards, but it renames, hands on and removes such a line with all the others of the player.
 */
const boardOf = (span: string, calling: string | null) => (calling === null ? span : `${calling}:${span}`);
/** The same without the calling. */
const BARE = "substr(span, instr(span, ':') + 1)";
/** The names of all trials lie between these, and so do those of all weeks, which are bare dates. */
const between = (trials: boolean, calling: string | null) => ({ after: boardOf(trials ? OF_DAY : '', calling), before: boardOf(trials ? 'day.' : 'a', calling) });
/** The last ones fall off the board beyond this many, so that nobody can fill the disk. */
const MOST_PLAYERS = 100_000;
const MOST_A_DAY = 10_000;
/** Runs that may wait for the judge: of one player, and the bytes of all of them. */
const MOST_WAITING = 3;
const MOST_WAITING_BYTES = 32e6;
/** How often a run is replayed that ends the worker, or the server with it. */
const MOST_TRIES = 4;
const PASS_LASTS = 10 * 60_000;
const COPIES_KEPT = 7;
const LINES_AT_ONCE = 500;

interface Row extends RunResult {
  player: string;
  span: string;
  name: string;
  at: number;
  proven: number | null;
  details: string | null;
}

/** A run that waits for its replay. */
export interface Trial extends RunResult {
  id: string;
  rules: string;
  tape: Uint8Array;
  /** Seconds it can have lasted at most. */
  longest: number;
  calling: string | null;
}

/** What a player hands in with a run that has to be replayed. */
export interface Evidence {
  rules: string;
  tape: Uint8Array;
  longest: number;
}

export interface Doubt extends RunResult {
  id: string;
  name: string;
  at: number;
  rules: string;
  doubt: string;
}

/** What stands in a name, and nothing at all where there is none. */
function known(self: Self | null): { calling: Calling | null; sworn: number } {
  const { calling = null, vows = [] } = (self && readSelf(self)) ?? {};
  return { calling, sworn: vows.length };
}

/** The Monday on which the week began, UTC. It names the board of that week. */
export function weekOf(now: number): string {
  const day = new Date(now);
  day.setUTCDate(day.getUTCDate() - ((day.getUTCDay() + 6) % 7));
  return day.toISOString().slice(0, 10);
}

/** The day, UTC. It names the trial of that day. */
export const dayOf = (now: number): string => new Date(now).toISOString().slice(0, 10);
/** Seconds until the next trial. */
export const lastsOf = (now: number): number => Math.ceil((DAY - (now % DAY)) / 1000);

/**
 * The first half of a ticket for the trial of the day, and with it the seed: the mark, then how far the round of terms
 * has come, with something on top that nobody has to know of beforehand.
 */
export function dealt(now: number): string {
  const days = Math.floor(now / DAY);
  // 17 has no part in common with 60, so every one has its turn, and what changes slowly otherwise changes every few days.
  const turn = (days * 17) % DAILY.round;
  const chance = createHash('sha256').update(`trial ${days}`).digest().readUInt16BE() % Math.floor(0x10000 / DAILY.round);
  return DAILY.mark + (turn + chance * DAILY.round).toString(16).padStart(4, '0');
}

/** The key itself never reaches the disk: whoever reads the file cannot play in someone's name. */
export const disguise = (key: string) => createHash('sha256').update(key).digest('hex');
/** What an export calls a player. Another export, with another salt, calls him something else. */
const ownerOf = (salt: string, player: string) => `${salt}:${disguise(`${salt}:${player}`)}`;
/** A line that was restored from an export belongs to one of these until its player shows up. */
const LOST = 'lost:';

/** `day`: of the trial it is for, or null. */
export type Claim = { state: 'open' | 'counted'; started: number; rules: string | null; own: string | null; day: string | null } | { state: 'unknown' };

export class Store {
  private readonly db: DatabaseSync;
  /** When a server before this one last heard of the seasons, or 0. Up to then no run is missing from their boards. */
  private readonly last: number;

  /** `:memory:` keeps nothing. */
  constructor(file: string) {
    if (file !== ':memory:') mkdirSync(dirname(file), { recursive: true });
    this.db = new DatabaseSync(file);
    // During a rollout two servers share the file for a moment.
    this.db.exec('PRAGMA busy_timeout = 3000');
    this.together(() => {
      this.db.exec(SCHEMA);
      for (const [table, column, type] of LATER) {
        // The other pragma, table_info, says nothing of a column that is worked out.
        const known = this.one('SELECT 1 FROM pragma_table_xinfo(:table) WHERE name = :column', { table, column });
        if (!known) this.db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${type}`);
      }
    });
    this.last = this.one<{ heard: number }>('SELECT heard FROM calendar')?.heard ?? 0;
    this.fill();
  }

  close(): void {
    this.db.close();
  }

  private one<T>(sql: string, values: Record<string, SQLInputValue> = {}): T | undefined {
    return this.db.prepare(sql).get(values) as T | undefined;
  }

  private all<T>(sql: string, values: Record<string, SQLInputValue> = {}): T[] {
    return this.db.prepare(sql).all(values) as T[];
  }

  private run(sql: string, values: Record<string, SQLInputValue> = {}): number {
    return Number(this.db.prepare(sql).run(values).changes);
  }

  private together<T>(work: () => T): T {
    this.db.exec('BEGIN IMMEDIATE');
    try {
      const result = work();
      this.db.exec('COMMIT');
      return result;
    } catch (error) {
      this.db.exec('ROLLBACK');
      throw error;
    }
  }

  // --- Runs ------------------------------------------------------------------

  /** A ticket for a run by these rules, from a server that came with its `own`. It carries the seed, so it is there before the run begins. */
  begin(now: number, rules: string | null = null, daily = false, own: string | null = null): string {
    let id = randomUUID() as string;
    return this.together(() => {
      this.run('DELETE FROM runs WHERE started < :oldest', { oldest: now - TICKET_LASTS });
      if (daily) id = dealt(now) + id.slice(8);
      // One in 65536 would pass for a trial. And with the seed of another ticket the tape of one run would do for both.
      else while (isDailyRun(id) || this.isDealt(id.slice(0, 8))) id = randomUUID();
      this.run('INSERT INTO runs (id, started, rules, own) VALUES (:id, :now, :rules, :own)', { id, now, rules, own });
      return id;
    });
  }

  private isDealt(seed: string): boolean {
    return !!this.one("SELECT 1 FROM runs WHERE id > :seed AND id < :seed || 'g'", { seed });
  }

  /** What a ticket is worth to this player. One already counted for him is no error: his browser may not have heard the answer. */
  claim(id: string, player: string, now: number): Claim {
    const run = this.one<{ started: number; player: string | null; rules: string | null; own: string | null }>('SELECT started, player, rules, own FROM runs WHERE id = :id AND started >= :oldest', { id, oldest: now - TICKET_LASTS });
    if (!run || (run.player !== null && run.player !== player)) return { state: 'unknown' };
    // It is the trial of the day on which it began, however long it lasted.
    return { state: run.player === null ? 'open' : 'counted', started: run.started, rules: run.rules, own: run.own, day: isDailyRun(id) ? dayOf(run.started) : null };
  }

  /** Of two requests with one ticket only the first gets it unused. */
  private redeem(id: string, player: string): boolean {
    return this.run('UPDATE runs SET player = :player WHERE id = :id AND player IS NULL', { player, id }) > 0;
  }

  /** Counts a run at once, on each board only if it is the player's best there. */
  record(id: string, player: string, name: string, result: RunResult, now: number, day: string | null = null, self: Self = 'sword'): Standing {
    return this.together(() => {
      if (this.redeem(id, player)) this.enterEach({ ...result, player, name, at: now, day }, self, null);
      this.rename(player, name);
      return this.standing(player, now, day);
    });
  }

  /** The boards a run counts for, by when it was handed in: those of everybody, and the same among his calling. A trial has its
   * own: everybody plays the same, and as often as he likes. So has whoever had sworn something. */
  private spansOf(at: number, day: string | null, self: Self): string[] {
    const { calling, sworn } = known(self);
    const term = day || sworn ? undefined : termAt(this.terms(), at);
    const spans = sworn ? [OF_VOWS + sworn] : day ? [OF_DAY + day] : ['all', weekOf(at), ...(term ? [OF_TERM + term.number] : [])];
    return [...spans, ...spans.map((span) => boardOf(span, calling))];
  }

  /** Whether it would change anything for him. */
  improves(player: string, { wave, points, time }: RunResult, now: number, day: string | null = null, self: Self = 'sword'): boolean {
    return this.spansOf(now, day, self).some((span) => {
      const row = this.rowOf(player, span);
      return !row || wave > row.wave || (wave === row.wave && (points > row.points || (points === row.points && time < row.time)));
    });
  }

  // --- Trials --------------------------------------------------------------------

  /** Whether he, or everybody together, has too much waiting already. */
  crowded(player: string): boolean {
    const { own, bytes } = this.one<{ own: number; bytes: number }>('SELECT count(*) FILTER (WHERE player = :player) AS own, coalesce(sum(length(tape)), 0) AS bytes FROM trials WHERE doubt IS NULL', { player }) ?? { own: 0, bytes: 0 };
    return own >= MOST_WAITING || bytes >= MOST_WAITING_BYTES;
  }

  /** Lets a run wait for the judge. */
  queue(id: string, player: string, name: string, { wave, points, kills, time }: RunResult, evidence: Evidence, now: number, day: string | null = null, self: Self = 'sword'): void {
    this.together(() => {
      this.run('DELETE FROM trials WHERE doubt IS NOT NULL AND at < :oldest', { oldest: now - DOUBTS_LAST });
      if (!this.redeem(id, player)) return;
      this.run(
        `INSERT INTO trials (id, player, name, wave, points, kills, time, at, rules, longest, tape, day, calling)
           VALUES (:id, :player, :name, :wave, :points, :kills, :time, :now, :rules, :longest, :tape, :day, :calling)`,
        { id, player, name, wave, points, kills, time, now, day, calling: self, ...evidence },
      );
    });
  }

  /** The next one to replay, the shortest first: nobody waits behind hours of somebody else's play. */
  nextTrial(): Trial | undefined {
    return this.together(() => {
      this.run("UPDATE trials SET doubt = 'it could not be replayed' WHERE doubt IS NULL AND tries >= :most", { most: MOST_TRIES });
      const trial = this.one<Trial>('SELECT id, wave, points, kills, time, rules, longest, tape, calling FROM trials WHERE doubt IS NULL ORDER BY tries, time LIMIT 1');
      if (trial) this.run('UPDATE trials SET tries = tries + 1 WHERE id = :id', { id: trial.id });
      return trial;
    });
  }

  /** The judge has spoken: either what the run was like, or why it is not believed. Another server may have been quicker. */
  settle(id: string, verdict: RunDetails | string): void {
    this.together(() => {
      const trial = this.one<Row & { day: string | null }>('SELECT player, name, wave, points, kills, time, at, day FROM trials WHERE id = :id AND doubt IS NULL', { id });
      if (!trial) return;
      if (typeof verdict === 'string') {
        this.run('UPDATE trials SET doubt = :verdict WHERE id = :id', { verdict, id });
        return;
      }
      this.run('DELETE FROM trials WHERE id = :id', { id });
      const { player, wave, points, kills, time, at } = trial;
      this.run('DELETE FROM proofs WHERE at < :oldest', { oldest: at - RECEIPT_LASTS });
      const calling = verdict.calling ?? 'sword', sworn = verdict.vows?.length || null;
      if (!isDailyRun(id)) this.run('INSERT OR IGNORE INTO proofs (id, player, wave, points, kills, time, at, calling, sworn) VALUES (:id, :player, :wave, :points, :kills, :time, :at, :calling, :sworn)', { id, player, wave, points, kills, time, at, calling, sworn });
      this.enterEach(trial, selfOf(calling, verdict.vows), verdict);
      this.rename(player, trial.name);
    });
  }

  /**
   * A run of his that the judge has played again, for as long as it is worth a receipt. Never a trial of the day: everybody
   * plays the same one there, so the tape of one player would do for all the others, and could be cut short or changed at
   * the end to look like a run of their own. A ticket for any other run has a seed that no other has.
   */
  proofOf(id: string, player: string, now: number): (RunResult & { at: number; calling: Calling; sworn?: number }) | undefined {
    if (isDailyRun(id)) return;
    const { sworn, ...proof } =
      this.one<RunResult & { at: number; calling: Calling; sworn: number | null }>("SELECT wave, points, kills, time, at, coalesce(calling, 'sword') AS calling, sworn FROM proofs WHERE id = :id AND player = :player AND at >= :oldest", { id, player, oldest: now - RECEIPT_LASTS }) ?? {};
    return 'wave' in proof ? { ...proof, ...(sworn && { sworn }) } : undefined;
  }

  waiting(): number {
    return this.one<{ total: number }>('SELECT count(*) AS total FROM trials WHERE doubt IS NULL')?.total ?? 0;
  }

  /** What has become of a run he has handed in, or why it was refused. */
  fate(id: string, player: string, now: number, day: string | null = null, self: Self | null = null): Fate | 'result' {
    const trial = this.one<{ doubt: string | null }>('SELECT doubt FROM trials WHERE id = :id', { id });
    if (!trial) return this.standing(player, now, day, self);
    return trial.doubt === null ? { state: 'checking' } : 'result';
  }

  // --- Lines ----------------------------------------------------------------------

  /** `details` come from a replay, and prove the run. */
  private enterEach({ day, ...run }: Omit<Row, 'span' | 'proven' | 'details'> & { day: string | null }, self: Self, details: RunDetails | null): void {
    const evidence = { proven: details && run.points, details: details && JSON.stringify(details) };
    for (const span of this.spansOf(run.at, day, self)) this.enter({ ...run, span, ...evidence });
    const week = weekOf(run.at - WEEKS_KEPT * 7 * DAY), trial = OF_DAY + dayOf(run.at - (DAYS_KEPT - 1) * DAY);
    for (const each of [null, ...CALLINGS]) {
      this.run('DELETE FROM bests WHERE span > :after AND span < :oldest', { after: between(false, each).after, oldest: boardOf(week, each) });
      this.run('DELETE FROM bests WHERE span > :after AND span < :oldest', { after: between(true, each).after, oldest: boardOf(trial, each) });
    }
    this.trim(run.at, day, known(self).sworn);
  }

  private enter({ player, span, name, wave, points, kills, time, at, proven, details }: Row): void {
    this.run(
      `INSERT INTO bests (${LINE}) VALUES (:player, :span, :name, :wave, :points, :kills, :time, :at, :proven, :details) ${OR_BETTER}`,
      { player, span, name, wave, points, kills, time, at, proven: proven ?? null, details: details ?? null },
    );
  }

  /**
   * What stands on the boards of everybody and not yet on those of a calling, because it came from a server or a copy that had none.
   * Some players at a time, each by itself on the disk: another server that has the file open can write in between.
   */
  fill(): void {
    for (let last = ''; ; ) {
      const until = this.one<{ player: string | null }>('SELECT max(player) AS player FROM (SELECT DISTINCT player FROM bests WHERE player > :last ORDER BY player LIMIT :most)', { last, most: LINES_AT_ONCE })?.player;
      if (!until) return;
      this.run(
        `INSERT INTO bests (${LINE}) SELECT player, calling || ':' || span, name, wave, points, kills, time, at, proven, details
           FROM bests WHERE player > :last AND player <= :until AND (instr(span, ':') = 0 OR span GLOB '${OF_VOWS}*') ${OR_BETTER}`,
        { last, until },
      );
      last = until;
    }
  }

  private trim(at: number, day: string | null, sworn: number): void {
    if (sworn) return this.cut(OF_VOWS + sworn, `'${OF_VOWS}${sworn}' IN (span, ${BARE})`);
    if (day) {
      const span = OF_DAY + day;
      const beyond = this.count(span) - MOST_A_DAY;
      if (beyond > 0) this.run(`DELETE FROM bests WHERE ${BARE} = :span AND player IN (SELECT player FROM bests WHERE span = :span ORDER BY wave, points, time DESC, at DESC LIMIT :beyond)`, { span, beyond });
      return;
    }
    // The board of a season stays as it is when the season has ended, so nobody falls off it for falling off that of all time. Nor does
    // anybody fall off those of the sworn for that.
    this.cut('all', `${BARE} NOT GLOB '${OF_TERM}*' AND span NOT GLOB '*${OF_VOWS}*'`);
    const term = latestAt(this.terms(), at);
    if (term) this.cut(OF_TERM + term.number, `${BARE} = '${OF_TERM}${term.number}'`);
  }

  private cut(span: string, where: string): void {
    const surplus = this.count(span) - MOST_PLAYERS;
    if (surplus > 0) this.run(`DELETE FROM bests WHERE ${where} AND player IN (SELECT player FROM bests WHERE span = :span ORDER BY wave, points, time DESC, at DESC LIMIT :surplus)`, { span, surplus });
  }

  // --- Seasons ---------------------------------------------------------------------

  private terms(): Term[] {
    const rows = this.all<Omit<Term, 'name'> & { name: string | null }>('SELECT number, begins, ends, name FROM terms ORDER BY begins');
    return rows.map(({ name, ...term }) => ({ ...term, ...(name !== null && { name: JSON.parse(name) as TermName }) }));
  }

  /**
   * What the open world says of the seasons, or null if it has none to tell of. Then the boards stay as they are and are not
   * shown. What it says replaces what was known here: it calls no season off that has begun, so one that is missing was
   * called off before it began, and nobody here had heard of that. Its lines stay in the file and are shown nowhere.
   */
  learn(terms: readonly Term[] | null, now: number): void {
    const before = new Map(this.terms().map((term) => [term.number, term]));
    // First of all, so that it is done again if the server is stopped in the middle of it.
    for (const term of terms ?? []) {
      const known = before.get(term.number);
      // Also for one that is still to come: its number may have been that of a season that was called off.
      if (known?.begins !== term.begins || known.ends !== term.ends) this.arrange(term);
    }
    this.together(() => {
      this.run('INSERT INTO calendar (one, heard, open) VALUES (1, :now, :open) ON CONFLICT (one) DO UPDATE SET heard = excluded.heard, open = excluded.open', { now, open: terms ? 1 : 0 });
      if (!terms) return;
      this.run('DELETE FROM terms');
      for (const { number, begins, ends, name } of terms)
        this.run('INSERT INTO terms (number, begins, ends, name) VALUES (:number, :begins, :ends, :name)', { number, begins, ends, name: name ? JSON.stringify(name) : null });
    });
  }

  /**
   * Puts the boards of a season right: what lies outside of it goes, and what came in `since` then while no server here knew of
   * it, or an older one, is found again among the best of its weeks. All else of such a time is lost to it. Nobody is answered
   * meanwhile, so of each player only the best line is written.
   */
  private arrange({ number, begins, ends }: Term, since = begins): void {
    const from = Math.max(begins, since);
    for (const calling of [null, ...CALLINGS]) {
      const span = boardOf(OF_TERM + number, calling);
      this.run('DELETE FROM bests WHERE span = :span AND (at < :begins OR at >= :ends)', { span, begins, ends });
      this.run(
        `INSERT INTO bests (${LINE}) SELECT player, :span, name, wave, points, kills, time, at, proven, details
           FROM bests JOIN (
             SELECT player AS whose, span AS week, row_number() OVER (PARTITION BY player ORDER BY wave DESC, points DESC, time) AS nth
               FROM bests WHERE span >= :first AND span < :before AND at >= :from AND at < :ends
           ) ON player = whose AND span = week WHERE nth = 1 ${OR_BETTER}`,
        { span, from, ends, first: boardOf(weekOf(from), calling), before: between(false, calling).before },
      );
    }
  }

  /** The same for what a server from before there were seasons has taken in, beside this one or in its place. It takes a day
   * more, for the runs that waited for the judge then. */
  arrangeTerms(now: number): void {
    const since = Math.min(this.last, now) - DAY;
    for (const term of this.terms()) if (term.begins <= now && since < term.ends) this.arrange(term, since);
  }

  /** For whoever looks after it: how many are known, whether they are shown, and when the open world spoke last. */
  heard(now: number): { known: number; shown: boolean; heard: string } | null {
    const said = this.one<{ heard: number }>('SELECT heard FROM calendar');
    return said ? { known: this.terms().length, shown: !!this.calendar(now), heard: new Date(said.heard).toISOString() } : null;
  }

  /** What a page is told of them, or nothing where there are none. */
  calendar(now: number): Calendar | undefined {
    const known = this.one<{ heard: number; open: number }>('SELECT heard, open FROM calendar'), terms = this.terms();
    if (!known?.open || terms.length === 0) return;
    return { now, terms, ...(now - known.heard > UNHEARD_AFTER && { unheard: known.heard }) };
  }

  // --- Boards --------------------------------------------------------------------

  private count(span: string): number {
    return this.one<{ total: number }>('SELECT count(*) AS total FROM bests WHERE span = :span', { span })?.total ?? 0;
  }

  private rowOf(player: string, span: string): Row | undefined {
    return this.one<Row>(`SELECT ${LINE} FROM bests WHERE player = :player AND span = :span`, { player, span });
  }

  /** Place 0 means that he is not on it. */
  private placeOf(player: string, span: string): Place {
    const total = this.count(span);
    const row = this.rowOf(player, span);
    if (!row) return { place: 0, total };
    const { wave, points, time, at } = row;
    const ahead = this.one<{ ahead: number }>(`SELECT count(*) AS ahead FROM bests WHERE span = :span AND (${AHEAD})`, { span, wave, points, time, at, player });
    return { place: (ahead?.ahead ?? 0) + 1, total };
  }

  standing(player: string, now: number, day: string | null = null, self: Self | null = null): Standing {
    const { calling, sworn } = known(self);
    const places = (of: Calling | null) => {
      const placed = (span: string) => this.placeOf(player, boardOf(span, of));
      return { all: placed('all'), week: placed(weekOf(now)), ...(day && { day: placed(OF_DAY + day) }) };
    };
    const among = places(null), vowed = OF_VOWS + sworn, board = sworn ? boardOf(vowed, calling) : day ? OF_DAY + day : 'all', { place, total } = this.placeOf(player, board);
    const [next] = place > 1 ? this.top(board, 1, place - 1) : [];
    return {
      state: 'placed',
      ...among,
      ahead: next ? { name: next.name, wave: next.wave, points: next.points } : null,
      // The server of the release before may have entered it, which knows only the board of everybody.
      ...(sworn ? { sworn: { rules: sworn, ...this.placeOf(player, vowed), ...(calling && place > 0 && { own: { calling, place, total } }) } } : calling && { own: { calling, ...places(calling) } }),
    };
  }

  /** A page of it, from a place on or around the player. */
  board(span: Span, player: string | null, now: number, from: number | 'me' = 1, calling: Calling | null = null): Board {
    if (isOfTerms(span)) return this.boardOfTerm(span, player, now, from, calling);
    if (isOfVows(span)) return { span, calling, week: null, day: null, ...this.shown(now), earlier: null, later: null, ...this.page(boardOf(OF_VOWS + span.slice(-1), calling), player, from) };
    const trials = isOfTrials(span);
    /** The board of this kind that is still open. */
    const latest = span === 'all' ? null : trials ? OF_DAY + dayOf(now) : weekOf(now);
    const bare = span === 'week' || span === 'day' || latest === null ? (latest ?? 'all') : span;
    const key = boardOf(bare, calling);
    const { after, before } = between(trials, calling);
    const next = (which: 'max' | 'min', from: string, to: string) =>
      this.one<{ next: string | null }>(`SELECT ${which}(span) AS next FROM bests WHERE span > :from AND span < :to`, { from, to })?.next?.slice(key.length - bare.length) ?? null;
    return {
      span,
      calling,
      week: latest && !trials ? bare : null,
      day: trials ? bare.slice(OF_DAY.length) : null,
      ...this.shown(now),
      earlier: latest && next('max', after, key),
      later: latest && (next('min', key, before) ?? (bare < latest ? latest : null)),
      ...this.page(key, player, from),
    };
  }

  /** The board of a season. One that has not begun is empty, and so is that of the season while there has never been one. */
  private boardOfTerm(span: Span, player: string | null, now: number, from: number | 'me', calling: Calling | null): Board {
    const begun = this.terms().filter(({ begins }) => begins <= now), at = span === 'term' ? begun.length - 1 : begun.findIndex(({ number }) => OF_TERM + number === span);
    const named = (term?: Term) => (term ? `${OF_TERM}${term.number}` : null), term = begun[at];
    return {
      span,
      calling,
      week: null,
      day: null,
      term: term?.number ?? null,
      ...this.shown(now),
      earlier: term ? named(begun[at - 1]) : null,
      later: term ? named(begun[at + 1]) : null,
      ...(term ? this.page(boardOf(OF_TERM + term.number, calling), player, from) : { total: 0, rows: [], you: null }),
    };
  }

  /** What a page is told with every board: when the seasons are, where there are any, and which boards there are. */
  private shown(now: number): Pick<Board, 'calendar' | 'callings' | 'vows'> {
    const calendar = this.calendar(now);
    return { callings: [...CALLINGS], vows: [...VOWS], ...(calendar && { calendar }) };
  }

  private page(key: string, player: string | null, from: number | 'me'): Pick<Board, 'total' | 'rows' | 'you'> {
    const total = this.count(key);
    const show = ({ name, wave, points, kills, time, at, proven, details, player: owner }: Row, place: number): BoardRow => ({
      place,
      name,
      wave,
      points,
      kills,
      time,
      at,
      details: details !== null && proven === points ? (JSON.parse(details) as RunDetails) : null,
      you: owner === player,
    });
    const own = player === null ? undefined : this.rowOf(player, key);
    const you = own ? show(own, this.placeOf(own.player, key).place) : null;
    const first = from === 'me' ? Math.max(1, (you?.place ?? 1) - PAGE / 2) : from;
    return { total, rows: this.top(key, PAGE, first).map((row, i) => show(row, first + i)), you };
  }

  top(span: string, most: number, from = 1): Row[] {
    return this.all<Row>(`SELECT ${LINE} FROM bests WHERE span = :span ORDER BY ${IN_ORDER} LIMIT :most OFFSET :skip`, { span, most, skip: from - 1 });
  }

  // --- Players -----------------------------------------------------------------------

  /** The player a key stands for. After a restore he may still be waiting there under the name an export gave him. */
  playerOf(key: string): string {
    const own = disguise(key);
    const player = this.one<{ player: string }>('SELECT player FROM links WHERE key = :own', { own })?.player ?? own;
    for (const { salt } of this.all<{ salt: string }>('SELECT salt FROM salts')) {
      const owner = LOST + ownerOf(salt, player);
      if (this.one('SELECT 1 FROM bests WHERE player = :owner LIMIT 1', { owner })) this.together(() => this.merge(owner, player));
    }
    return player;
  }

  nameOf(player: string): string | null {
    return this.one<{ name: string }>('SELECT name FROM bests WHERE player = :player LIMIT 1', { player })?.name ?? null;
  }

  rename(player: string, name: string): number {
    this.run('UPDATE trials SET name = :name WHERE player = :player', { name, player });
    return this.run('UPDATE bests SET name = :name WHERE player = :player', { name, player });
  }

  /** Everything of one player becomes the other's. The better run of each board stays. */
  private merge(from: string, to: string): void {
    const name = this.nameOf(to) ?? this.nameOf(from);
    for (const row of this.all<Row>(`SELECT ${LINE} FROM bests WHERE player = :from`, { from })) this.enter({ ...row, player: to });
    this.run('DELETE FROM bests WHERE player = :from', { from });
    for (const table of ['runs', 'trials', 'links', 'proofs']) this.run(`UPDATE ${table} SET player = :to WHERE player = :from`, { from, to });
    if (name) this.rename(to, name);
  }

  /** A code with which another device can play for this player, or null if he has no line that it could play for. */
  pass(player: string, now: number): Pass | null {
    if (!this.nameOf(player)) return null;
    const code = Array.from({ length: CODE.length }, () => CODE.letters[randomInt(CODE.letters.length)]).join('');
    this.together(() => {
      this.run('DELETE FROM passes WHERE until <= :now OR player = :player', { now, player });
      this.run('INSERT INTO passes (code, player, until) VALUES (:code, :player, :until)', { code: disguise(code), player, until: now + PASS_LASTS });
    });
    return { code, lasts: PASS_LASTS / 1000 };
  }

  /** From now on this key stands for whoever got the code. Returns his name, or null if the code is no good. */
  link(key: string, code: string, now: number): string | null {
    const from = this.playerOf(key);
    return this.together(() => {
      const pass = this.one<{ player: string }>('SELECT player FROM passes WHERE code = :code AND until > :now', { code: disguise(code), now });
      if (!pass) return null;
      this.run('DELETE FROM passes WHERE code = :code', { code: disguise(code) });
      const { player } = pass;
      if (from !== player) {
        this.merge(from, player);
        const own = disguise(key);
        // His own first key needs no link to himself.
        if (own === player) this.run('DELETE FROM links WHERE key = :own', { own });
        else this.run('INSERT INTO links (key, player) VALUES (:own, :player) ON CONFLICT (key) DO UPDATE SET player = excluded.player', { own, player });
        if (from !== own) this.run('INSERT INTO links (key, player) VALUES (:from, :player) ON CONFLICT (key) DO UPDATE SET player = excluded.player', { from, player });
      }
      return this.nameOf(player);
    });
  }

  /** Takes him off every board, with all that belongs to him. */
  remove(player: string): number {
    return this.together(() => {
      for (const table of ['runs', 'trials', 'links', 'passes', 'proofs']) this.run(`DELETE FROM ${table} WHERE player = :player`, { player });
      return this.run('DELETE FROM bests WHERE player = :player', { player });
    });
  }

  // --- For whoever looks after it --------------------------------------------------

  doubts(): Doubt[] {
    return this.all<Doubt>('SELECT id, name, wave, points, kills, time, at, rules, doubt FROM trials WHERE doubt IS NOT NULL ORDER BY at DESC');
  }

  tapeOf(id: string): Uint8Array | undefined {
    return this.one<{ tape: Uint8Array }>('SELECT tape FROM trials WHERE id = :id', { id })?.tape;
  }

  /** A consistent copy, even while the server writes. */
  backup(file: string): void {
    this.run('VACUUM INTO :file', { file });
  }

  /** One copy a day, the last few of them. Returns the file if there is a new one. */
  keepCopy(folder: string, now: number): string | null {
    mkdirSync(folder, { recursive: true });
    const file = join(folder, `board-${new Date(now).toISOString().slice(0, 10)}.sqlite`);
    if (existsSync(file)) return null;
    this.backup(file);
    for (const old of readdirSync(folder).filter((name) => /^board-[\d-]+\.sqlite$/.test(name)).sort().slice(0, -COPIES_KEPT)) rmSync(join(folder, old));
    return file;
  }

  /** What the boards show anyway, some lines at a time, with something in place of the player that only he can recognise. */
  *export(): Generator<ExportLine[]> {
    const salt = randomBytes(16).toString('hex');
    let last = { player: '', span: '' };
    for (;;) {
      const rows = this.all<Row>(`SELECT ${LINE} FROM bests WHERE (player, span) > (:player, :span) ORDER BY player, span LIMIT :most`, { ...last, most: LINES_AT_ONCE });
      if (rows.length === 0) return;
      const { player, span } = rows[rows.length - 1];
      last = { player, span };
      yield rows.map(({ player: whose, details, ...row }) => ({
        // Whoever has not come back since the last restore keeps the name he has.
        owner: whose.startsWith(LOST) ? whose.slice(LOST.length) : ownerOf(salt, whose),
        ...row,
        details: details === null ? null : (JSON.parse(details) as RunDetails),
      }));
    }
  }

  /** Adds an export to what is there. Everyone gets his lines back the next time he shows up. */
  restoreExport(lines: readonly ExportLine[]): number {
    this.together(() => {
      for (const { owner, details, ...row } of lines) {
        this.run('INSERT OR IGNORE INTO salts (salt) VALUES (:salt)', { salt: owner.split(':')[0] });
        this.enter({ ...row, player: LOST + owner, details: details && JSON.stringify(details) });
      }
    });
    this.complete();
    return lines.length;
  }

  /** What was added may be from a server that had fewer boards. */
  private complete(): void {
    this.fill();
    for (const term of this.terms()) this.arrange(term);
  }

  /** Adds a copy of the database to what is there. */
  restoreCopy(file: string): number {
    const copy = new DatabaseSync(file, { readOnly: true });
    try {
      const rows = copy.prepare('SELECT * FROM bests').all() as unknown as Row[];
      const has = (table: string) => !!copy.prepare('SELECT 1 FROM sqlite_master WHERE name = :table').get({ table });
      const links = has('links') ? (copy.prepare('SELECT key, player FROM links').all() as { key: string; player: string }[]) : [];
      const terms = has('terms') ? copy.prepare('SELECT number, begins, ends, name FROM terms').all() : [];
      this.together(() => {
        for (const row of rows) this.enter(row);
        for (const { key, player } of links) this.run('INSERT OR IGNORE INTO links (key, player) VALUES (:key, :player)', { key, player });
        for (const term of terms) this.run('INSERT OR IGNORE INTO terms (number, begins, ends, name) VALUES (:number, :begins, :ends, :name)', { ...term });
      });
      this.complete();
      return rows.length;
    } finally {
      copy.close();
    }
  }
}
