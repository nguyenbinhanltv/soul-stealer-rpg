/** What a blow lands on: the stone dais in the middle, and the pond around it. */
import type { BiomeId } from '../../game/types';

/** Outer edge of the dais in diorama.glb, in metres. */
export const DAIS = 6.1;

export type Ground = 'stone' | 'water' | 'ice';

/** `flooded`: the dragon is about, and neither stone nor ice is above the water. */
export const groundAt = (x: number, z: number, season: BiomeId, flooded = false): Ground => {
  if (flooded) return 'water';
  if (x * x + z * z < DAIS * DAIS) return 'stone';
  return season === 'winter' ? 'ice' : 'water';
};
