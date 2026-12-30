/** Everything with a body: whoever the player is, those who rise against him, and the blades that fight for him. */
import type { RenderContext, SceneSystem } from '../contracts';
import { figuresOf, ofCalling } from '../callings';
import { Latecomer, lazily } from '../late';
import { createBlades } from './blades';
import { Shape } from './body';
import { createDecoy } from './decoy';
import { createEnemies } from './enemies';
import { shapeOf } from './enemyView';
import { createGrove } from './grove';
import { createIce } from './ice';
import { createPlayer, RONIN_RIMS } from './player';
import { createRival } from './rival';
import { createWhirls } from './whirls';

/** Whoever the player is comes first: the systems after him read his anchors. Those who are met later in a run come after the title. */
export function createActorSystems(ctx: RenderContext) {
  let bosses: typeof import('./bosses');
  const loadBosses = async () => { bosses = await import('./bosses'); };
  const ronin = lazily(() => new Shape(ctx.assets, 'ronin', RONIN_RIMS));
  const warden = lazily(() => shapeOf(ctx, 'warden'));
  const dragon = lazily(() => new Shape(ctx.assets, 'dragon', bosses.DRAGON_RIMS));
  const giant = lazily(() => new Shape(ctx.assets, 'giant', bosses.GIANT_RIMS));
  const fox = lazily(() => new Shape(ctx.assets, 'fox', bosses.FOX_RIMS));
  const late = (name: string, build: (ctx: RenderContext) => SceneSystem) => new Latecomer(ctx, name, build);
  const systems = [
    ofCalling(ctx, 'sword', 'figure', (its) => createPlayer(its, ronin())),
    ...figuresOf(ctx),
    createDecoy(ctx),
    createEnemies(ctx, ['husk', 'wisp']),
    late('late enemies', (its) => createEnemies(its, ['kasa', 'brute', 'toad', 'spider', 'mada', 'warden'], warden())),
    ofCalling(ctx, 'sword', 'rival', (its) => createRival(its, ronin()), true),
    late('dragon', (its) => bosses.createDragon(its, dragon())),
    late('giant', (its) => bosses.createGiant(its, giant())),
    late('fox', (its) => bosses.createFox(its, fox())),
    late('ossuary', (its) => bosses.createOssuary(its)),
    late('guardians', (its) => bosses.createGuardians(its, { warden: warden(), dragon: dragon(), giant: giant(), fox: fox() })),
    late('guardian rival', (its) => bosses.createGuardians(its, { rival: ronin() })),
    late('gate', (its) => bosses.createGate(its)),
    createGrove(ctx),
    late('ferry', (its) => bosses.createFerry(its)),
    late('army', (its) => bosses.createArmy(its)),
    createIce(ctx),
    createWhirls(ctx),
    late('crane', (its) => bosses.createCrane(its)),
    createBlades(ctx),
  ];
  return { systems, loadBosses };
}
