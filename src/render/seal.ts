/** The master of seals of the Tower as she is seen. Only fetched once somebody plays her, see callings.ts. */
import { isGliding } from '../game/seal';
import { WRITTEN_GHOSTS } from './actors/afterimages';
import { createFighter, type Who } from './actors/fighter';
import type { RenderContext } from './contracts';
import type { Figure } from './figures';

/** Trận sư, with her brush. All that she does goes by the name of its clip. A dash and Di Trận leave her in the air in ink. */
const transu: Omit<Who, 'model'> = {
  held: 'transu_reed',
  tip: 'socket_blade_tip',
  ghosts: WRITTEN_GHOSTS,
  clip: () => null,
  carried: ({ player }) => isGliding(player),
};
export const createFigure = (ctx: RenderContext, model: Figure) => createFighter(ctx, { ...transu, model });
export { createCircles as createEffects } from './vfx/circles';
