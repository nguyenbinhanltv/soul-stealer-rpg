/** Everything with a body: the ronin, those who rise against him, and the blades that fight for him. */
import type { RenderContext, SceneSystem } from '../contracts';
import { createBlades } from './blades';
import { Shape } from './body';
import { createCrane } from './crane';
import { createDragon } from './dragon';
import { createEnemies } from './enemies';
import { createGate } from './gate';
import { createPlayer, RONIN_RIMS } from './player';
import { createRival } from './rival';

/** The ronin comes first: the systems after him read his anchors. */
export function createActorSystems(ctx: RenderContext): SceneSystem[] {
  const ronin = new Shape(ctx.assets, 'ronin', RONIN_RIMS);
  return [createPlayer(ctx, ronin), createEnemies(ctx), createRival(ctx, ronin), createDragon(ctx), createGate(ctx), createCrane(ctx), createBlades(ctx)];
}
