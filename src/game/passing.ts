/** Who is on his way faster than anything on the pond can hold, tread on or push. */
import { isRushing } from './fist';
import { isGliding } from './seal';
import { isPiercing } from './thrust';
import type { PlayerState } from './types';

/** Behind the point of his sword, or behind his palms, or in the ink between two places. */
export const isUnderWay = (player: Readonly<PlayerState>): boolean => isPiercing(player) || isRushing(player) || isGliding(player);
