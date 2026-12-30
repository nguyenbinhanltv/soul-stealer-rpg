/** The faces of those who fight, large. A page fetches only the ones that it shows. */
import type { Calling } from '../../world/callings';
import fist from './fist.png';
import seal from './seal.png';
import sword from './sword.png';

export const portraits: Readonly<Record<Calling, string>> = { sword, fist, seal };
