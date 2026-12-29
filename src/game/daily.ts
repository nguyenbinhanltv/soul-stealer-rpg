/**
 * Nhật Luyện, the trial of the day: one run for everybody, dealt by the board. Its seed bears a mark, and with the mark
 * the seed decides everything he could otherwise choose but his calling: the season it begins in, his arms, and one omen
 * that hangs over it from the first wave to the last. So the board needs to know nothing about it but the seed.
 */
import { ARMS_ORDER, BIOME_ORDER, OMEN_ORDER } from './config';
import { Math } from './exact';
import type { ArmsId, BiomeId, OmenId } from './types';

/** The upper half of the seed. The board deals it for these runs only (server/protocol.ts). */
export const DAILY_MARK = 0xda1e;

export interface DailyTerms {
  biome: BiomeId;
  arms: ArmsId;
  omen: OmenId;
}

export const isDaily = (seed: number): boolean => seed >>> 16 === DAILY_MARK;

/** The lower half of the seed, taken apart. */
export function dailyTerms(seed: number): DailyTerms {
  let rest = seed & 0xffff;
  const pick = <T>(list: readonly T[]): T => {
    const one = list[rest % list.length];
    rest = Math.floor(rest / list.length);
    return one;
  };
  return { biome: pick(BIOME_ORDER), omen: pick(OMEN_ORDER), arms: pick(ARMS_ORDER) };
}
