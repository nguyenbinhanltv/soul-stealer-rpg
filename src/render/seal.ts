/** The master of seals of the Tower as she is seen. Only fetched once somebody plays her, see callings.ts. */
import { skills } from '../world/crafts/seal';
import { secondsOf } from '../world/frames';
import { WRITTEN_GHOSTS } from './actors/afterimages';
import { createFighter, type Who } from './actors/fighter';
import type { RenderContext } from './contracts';
import type { Figure } from './figures';

/** Điểm Tinh is the beginning of the clip in which she draws a circle. */
const DABS = skills.star.part!;

/** Trận sư, with her brush. All else that she does goes by the name of its clip. A dash leaves her in the air in ink. */
const transu: Omit<Who, 'model'> = {
  held: 'transu_reed',
  tip: 'socket_blade_tip',
  ghosts: WRITTEN_GHOSTS,
  clip: ({ player }) => (player.action === 'star' ? 'inscribe' : null),
  carried: () => false,
  pace: ({ player }) => (player.action === 'star' ? { part: [DABS.from, DABS.to], age: player.actionTime, seconds: secondsOf(DABS.takes), begun: 0 } : null),
};
export const createFigure = (ctx: RenderContext, model: Figure) => createFighter(ctx, { ...transu, model });
export { createCircles as createEffects } from './vfx/circles';
