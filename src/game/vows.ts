/**
 * Tầng Kiếp: whoever has come far enough swears one to three of the oaths before he sets out, and they hold from the first wave
 * on (`state.vows`). They give what they do when a black lotus asks for one (oaths.ts, `state.oath`), and take more. It may still
 * add one of those that are left. So whatever an oath does asks here whether it holds, and all numbers are in `SWORN`.
 */
import { OATH_ORDER, SWORN } from './config';
import { Math } from './exact';
import type { OathId, SimState } from './types';
import type { World } from './world';

type Swearer = { readonly state: Readonly<Pick<SimState, 'oath' | 'vows'>> };
export const isSworn = ({ state: { oath, vows } }: Swearer, id: OathId): boolean => oath === id || vows.includes(id);

type Burdens = { soulless: 'heal' | 'mend'; frail: 'health' | 'growth'; hunted: 'haste' | 'wounds' };
/** What one of them takes, as a factor. It takes more from whoever has sworn it before he set out. */
export function burden<Id extends OathId>({ state: { oath, vows } }: Swearer, id: Id, what: Burdens[Id]): number {
  const sworn: { readonly [what: string]: unknown; readonly vowed: { readonly [what: string]: number } } = SWORN[id];
  return vows.includes(id) ? sworn.vowed[what] : oath === id ? (sworn[what] as number) : 1;
}

/** He has more health for good. Returns how much, which is less for whoever holds his life lightly from the first wave on. */
export function strengthen(w: World, health: number): number {
  const more = Math.round(health * burden(w, 'frail', 'growth'));
  w.state.player.maxHp += more;
  return more;
}

/** Each of them once, always in the same order. */
export const vowsIn = (sworn: readonly string[]): readonly OathId[] => OATH_ORDER.filter((id) => sworn.includes(id));

/** As one number, a bit for each: that is how a tape and a board write them down. */
export const markOf = (vows: readonly OathId[]): number => OATH_ORDER.reduce((mark, id, i) => mark | (vows.includes(id) ? 1 << i : 0), 0);
export const vowsOf = (mark: number): readonly OathId[] => OATH_ORDER.filter((_, i) => mark & (1 << i));
