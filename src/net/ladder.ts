/**
 * The player's side of the leaderboard. It keeps a ticket ready for the next run, hands the result in when the run
 * ends, and fetches the boards. The game never waits for any of it: without a server it only says so.
 */
import { RULES } from 'virtual:rules';
import { isDailyRun, isKey, isOfTrials, isOfVows, PAGE, PLAYER_HEADER, readSelf, seedOf, selfOf, tidyCode, tidyName, type Board, type BoardRow, type Fate, type Named, type Pass, type Refusal, type RunDetails, type RunResult, type ScoreRequest, type Span, type Standing, type Ticket } from '../../server/protocol';
import { heardNow } from '../../server/terms';
import { flags } from '../flags';
import { CALLING_ORDER } from '../game/config';
import type { CallingId } from '../game/types';
import type { HudStore } from '../ui/store';

const PLAYER_KEY = 'hon-kiem.player';
const NAME_KEY = 'hon-kiem.name';
/** A run that is over and has not been counted yet, in case the page is closed before it is. */
const UNSENT_KEY = 'hon-kiem.unsent';
const PATIENCE = 8000;
const HOUR = 3600_000;
/** The board honours a ticket for a day, and the run it is for has to fit into that as well. */
const TICKET_USABLE = 18 * HOUR;
const TICKET_FRESH = 6 * HOUR;
const LOOK_AGAIN = HOUR / 4;
/** Pauses between tries, in milliseconds. A release takes the board away for some seconds. */
const TRIES = [1000, 2000, 4000, 8000, 16_000, 30_000];
/** How long to wait before asking again what the judge says. */
const ASK_FIRST = 400;
const ASK_LAST = 3000;

/** How the run that has just ended stands. */
export type Entry =
  /** There is nothing to hand in. */
  | { state: 'none' }
  /** The board was out of reach when the run began, so it has no ticket. */
  | { state: 'apart' }
  /** The board does not count whoever he fought as, or has no board for those who had sworn something. */
  | { state: 'untaken'; sworn?: true }
  | { state: 'unsigned' }
  | { state: 'sending' }
  /** The board is playing the run again. */
  | { state: 'checking' }
  /** `run` is its ticket. */
  | { state: 'placed'; run: string; standing: Standing }
  /** `again`: it may work if tried once more. */
  | { state: 'refused'; reason: Refusal; again: boolean };

export interface BoardView {
  span: Span;
  /** Whose board it is, or null for that of everybody. */
  calling: CallingId | null;
  state: 'loading' | 'ready' | 'failed';
  /** One stretch of places without a gap, which grows at either end. What was shown last stays until something newer has come. */
  board: Board | null;
  /** Changes whenever another stretch is opened rather than this one made longer. */
  opened: number;
}

/** What the player is doing about his own line. */
export type Own =
  | { state: 'idle' }
  | { state: 'busy' }
  /** For another device. `until` in milliseconds. */
  | { state: 'code'; code: string; until: number }
  | { state: 'done'; what: 'renamed' | 'linked' | 'left' }
  | { state: 'failed'; reason: Refusal };

/** The trial of the day, as the board has dealt it. */
export interface DailyTrial {
  /** UTC: 2026-12-25. */
  day: string;
  seed: number;
}

const untakenFor = (sworn: boolean): Entry => ({ state: 'untaken', ...(sworn && { sworn }) });

/** A run like any other, or the trial of the day. */
type Kind = 'usual' | 'daily';

/** A ticket for a run that has not begun. */
interface Deal {
  run: string;
  /** Until when another is not needed, and until when this one will do, in milliseconds. */
  fresh: number;
  usable: number;
}

class Refused extends Error {
  constructor(readonly reason: Refusal) {
    super(reason);
  }
}
const reasonOf = (error: unknown): Refusal => (error instanceof Refused ? error.reason : 'down');

function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

/** Null takes it away. */
function write(key: string, value: string | null): void {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {
    // It then lasts for this visit only.
  }
}

/** Whom the board takes, of those that this page knows. One that does not say so takes the swordsman. */
const takenBy = (callings: readonly string[] = ['sword']): readonly CallingId[] => CALLING_ORDER.filter((id) => callings.includes(id));

/** The key that stands for this browser on the board. */
export function ownKey(): string {
  const known = read(PLAYER_KEY);
  if (isKey(known)) return known;
  // crypto.randomUUID exists only on secure pages, and a phone on the local network opens an insecure one.
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
  const key = [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join('-');
  write(PLAYER_KEY, key);
  return key;
}

/** The board of the season that runs, or of the last one, around his own line. For whoever only wants to know how far he has come. */
export async function readSeason(signal: AbortSignal): Promise<Board> {
  const response = await fetch('/api/scores?span=term&from=me', { headers: { [PLAYER_HEADER]: ownKey() }, cache: 'no-store', signal: AbortSignal.any([signal, AbortSignal.timeout(PATIENCE)]) });
  if (!response.ok) throw new Refused('down');
  const board: Board = await response.json();
  heardNow(board.calendar);
  return board;
}

export const savedName = (): string => tidyName(read(NAME_KEY)) ?? '';

/** Deflated, in base64. */
async function pack(tape: Uint8Array<ArrayBuffer>): Promise<string> {
  const packed = new Blob([tape]).stream().pipeThrough(new CompressionStream('deflate-raw'));
  const bytes = new Uint8Array(await new Response(packed).arrayBuffer());
  let text = '';
  // All of them at once would be more arguments than a function takes.
  for (let i = 0; i < bytes.length; i += 8192) text += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return btoa(text);
}

/** What is handed in, but for the name. */
type Evidence = Omit<ScoreRequest, 'name'>;

/** The run that a page before this one could not hand in any more. */
function readUnsent(): Evidence | null {
  try {
    const { at, evidence } = JSON.parse(read(UNSENT_KEY) ?? '{}') as { at?: number; evidence?: Evidence };
    if (evidence && at && Date.now() - at < 24 * HOUR) return evidence;
  } catch {
    // Whatever it is, it is no run.
  }
  write(UNSENT_KEY, null);
  return null;
}

/** Somebody who can do something with a receipt for a run (src/net/tower.ts). While they do, the board plays each again. */
export interface Receipts {
  readonly wanted: boolean;
  /** The board has counted it. */
  earned(run: string): void;
}

/** A run and what became of it. */
interface Attempt {
  /** Null if the board was out of reach when it began. */
  ticket: string | null;
  /** The board would have nothing to do with it, ticket or not. */
  untaken?: Entry;
  result: RunResult | null;
  evidence: Promise<Evidence> | null;
}

export class Ladder {
  private readonly key = ownKey();
  private readonly abort = new AbortController();
  /** For the next run of each kind. */
  private readonly tickets: Record<Kind, Deal | null> = { usual: null, daily: null };
  private readonly preparing = new Set<Kind>();
  private attempt: Attempt | null = null;
  /** Counts what was asked for, so that an answer that comes too late is dropped. */
  private asked = 0;
  /** Whose boards of Tầng Kiếp he has turned to since his last run. Until he does they are those of his own calling. */
  private turned?: CallingId | null;
  private readonly timer?: ReturnType<typeof setInterval>;

  /** `own`: his calling, where he is no fighter of the Tower. */
  constructor(private readonly hud: HudStore, prepareRuns = true, private readonly receipts?: Receipts, private readonly own?: CallingId) {
    if (!prepareRuns) return;
    hud.set({ playerName: savedName() });
    void this.prepare('usual');
    this.timer = setInterval(() => {
      void this.prepare('usual');
      // Nobody hears of a trial before he has asked for one.
      if (this.tickets.daily) void this.prepare('daily');
    }, LOOK_AGAIN);
    void this.catchUp();
  }

  private async ask<T>(path: string, body?: object, method = body ? 'POST' : 'GET'): Promise<T> {
    let response: Response;
    try {
      response = await fetch(`/api/${path}`, {
        method,
        headers: { [PLAYER_HEADER]: this.key, ...(body && { 'Content-Type': 'application/json' }) },
        body: body && JSON.stringify(body),
        cache: 'no-store',
        signal: AbortSignal.any([this.abort.signal, AbortSignal.timeout(PATIENCE)]),
      });
    } catch {
      throw new Refused('down');
    }
    const answer = (await response.json().catch(() => ({ error: 'down' }))) as T & { error?: Refusal };
    // Whoever sends his own page for everything, as the sign-in of a public network does, sends it with a good status.
    if (!response.ok || answer.error) throw new Refused(answer.error ?? 'down');
    return answer;
  }

  /** The same, with patience for a board that is away for a moment. */
  private async insist<T>(path: string, body?: object): Promise<T> {
    for (const pause of TRIES) {
      try {
        return await this.ask<T>(path, body);
      } catch (error) {
        if (reasonOf(error) !== 'down' || this.abort.signal.aborted) throw error;
      }
      await this.rest(pause);
    }
    return this.ask<T>(path, body);
  }

  /** Ends early when the page goes away. */
  private rest(ms: number): Promise<void> {
    const { signal } = this.abort;
    if (signal.aborted) return Promise.resolve();
    return new Promise((done) => {
      // A long replay can be polled many times. Keep only the outstanding pause until the page closes.
      const finish = () => {
        clearTimeout(timer);
        signal.removeEventListener('abort', finish);
        done();
      };
      const timer = setTimeout(finish, ms);
      signal.addEventListener('abort', finish, { once: true });
    });
  }

  // --- Runs --------------------------------------------------------------------

  /** Sees to a ticket for the next run. It has to be there before the run begins, because it brings the seed. */
  private async prepare(kind: Kind): Promise<void> {
    const known = this.tickets[kind];
    if (this.preparing.has(kind) || (known && Date.now() < known.fresh)) return;
    this.preparing.add(kind);
    try {
      const { run, day, lasts = Infinity, callings, vows, rules = RULES } = await this.insist<Ticket>('runs', { rules: RULES, ...(kind === 'daily' && { daily: true }) });
      // A board from before the trials does not know what was asked for.
      if (kind === 'daily' && !(day && isDailyRun(run))) return;
      const now = Date.now();
      this.tickets[kind] = { run, fresh: now + Math.min(TICKET_FRESH, lasts * 1000), usable: now + TICKET_USABLE };
      this.hud.set({ outdated: false, taken: takenBy(callings), takesSworn: !!vows, renewed: rules !== RULES, ...(day && { daily: { day, seed: seedOf(run) } }) });
    } catch (error) {
      // Otherwise the next look at the clock is soon enough.
      if (reasonOf(error) === 'rules') this.hud.set({ outdated: true });
    } finally {
      this.preparing.delete(kind);
    }
  }

  /** Whether the board counts the runs of this calling. Before it has said so there is no ticket either. */
  private counts(calling: CallingId): boolean {
    return this.hud.get().taken?.includes(calling) ?? true;
  }

  /** A run begins. Returns its seed. Without a ticket any will do, because the board will never hear of it. */
  begin(calling: CallingId = 'sword', sworn = false): number {
    this.turned = undefined;
    if (sworn) void this.askForVows();
    const ticket = !this.counts(calling) ? this.passBy() : sworn && this.hud.get().takesSworn === false ? this.passBy(true) : this.take('usual');
    // The upper half of all seeds is out of the question: some of them are trials.
    return ticket ? seedOf(ticket) : crypto.getRandomValues(new Uint32Array(1))[0] >>> 1;
  }

  /** Whether it has boards for those who have sworn. Its tickets say so, but the one of the last release has none for these rules. */
  async askForVows(): Promise<void> {
    if (this.hud.get().takesSworn !== null) return;
    const board = await this.ask<Board>('scores?span=all').catch(() => null);
    if (board) this.hud.set({ takesSworn: !!board.vows });
  }

  /** The same for the trial of the day, or null as long as the board has not told which it is. */
  beginDaily(calling: CallingId = 'sword'): number | null {
    const { daily } = this.hud.get();
    if (!daily) return null;
    const ticket = this.counts(calling) ? this.take('daily') : this.passBy();
    return ticket ? seedOf(ticket) : daily.seed;
  }

  /** The ticket stays for a run that the board counts. */
  private passBy(sworn = false): null {
    this.attempt = { ticket: null, untaken: untakenFor(sworn), result: null, evidence: null };
    this.hud.set({ entry: { state: 'none' } });
    return null;
  }

  private take(kind: Kind): string | null {
    const deal = this.tickets[kind];
    const ticket = deal && Date.now() < deal.usable ? deal.run : null;
    this.tickets[kind] = null;
    this.attempt = { ticket, result: null, evidence: null };
    this.hud.set({ entry: { state: 'none' } });
    void this.prepare(kind);
    return ticket;
  }

  /** It is over. Whoever has signed before need not do so again. */
  finish(result: RunResult & { details?: Pick<RunDetails, 'calling' | 'vows'> }, tape: Uint8Array<ArrayBuffer> | null): void {
    const { attempt } = this;
    if (!attempt || attempt.result) return;
    attempt.result = result;
    const { ticket, untaken } = attempt;
    if (untaken) {
      this.hud.set({ entry: untaken });
      return;
    }
    // Nobody is asked for a name that would lead nowhere.
    if (!ticket || !tape) {
      if (tape && result.details?.vows?.length && this.hud.get().takesSworn === false) return this.hud.set({ entry: untakenFor(true) });
      const reason = tape ? 'rules' : 'result';
      this.hud.set({ entry: tape && !this.hud.get().outdated ? { state: 'apart' } : { state: 'refused', reason, again: false } });
      return;
    }
    const { wave, points, kills, time, details } = result;
    attempt.evidence = pack(tape).then((packed) => {
      const evidence = { run: ticket, wave, points, kills, time, tape: packed, calling: details?.calling && selfOf(details.calling, details.vows) };
      write(UNSENT_KEY, JSON.stringify({ at: Date.now(), evidence }));
      return evidence;
    });
    // `sign` says what went wrong. Whoever never signs has nobody to tell.
    void attempt.evidence.catch(() => undefined);
    const { playerName } = this.hud.get();
    if (playerName) void this.sign(playerName);
    else this.hud.set({ entry: { state: 'unsigned' } });
  }

  /** Hands the last run in under this name. */
  async sign(raw: string): Promise<void> {
    const { attempt } = this;
    if (!attempt?.evidence) return;
    /** Another run may have begun meanwhile. */
    const tell = (entry: Entry) => {
      if (this.attempt === attempt) this.hud.set({ entry });
    };
    const name = tidyName(raw);
    if (!name) {
      tell({ state: 'refused', reason: 'name', again: true });
      return;
    }
    this.hud.set({ playerName: name });
    tell({ state: 'sending' });
    let usual = true, sworn = false;
    try {
      const evidence = await attempt.evidence;
      usual = (evidence.calling ?? 'sword') === 'sword';
      sworn = !!readSelf(evidence.calling)?.vows.length;
      const standing = await this.handIn(evidence, name, () => tell({ state: 'checking' }));
      tell({ state: 'placed', run: evidence.run, standing });
    } catch (error) {
      const reason = reasonOf(error);
      // The board of the last release may be back, which knows the swordsman alone, or nobody who has sworn anything.
      if (reason === 'request' && !usual) return tell(untakenFor(sworn));
      tell({ state: 'refused', reason, again: reason === 'down' || reason === 'busy' || reason === 'name' });
    }
  }

  /** From the first request to the place on the board, however long the judge takes. */
  private async handIn(evidence: Evidence, name: string, onCheck?: () => void): Promise<Standing> {
    const { run, calling = 'sword' } = evidence;
    const forget = () => readUnsent()?.run === run && write(UNSENT_KEY, null);
    // There is no receipt for a trial (server/store.ts).
    const prove = !!this.receipts?.wanted && !isDailyRun(run);
    try {
      let fate = await this.insist<Fate>('scores', { ...evidence, name, ...(prove && { prove }) } satisfies ScoreRequest);
      write(NAME_KEY, name);
      for (let pause = ASK_FIRST; fate.state === 'checking'; pause = Math.min(ASK_LAST, pause * 1.5)) {
        onCheck?.();
        await this.rest(pause);
        fate = await this.insist<Fate>(`runs/${run}?calling=${calling}`);
      }
      forget();
      if (prove) this.receipts?.earned(run);
      return fate;
    } catch (error) {
      // Later it would only be turned down again.
      if (['result', 'ticket', 'request', 'rules'].includes(reasonOf(error))) forget();
      throw error;
    }
  }

  /** Hands in what the last page could not. Whoever never gave a name does not want to be on the board. */
  private async catchUp(): Promise<void> {
    const name = savedName();
    const evidence = readUnsent();
    if (name && evidence) await this.handIn(evidence, name).catch(() => undefined);
  }

  // --- Boards ---------------------------------------------------------------------

  /** Whose board it is until he turns to another: among the usual ones that of the calling he was looking at last, and in Tầng Kiếp, where
   * they do not all come equally far, that of his own. */
  private whose(span: Span): CallingId | null {
    const { ladder, calling } = this.hud.get();
    if (!isOfVows(span)) return isOfVows(ladder.span) ? null : ladder.calling;
    if (this.turned !== undefined) return this.turned;
    return flags.tower_classes ? (this.own ?? calling) : null;
  }

  /** Opens a board at a place, or around the player. `turned`: whose it is to be, if he has said so. */
  async load(open: Span, from: number | 'me' = 1, turned?: CallingId | null): Promise<void> {
    if (isOfVows(open)) await this.askForVows();
    const span = isOfVows(open) && this.hud.get().takesSworn === false ? 'all' : open;
    if (isOfTrials(span)) void this.prepare('daily');
    if (isOfVows(span) && turned !== undefined) this.turned = turned;
    const wanted = turned === undefined ? this.whose(span) : turned;
    // The server of the last release may be back, which has no board of theirs.
    const calling = wanted && this.counts(wanted) ? wanted : null;
    const { board: shown, opened } = this.hud.get().ladder;
    const same = shown?.span === span && (shown.calling ?? null) === calling;
    await this.fetchBoard(span, calling, from, same ? shown : null, opened + 1, (board) => board);
  }

  /** Makes the stretch that is open longer, at its beginning or at its end. */
  async extend(where: 'before' | 'after'): Promise<void> {
    const { board: shown, opened, span, calling, state } = this.hud.get().ladder;
    if (!shown || shown.rows.length === 0 || state === 'loading') return;
    const { rows } = shown;
    const [first, last] = [rows[0].place, rows[rows.length - 1].place];
    await this.fetchBoard(span, calling, where === 'before' ? Math.max(1, first - PAGE) : last + 1, shown, opened, (board) => {
      const joined: BoardRow[] = where === 'before' ? [...board.rows.filter(({ place }) => place < first), ...rows] : [...rows, ...board.rows];
      return { ...board, rows: joined };
    });
  }

  private async fetchBoard(span: Span, calling: CallingId | null, from: number | 'me', meanwhile: Board | null, opened: number, join: (board: Board) => Board): Promise<void> {
    const asked = ++this.asked;
    this.hud.set({ ladder: { span, calling, state: 'loading', board: meanwhile, opened: this.hud.get().ladder.opened } });
    const board = await this.ask<Board>(`scores?span=${span}&from=${from}${calling ? `&calling=${calling}` : ''}`).catch(() => null);
    if (asked !== this.asked || this.abort.signal.aborted) return;
    heardNow(board?.calendar);
    // The server of the last release has the boards of Tầng Kiếp for everybody alone. Its lines do not go on with those of a calling.
    const mixed = !!board && !!calling && board.calling !== calling;
    this.hud.set({
      ...(board && { taken: takenBy(board.callings), takesSworn: !!board.vows, seasons: !!board.calendar }),
      ...(board && calling && isOfVows(span) && { swornMixed: mixed }),
      ladder: { span, calling: mixed ? null : calling, state: board ? 'ready' : 'failed', board: board ? (mixed ? board : join(board)) : meanwhile, opened },
    });
  }

  // --- His own line -------------------------------------------------------------------

  private async change(work: () => Promise<Own>): Promise<void> {
    if (this.hud.get().own.state === 'busy') return;
    this.hud.set({ own: { state: 'busy' } });
    const own = await work().catch((error: unknown): Own => ({ state: 'failed', reason: reasonOf(error) }));
    if (!this.abort.signal.aborted) this.hud.set({ own });
  }

  /** The board that is open shows what has changed. */
  private show(name: string): void {
    write(NAME_KEY, name || null);
    this.hud.set({ playerName: name });
    void this.load(this.hud.get().ladder.span, name ? 'me' : 1);
  }

  rename(raw: string): Promise<void> {
    return this.change(async () => {
      const name = tidyName(raw);
      if (!name) throw new Refused('name');
      await this.ask<Named>('name', { name });
      this.show(name);
      return { state: 'done', what: 'renamed' };
    });
  }

  makeCode(): Promise<void> {
    return this.change(async () => {
      const { code, lasts } = await this.ask<Pass>('passes', {});
      return { state: 'code', code, until: Date.now() + lasts * 1000 };
    });
  }

  useCode(raw: string): Promise<void> {
    return this.change(async () => {
      const code = tidyCode(raw);
      if (!code) throw new Refused('code');
      const { name } = await this.ask<Named>('links', { code });
      this.show(name);
      return { state: 'done', what: 'linked' };
    });
  }

  leave(): Promise<void> {
    return this.change(async () => {
      await this.ask<object>('player', undefined, 'DELETE');
      write(UNSENT_KEY, null);
      this.attempt = null;
      this.hud.set({ entry: { state: 'none' } });
      this.show('');
      return { state: 'done', what: 'left' };
    });
  }

  /** He has turned to something else. */
  putAway(): void {
    if (this.hud.get().own.state !== 'busy') this.hud.set({ own: { state: 'idle' } });
  }

  dispose(): void {
    clearInterval(this.timer);
    this.abort.abort();
  }
}
