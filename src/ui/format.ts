/** Turns game numbers into the text the player reads. */
import { RANKS } from '../game/config';
import type { Say } from '../i18n';

const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];
const WHOLE = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });

export const roman = (n: number): string => ROMAN[n - 1] ?? String(n);

export const count = (n: number): string => WHOLE.format(n);

export const percent = (fraction: number): string => `${Math.round(clamp01(fraction) * 100)}%`;

export const clamp01 = (n: number): number => Math.min(1, Math.max(0, n));

/** 1st, 2nd, 3rd, 11th. */
export function ordinal(n: number): string {
  const teen = Math.floor(n / 10) % 10 === 1;
  return `${count(n)}${(!teen && ['', 'st', 'nd', 'rd'][n % 10]) || 'th'}`;
}

/** 8:32, or 1:08:32 for the very patient. */
export function clock(seconds: number): string {
  const whole = Math.max(0, Math.floor(seconds));
  const pad = (n: number) => String(n).padStart(2, '0');
  const hours = Math.floor(whole / 3600);
  const minutes = Math.floor(whole / 60) % 60;
  return hours > 0 ? `${hours}:${pad(minutes)}:${pad(whole % 60)}` : `${minutes}:${pad(whole % 60)}`;
}

/** 12.4 s, or 1:05.3 beyond a minute. */
export function stopwatch(seconds: number): string {
  const tenths = Math.floor(Math.max(0, seconds) * 10 + 1e-6);
  const minutes = Math.floor(tenths / 600);
  const rest = ((tenths % 600) / 10).toFixed(1);
  return minutes > 0 ? `${minutes}:${rest.padStart(4, '0')}` : `${rest} s`;
}

/** What is left of a rest: whole seconds, and tenths of the last one. */
export const secondsLeft = (seconds: number): number => (seconds >= 1 ? Math.ceil(seconds - 1e-9) : Math.ceil(10 * seconds - 1e-9) / 10);

/** A rank by its index. Past the last name they are numbered: Hồn Chủ, Hồn Chủ II, and so on. */
export function rankAt(index: number): { name: string; meaning: string } {
  const beyond = index - (RANKS.length - 1);
  const { name, meaning } = RANKS[Math.min(index, RANKS.length - 1)];
  return { name: beyond > 0 ? `${name} ${roman(beyond + 1)}` : name, meaning };
}

/** What a Vietnamese name means, for whoever does not read it. In Vietnamese that is often the name once more, and then nothing. */
export const glossOf = (name: string, meaning: string): string => (meaning === name ? '' : meaning);

/** What the name of a rank means. */
export function rankIn(t: Say, index: number): string {
  const last = Math.min(index, RANKS.length - 1);
  return glossOf(RANKS[last].name, t(`glossary.rank${(last + 1) as 1 | 2 | 3 | 4 | 5 | 6}`));
}

/** A number that has been written with a point, the way the language writes it. */
export const pointed = (t: Say, number: string): string => number.replace('.', t('common.point'));

const DAY = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
/** The weeks of the leaderboard, and its trials, turn over at midnight in Greenwich. */
const DAY_THERE = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

/** 21 December 2026, where the player is. */
export const day = (at: number): string => DAY.format(at);

/** 25 December 2026, from the day itself, wherever the player is. */
export const dayThere = (day: string): string => DAY_THERE.format(Date.parse(day));

/** 21 – 27 December 2026, from the Monday it begins on. */
export function week(monday: string): string {
  const from = Date.parse(monday);
  return DAY_THERE.formatRange(from, from + 6 * 86_400_000);
}

/** ×1.84 */
export const times = (factor: number): string => `×${factor.toFixed(factor < 10 ? 2 : 1)}`;
