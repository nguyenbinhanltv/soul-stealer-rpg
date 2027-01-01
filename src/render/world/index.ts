/** The scenery: everything that is there before anyone moves. */
import { flags } from '../../flags';
import type { RenderContext, SceneSystem } from '../contracts';
import { createDiorama } from './diorama';
import { createFlora } from './flora';
import { createFoliage } from './foliage';
import { createGale } from './gale';
import { createGreatBell } from './greatBell';
import { createHush } from './hush';
import { createLamps } from './lamps';
import { createLanterns } from './lanterns';
import { createLights } from './lights';
import { createMist } from './mist';
import { createRain } from './rain';
import { createReflections } from './reflections';
import { createRing } from './ring';
import { createSky } from './sky';
import { createWater } from './water';
import { createWeather } from './weather';

export function createWorldSystems(ctx: RenderContext): SceneSystem[] {
  const sky = createSky(ctx);
  return [
    sky,
    createReflections(ctx, sky.dome),
    createLights(ctx),
    ...(flags.nightfall ? [createHush(ctx)] : []),
    createDiorama(ctx),
    createLanterns(ctx),
    ...(flags.lamps ? [createLamps(ctx)] : []),
    createGreatBell(ctx),
    createRing(ctx),
    createFoliage(ctx),
    createFlora(ctx),
    createWeather(ctx),
    createGale(ctx),
    createRain(ctx),
    createWater(ctx),
    createMist(ctx),
  ];
}
