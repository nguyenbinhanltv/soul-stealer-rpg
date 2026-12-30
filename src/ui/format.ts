/** Turns game numbers into the text the player reads. */
import { RANKS } from '../game/config';
import type { Say } from '../i18n';

const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];
/** For the panel of whoever works on the game. Whatever the player reads is written by his language, with `countIn`. */
const WHOLE = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });

export const roman = (n: number): string => ROMAN[n - 1] ?? String(n);

export const count = (n: number): string => WHOLE.format(n);

export const percent = (fraction: number): string => `${Math.round(clamp01(fraction) * 100)}%`;

export const clamp01 = (n: number): number => Math.min(1, Math.max(0, n));

/** A whole number: 12,345 or 12.345. */
export const countIn = (t: Say, n: number): string => t('common.number', { n: Math.round(n) });

const ENDINGS = ['nth', 'first', 'second', 'third'] as const;
/** 1st, 2nd, 3rd, 11th, where a language has such endings. */
export function ordinalIn(t: Say, n: number): string {
  const teen = Math.floor(n / 10) % 10 === 1;
  return t(`board.${(!teen && ENDINGS[n % 10]) || 'nth'}`, { n });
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

type Rung = 1 | 2 | 3 | 4 | 5 | 6;
const rungOf = (index: number) => (Math.min(index, RANKS.length - 1) + 1) as Rung;
/** The name of a rank by its index, in the voice of whoever has it: only the swordsman's speak of blades. Past the last name they are
 * numbered: Hồn Chủ, Hồn Chủ II, and so on. */
export function rankAt(t: Say, index: number): string {
  const beyond = index - (RANKS.length - 1), name = t(`glossary.rankName${rungOf(index)}`);
  return beyond > 0 ? `${name} ${roman(beyond + 1)}` : name;
}

/** What a Vietnamese name means, for whoever does not read it. In Vietnamese that is often the name once more, and then nothing. */
export const glossOf = (name: string, meaning: string): string => (meaning === name ? '' : meaning);

/** `Song Kình (twin strike)` in its two halves. Where the name is enough by itself, as in Vietnamese, the second is empty. */
export function halvesOf(name: string): [name: string, meaning: string] {
  const [, own = name, meaning = ''] = /^(.+) \((.+)\)$/.exec(name) ?? [];
  return [own, meaning];
}

/** What the name of a rank means. */
export const rankIn = (t: Say, index: number): string => glossOf(t(`glossary.rankName${rungOf(index)}`), t(`glossary.rank${rungOf(index)}`));

/** A number that has been written with a point, the way the language writes it. */
export const pointed = (t: Say, number: string): string => number.replace('.', t('common.point'));

/** 21 December 2026, where the player is. */
export const dayIn = (t: Say, at: number): string => t('common.day', { day: new Date(at) });

/**
 * The weeks of the leaderboard, and its trials, turn over at midnight in Greenwich, and it calls them by their date:
 * 2026-12-25. That is the date shown, wherever the player is.
 */
const dated = (day: string, later = 0): Date => {
  const at = new Date(`${day}T00:00`);
  at.setDate(at.getDate() + later);
  return at;
};
export const dayThere = (t: Say, day: string): string => t('common.day', { day: dated(day) });

/** 21 – 27 December 2026, from the Monday it begins on. */
export const weekThere = (t: Say, monday: string): string => t('common.week', { week: [dated(monday), dated(monday, 6)] });

/** ×1.84 */
export const times = (factor: number): string => `×${factor.toFixed(factor < 10 ? 2 : 1)}`;
