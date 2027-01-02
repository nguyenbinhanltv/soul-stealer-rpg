/** What comes along with a blow (grit, soot, spray, torn paper) tells more about it while it is the only one. Where half a dozen strike at once it only hides who does. */
import type { SimState } from '../../game/types';

/** Metres round the ronin, and between how many foes there the by-work goes from all of it to what is left of it. */
const NEAR = 7;
const FEW = 2;
const MANY = 6;
const LEFT = 0.25;

/** The share of by-work that a blow of a common foe may have now, from 1 down to `LEFT`. */
export function calm({ enemies, player }: Readonly<SimState>): number {
  let near = 0;
  for (const { anim, x, z } of enemies) if (anim !== 'death' && Math.hypot(x - player.x, z - player.z) < NEAR) near++;
  return 1 - (1 - LEFT) * Math.min(1, Math.max(0, near - FEW) / (MANY - FEW));
}
