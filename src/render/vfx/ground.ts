/** What a blow lands on: the stone dais in the middle, and the pond around it. */
import type { BiomeId } from '../../game/types';

/** Outer edge of the dais in diorama.glb, in metres. */
const DAIS = 6.1;

export type Ground = 'stone' | 'water' | 'ice';

export const groundAt = (x: number, z: number, season: BiomeId): Ground => {
  if (x * x + z * z < DAIS * DAIS) return 'stone';
  return season === 'winter' ? 'ice' : 'water';
};
