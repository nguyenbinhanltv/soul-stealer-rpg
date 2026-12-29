import { HZ } from '../../src/world/protocol';
import type { Fighter } from '../../src/world/hits';
import type { Zone } from '../../src/world/zone';

export const fire = { reach: 1.8, lies: 2.5 * HZ, burn: 4, every: 40 };
/** Fire wears down and never fells. It breaks no guard and no cut, and gives no moment of safety either. Says whether it
 * has taken anything. */
export function scorch(z: Zone, p: Fighter) {
  const taken = Math.min(p.hp - 1, fire.burn);
  if (p.immune > z.t || taken <= 0) return false;
  p.hp -= taken;
  z.emit('hit', p, taken);
  return true;
}
