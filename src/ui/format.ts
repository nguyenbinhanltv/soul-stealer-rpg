/** Turns game numbers into the text the player reads. */
import { RANKS } from '../game/config';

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

/** A rank by its index. Past the last name they are numbered: Hồn Chủ, Hồn Chủ II, and so on. */
export function rankAt(index: number): { name: string; meaning: string } {
  const beyond = index - (RANKS.length - 1);
  const { name, meaning } = RANKS[Math.min(index, RANKS.length - 1)];
  return { name: beyond > 0 ? `${name} ${roman(beyond + 1)}` : name, meaning };
}

/** ×1.84 */
export const times = (factor: number): string => `×${factor.toFixed(factor < 10 ? 2 : 1)}`;
