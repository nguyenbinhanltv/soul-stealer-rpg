/** What the seed of a run holds in store: which lord ends a zone, and which omen hangs over a wave. How omens run their course is told in omens.ts. */
import { BLOOD, ECLIPSE, OMEN_ORDER, OMENS_FROM, SWORN, zoneOf } from './config';
import { Math } from './exact';
import { isDaily, dailyTerms } from './daily';
import type { LordKind, OmenId } from './types';
import type { World } from './world';

/** The seed decides where a run begins in the round, and which way round it goes. The trial of the day has one omen from beginning to end. */
export function omenOf(seed: number, wave: number): OmenId | null {
  if (isDaily(seed)) return dailyTerms(seed).omen;
  const zone = zoneOf(wave);
  if (zone < OMENS_FROM) return null;
  const count = OMEN_ORDER.length;
  const start = Math.abs(Math.trunc(seed));
  const way = start % 2 === 0 ? 1 : count - 1;
  return OMEN_ORDER[(Math.floor(start / 2) + (zone - OMENS_FROM) * way) % count];
}

/** Whoever holds the last wave of a zone. The warden is always the first. The seed decides in what order the others follow. */
const OTHERS: readonly LordKind[] = ['rival', 'dragon', 'giant'];

/** Four of them take turns over four seasons, and begin one further on in every round: so in time everyone is met in every season, and nobody twice in a row. */
export function lordOf(seed: number, wave: number): LordKind {
  const passed = zoneOf(wave) - 1;
  const turn = (passed + Math.floor(passed / 4)) % 4;
  if (turn === 0) return 'warden';
  const start = Math.abs(Math.trunc(seed));
  const way = Math.floor(start / 3) % 2 === 0 ? 1 : 2;
  return OTHERS[(start + (turn - 1) * way) % OTHERS.length];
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
