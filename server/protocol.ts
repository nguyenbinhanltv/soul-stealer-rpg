/** What the game and the board server say to each other. Both sides import this file, so it depends on neither. */

/** All time, or since Monday, UTC. */
export type Span = 'all' | 'week';

/** What a run came to. */
export interface RunResult {
  /** The wave he fell in. */
  wave: number;
  points: number;
  kills: number;
  /** Seconds. */
  time: number;
}

/** `POST /api/scores`. `run` is the ticket that `POST /api/runs` gave out when the run began. */
export interface ScoreRequest extends RunResult {
  run: string;
  name: string;
}

export interface Ticket {
  run: string;
}

export interface Place {
  place: number;
  /** How many players are on that board. */
  total: number;
}

/** Where the player stands now. This run counts for a board only if it was his best there. */
export interface Standing {
  all: Place;
  week: Place;
}

export interface BoardRow {
  place: number;
  name: string;
  wave: number;
  points: number;
  time: number;
  you: boolean;
}

/** `GET /api/scores?span=…` */
export interface Board {
  span: Span;
  total: number;
  /** The best, first place first. */
  rows: BoardRow[];
  /** The player's own row, wherever it is. */
  you: BoardRow | null;
}

/** Why a request was turned down: `{ "error": … }`. */
export type Refusal = 'request' | 'name' | 'ticket' | 'result' | 'busy' | 'down';

/**
 * Carries the key that stands for a player: random, made by his browser and kept there.
 * A header rather than part of the address, so that it ends up in no log.
 */
export const PLAYER_HEADER = 'x-player';
export const isKey = (value: unknown): value is string => typeof value === 'string' && /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(value);

export const NAME = { shortest: 2, longest: 16 } as const;
/** Letters of any script, digits and a little punctuation. More than two marks in a row would climb over the lines above. */
const FITTING = /^[\p{L}\p{N}][\p{L}\p{M}\p{N} ._-]*$/u;
const PILED = /\p{M}{3}/u;

/** The name as it will be shown, or null if it will not do. */
export function tidyName(raw: unknown): string | null {
  if (typeof raw !== 'string' || raw.length > 200) return null;
  const name = raw.normalize('NFC').replace(/\s+/g, ' ').trim();
  const { length } = [...name];
  return length >= NAME.shortest && length <= NAME.longest && FITTING.test(name) && !PILED.test(name) ? name : null;
}
