/** Everything with a body: the ronin, those who rise against him, and the blades that fight for him. */
import type { RenderContext, SceneSystem } from '../contracts';
import { Latecomer, lazily } from '../late';
import { createArmy } from './army';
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
import { createIce } from './ice';
import { createOssuary } from './ossuary';
import { createPlayer, RONIN_RIMS } from './player';
import { createRival } from './rival';
import { createWhirls } from './whirls';

/** The ronin comes first: the systems after him read his anchors. Those who are met later in a run come after the title. */
export function createActorSystems(ctx: RenderContext): SceneSystem[] {
  const ronin = new Shape(ctx.assets, 'ronin', RONIN_RIMS);
  const warden = lazily(() => shapeOf(ctx, 'warden'));
  const dragon = lazily(() => new Shape(ctx.assets, 'dragon', DRAGON_RIMS));
  const giant = lazily(() => new Shape(ctx.assets, 'giant', GIANT_RIMS));
  const fox = lazily(() => new Shape(ctx.assets, 'fox', FOX_RIMS));
  const late = (name: string, build: (ctx: RenderContext) => SceneSystem) => new Latecomer(ctx, name, build);
  return [
    createPlayer(ctx, ronin),
    createEnemies(ctx, ['husk', 'wisp', 'kasa', 'brute']),
    late('late enemies', (its) => createEnemies(its, ['toad', 'spider', 'mada', 'warden'], warden())),
    createRival(ctx, ronin),
    late('dragon', (its) => createDragon(its, dragon())),
    late('giant', (its) => createGiant(its, giant())),
    late('fox', (its) => createFox(its, fox())),
    late('ossuary', createOssuary),
    late('guardians', (its) => createGuardians(its, { warden: warden(), ronin, dragon: dragon(), giant: giant(), fox: fox() })),
    late('gate', createGate),
    createGrove(ctx),
    late('ferry', createFerry),
    late('army', createArmy),
    createIce(ctx),
    createWhirls(ctx),
    late('crane', createCrane),
    createBlades(ctx),
  ];
}
