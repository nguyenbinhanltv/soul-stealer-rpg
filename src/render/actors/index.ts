/** Everything with a body: the ronin, those who rise against him, and the blades that fight for him. */
import type { RenderContext, SceneSystem } from '../contracts';
import { createBlades } from './blades';
import { Shape } from './body';
import { createCrane } from './crane';
import { createDragon, DRAGON_RIMS } from './dragon';
import { createEnemies } from './enemies';
import { shapeOf } from './enemyView';
import { createFerry } from './ferry';
import { createFox, FOX_RIMS } from './fox';
import { createGate } from './gate';
import { createGiant, GIANT_RIMS } from './giant';
import { createGrove } from './grove';
import { createGuardians } from './guardian';
import { createOssuary } from './ossuary';
import { createPlayer, RONIN_RIMS } from './player';
import { createRival } from './rival';

/** The ronin comes first: the systems after him read his anchors. */
export function createActorSystems(ctx: RenderContext): SceneSystem[] {
  const ronin = new Shape(ctx.assets, 'ronin', RONIN_RIMS);
  const warden = shapeOf(ctx, 'warden');
  const dragon = new Shape(ctx.assets, 'dragon', DRAGON_RIMS);
  const giant = new Shape(ctx.assets, 'giant', GIANT_RIMS);
  const fox = new Shape(ctx.assets, 'fox', FOX_RIMS);
  return [
    createPlayer(ctx, ronin),
    createEnemies(ctx, warden),
    createRival(ctx, ronin),
    createDragon(ctx, dragon),
    createGiant(ctx, giant),
    createFox(ctx, fox),
    createOssuary(ctx),
    createGuardians(ctx, { warden, ronin, dragon, giant, fox }),
    createGate(ctx),
    createGrove(ctx),
    createFerry(ctx),
    createCrane(ctx),
    createBlades(ctx),
  ];
}
