/** How the screen shows the skills of every calling, joined. Each has a file of its own, and nothing in one of them knows of another. */
import type { Calling } from '../../world/callings';
import type { IconName } from '../parts/icons';
import { fist } from './fist';
import type { Look } from './look';
import { seal } from './seal';
import { sword } from './sword';

export const looks: Record<Calling, Look> = { sword, fist, seal };
/** The sign of a blow of his, and of what stands in for the flying swords. */
export const BLOWS = {
  sword: ['slash', 'volley'],
  fist: ['fist', 'rush'],
  seal: ['brush', 'array'],
} as const satisfies Record<Calling, readonly IconName[]>;
