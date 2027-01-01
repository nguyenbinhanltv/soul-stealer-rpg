/** Everything with a body: whoever the player is, those who rise against him, and the blades that fight for him. */
import { flags } from '../../flags';
import type { SimState } from '../../game/types';
import type { RenderContext, SceneSystem } from '../contracts';
import { figuresOf, ofFigure } from '../callings';
import { figuresIn, reflectionOf } from '../figures';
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
import type { WorkshopArt } from '../workshops/art';
import { createWorkshopActors } from '../workshops/actors';

/** Whoever the player is comes first: the systems after him read his anchors. Those who are met later in a run come after the title. */
export function createActorSystems(ctx: RenderContext, workshopArt: WorkshopArt) {
  let bosses: typeof import('./bosses');
  const loadBosses = async () => { bosses = await import('./bosses'); };
  const swordsmen = figuresIn('sword').map((figure) => ({
    figure,
    shape: lazily(() => new Shape(ctx.assets, figure, RONIN_RIMS)),
    /** Whether Tâm Ma has his looks. */
    mirrored: (sim: Readonly<SimState>) => reflectionOf(sim.calling, ctx.self?.body) === figure,
  }));
  const warden = lazily(() => shapeOf(ctx, 'warden'));
  const dragon = lazily(() => new Shape(ctx.assets, 'dragon', flags.savage ? { ...bosses.DRAGON_RIMS, scales: bosses.DRAGON_RIMS.default, eyes: 1 } : bosses.DRAGON_RIMS));
  const giant = lazily(() => new Shape(ctx.assets, 'giant', bosses.GIANT_RIMS));
  const fox = lazily(() => new Shape(ctx.assets, 'fox', bosses.FOX_RIMS));
  const late = (name: string, build: (ctx: RenderContext) => SceneSystem) => new Latecomer(ctx, name, build);
  const systems = [
    ...swordsmen.map(({ figure, shape }) => ofFigure(ctx, figure, 'figure', (its) => createPlayer(its, shape(), figure))),
    ...figuresOf(ctx),
    createDecoy(ctx),
    createEnemies(ctx, ['husk', 'wisp']),
    createWorkshopActors(ctx, workshopArt),
    late('late enemies', (its) => createEnemies(its, ['kasa', 'brute', 'toad', 'spider', 'mada', 'warden'], warden())),
    ...swordsmen.map(({ figure, shape, mirrored }) => ofFigure(ctx, figure, 'rival', (its) => createRival(its, shape(), figure), mirrored)),
    late('dragon', (its) => bosses.createDragon(its, dragon())),
    late('giant', (its) => bosses.createGiant(its, giant())),
    late('fox', (its) => bosses.createFox(its, fox())),
    late('ossuary', (its) => bosses.createOssuary(its)),
    late('guardians', (its) => bosses.createGuardians(its, { warden: warden(), dragon: dragon(), giant: giant(), fox: fox() })),
    ...swordsmen.map(({ figure, shape, mirrored }) => new Latecomer(ctx, `guardian ${figure}`, (its) => bosses.createGuardians(its, { rival: shape() }, figure), mirrored)),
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
