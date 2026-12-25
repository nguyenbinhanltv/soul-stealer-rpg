/** Which omen hangs over a wave, and what it changes for those who ask. How each runs its course is told in omens.ts. */
import { BLOOD, ECLIPSE, OMEN_ORDER, OMENS_FROM, SWORN, zoneOf } from './config';
import { Math } from './exact';
import type { OmenId } from './types';
import type { World } from './world';

/** The seed decides where a run begins in the round, and which way round it goes. */
export function omenOf(seed: number, wave: number): OmenId | null {
  const zone = zoneOf(wave);
  if (zone < OMENS_FROM) return null;
  const count = OMEN_ORDER.length;
  const start = Math.abs(Math.trunc(seed));
  const way = start % 2 === 0 ? 1 : count - 1;
  return OMEN_ORDER[(Math.floor(start / 2) + (zone - OMENS_FROM) * way) % count];
}

/** How much faster enemies are on their feet, and ready for their next attack. */
export const haste = (w: World) => (w.state.omen?.id === 'blood' ? BLOOD.speed : 1) * (w.state.oath === 'hunted' ? SWORN.hunted.haste : 1);

/** How much more a soul mends. */
export const mercy = (w: World) => (w.state.omen?.id === 'blood' ? BLOOD.heal : 1);

/** What the light of the one lantern does for his blows, and the dark against them. */
export function guidance(w: World): number {
  const { omen } = w.state;
  if (omen?.id !== 'eclipse') return 1;
  return omen.lit ? ECLIPSE.lit : ECLIPSE.dark;
}
