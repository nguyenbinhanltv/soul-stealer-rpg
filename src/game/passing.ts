/** Who is on his way faster than anything on the pond can hold, tread on or push. */
import { isRushing } from './fist';
import { isPiercing } from './thrust';
import type { PlayerState } from './types';

/** Behind the point of his sword, or behind his palms. */
export const isUnderWay = (player: Readonly<PlayerState>): boolean => isPiercing(player) || isRushing(player);
