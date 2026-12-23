/** Turns game numbers into the text the player reads. */
import { RANKS, type RankSpec } from '../game/config';

const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];
const WHOLE = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });

export const roman = (n: number): string => ROMAN[n - 1] ?? String(n);

export const count = (n: number): string => WHOLE.format(n);

export const percent = (fraction: number): string => `${Math.round(clamp01(fraction) * 100)}%`;

export const clamp01 = (n: number): number => Math.min(1, Math.max(0, n));

/** 8:32, or 1:08:32 for the very patient. */
export function clock(seconds: number): string {
  const whole = Math.max(0, Math.floor(seconds));
  const pad = (n: number) => String(n).padStart(2, '0');
  const hours = Math.floor(whole / 3600);
  const minutes = Math.floor(whole / 60) % 60;
  return hours > 0 ? `${hours}:${pad(minutes)}:${pad(whole % 60)}` : `${minutes}:${pad(whole % 60)}`;
}

/** The rank a run with this many points ended on. */
export function rankFor(points: number): RankSpec {
  return RANKS.findLast((rank) => points >= rank.points) ?? RANKS[0];
}
