/** Everything with a body: the ronin, those who rise against him, and the blades that fight for him. */
import type { RenderContext, SceneSystem } from '../contracts';
import { createBlades } from './blades';
import { createEnemies } from './enemies';
import { createPlayer } from './player';

/** The ronin comes first: the systems after him read his anchors. */
export function createActorSystems(ctx: RenderContext): SceneSystem[] {
  return [createPlayer(ctx), createEnemies(ctx), createBlades(ctx)];
}
