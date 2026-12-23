/**
 * What a run can have come to at most. The rules of the game run in the browser, so a result can be made up;
 * this only keeps out what no run could reach. tests/board.test.ts sends whole bot runs through it.
 */
import type { RunResult } from './protocol.ts';

const HIGHEST_WAVE = 500;
/** Seconds that even the quickest wave takes, from one start to the next. */
const QUICKEST_WAVE = 12;
/** Clocks and slow connections. */
const LENIENCE = 10;
/** Every wave survived is worth this times its number: see WAVE_POINTS in src/game/waves.ts. */
const WAVE_POINTS = 25;

/** Everyone who can rise in the waves up to this one, with those the wardens call. */
const mostKills = (wave: number) => 90 * wave + 60;
const forSurviving = (wave: number) => (WAVE_POINTS * wave * (wave - 1)) / 2;
/** Points for the fallen, on top. */
const mostForKills = (wave: number) => 1500 * wave + 1000;

/** `elapsed`: seconds since the run was given its ticket. */
export function isPossible({ wave, points, kills, time }: RunResult, elapsed: number): boolean {
  if (![wave, points, kills].every(Number.isSafeInteger) || !Number.isFinite(time)) return false;
  if (wave < 1 || wave > HIGHEST_WAVE || kills < 0 || kills > mostKills(wave)) return false;
  const earned = points - forSurviving(wave);
  if (earned < 0 || earned > mostForKills(wave)) return false;
  return time >= (wave - 1) * QUICKEST_WAVE && time <= elapsed + LENIENCE;
}

/** Counts what one address asks for. Kept in memory and forgotten when the time is up. */
export class Turnstile {
  private readonly seen = new Map<string, { count: number; until: number }>();
  private readonly most: number;
  private readonly span: number;

  constructor(most: number, minutes: number) {
    this.most = most;
    this.span = minutes * 60_000;
  }

  /** Whether one more is allowed. */
  pass(address: string, now: number): boolean {
    const entry = this.seen.get(address);
    if (entry && entry.until > now) return ++entry.count <= this.most;
    if (this.seen.size > 5000) for (const [key, { until }] of this.seen) if (until <= now) this.seen.delete(key);
    this.seen.set(address, { count: 1, until: now + this.span });
    return true;
  }
}
