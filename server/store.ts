/** Keeps the best run of every player, for all time and for this week, in one SQLite file. */
import { createHash, randomUUID } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import type { Board, BoardRow, Place, RunResult, Span, Standing } from './protocol.ts';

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
`;
const IN_ORDER = 'wave DESC, points DESC, time, at, player';
/** Rows that stand before the given one. */
const AHEAD = '(wave, points) > (:wave, :points) OR (wave = :wave AND points = :points AND (time, at, player) < (:time, :at, :player))';

const TICKET_LASTS = 24 * 3600_000;
/** The last ones fall off the board beyond this many, so that nobody can fill the disk. */
const MOST_PLAYERS = 100_000;

interface Row extends RunResult {
  player: string;
  name: string;
  at: number;
}

/** The Monday on which the week began, UTC. It names the board of that week. */
export function weekOf(now: number): string {
  const day = new Date(now);
  day.setUTCDate(day.getUTCDate() - ((day.getUTCDay() + 6) % 7));
  return day.toISOString().slice(0, 10);
}

/** The key itself never reaches the disk: whoever reads the file cannot play in someone's name. */
export const disguise = (key: string) => createHash('sha256').update(key).digest('hex');

export type Claim = { state: 'open' | 'counted'; started: number } | { state: 'unknown' };

export class Store {
  private readonly db: DatabaseSync;

  /** `:memory:` keeps nothing. */
  constructor(file: string) {
    if (file !== ':memory:') mkdirSync(dirname(file), { recursive: true });
    this.db = new DatabaseSync(file);
    // During a rollout two servers share the file for a moment.
    this.db.exec('PRAGMA busy_timeout = 3000');
    this.db.exec(SCHEMA);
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

  /** A ticket for the run that begins now. */
  begin(now: number): string {
    const id = randomUUID();
    this.together(() => {
      this.run('DELETE FROM runs WHERE started < :oldest', { oldest: now - TICKET_LASTS });
      this.run('INSERT INTO runs (id, started) VALUES (:id, :now)', { id, now });
    });
    return id;
  }

  /** What a ticket is worth to this player. One already counted for him is no error: his browser may not have heard the answer. */
  claim(id: string, player: string, now: number): Claim {
    const run = this.one<{ started: number; player: string | null }>('SELECT started, player FROM runs WHERE id = :id AND started >= :oldest', { id, oldest: now - TICKET_LASTS });
    if (!run || (run.player !== null && run.player !== player)) return { state: 'unknown' };
    return { state: run.player === null ? 'open' : 'counted', started: run.started };
  }

  /** Counts a run, on each board only if it is the player's best there. */
  record(id: string, player: string, name: string, result: RunResult, now: number): Standing {
    return this.together(() => {
      const week = weekOf(now);
      // Of two requests with one ticket only the first gets here with it unused.
      const fresh = this.run('UPDATE runs SET player = :player WHERE id = :id AND player IS NULL', { player, id }) > 0;
      this.run("DELETE FROM bests WHERE span <> 'all' AND span < :week", { week });
      if (fresh) for (const span of ['all', week]) this.enter({ ...result, player, name, at: now }, span);
      this.run('UPDATE bests SET name = :name WHERE player = :player', { name, player });
      this.trim();
      return { all: this.placeOf(player, 'all'), week: this.placeOf(player, week) };
    });
  }

  private enter({ player, name, wave, points, kills, time, at }: Row, span: string): void {
    this.run(
      `INSERT INTO bests (player, span, name, wave, points, kills, time, at)
         VALUES (:player, :span, :name, :wave, :points, :kills, :time, :at)
         ON CONFLICT (player, span) DO UPDATE
         SET wave = excluded.wave, points = excluded.points, kills = excluded.kills, time = excluded.time, at = excluded.at
         WHERE (excluded.wave, excluded.points, -excluded.time) > (wave, points, -time)`,
      { player, span, name, wave, points, kills, time, at },
    );
  }

  private trim(): void {
    const surplus = this.count('all') - MOST_PLAYERS;
    if (surplus <= 0) return;
    this.run('DELETE FROM bests WHERE player IN (SELECT player FROM bests WHERE span = \'all\' ORDER BY wave, points, time DESC, at DESC LIMIT :surplus)', { surplus });
  }

  // --- Boards --------------------------------------------------------------------

  private count(span: string): number {
    return this.one<{ total: number }>('SELECT count(*) AS total FROM bests WHERE span = :span', { span })?.total ?? 0;
  }

  private rowOf(player: string, span: string): Row | undefined {
    return this.one<Row>('SELECT player, name, wave, points, kills, time, at FROM bests WHERE player = :player AND span = :span', { player, span });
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

  board(span: Span, player: string | null, most: number, now: number): Board {
    const key = span === 'all' ? 'all' : weekOf(now);
    const show = ({ name, wave, points, time, player: owner }: Row, place: number): BoardRow => ({ place, name, wave, points, time, you: owner === player });
    const rows = this.top(key, most).map((row, i) => show(row, i + 1));
    const own = player === null ? undefined : this.rowOf(player, key);
    return { span, total: this.count(key), rows, you: own ? show(own, this.placeOf(own.player, key).place) : null };
  }

  top(span: string, most: number): Row[] {
    return this.all<Row>(`SELECT player, name, wave, points, kills, time, at FROM bests WHERE span = :span ORDER BY ${IN_ORDER} LIMIT :most`, { span, most });
  }

  // --- For whoever looks after it --------------------------------------------------

  rename(player: string, name: string): number {
    return this.run('UPDATE bests SET name = :name WHERE player = :player', { name, player });
  }

  remove(player: string): number {
    return this.run('DELETE FROM bests WHERE player = :player', { player });
  }

  /** A consistent copy, even while the server writes. */
  backup(file: string): void {
    this.run('VACUUM INTO :file', { file });
  }
}
