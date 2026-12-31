/** What the game and the board server say to each other. Both sides import this file, so it depends on neither. */
import type { Calendar } from './terms.ts';

/**
 * All time, this week, or an earlier one by its Monday, UTC: 2026-12-21. Then the trial of today, or that of an earlier day:
 * day-2026-12-24. And the season that runs, or the last one that did, or one by its number: term-2. And of all time again those
 * who had sworn one, two or three of the rules of Tầng Kiếp before they set out: sworn-2.
 */
export type Span = 'all' | 'week' | 'day' | 'term' | DayOfYear | `day-${DayOfYear}` | `term-${number}` | `sworn-${number}`;
type DayOfYear = `${number}-${number}-${number}`;
export const isSpan = (value: unknown): value is Span => typeof value === 'string' && /^(all|week|day|term(-[1-9]\d{0,5})?|sworn-[1-3]|(day-)?\d{4}-\d\d-\d\d)$/.test(value);
export const isOfTrials = (span: Span): boolean => span.startsWith('day');
export const isOfTerms = (span: Span): boolean => span.startsWith('term');
export const isOfVows = (span: Span): boolean => span.startsWith('sworn');

/** What somebody can fight as, by the names that the rules give them (CALLING_ORDER in src/game/config.ts). */
export const CALLINGS = ['sword', 'fist', 'seal'] as const;
export type Calling = (typeof CALLINGS)[number];
export const isCalling = (value: unknown): value is Calling => (CALLINGS as readonly unknown[]).includes(value);

/** The rules of Tầng Kiếp, by the names and in the order that the rules of the game give them (OATH_ORDER). */
export const VOWS = ['soulless', 'frail', 'hunted'] as const;
export type Vow = (typeof VOWS)[number];
/**
 * What somebody plays a run as: his calling, and behind it what he had sworn before he set out, as in `sword` and
 * `fist-soulless-hunted`. A server from before there were vows takes that for a calling it does not know and turns the run down,
 * so that it never stands among those who had sworn nothing.
 */
export type Self = Calling | `${Calling}-${string}`;
export const selfOf = (calling: string, vows: readonly string[] = []): Self => [calling, ...vows].join('-') as Self;
/** Taken apart, or null if it is nobody that is known here. */
export function readSelf(value: unknown): { calling: Calling; vows: readonly Vow[] } | null {
  if (typeof value !== 'string') return null;
  const [calling, ...said] = value.split('-');
  const vows = VOWS.filter((id) => said.includes(id));
  return isCalling(calling) && selfOf(calling, vows) === value ? { calling, vows } : null;
}

/** What a run came to. */
export interface RunResult {
  /** The wave he fell in. */
  wave: number;
  points: number;
  kills: number;
  /** Seconds. */
  time: number;
}

/**
 * What the replay saw. The names are those of the rules the run was played with, so a page that is newer may
 * not know every one of them.
 */
export interface RunDetails {
  /** What he fought as. Rules from before there was a choice do not say it: he was the swordsman. */
  calling?: string;
  /** What he had sworn before he set out. Left out if that was nothing. */
  vows?: readonly string[];
  season: string;
  omen: string | null;
  bosses: number;
  /** Family and tier, the best first. */
  blades: [string, number][];
  blessings: Record<string, number>;
}

/** `POST /api/runs`: `rules` is the version of the game (src/game/replay.ts) that the page plays. */
export interface TicketRequest {
  rules: string;
  /** For the trial of the day. A board from before there were any does not know this, and deals a ticket for a usual run. */
  daily?: boolean;
}

export interface Ticket {
  run: string;
  /** Of a trial only: its day, UTC, and the seconds until the next one. */
  day?: string;
  lasts?: number;
  /** Whose runs the board counts. One from before it said so takes the swordsman's alone. */
  callings?: string[];
  /** The rules of Tầng Kiếp that it has boards for. One from before there were any does not say so, and takes no such run. */
  vows?: string[];
  /** The rules that the server came with. Whoever is not the swordsman has to play by them (`isLevel` in limits.ts). */
  rules?: string;
}

/** The board deals the seed of a run with its ticket, so nobody can hand in a run with a seed of his own, or that of another. */
export const seedOf = (run: string): number => Number.parseInt(run.slice(0, 8), 16);

/**
 * The seed of a trial begins with this mark, and no other does. What the rest of it means is up to the game
 * (src/game/daily.ts): so many days in a row, each has terms of its own.
 */
export const DAILY = { mark: 'da1e', round: 60 } as const;
export const isDailyRun = (run: string): boolean => run.startsWith(DAILY.mark);

/** `POST /api/scores`. `run` is the ticket that was there when the run began. */
export interface ScoreRequest extends RunResult {
  run: string;
  name: string;
  /** What the run was played with (src/game/tape.ts), deflated, in base64. */
  tape: string;
  /** What he fought as, and what he had sworn (`Self`). The tape has to bear it out. The swordsman if it is left out, as by pages from
   * before there was a choice. */
  calling?: string;
  /** He wants a receipt for it, so it is played again even if it changes nothing on the board. */
  prove?: boolean;
}

/** `GET /api/receipts/<ticket>?account=…`: what the open world pays for, signed by the board (receipt.ts). */
export interface Signed {
  receipt: string;
}
/** Milliseconds for which a run can be turned into one, and for which it is good. */
export const RECEIPT_LASTS = 7 * 24 * 3600_000;

/**
 * Every receipt carries this number, and every world that is out there turns one down without it. It was to be the season,
 * before there was a calendar, and nothing goes by it: the seasons are in terms.ts.
 */
const STAMP = 8 * 7 * 24 * 3600_000;
const FIRST_STAMP = Date.UTC(2026, 11, 28);
export const stampOf = (at: number): number => Math.max(0, Math.floor((at - FIRST_STAMP) / STAMP) + 1);

/** Whoever sends more than this has not played. The proxies in front of the server draw the line at 1 MB. */
export const LONGEST_REQUEST = 1_000_000;

export interface Place {
  place: number;
  /** How many players are on that board. */
  total: number;
}

/** Whoever stands right before the player, on the board of all time as a rule. */
export interface Rival {
  name: string;
  wave: number;
  points: number;
}

/** Where the player stands now. This run counts for a board only if it was his best there. */
export interface Standing {
  state: 'placed';
  all: Place;
  week: Place;
  /** After a trial, which counts for the board of its day and for no other. */
  day?: Place;
  /** After a run of Tầng Kiếp, which counts for the board of those who had sworn as many rules, and for no other. `own`: the same
   * among those of the calling he played it with. Left out by the server of the release before, which has only the first. */
  sworn?: Place & { rules: number; own?: Place & { calling: Calling } };
  /** On the board of the trial after a trial, and after a run of Tầng Kiếp on that of his own calling with as many rules. */
  ahead: Rival | null;
  /** The same places among those of the calling he played it with. Left out by a board from before there were any. */
  own?: { calling: Calling; all: Place; week: Place; day?: Place };
}

/** What has become of a run that was handed in. While it is `checking`, `GET /api/runs/<ticket>?calling=…` tells more. */
export type Fate = { state: 'checking' } | Standing;

export interface BoardRow extends RunResult {
  place: number;
  name: string;
  /** When it was handed in, in milliseconds. */
  at: number;
  /** Null if it was never replayed. */
  details: RunDetails | null;
  you: boolean;
}

/**
 * `GET /api/scores?span=…&from=…&calling=…`. `from` is a place, or `me`. Without a calling it is the board of everybody, on which
 * each has the best of all his runs, and with one the same board for those of that calling only.
 */
export interface Board {
  span: Span;
  /** Null on the board of everybody, and left out by a server from before there was any other. The one of the release before has those of
   * Tầng Kiếp for everybody alone, and answers with that whoever is asked for. */
  calling?: Calling | null;
  /** The Monday it began on. Null for all time. */
  week: string | null;
  /** The day of the trial. Null for all others, and left out by a board from before there were any. */
  day?: string | null;
  /** The number of the season. Null for all others, and for the season while there has never been one. */
  term?: number | null;
  /** When the seasons are. Left out where there are none, and then nobody asks for their boards. */
  calendar?: Calendar;
  /** The weeks, or the trials, before and after it that have anybody on them, and the seasons before and after it that have begun. */
  earlier: string | null;
  later: string | null;
  /** Those that have a board of their own. Left out by a server from before it said so. */
  callings?: string[];
  /** The rules of Tầng Kiếp that it has boards for. Left out by a server from before there were any. */
  vows?: string[];
  total: number;
  /** Up to `PAGE` of them, one place after the other. */
  rows: BoardRow[];
  /** The player's own row, wherever it is. */
  you: BoardRow | null;
}

export const PAGE = 50;

/** `POST /api/passes`: whoever enters the code on another device plays for the same line from then on. */
export interface Pass {
  code: string;
  /** Seconds it is good for. */
  lasts: number;
}

/** `POST /api/links {code}` and `POST /api/name {name}` */
export interface Named {
  name: string;
}

/** `GET /api/export`, one line of JSON for each, for a copy that is kept elsewhere: .github/workflows/board-copy.yml. */
export interface ExportLine extends RunResult {
  /** A number made up for this export, and with it a hash that only the player himself can recognise. */
  owner: string;
  /** As in the database: store.ts. */
  span: string;
  name: string;
  at: number;
  proven: number | null;
  details: RunDetails | null;
}

/** Why a request was turned down: `{ "error": … }`. */
export type Refusal = 'request' | 'name' | 'ticket' | 'result' | 'rules' | 'code' | 'busy' | 'down';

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

/** Nothing in it can be taken for something else when it is read off another screen. */
export const CODE = { letters: '23456789ABCDEFGHJKMNPQRSTUVWXYZ', length: 8 } as const;

/** The code as it was given out, however it was typed. */
export function tidyCode(raw: unknown): string | null {
  if (typeof raw !== 'string' || raw.length > 40) return null;
  const code = raw.toUpperCase().replace(/[\s-]/g, '');
  return code.length === CODE.length && [...code].every((letter) => CODE.letters.includes(letter)) ? code : null;
}
