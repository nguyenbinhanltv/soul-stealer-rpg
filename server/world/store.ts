import type { Pet } from '../../src/world/animals';
import { solveLesson, validLesson } from '../../src/world/teaching';
import { closeMatch } from './lanternWars';
import { canLead, lead } from './guilds';
import { battleReceipt } from '../../src/world/versus';
import { Boards, boardsSchema, boardsVersion, cleared, look } from './boards';
import { credited, payments, tasksOf, tasksSchema, tasksVersion } from './tasks';
import { Books, Reader, booksSchema, type Keep } from './books';
import { askErase, clearJournals, erase, eraseSchema, forgetRest, keepHero, nextErasure } from './erase';
import { hallSchema, transact, type HallRequest } from './hall';
import { nearest, shadowOf } from './shadow';
import { boardOf, evenSchema, evenVersion, judge, leave, rankSchema, seenIn, standingOf, tidyRanks } from './ranked';
import { switchesOf, type Switches } from './switches';
import { calendarOf, climb, seasonsOf, termsSchema, termsVersion, wear } from './terms';
import { leftToday } from './rewards';
import {
  checkReceipt,
  farthest,
  keepAccount,
  paidBefore,
  payRun,
  worthOf,
  prove,
  runCommand,
  tidyTowers,
  towerSchema,
  towerView,
  type Written,
} from './tower';
import type { Receipt as Run } from '../receipt';
import { hunted } from '../../src/world/hunts';
import type { Look } from '../../src/world/boards';
import { extras, type Extra } from '../../src/world/tasks';
import { passage } from '../../src/world/runs';
import { huntCredit, journal, ordinary, recordHunt } from '../../src/world/expedition';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import pg from 'pg';
import {
  accountSchema,
  align,
  closeAccount,
  movedFrom,
  enlist,
  holder,
  inTurn,
  keepCodes,
  lostBy,
  overSessions,
  ownSchema,
  recoverAccount,
  renewCodes,
  signUp,
  session,
  sessionColumns,
  digest,
  identityOwner,
  endDevice,
  finishLogin,
  summary,
  tidyAccounts,
  voidCodes,
  type Login,
  type Holder,
  type Identity,
  type Device,
} from './accounts';
import { applyShown, artLoot, wantsShown } from '../../src/world/arts';
import { meritLoot } from '../../src/world/merits';
import { syncBench } from '../../src/world/workshop';
import { echoLoot } from '../../src/world/heritage';
import { storyLoot } from '../../src/world/story';
import type { Road } from '../../src/world/road';
import type { BodyId } from '../../src/world/bodies';
import { opened, type Calling } from '../../src/world/callings';
import { applyField, enabled, wantsField, unlock, type Feature } from '../../src/world/journey';
import {
  canGuide,
  flag,
  freshHero,
  grant,
  guideWeek,
  requireRule,
  rewardGuide,
  type Area,
  type Hero,
} from '../../src/world/build';
import { origin, type Point } from '../../src/world/shore';
import { FORMER, VERSION } from '../../src/world/protocol';
import { ladderOf, ladders, type BoardId, type Ladder, type Standings } from '../../src/world/ranks';
import { brings, detailOf, joined, readSaid, say, wordsOf, type Detail, type Saying, type Word } from '../../src/world/say';
import type { Slot } from '../../src/slots';
import type { GateState, Settlement, ZoneState } from '../../src/world/zone';

export type LocationState = Point & {
  area: Area;
  hp: number;
  owner: number;
  readyAt: number;
  until?: Partial<Record<'dash' | 'cast' | 'cool' | 'combat', number>>;
  /** The same for the skills beside the first one, which has `cast`. */
  rests?: Partial<Record<Slot, number>>;
  auto?: boolean;
  /** The robe of bones has saved him and he has not been in full health since. */
  kept?: true;
};
/** The optional third value travels on a ferry ticket and into the arena, the fourth into the arena only: the souls that are
 * carried and until when a blessing holds. They are never part of a saved location. */
export type Positions = [string, LocationState, { pet: Pet; ticks: number }?, { souls: number; blessing: number }?][];
export type Checkpoint = { t: number; state: ZoneState };
export type Crossing = { ticket: string; from: Area; to: Area; expires: number; seats: Positions };
export const initial = (): LocationState => ({ ...origin, hp: 120, area: 'shore', owner: 1, readyAt: 0 });
/** `leaving` is when this fighter will be erased, for one who asked for it. */
export type Account = Device & {
  id: string;
  hero: Hero;
  place: LocationState;
  receipt: string;
  /** The same as data. Missing where an older release has written it. */
  said?: Saying[] | null;
  leaving?: number;
  /** Came with an account alone, without an invitation, so no region lets them in. */
  arenaOnly?: true | null;
  /** This visit has lengthened the session, so the cookie has to last longer too. */
  renewed?: boolean;
};
type Mutation = {
  id: string;
  source: string;
  command: string;
  version: number | null;
  when?: (h: Hero) => boolean;
  /** A mere sentence leaves a receipt without data, like one of an older release. Nothing in the game does that. */
  apply: (h: Hero) => Word;
  /** What the receipt keeps beside what was said. */
  also?: Partial<Detail>;
};
/** `said` is missing for an order that an older release has carried out. */
export type Receipt = { id: string; hero: Hero; message: string; said?: Saying[] };
const over = 'gate.deviceOver';
function prize(h: Hero, ash: number) {
  h.ash += ash;
  return brings(say('receipts.arena', { ash }), { ash });
}
/** An older release writes a receipt without data, and its sentence stands for it then. */
const arenaOnly = '(SELECT true FROM world_arena_guest g WHERE g.fighter=c.id) AS "arenaOnly"';
const lastSaid = `(SELECT CASE WHEN r.message=c.receipt THEN r.detail->'said' END FROM world_receipt r
 WHERE r.character_id=c.id ORDER BY r.revision DESC LIMIT 1) AS said`;
/** What the audit compares with the last receipt that holds the whole bench, and with the last one that holds the robes,
 * the jades and the souls. */
function holdings(h: Hero) {
  const { bench: b, relics: r } = h.journey ?? {};
  return b || r
    ? JSON.stringify([b && [b.items, b.waiting, b.supply, b.spent], r && [r.won, r.taken, r.own]])
    : undefined;
}
export { digest } from './accounts';
/** How long a guest may stay away. The game is planned for a year, and a guest has nothing but this session. */
export const guestDays = 180;
/** Every change to the tables adds to what is there: 1 the first tables, 2 the repeated try, 3 the first opening of a
 * feature to everybody, 4 the wait before a fighter is erased, 5 the daily look at the books, 6 accounts of their own, 7
 * what an account has of the Tower, 8 what a receipt says beside its sentence, 9 the places in the arena. A database shows
 * the highest number it has seen, also after a return to an earlier release. */
export const schemaVersion = 9;
/** This one waits until accounts are open. Before it there has to be a backup outside the server, which only the owner can
 * set up (docs/mmorpg/operations.md), and a release must not take the step by itself. The later ones do not wait for it. */
export const towerVersion = 7;
const schema = `
CREATE TABLE IF NOT EXISTS world_character(
 id uuid PRIMARY KEY, session_key text UNIQUE NOT NULL, hero jsonb NOT NULL, place jsonb NOT NULL,
 receipt text NOT NULL DEFAULT '', created timestamptz DEFAULT now(),
 CHECK ((hero->>'ash')::int >= 0 AND (hero->>'xp')::int >= 0)
);
ALTER TABLE world_character ADD COLUMN IF NOT EXISTS session_until timestamptz NOT NULL DEFAULT (now()+interval '30 days'),
 ADD COLUMN IF NOT EXISTS recovery_key text, ADD COLUMN IF NOT EXISTS recovery_until timestamptz;
CREATE UNIQUE INDEX IF NOT EXISTS world_recovery ON world_character(recovery_key) WHERE recovery_key IS NOT NULL;
ALTER TABLE world_character ADD COLUMN IF NOT EXISTS attempt_key text,
 ADD COLUMN IF NOT EXISTS attempt_until timestamptz;
CREATE INDEX IF NOT EXISTS world_attempt ON world_character(attempt_key) WHERE attempt_key IS NOT NULL;
CREATE TABLE IF NOT EXISTS world_receipt(
 character_id uuid NOT NULL REFERENCES world_character(id), source text NOT NULL, command text NOT NULL,
 message text NOT NULL, revision bigint NOT NULL, xp int NOT NULL, ash int NOT NULL, at timestamptz DEFAULT now(),
 PRIMARY KEY(character_id,source)
);
ALTER TABLE world_receipt ADD COLUMN IF NOT EXISTS inventory jsonb;
-- Empty in every row from before it, and in those of an older release. They have only the sentence, for ever.
ALTER TABLE world_receipt ADD COLUMN IF NOT EXISTS detail jsonb;
CREATE INDEX IF NOT EXISTS world_history ON world_receipt(character_id,revision DESC);
CREATE TABLE IF NOT EXISTS world_gate(
 slot int PRIMARY KEY, tick bigint NOT NULL, at timestamptz NOT NULL, state jsonb NOT NULL
);
CREATE TABLE IF NOT EXISTS world_region(
 area text PRIMARY KEY, tick bigint NOT NULL, at timestamptz NOT NULL, state jsonb NOT NULL
);
CREATE TABLE IF NOT EXISTS world_crossing(
 ticket uuid PRIMARY KEY, origin text NOT NULL, destination text NOT NULL, seats jsonb NOT NULL,
 expires timestamptz NOT NULL, status text NOT NULL CHECK (status IN ('held','committed','cancelled')),
 CHECK(origin <> destination)
);
UPDATE world_crossing SET status='cancelled' WHERE status='held';
`;

/** Only the connection holding this lock may advance these regions. Losing it stops all writes. */
export class WorldStore implements Readonly<Switches> {
  // What is open, as switches.ts says it.
  readonly flags: Feature[];
  readonly accounts: boolean;
  readonly tower: boolean;
  readonly season: boolean;
  readonly ranks: boolean;
  /** An account alone is enough for the arena, for those that the preview takes in. */
  readonly evens: boolean;
  /** A ladder of its own for that. */
  readonly fairs: boolean;
  /** Whether the tables for it are there: since accounts were open for the first time, whatever is switched off later. */
  private towers = false;
  private readonly preview: Set<string>;
  private prepare(id: string, hero: Hero, inherited: number = 0) {
    unlock(hero, !this.preview.size || this.preview.has(id) ? this.flags : [], inherited);
    return hero;
  }
  private readonly db: pg.Client;
  private tail: Promise<unknown> = Promise.resolve();
  private readonly reader: Reader;
  readonly books: Books;
  private readonly ladders: Boards;
  /** Whether a linked player can sign in. As long as not, none of them is erased. */
  signIn = true;
  /** The appointments of the guilds as of the last look into their book, which is seconds old at most. */
  wars: import('../../src/world/versus').Banner[] = [];
  private cleared = 0;
  /** Its steps are queued one after the other, so the last of `tail` can still be followed by another one. */
  private clearing?: Promise<void>;
  private closing = false;
  pending = 0;
  oldest = 0;
  readonly latencies: number[] = [];
  committed = 0;
  private readonly queued: number[] = [];
  constructor(url: string, stop: (err: Error) => void, modes = '', preview = '') {
    ({ accounts: this.accounts, tower: this.tower, season: this.season, ranks: this.ranks, evens: this.evens, fairs: this.fairs, flags: this.flags } = switchesOf(modes));
    this.preview = new Set(
      preview
        .split(',')
        .map((id) => id.trim())
        .filter(Boolean),
    );
    this.db = new pg.Client({ connectionString: url, connectionTimeoutMillis: 5000, statement_timeout: 5000 });
    this.db.on('error', stop);
    this.reader = new Reader(url);
    this.books = new Books(this.reader.read);
    this.ladders = new Boards(this.reader.read);
  }
  async open() {
    await this.db.connect();
    // While PostgreSQL has counted some of our tables and not others, it expects a hundred thousand rows where twelve
    // come and compiles the query for them. That takes a hundred times as long as to run it, and everybody waits.
    await this.db.query('SET jit=off');
    const lock = await this.db.query('SELECT pg_try_advisory_lock(812091, 1) AS acquired');
    if (!lock.rows[0].acquired) {
      await this.db.end();
      throw Error('World already has an owner');
    }
    await this.db.query(schema);
    await this.db.query(accountSchema);
    await this.db.query(eraseSchema);
    await this.db.query(hallSchema);
    await this.db.query(booksSchema);
    // Also with the feature off: whoever is erased has to be gone from here as well.
    await this.db.query(ownSchema);
    await this.db.query(rankSchema);
    await this.db.query(boardsSchema);
    const {
      rows: [{ kept }],
    } = await this.db.query<{ kept: boolean }>("SELECT to_regclass('world_tower') IS NOT NULL AS kept");
    this.towers = this.accounts || kept;
    // Some of these indexes are on the journal, which may be long the first time.
    await this.db.query('SET statement_timeout=0');
    if (this.towers) await this.db.query(towerSchema);
    await this.db.query(tasksSchema);
    await this.db.query(termsSchema);
    await this.db.query(evenSchema);
    await this.db.query('SET statement_timeout=5000');
    await align(this.db);
    // Snapshot the whole cohort before opening the listener, including dormant heroes. Whoever came after the realm had
    // opened to everybody starts at its beginning, also when an older release made them.
    // ON CONFLICT makes toggling the feature or restarting harmless.
    await this.db.query(`CREATE TABLE IF NOT EXISTS world_migration(
      version integer PRIMARY KEY, applied timestamptz NOT NULL DEFAULT now());
      CREATE TABLE IF NOT EXISTS world_realm_start(
        id uuid PRIMARY KEY REFERENCES world_character, xp integer NOT NULL CHECK(xp>=0));
      CREATE TABLE IF NOT EXISTS world_opening(
        feature text PRIMARY KEY, at timestamptz NOT NULL DEFAULT now());
      INSERT INTO world_migration(version) SELECT v FROM generate_series(1,${schemaVersion}) v
        WHERE ${this.towers} OR v<>${towerVersion} UNION VALUES (${boardsVersion}),(${tasksVersion}),(${termsVersion}),(${evenVersion}) ON CONFLICT DO NOTHING`);
    if (this.flags.includes('realm')) {
      await this.db.query(
        `INSERT INTO world_realm_start(id,xp)
        SELECT id, CASE WHEN created > (SELECT at FROM world_opening WHERE feature='realm') THEN 0
          ELSE (hero->>'xp')::int END FROM world_character
        WHERE ($1::uuid[] IS NULL OR id=ANY($1)) AND NOT EXISTS
        (SELECT FROM world_realm_start s WHERE s.id=world_character.id)
        ON CONFLICT DO NOTHING`,
        [this.preview.size ? [...this.preview] : null],
      );
    }
    if (!this.preview.size)
      await this.db.query('INSERT INTO world_opening(feature) SELECT unnest($1::text[]) ON CONFLICT DO NOTHING', [
        this.flags,
      ]);
    const {
      rows: [last],
    } = await this.db.query(
      `SELECT id::int,floor(extract(epoch FROM at)*1000)::float8 AS at,ok,result FROM world_audit
       ORDER BY id DESC LIMIT 1`,
    );
    this.books.resume(last);
    if (this.flags.includes('market')) await this.books.look();
  }
  /** A new fighter starts the road at its beginning, also one who comes while it is switched off for a time. Before it
   * has been open to everybody, one outside the preview keeps what they earn until that day. */
  private async begin(id: string) {
    const here = this.flags.includes('realm') && (!this.preview.size || this.preview.has(id));
    await this.db.query(
      `INSERT INTO world_realm_start(id,xp) SELECT $1,0
       WHERE $2 OR EXISTS (SELECT FROM world_opening WHERE feature='realm') ON CONFLICT DO NOTHING`,
      [id, here],
    );
  }
  async close() {
    this.closing = true;
    this.reader.close();
    await this.clearing;
    await this.books.settled();
    await this.tail;
    await this.db.end();
  }
  private run<T>(job: () => Promise<T>) {
    const start = Date.now();
    this.queued.push(start);
    if (!this.pending++) this.oldest = start;
    const next = this.tail.then(async () => {
      try {
        await this.db.query(inTurn);
        const result = await job();
        await this.db.query('COMMIT');
        this.latencies[this.committed++ % 2048] = Date.now() - start;
        return result;
      } catch (error) {
        await this.db.query('ROLLBACK');
        throw error;
      }
    });
    this.tail = next
      .catch(() => {})
      .finally(() => {
        this.pending--;
        this.queued.shift();
        this.oldest = this.queued[0] ?? 0;
      });
    return next;
  }
  /** The code is spent or the character made, but the reply with the cookie can still be lost on the way. For ten
   * minutes the same try may ask again. It gets a new session, because only a digest of the first one is kept. */
  private async repeat(key: string, token: string) {
    const {
      rows: [account],
    } = await this.db.query<{ id: string; name: string }>(
      `UPDATE world_character SET session_key=$2,session_until=now()+interval '${guestDays} days'
       WHERE attempt_key=$1 AND attempt_until>now() RETURNING id,hero->>'name' AS name`,
      [key, digest(token)],
    );
    return account;
  }
  /** Whether the arena is there for this one, or for somebody who has no fighter yet. */
  arena(id = '') {
    return ['realm', 'arena'].every((f) => this.flags.includes(f as Feature)) && (!this.preview.size || this.preview.has(id));
  }
  /** The same for whoever has nothing but an account. */
  even(id = '') {
    return this.evens && this.arena(id);
  }
  /** The same for the places in it, on one of the two ladders. */
  ranked(id = '', of: Ladder = 'own') {
    return this.plays(of) && this.arena(id);
  }
  private plays(of: Ladder) {
    return of === 'even' ? this.fairs : this.ranks;
  }
  standing(id: string, of: Ladder = 'own') {
    return this.run(() => standingOf(this.db, id, of));
  }
  /** Where somebody stands on each ladder that is open to them. */
  standings(id: string) {
    return this.run(() => this.places(id));
  }
  private async places(id: string) {
    const all: Standings = {};
    for (const of of ladders) if (this.ranked(id, of)) all[of] = await standingOf(this.db, id, of);
    return all;
  }
  /** Whether it has to be known who has played in the same browser: as long as there are places to play for. */
  get watchful() {
    return ladders.some((of) => this.plays(of));
  }
  /** Somebody with an account has come, in the browser that has this number. */
  seen(id: string, browser: string) {
    return this.run(async () => void (await seenIn(this.db, id, digest(browser))));
  }
  /** Somebody has left a match for the place before it began. */
  desert(match: string, id: string, opponent: string, calling: Calling, of: Ladder = 'own') {
    return this.run(async () => {
      await leave(this.db, of, match, id, opponent, calling);
      return this.places(id);
    });
  }
  /** `term`: of which season, for a page that has the seasons to choose from. */
  ranking(board: BoardId, page: number | 'mine', me?: string, term?: number, of: Ladder = 'own') {
    return this.run(async () => {
      const calendar = this.season ? await calendarOf(this.db) : undefined;
      return { ...(await boardOf(this.db, of, board, page, me, calendar && term)), ...(calendar?.terms.length && { calendar }) };
    });
  }
  /** When the seasons are, for the board server and whoever else asks. Everybody may, so it is read once in a while. */
  calendar() {
    if (Date.now() - this.told.at > 5000 || Date.now() < this.told.at)
      this.told = { at: Date.now(), calendar: this.run(() => calendarOf(this.db)) };
    return this.told.calendar;
  }
  private told: { at: number; calendar: ReturnType<typeof calendarOf> } = { at: 0, calendar: Promise.resolve({ now: 0, terms: [] }) };
  /** The same for the page of somebody, with what they have got out of them. */
  seasons(me?: Holder) {
    const bring = [this.tower && ('tower' as const), this.ranks && ('arena' as const), this.fairs && ('even' as const)].filter((mode) => mode !== false);
    return this.run(() => seasonsOf(this.db, bring, me));
  }
  /** Shows one of the honours with the name, or none. Undefined for whoever is not signed in. */
  wear(token: string, mark: string | null) {
    return this.run(async () => {
      const me = await holder(this.db, token);
      if (me) await wear(this.db, me.id, mark);
      return !!me;
    });
  }
  /** A rift is a place in the field, so it is there for everybody or not at all. */
  get rifts() {
    return !this.preview.size && ['realm', 'rift'].every((f) => this.flags.includes(f as Feature));
  }
  get boards() {
    return ['realm', 'boards'].every((f) => this.flags.includes(f as Feature));
  }
  /** One of the boards, for whoever reads it. */
  board(me: Account, of: Look) {
    return this.run(() => look(this.db, me, of));
  }
  /** What of the open world is there to do a task in, for whoever has tasks at all. */
  get extras(): Extra[] {
    return extras.filter((f) => (f === 'rift' ? this.rifts : this.flags.includes(f)));
  }
  /** The tasks of the day of this fighter. `pay`: what is done is booked first, and no more often however often he asks. */
  tasks(id: string, pay = false) {
    return this.run(async () => {
      const now = await tasksOf(this.db, id, this.extras);
      if (!pay) return { ...now, paid: [] };
      const paid = await this.write(payments(now).map((one) => ({ id, version: null, ...one })));
      return { ...(paid.length ? await tasksOf(this.db, id, this.extras) : now), paid };
    });
  }
  /** The gear for somebody's shadow fight: that of the nearest in strength among some linked fighters who are picked by
   * chance. Beyond what every match shows of a fighter nothing leaves here, and the name only if its owner lends it. */
  shade(id: string, hero: Hero) {
    return this.run(async () => {
      const { rows } = await this.db.query<{ id: string; hero: Hero; inherited: number }>(
        `SELECT c.id,c.hero,s.xp AS inherited FROM (
          (SELECT owner,0 AS turn FROM world_identity WHERE owner>=$1 ORDER BY owner LIMIT 24) UNION ALL
          (SELECT owner,1 FROM world_identity WHERE owner<$1 ORDER BY owner LIMIT 24) ORDER BY turn,owner LIMIT 24) i
         JOIN world_character c ON c.id=i.owner LEFT JOIN world_realm_start s ON s.id=c.id WHERE c.erase_at IS NULL`,
        [randomUUID()],
      );
      for (const r of rows) this.prepare(r.id, r.hero, r.inherited ?? 0);
      const found = nearest(id, hero, rows);
      return found && shadowOf(found);
    });
  }
  /** Which version of the protocol somebody will be spoken to in who has no fighter yet. The others: `spokenTo`. */
  get version() {
    return !this.preview.size && ['realm', 'skills'].every((f) => this.flags.includes(f as Feature)) ? VERSION : FORMER;
  }
  /** What somebody new may be. Empty while there is no choice for everybody. */
  get callings(): readonly Calling[] {
    return this.flags.includes('realm') && this.flags.includes('classes') && !this.preview.size ? opened : [];
  }
  create(name: string, attempt = '', calling?: Calling, body?: BodyId) {
    return this.run(async () => {
      const id = randomUUID(),
        token = randomBytes(32).toString('hex'),
        key = attempt ? digest('create/' + attempt + '/' + name) : null;
      if (key && (await this.repeat(key, token))) return token;
      await this.db.query(
        `INSERT INTO world_character(id,session_key,hero,place,attempt_key,attempt_until,session_until)
         VALUES ($1,$2,$3,$4,$5,now()+interval '10 minutes',now()+interval '${guestDays} days')`,
        [id, digest(token), this.prepare(id, freshHero(name, calling, body)), initial(), key],
      );
      await this.begin(id);
      return token;
    });
  }
  lookup(token: string) {
    return this.run(async () => {
      const {
        rows: [a],
      } = await this.db.query<Account & { inherited: number }>(
        `SELECT c.id,c.hero,c.place,c.receipt,${lastSaid},floor(extract(epoch from c.erase_at)*1000)::float8 AS leaving,
         s.xp AS inherited,${arenaOnly},${sessionColumns} FROM ${session}
         JOIN world_character c ON c.id=k.id LEFT JOIN world_realm_start s ON s.id=c.id`,
        [digest(token)],
      );
      // Whoever only plays the Tower never presses Continue, which is what made a session last longer.
      if (a?.device) {
        const { rowCount } = await this.db.query(
          `UPDATE world_device SET seen=now(),expires=CASE WHEN $2 THEN greatest(expires,now()+interval '30 days') ELSE expires END
           WHERE id=$1 AND seen<now()-interval '1 hour'`,
          [a.device, this.accounts],
        );
        a.renewed = this.accounts && !!rowCount;
      }
      if (a) {
        a.session = digest(token);
        this.prepare(a.id, a.hero, a.inherited ?? 0);
      }
      return a;
    });
  }
  /** Those of these sessions that are over. */
  over(sessions: string[]) {
    return this.run(() => overSessions(this.db, sessions));
  }
  /** What somebody has ordered is carried out only while their session lasts. It can have ended since then, and the fighter
   * can be with somebody else by now. The world itself orders without one. */
  private async lasts(id: string, by?: string) {
    if (!by) return true;
    return !!(await this.db.query(`SELECT 1 FROM ${session} WHERE k.id=$2`, [by, id])).rowCount;
  }
  /** Whose session this is, also without a fighter. */
  account(token: string) {
    return this.run(async () => {
      const me = await holder(this.db, token);
      if (!me || me.fighter) return me;
      const { rowCount } = await this.db.query(
        `UPDATE world_account_device SET seen=now(),expires=now()+interval '30 days'
         WHERE id=$1 AND seen<now()-interval '1 hour'`,
        [me.device],
      );
      return { ...me, renewed: !!rowCount };
    });
  }
  /** What the page is told of a session that has just begun. It is read together with the change, because a crowd at the
   * door may refuse a second question, and by then the code is spent. */
  private async arrival(token: string) {
    const {
      rows: [c],
    } = await this.db.query<{ leaving: number | null }>(
      `SELECT floor(extract(epoch from c.erase_at)*1000)::float8 AS leaving FROM ${session} JOIN world_character c ON c.id=k.id`,
      [digest(token)],
    );
    return { leaving: c?.leaving ?? undefined, account: this.accounts ? await holder(this.db, token) : undefined };
  }
  /** Signs in without a fighter, and without a place in the world. `told` as in `login`. */
  signUp(who: Identity, label: string, told = false) {
    return this.run(async () => {
      const data = await signUp(this.db, who, label, told);
      return { ...data, ...(await this.arrival(data.token)) };
    });
  }
  /** A new set of codes, to be shown once. */
  codes(token: string) {
    return this.run(async () => {
      const me = await holder(this.db, token);
      return me && renewCodes(this.db, me);
    });
  }
  /** Somebody has written this set down. */
  saved(token: string, set: string) {
    return this.run(async () => {
      const me = await holder(this.db, token);
      if (me) await keepCodes(this.db, me, set);
      return !!me;
    });
  }
  /** Nobody has written this set down, or somebody else made it. */
  void(token: string) {
    return this.run(async () => {
      const me = await holder(this.db, token);
      if (me) await voidCodes(this.db, me);
      return !!me;
    });
  }
  recover(req: Parameters<typeof recoverAccount>[1]) {
    return this.run(async () => {
      const data = await recoverAccount(this.db, req);
      return data && { ...data, ...(await this.arrival(data.token)) };
    });
  }
  /** What to say to somebody whose account went to somebody else, or back. */
  moved(token: string) {
    return this.run(() => movedFrom(this.db, token));
  }
  /** Makes the fighter of an account that is signed in without one. `alone`: without an invitation, so for the arena alone. */
  enlist(token: string, name: string, calling?: Calling, body?: BodyId, alone = false) {
    return this.run(async () => {
      const id = await enlist(this.db, token, { hero: freshHero(name, calling, body), place: initial() });
      await this.begin(id);
      if (alone) await this.db.query('INSERT INTO world_arena_guest(fighter) VALUES ($1)', [id]);
      return id;
    });
  }
  /** Somebody who came for the arena alone has shown an invitation. From here on they are a fighter like any other. */
  invited(id: string) {
    return this.run(() => this.db.query('DELETE FROM world_arena_guest WHERE fighter=$1', [id]));
  }
  closeAccount(token: string) {
    return this.run(() => closeAccount(this.db, token));
  }
  /** Somebody who had wished their account away, and has no fighter in it, wants to keep it. */
  keepAccount(token: string) {
    return this.run(async () => {
      const me = await holder(this.db, token);
      if (me && !me.fighter) await keepAccount(this.db, me);
      return !!me;
    });
  }
  /** What this account has of the Tower, after `change` if there is one. Undefined for whoever is not signed in. */
  towerOf(token: string, change?: (db: pg.Client, me: Holder) => Promise<Written | void>) {
    return this.run(async () => {
      const me = await holder(this.db, token);
      if (!me) return;
      const done = await change?.(this.db, me);
      return { stale: !!done?.stale, view: await towerView(this.db, me) };
    });
  }
  /** How far somebody has come in the Tower, on whatever device. */
  farthest({ id }: Holder) {
    return this.run(() => farthest(this.db, id));
  }
  /** Books a run that the board has signed, once and for one fighter. An account without one keeps what was proven, and the
   * ash can be had until the receipt is too old. `paid` and `brought` are there only for whoever got it this very time. */
  redeemRun(token: string, signed: Run | null) {
    return this.run(async () => {
      const me = await holder(this.db, token);
      if (!me) return;
      const run = await checkReceipt(this.db, me, signed),
        id = me.fighter;
      let paid: Receipt | undefined, brought: { wave: number; ash: number } | undefined;
      if (id) {
        const before = await paidBefore(this.db, run.run, id),
          left = await leftToday(this.db, id),
          source = 'tower/' + run.run;
        const [row] = await this.write([
          { id, source, command: runCommand(run), version: null, apply: (h) => payRun(h, run, left) },
        ]);
        if (!before) [paid, brought] = [row, { wave: run.wave, ash: worthOf(run, left) }];
      }
      // Tầng Kiếp has boards of its own, and is no record of the usual Tower nor of its season.
      if (!run.sworn) {
        await prove(this.db, me, run);
        await climb(this.db, me.id, run);
      }
      return { stale: false, paid, brought, view: await towerView(this.db, me) };
    });
  }
  owner(who: Identity) {
    return this.run(async () => {
      const a = await identityOwner(this.db, who);
      if (!a) return;
      return { id: a.id, hero: summary(a.hero, a.place) };
    });
  }
  /** What signing in as `who` leads to. With `undo` a recovery code has just taken that away, and they can have it back. */
  opens(who: Identity) {
    return this.run(async () => {
      const lost = await lostBy(this.db, who),
        a = await identityOwner(this.db, lost ?? who);
      return {
        id: a?.id ?? null,
        hero: a && summary(a.hero, a.place),
        undo: lost && { at: lost.at, until: lost.until },
      };
    });
  }
  login(data: Omit<Login, 'create'>, name?: string, calling?: Calling, body?: BodyId) {
    return this.run(async () => {
      const auth = await finishLogin(this.db, {
        ...data,
        create: name ? { hero: freshHero(name, calling, body), place: initial() } : undefined,
      });
      if (auth.created) await this.begin(auth.id);
      return { ...auth, ...(await this.arrival(auth.token)) };
    });
  }
  erase(id: string, dry = false) {
    return this.run(() => askErase(this.db, id, this.guilds(id), dry));
  }
  keep(id: string) {
    return this.run(() => keepHero(this.db, id));
  }
  private guilds(id: string) {
    return this.flags.includes('realm') && this.flags.includes('guild') && (!this.preview.size || this.preview.has(id));
  }
  /** One fighter whose wait is over. A mistake in here must not stop the world, so it is told and tried again a day later. */
  private async clear() {
    let id: string | undefined;
    try {
      const next = (id = await this.run(async () => {
        await tidyAccounts(this.db);
        if (this.towers) await tidyTowers(this.db, this.signIn);
        await tidyRanks(this.db);
        return nextErasure(this.db, this.signIn);
      }));
      if (next) console.log('World erasure', next, await this.run(() => erase(this.db, next, this.guilds(next))));
      if (next) this.ladders.forget(next);
      if (!this.closing && (await this.run(() => clearJournals(this.db)))) this.cleared = 0;
      // Last, so that somebody it fails for does not keep the rest from being done.
      if (!this.closing) await this.run(() => forgetRest(this.db));
    } catch (e) {
      console.error('World erasure failed', id ?? '', e instanceof Error ? e.message : 'database');
    }
  }
  /** Nobody waits for the boards, and what could not be written is written a minute later. */
  private async rank() {
    if (!this.boards || this.closing) return;
    try {
      await this.ladders.tend((job) => {
        if (this.closing) throw Error('Closed');
        return this.run(() => job(this.db));
      });
    } catch (e) {
      if (!this.closing) console.error('World boards failed', e instanceof Error ? e.message : 'database');
    }
  }
  endDevice(token: string, id: string) {
    return this.run(() => endDevice(this.db, token, id));
  }
  journal(token: string, before?: number) {
    return this.run(async () => {
      const {
        rows: [profile],
      } = await this.db.query(
        `SELECT c.id,k.device,CASE WHEN c.recovery_until>now() THEN c.recovery_until END AS expires
         FROM ${session} JOIN world_character c ON c.id=k.id`,
        [digest(token)],
      );
      if (!profile) return;
      const { rows } = await this.db.query(
        `SELECT message,detail->'said' AS said,revision::integer,at,xp,ash FROM world_receipt
         WHERE character_id=$1 AND ($2::bigint IS NULL OR revision<$2) ORDER BY revision DESC LIMIT 26`,
        [profile.id, before ?? null],
      );
      const more = rows.length > 25;
      if (more) rows.pop();
      const devices = profile.device
        ? (
            await this.db.query(
              'SELECT id,label,seen,id=$2 AS current FROM world_device WHERE owner=$1 AND expires>now() ORDER BY seen DESC',
              [profile.id, profile.device],
            )
          ).rows
        : undefined;
      return { expires: profile.expires, rows, more, devices };
    });
  }
  recovery(token: string, issue: boolean) {
    return this.run(async () => {
      const code = issue ? randomBytes(16).toString('hex') : null;
      const {
        rows: [account],
      } = await this.db.query(
        `UPDATE world_character SET recovery_key=$2,attempt_key=NULL,recovery_until=CASE WHEN $2::text IS NULL THEN NULL
         ELSE now()+interval '90 days' END WHERE session_key=$1 AND session_until>now() RETURNING recovery_until AS expires`,
        [digest(token), code ? digest(code) : null],
      );
      if (!account) return;
      return { code: code?.match(/.{4}/g)?.join('-'), expires: account.expires };
    });
  }
  redeem(code: string, attempt = '') {
    return this.run(async () => {
      const token = randomBytes(32).toString('hex'),
        key = attempt ? digest('redeem/' + attempt + '/' + code) : null;
      const {
        rows: [account],
      } = await this.db.query<{ id: string; name: string }>(
        `UPDATE world_character SET session_key=$2,session_until=now()+interval '${guestDays} days',recovery_key=NULL,
         recovery_until=NULL,attempt_key=$3,attempt_until=now()+interval '10 minutes'
         WHERE recovery_key=$1 AND recovery_until>now() RETURNING id,hero->>'name' AS name`,
        [digest(code), digest(token), key],
      );
      const found = account ?? (key ? await this.repeat(key, token) : undefined);
      return found && { ...found, token, leaving: (await this.arrival(token)).leaving };
    });
  }
  session(token: string, logout: boolean) {
    return this.run(async () => {
      const active = logout
        ? await endDevice(this.db, token)
        : (
            await this.db.query(
              `UPDATE world_device d SET seen=now(),expires=now()+interval '30 days' FROM world_character c
         WHERE d.session_hash=$1 AND d.expires>now() AND c.id=d.owner RETURNING d.owner AS id,d.id AS device,c.hero->>'name' AS name`,
              [digest(token)],
            )
          ).rows[0];
      if (active) return active;
      const {
        rows: [account],
      } = await this.db.query(
        `UPDATE world_character SET session_until=CASE WHEN $2 THEN now() ELSE now()+interval '${guestDays} days' END,
         session_key=CASE WHEN $2 THEN $3 ELSE session_key END,attempt_key=CASE WHEN $2 THEN NULL ELSE attempt_key END
         WHERE session_key=$1 AND session_until>now() AND (NOT $2 OR recovery_until>now() OR erase_at IS NOT NULL)
         RETURNING id,hero->>'name' AS name`,
        [digest(token), logout, digest(randomBytes(32).toString('hex'))],
      );
      return account;
    });
  }
  /** Lock all recipients in a stable order, including retries, then publish one complete tick. */
  private async write(
    actions: Mutation[],
    positions: Positions = [],
    t = 0,
    state?: ZoneState,
    gate?: GateState,
  ): Promise<Receipt[]> {
    type Prior = { id: string; inherited: number; hero: Hero; source: string } & (
      | { command: string; message: string; detail: Partial<Detail> | null }
      | { command: null }
    );
    type Told = Pick<Receipt, 'message' | 'said'>;
    const accounts = new Map<string, Hero>(),
      held = new Map<string, string | undefined>();
    const previous = new Map<string, { command: string } & Told>();
    const changes = new Map<string, { id: string; place?: LocationState; hero?: Hero; message?: string }>();
    for (const [id, place] of positions) changes.set(id, { id, place });
    if (actions.length) {
      const { rows } = await this.db.query<Prior>(
        `SELECT c.id,c.hero,q.source,r.command,r.message,r.detail,s.xp AS inherited
         FROM jsonb_to_recordset($1::jsonb) AS q(id uuid,source text)
         JOIN world_character c ON c.id=q.id
         LEFT JOIN world_realm_start s ON s.id=c.id
         LEFT JOIN world_receipt r ON r.character_id=c.id AND r.source=q.source
         ORDER BY c.id,q.source FOR UPDATE OF c`,
        [JSON.stringify(actions.map(({ id, source }) => ({ id, source })))],
      );
      if (rows.length !== actions.length) throw Error('Missing world character');
      for (const r of rows) {
        held.set(r.id, holdings(r.hero));
        accounts.set(r.id, this.prepare(r.id, r.hero, r.inherited ?? 0));
        if (r.command !== null)
          previous.set(r.id + '/' + r.source, {
            command: r.command,
            message: r.message,
            said: readSaid(r.detail?.said),
          });
      }
    }
    const receipts: Receipt[] = [];
    const ledger = [],
      risen = new Map<string, number>();
    for (const { id, source, command, version, apply, when, also } of actions) {
      const hero = accounts.get(id)!;
      if (when && !when(hero)) continue;
      const key = id + '/' + source;
      const prior = previous.get(key);
      if (prior) {
        const { message, said } = prior;
        requireRule(prior.command === command, 'gate.orderUsed');
        receipts.push({ id, hero: structuredClone(hero), message, said });
        continue;
      }
      requireRule(version === null || hero.version === version, 'gate.balanceMoved');
      const issued = hero.journey?.bench?.issued;
      const had = hero.xp;
      const note = apply(hero),
        message = wordsOf(note),
        detail = message && typeof note !== 'string' ? { ...detailOf(note), ...also } : undefined;
      syncBench(hero);
      const { bench, relics } = hero.journey ?? {};
      const holding = holdings(hero),
        moved = held.get(id) !== holding;
      held.set(id, holding);
      const inventory =
        bench && (moved || source.startsWith('cmd/') || source.startsWith('hunt/') || source.startsWith('hall/'))
          ? structuredClone({ ...bench, relics })
          : bench && bench.issued !== issued
            ? { issued: bench.issued, spent: bench.spent }
            : moved && relics
              ? structuredClone({ relics })
              : undefined;
      hero.version++;
      const told: Told = { message, said: detail?.said };
      previous.set(key, { command, ...told });
      changes.set(id, { ...changes.get(id), id, hero, message });
      const { version: revision, xp, ash } = hero;
      if (xp !== had) risen.set(id, xp);
      ledger.push({ id, source, command, message, revision, xp, ash, inventory, detail });
      receipts.push({ id, hero: structuredClone(hero), ...told });
    }
    if (!changes.size && !gate && !state) return receipts;
    await this.db.query(
      `WITH ledger AS (
         INSERT INTO world_receipt(character_id,source,command,message,revision,xp,ash,inventory,detail)
         SELECT * FROM jsonb_to_recordset($1::jsonb) AS r(id uuid,source text,command text,message text,revision bigint,
          xp int,ash int,inventory jsonb,detail jsonb)
       ), region AS (
         INSERT INTO world_region(area,tick,at,state)
         SELECT $3::jsonb->>'area',$4,now(),$3::jsonb WHERE $3 IS NOT NULL
         ON CONFLICT(area) DO UPDATE SET tick=excluded.tick,at=excluded.at,state=excluded.state
       ), checkpoint AS (
         INSERT INTO world_gate(slot,tick,at,state)
         SELECT 1,$4,now(),$5::jsonb WHERE $5 IS NOT NULL
         ON CONFLICT(slot) DO UPDATE SET tick=excluded.tick,at=excluded.at,state=excluded.state
       )
       UPDATE world_character c SET
         hero=coalesce(q.hero,c.hero),receipt=coalesce(q.message,c.receipt),
         place=CASE WHEN c.place->>'area'=q.place->>'area' AND c.place->>'owner'=q.place->>'owner' THEN q.place ELSE c.place END
       FROM jsonb_to_recordset($2::jsonb) AS q(id uuid,place jsonb,hero jsonb,message text) WHERE c.id=q.id`,
      [JSON.stringify(ledger), JSON.stringify([...changes.values()]), state ?? null, t, gate ?? null],
    );
    if (this.boards) for (const [id, xp] of risen) this.ladders.rose(id, xp);
    return receipts;
  }
  hall(req: HallRequest & { by?: string }) {
    return this.run(async () => {
      requireRule(await this.lasts(req.id, req.by), over);
      const r = await transact(this.db, req, this.prepare.bind(this), this.books);
      const rows = await this.write(
        r.changed.map((change) => ({
          id: change.id,
          source: 'hall/' + req.id + '/' + req.key,
          command: req.cmd,
          version: change.version,
          apply: (h) => {
            Object.assign(h, change.hero);
            return change.said;
          },
        })),
      );
      // One that is left from before the feature was switched off holds no places.
      this.wars = (this.flags.includes('pvp') && r.wars) || [];
      return { rows, view: r.view, message: r.message, said: r.said };
    });
  }
  /** Runs beside everything else and saves only its one line. */
  reconcile() {
    return this.books.reconcile(this.keepLook);
  }
  private readonly keepLook: Keep = ({ ok, settled, result, refs }) =>
    this.run(
      async () =>
        (
          await this.db.query(
            `INSERT INTO world_audit(ok,settled,result) VALUES ($1,$2,$3)
             RETURNING id::int,floor(extract(epoch FROM at)*1000)::float8 AS at`,
            [ok, settled, { ...result, refs }],
          )
        ).rows[0],
    );
  /** `fighting` are the players in a match now. */
  async maintain(live: import('./exchange').Presence = {}, fighting?: string[]) {
    if (Date.now() - this.cleared >= 60000) {
      this.cleared = Date.now();
      await (this.clearing = this.clear().then(() => this.rank()));
    }
    if (this.closing) return [];
    this.books.tend(this.flags.includes('market'), this.keepLook);
    const sweep = { cmd: 'sweep', version: 0, key: randomUUID(), id: '', near: [], dock: [], live, fighting };
    return this.hall(sweep).then((r) => r.rows);
  }
  /** `by` is the session that has ordered it, here and below. */
  command(id: string, requestId: string, op: string, version: number, fn: Mutation['apply'], by?: string) {
    return this.run(async () => {
      requireRule(await this.lasts(id, by), over);
      return (await this.write([{ id, source: 'cmd/' + requestId, command: op, version, apply: fn }]))[0];
    });
  }
  /** No deed, so it leaves no receipt and no new version: a command on its way stays valid. It is saved a little later, so
   * also for somebody who has logged out meanwhile, but not for somebody whose fighter was given to somebody else. */
  keepRoad(id: string, road: Road, by?: string) {
    return this.run(() =>
      this.db.query(
        `UPDATE world_character SET hero=jsonb_set(hero,'{journey,road}',$2::jsonb)
         WHERE id=$1 AND hero ? 'journey' AND coalesce((hero#>>'{journey,road,at}')::numeric,0)<$3
          AND NOT EXISTS (SELECT 1 FROM world_account_ended WHERE session_hash=$4)`,
        [id, JSON.stringify(road), road.at, by],
      ),
    );
  }
  /** The first touch of the shrine and the thanks for whoever walked there with them share one transaction. A newcomer
   * touches it once for ever. Two fighters of one person do not help each other. */
  guided(id: string, requestId: string, version: number, said: Word, guide: string, by?: string) {
    const now = Date.now();
    return this.run(async () => {
      requireRule(await this.lasts(id, by), over);
      const { rowCount } = await this.db.query(
        'SELECT 1 FROM world_access a JOIN world_access b ON a.device=b.device WHERE a.owner=$1 AND b.owner=$2 LIMIT 1',
        [id, guide],
      );
      let first = false;
      const actions: Mutation[] = [
        {
          id,
          source: 'cmd/' + requestId,
          command: 'shrine',
          version,
          apply(h) {
            requireRule(!h.quests.includes('shrine'), 'refusals.done');
            flag(h, 'shrine');
            first = true;
            return said;
          },
        },
      ];
      if (!rowCount)
        actions.push({
          id: guide,
          source: 'lead/' + digest(id).slice(0, 16),
          command: 'lead',
          version: null,
          when: (h) => first && canLead(h, now),
          apply: (h) => lead(h, now),
        });
      return this.write(actions);
    });
  }
  /** The first bell and the eligible party members' weekly seals share one transaction.
   * A replay of the bell cannot grant a seal to someone who joined later. */
  ringBell(id: string, requestId: string, version: number, said: Word, guides: string[], by?: string) {
    const week = guideWeek(Date.now());
    return this.run(async () => {
      requireRule(await this.lasts(id, by), over);
      let first = false;
      const actions: Mutation[] = [
        {
          id,
          source: 'cmd/' + requestId,
          command: 'lake',
          version,
          apply(h) {
            requireRule(h.quests.includes('ferry') && !h.quests.includes('lake'), 'gate.bellOnce');
            flag(h, 'lake');
            first = true;
            return said;
          },
        },
      ];
      for (const guide of new Set(guides))
        if (guide !== id)
          actions.push({
            id: guide,
            source: 'guide/' + week,
            command: 'guide',
            version: null,
            when: (h) => first && canGuide(h, week),
            apply: (h) => rewardGuide(h, week),
          });
      return this.write(actions);
    });
  }
  /** Grants, the encounter tombstone and the positions in this tick commit together. */
  settle(s: Settlement, t: number) {
    return this.persist([s], t, []);
  }
  persist(events: Settlement[], t: number, positions: Positions, state?: ZoneState) {
    const actions: Mutation[] = [];
    let gate = state?.area === 'shore' ? state.gate : undefined;
    for (const event of events) {
      gate ??= event.gate;
      const m = event.practice;
      if (m)
        actions.push({
          id: m.id,
          source: 'practice/' + m.attempt,
          command: 'practice',
          version: null,
          when: (h) => validLesson(h, m.lesson),
          apply: (h) => solveLesson(h, m),
        });
      const shown = event.shown;
      if (shown)
        actions.push({
          id: shown.id,
          source: 'practice/' + shown.attempt,
          command: 'practice',
          version: null,
          when: (h) => wantsShown(h, shown),
          apply: (h) => applyShown(h, shown),
        });
      const entry = event.passage;
      if (entry)
        for (const id of entry.won ? entry.earned : entry.ticket.members) {
          const part = entry.won ? 'won' : 'entry';
          actions.push({
            id,
            source:
              'room/' +
              entry.ticket.id +
              '/' +
              entry.ticket.step +
              '/' +
              part +
              (entry.won
                ? ''
                : '/' + createHash('sha256').update(entry.ticket.members.join('/')).digest('hex').slice(0, 16)),
            command: part,
            version: null,
            apply: (h) => passage(h, id, entry),
          });
        }
      const { trail } = event;
      if (trail)
        for (const id of trail.earned ?? trail.members) {
          const part = trail.stage === undefined ? 'entry' : 'won';
          actions.push({
            id,
            source: 'trail/' + trail.id + '/' + (trail.stage ?? part),
            command: part,
            version: null,
            apply: (h) => hunted(h, trail),
          });
        }
      const e = event.hunt;
      if (e)
        actions.push({
          id: e.id,
          source: 'hunt/' + e.run + '/' + (e.reason ? 'end' : e.seconds),
          command: 'hunt',
          version: null,
          apply: (h) => recordHunt(h, e, Date.now()),
        });
      for (const e of event.field ?? []) {
        actions.push({
          id: e.id,
          source: 'field/' + e.source,
          command: e.kind,
          version: null,
          when: (h) => wantsField(h, e),
          apply: (h) => applyField(h, e),
        });
      }
      for (const [id, r] of Object.entries(event.grants)) {
        const source = 'drop/' + r.source;
        actions.push({
          id,
          source,
          command: r.kind,
          version: null,
          apply: (h) => {
            // A retried encounter uses the same rolls even if the entire transaction was rolled back.
            const rolls = createHash('sha256')
              .update(id + '/' + source)
              .digest();
            let offset = 0;
            // A failed gate never advances or resets win or trial progress.
            if (r.kind === 'late' && r.consolation) return grant(h, r);
            if (r.automatic) return huntCredit(h, r, Date.now(), () => rolls.readUInt32LE((offset++ % 8) * 4) / 4294967296);
            const book = journal(h);
            if (book && r.kind === 'mob' && r.camp !== undefined && ordinary(r.camp) && !book.known.includes(r.camp))
              book.known.push(r.camp);
            const s = h.journey?.friends;
            if (s && enabled(h, 'guild') && h.linked && r.kind === 'mob' && ++s.hunted >= 10) {
              s.hunted = 0;
              s.lamps++;
            }
            if (enabled(h, 'story')) {
              storyLoot(h, r);
              echoLoot(h, r);
            }
            if (enabled(h, 'arts')) artLoot(h, r);
            const paid = grant(h, r, () => rolls.readUInt32LE((offset++ % 8) * 4) / 4294967296);
            return joined(paid, meritLoot(h, r));
          },
        });
      }
    }
    return this.run(async () => {
      for (const e of events)
        if (e.match && (await closeMatch(this.db, e.match))) {
          const b = e.match,
            verdicts = b.ranked && this.plays(ladderOf(b)) ? await judge(this.db, b) : undefined,
            counts = this.flags.includes('daily_tasks') ? await credited(this.db, b) : undefined;
          for (const { id } of [...b.members, ...(b.subs ?? [])]) {
            const verdict = verdicts?.get(id),
              paired = counts?.get(id),
              ash = verdict?.ash;
            actions.push({
              id,
              source: 'battle/' + b.id,
              command: b.war ? 'war' : 'duel',
              version: null,
              apply: (h) => battleReceipt(h, id, b, Date.now(), verdict),
              ...(paired && { also: { paired } }),
            });
            // A line of its own, because the limit of the day goes by where the ash is from.
            if (ash) actions.push({ id, source: 'arena/' + b.id, command: 'ranked', version: null, apply: (h) => prize(h, ash) });
          }
        }
      if (this.boards) for (const { passage } of events) if (passage) await cleared(this.db, passage);
      return this.write(actions, positions, t, state, gate);
    });
  }
  restore(area: Area) {
    return this.run(async (): Promise<Checkpoint | null> => {
      const {
        rows: [r],
      } = await this.db.query(
        `SELECT tick,state,at FROM world_region WHERE area=$1
         AND ($1 <> 'shore' OR NOT EXISTS(SELECT 1 FROM world_gate WHERE slot=1 AND at>world_region.at))`,
        [area],
      );
      if (!r) return null;
      return { state: r.state, t: Number(r.tick) + Math.floor(Math.max(0, Date.now() - r.at.getTime()) * 0.06) };
    });
  }
  saveGate(state: GateState, t: number) {
    const frozen = structuredClone(state);
    return this.run(() => this.write([], [], t, undefined, frozen));
  }
  restoreGate() {
    return this.run(async () => {
      const {
        rows: [row],
      } = await this.db.query('SELECT tick,state,at FROM world_gate WHERE slot=1');
      if (!row) return null;
      const elapsed = Math.floor(Math.max(0, Date.now() - row.at.getTime()) * 0.06);
      return { state: row.state as GateState, t: Number(row.tick) + elapsed };
    });
  }
  save(positions: Positions) {
    if (!positions.length) return Promise.resolve();
    return this.run(() => this.positions(positions));
  }
  private async positions(positions: Positions) {
    if (!positions.length) return;
    await this.db.query(
      `UPDATE world_character c SET place=p.loc FROM jsonb_to_recordset($1::jsonb) AS p(id uuid,loc jsonb)
         WHERE c.id=p.id AND c.place->>'area'=p.loc->>'area' AND (c.place->>'owner')::bigint=(p.loc->>'owner')::bigint`,
      [JSON.stringify(positions.map(([id, loc]) => ({ id, loc })))],
    );
  }
  reserve({ ticket, from, to, expires, seats }: Crossing) {
    return this.run(async () => {
      requireRule(
        expires > Date.now() &&
          seats.length > 0 &&
          seats.length <= 4 &&
          new Set(seats.map(([id]) => id)).size === seats.length,
        'gate.badTrip',
      );
      await this.positions(seats);
      const accounts = await this.passengers(seats);
      requireRule(
        accounts.length === seats.length &&
          seats.every(([id, place]) => {
            const a = accounts.find((a) => a.id === id);
            return (
              a?.place.area === from &&
              place.area === from &&
              a.place.owner === place.owner &&
              a.hero.quests.includes('ferry')
            );
          }),
        'gate.otherServer',
      );
      await this.db.query(
        `INSERT INTO world_crossing(ticket,origin,destination,seats,expires,status) VALUES($1,$2,$3,$4,$5,'held')`,
        [ticket, from, to, JSON.stringify(seats), new Date(expires)],
      );
      return accounts;
    });
  }
  private async passengers(seats: Positions) {
    const result = await this.db.query<Account & { inherited: number }>(
      `SELECT c.id,c.hero,c.place,c.receipt,${lastSaid},s.xp AS inherited FROM world_character c
       LEFT JOIN world_realm_start s ON s.id=c.id WHERE c.id=ANY($1::uuid[]) ORDER BY c.id FOR UPDATE OF c`,
      [seats.map(([id]) => id)],
    );
    for (const row of result.rows) this.prepare(row.id, row.hero, row.inherited ?? 0);
    return result.rows;
  }
  transfer(ticket: string) {
    return this.run(async () => {
      const {
        rows: [trip],
      } = await this.db.query(
        `UPDATE world_crossing SET status='committed' WHERE ticket=$1 AND status='held' AND expires>clock_timestamp()
         RETURNING origin,destination,seats`,
        [ticket],
      );
      requireRule(trip, 'gate.seatOver');
      for (const [id, loc] of trip.seats as Positions) {
        const next = { ...loc, ...origin, area: trip.destination, owner: loc.owner + 1 };
        const updated = await this.db.query(
          `UPDATE world_character SET place=$2 WHERE id=$1 AND (place->>'owner')::bigint=$3 AND place->>'area'=$4`,
          [id, next, loc.owner, trip.origin],
        );
        requireRule(updated.rowCount === 1, 'gate.otherServer');
      }
    });
  }
  /** Also resolves lost acknowledgements. Only an uncommitted reservation can be cancelled. */
  resolveCrossing(ticket: string) {
    return this.run(async () => {
      const {
        rows: [trip],
      } = await this.db.query(
        `UPDATE world_crossing SET status=CASE WHEN status='held' THEN 'cancelled' ELSE status END
         WHERE ticket=$1 RETURNING status,seats`,
        [ticket],
      );
      if (trip?.status !== 'committed') return null;
      const accounts = await this.passengers(trip.seats);
      if (accounts.length !== trip.seats.length) throw Error('Missing passengers');
      return accounts;
    });
  }
}
