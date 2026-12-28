import type { Family } from './build';
import type { Calling } from './callings';
import { frameData } from './moves';

/** In a match only the calling counts, not what somebody has earned. What a blow takes and how far it reaches, how near the
 * enemy has to be to begin one by hand and by itself, from where on the second button can be used, what is left of the
 * walking speed while either is on its way, and what that button takes next to a swordsman's. The numbers were found by
 * letting the players of `tests/world/duels.ts` fight, until no calling came out ahead. */
export const bouts = {
  sword: { power: 11, reach: 3.1, near: 3.6, auto: 2.6, far: 11, stride: 0.35, force: 1 },
  fist: { power: 14, reach: 2.4, near: 2.9, auto: 2, far: 8, stride: 0.5, force: 1.08 },
  seal: { power: 9, reach: 4.5, near: 5, auto: 4, far: 7.5, stride: 0.35, force: 1 },
} as const satisfies Record<Calling, object>;
/** What the second button of a swordsman takes. */
export const grave: Record<Family, number> = { slash: 22, crush: 27, pierce: 24 };
/** Ticks before the blow at which it stops following its target: a rush sets off, a circle stays where it lies. */
export const settles = { fist: frameData.fist.rush.startup, seal: 26 } as const;
/** Metres to either side of a rush and ahead of where it ends, a little more than anybody walks after it has settled. */
export const lane = 1.6,
  palm = 2.7;
