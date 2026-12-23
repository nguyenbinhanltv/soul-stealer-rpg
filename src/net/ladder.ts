/**
 * The player's side of the leaderboard. It asks for a ticket when a run begins, hands the result in when it
 * ends, and fetches the boards. The game never waits for any of it: without a server it only says so.
 */
import { isKey, PLAYER_HEADER, tidyName, type Board, type Refusal, type RunResult, type ScoreRequest, type Span, type Standing, type Ticket } from '../../server/protocol';
import type { HudStore } from '../ui/store';

const PLAYER_KEY = 'hon-kiem.player';
const NAME_KEY = 'hon-kiem.name';
const PATIENCE = 8000;
/** A ticket is asked for twice, but soon: it has to be about as old as the run. */
const SECOND_TRY = 2000;

/** How the run that has just ended stands. */
export type Entry =
  /** There is nothing to hand in: no run, or no ticket for it. */
  | { state: 'none' }
  | { state: 'unsigned' }
  | { state: 'sending' }
  | { state: 'placed'; standing: Standing }
  /** `again`: it may work if tried once more. */
  | { state: 'refused'; reason: Refusal; again: boolean };

export interface BoardView {
  span: Span;
  state: 'loading' | 'ready' | 'failed';
  /** What was shown last stays until something newer has come. */
  board: Board | null;
}

class Refused extends Error {
  constructor(readonly reason: Refusal) {
    super(reason);
  }
}

function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    // It then lasts for this visit only.
  }
}

/** The key that stands for this browser on the board. */
function ownKey(): string {
  const known = read(PLAYER_KEY);
  if (isKey(known)) return known;
  // crypto.randomUUID exists only on secure pages, and a phone on the local network opens an insecure one.
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
  const key = [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join('-');
  write(PLAYER_KEY, key);
  return key;
}

export const savedName = (): string => tidyName(read(NAME_KEY)) ?? '';

/** A run and what became of it. */
interface Attempt {
  ticket: Promise<string | null>;
  result: RunResult | null;
}

export class Ladder {
  private readonly key = ownKey();
  private readonly abort = new AbortController();
  private attempt: Attempt | null = null;
  /** Counts what was asked for, so that an answer that comes too late is dropped. */
  private asked = 0;

  constructor(private readonly hud: HudStore) {
    hud.set({ playerName: savedName() });
  }

  private async ask<T>(path: string, body?: object): Promise<T> {
    let response: Response;
    try {
      response = await fetch(`/api/${path}`, {
        method: body ? 'POST' : 'GET',
        headers: { [PLAYER_HEADER]: this.key, ...(body && { 'Content-Type': 'application/json' }) },
        body: body && JSON.stringify(body),
        cache: 'no-store',
        signal: AbortSignal.any([this.abort.signal, AbortSignal.timeout(PATIENCE)]),
      });
    } catch {
      throw new Refused('down');
    }
    const answer = (await response.json().catch(() => ({ error: 'down' }))) as T & { error?: Refusal };
    if (!response.ok) throw new Refused(answer.error ?? 'down');
    return answer;
  }

  /** A run begins. */
  begin(): void {
    const ask = () => this.ask<Ticket>('runs', {}).then(({ run }) => run, () => null);
    const ticket = ask().then((run) => run ?? new Promise<void>((done) => setTimeout(done, SECOND_TRY)).then(ask));
    this.attempt = { ticket, result: null };
    this.hud.set({ entry: { state: 'none' } });
  }

  /** It is over. Whoever has signed before need not do so again. */
  finish(result: RunResult): void {
    const { attempt } = this;
    if (!attempt || attempt.result) return;
    attempt.result = result;
    const { playerName } = this.hud.get();
    if (playerName) void this.sign(playerName);
    else {
      // Nobody is asked for a name that would lead nowhere.
      void attempt.ticket.then((run) => {
        if (this.attempt === attempt) this.hud.set({ entry: run ? { state: 'unsigned' } : { state: 'refused', reason: 'down', again: false } });
      });
    }
  }

  /** Hands the last run in under this name, or changes the name if that has been done. */
  async sign(raw: string): Promise<void> {
    const { attempt } = this;
    const name = tidyName(raw);
    if (!attempt?.result) return;
    /** Another run may have begun meanwhile. */
    const tell = (entry: Entry) => this.attempt === attempt && this.hud.set({ entry });
    if (!name) {
      tell({ state: 'refused', reason: 'name', again: true });
      return;
    }
    this.hud.set({ playerName: name });
    tell({ state: 'sending' });
    try {
      const run = await attempt.ticket;
      if (!run) throw new Refused('down');
      const { wave, points, kills, time } = attempt.result;
      const request: ScoreRequest = { run, name, wave, points, kills, time };
      const standing = await this.ask<Standing>('scores', request);
      write(NAME_KEY, name);
      tell({ state: 'placed', standing });
    } catch (error) {
      const reason = error instanceof Refused ? error.reason : 'down';
      // Without a ticket no second try will help.
      const again = (reason === 'down' || reason === 'busy' || reason === 'name') && (await attempt.ticket) !== null;
      tell({ state: 'refused', reason, again });
    }
  }

  async load(span: Span): Promise<void> {
    const asked = ++this.asked;
    const shown = this.hud.get().ladder.board;
    this.hud.set({ ladder: { span, state: 'loading', board: shown?.span === span ? shown : null } });
    const board = await this.ask<Board>(`scores?span=${span}`).catch(() => null);
    if (asked !== this.asked || this.abort.signal.aborted) return;
    this.hud.set({ ladder: { span, state: board ? 'ready' : 'failed', board } });
  }

  dispose(): void {
    this.abort.abort();
  }
}
