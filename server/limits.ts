/**
 * What a run can have come to at most. The judge replays every run that counts (judge.ts); this turns down what no
 * run could reach before that costs anything. tests/board-runs.test.ts sends whole bot runs through it.
 */
import type { Calling, RunResult } from './protocol.ts';

const HIGHEST_WAVE = 500;
/** Three hours of play. Nobody lives that long, and somebody has to pay for the replay. */
export const MOST_TICKS = 3 * 3600 * 60;
/** What a tape of that length can come to, unpacked: a restless thumb changes it with every tick. */
export const MOST_BYTES = MOST_TICKS * 6;
/** Clocks and slow connections. */
export const LENIENCE = 10;
/** Every wave survived is worth this times its number: see WAVE_POINTS in src/game/waves.ts. */
const WAVE_POINTS = 25;

const forSurviving = (wave: number) => (WAVE_POINTS * wave * (wave - 1)) / 2;

interface Limits {
  /** Seconds that even the quickest wave takes, from one start to the next. */
  quickestWave: number;
  /** Everyone who can rise in the waves up to this one, with those the wardens call. */
  mostKills: (wave: number) => number;
  /** Points for the fallen, on top. */
  mostForKills: (wave: number) => number;
}
/** The same souls rise for each of them, so only the pace may differ. In 96 bot runs of each, a third of them by one that never hesitates,
 * the quickest came to 14.8, 21.4 and 17.8 seconds a wave, and nobody to more than 0.7 of what the fallen may be worth. */
const kills = { mostKills: (wave: number) => 90 * wave + 60, mostForKills: (wave: number) => 1500 * wave + 1000 };
const LIMITS: Record<Calling, Limits> = {
  sword: { quickestWave: 12, ...kills },
  fist: { quickestWave: 16, ...kills },
  seal: { quickestWave: 14, ...kills },
};

/** Whoever has sworn the rules of Tầng Kiếp is quicker: his foes hurry, his blows are heavier, and all he has rests for less. In 12 bot
 * runs of each calling with each of five sets of them nobody needed less than 0.79 of the time that he needs without. */
const SWORN_HASTE = 0.75;

/** `elapsed`: seconds since the run was given its ticket. */
export function isPossible({ wave, points, kills, time }: RunResult, elapsed: number, calling: Calling, sworn = false): boolean {
  const { quickestWave, mostKills, mostForKills } = LIMITS[calling];
  if (![wave, points, kills].every(Number.isSafeInteger) || !Number.isFinite(time)) return false;
  if (wave < 1 || wave > HIGHEST_WAVE || kills < 0 || kills > mostKills(wave)) return false;
  const earned = points - forSurviving(wave);
  if (earned < 0 || earned > mostForKills(wave)) return false;
  return time >= (wave - 1) * quickestWave * (sworn ? SWORN_HASTE : 1) && time <= elapsed + LENIENCE;
}

/**
 * A ticket must match this server or the server that issued it. All three callings now play
 * a different course from the old pond. Keep in-flight tickets across deployments and rollbacks.
 */
export const isLevel = (calling: Calling, ticket: { rules: string | null; own: string | null }, own: string, sworn = false): boolean =>
  ticket.rules === null
    // Only tickets already on disk before recordings existed lack both IDs. No request can issue one today.
    ? ticket.own === null && calling === 'sword' && !sworn
    : ticket.rules === own || ticket.rules === ticket.own;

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
