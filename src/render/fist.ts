/** The fist fighter of the Tower as he is seen. Only fetched once somebody plays him, see callings.ts. */
import type { SimState } from '../game/types';
import { skills } from '../world/crafts/fist';
import { secondsOf } from '../world/frames';
import { createFighter, type Who } from './actors/fighter';
import type { RenderContext } from './contracts';
import type { Figure } from './figures';

/** A blow goes through both his arms, and for that long he shows how he took it. */
const TAKES = skills.ward_hit.part;
const isTaking = (fist: SimState['fist']) => !!fist?.ward && fist.ward.struck >= 0 && fist.ward.struck < TAKES.takes;

/** Thốn Lôi is the first two thirds of the clip in which he drives a fist straight ahead. */
const DRIVES = skills.thunder.part!;

/** Võ phu, with the cloth around his fists. */
const vophu: Omit<Who, 'model'> = {
  held: 'vophu_cloth',
  tip: 'socket_hand_R',
  clip({ player, fist }) {
    if (player.action === 'thunder') return 'thrust';
    if (player.action !== 'ward') return null;
    return isTaking(fist) || !fist?.ward || fist.ward.age < skills.ward.startup ? 'ward' : 'ward_hold';
  },
  // Bare feet leave wind and dust, see vfx/fists.ts.
  carried: () => false,
  // The ward goes by a clock of its own.
  pace({ fist, player }, clip) {
    if (player.action === 'thunder') return { part: [DRIVES.from, DRIVES.to], age: player.actionTime, seconds: secondsOf(DRIVES.takes), begun: 0 };
    if (clip !== 'ward' || !fist?.ward) return null;
    const { age, notches, struck } = fist.ward;
    if (isTaking(fist)) return { part: [TAKES.from, TAKES.to], age: secondsOf(struck), seconds: secondsOf(TAKES.takes), begun: notches };
    return { part: [0, skills.ward.startup], age: secondsOf(age), seconds: secondsOf(skills.ward.startup), begun: notches };
  },
};
export const createFigure = (ctx: RenderContext, model: Figure) => createFighter(ctx, { ...vophu, model });
export { createFists as createEffects } from './vfx/fists';
