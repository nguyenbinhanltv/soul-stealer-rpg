/** Everything with a body: the ronin, those who rise against him, and the blades that fight for him. */
import type { RenderContext, SceneSystem } from '../contracts';
import { createBlades } from './blades';
import { Shape } from './body';
import { createCrane } from './crane';
import { createDragon, DRAGON_RIMS } from './dragon';
import { createEnemies } from './enemies';
import { shapeOf } from './enemyView';
import { createGate } from './gate';
import { createGuardians } from './guardian';
import { createPlayer, RONIN_RIMS } from './player';
import { createRival } from './rival';

/** The ronin comes first: the systems after him read his anchors. */
export function createActorSystems(ctx: RenderContext): SceneSystem[] {
  const ronin = new Shape(ctx.assets, 'ronin', RONIN_RIMS);
  const warden = shapeOf(ctx, 'warden');
  const dragon = new Shape(ctx.assets, 'dragon', DRAGON_RIMS);
  return [
    createPlayer(ctx, ronin),
    createEnemies(ctx, warden),
    createRival(ctx, ronin),
    createDragon(ctx, dragon),
    createGuardians(ctx, { warden, ronin, dragon }),
    createGate(ctx),
    createCrane(ctx),
    createBlades(ctx),
  ];
}
