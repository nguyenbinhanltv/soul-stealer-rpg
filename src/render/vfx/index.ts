/** Everything combat throws into the air. Each effect reads the simulation and writes into shared batches. */
import type { RenderContext, SceneSystem } from '../contracts';
import { createArmyEffects } from './army';
import { createArts } from './arts';
import { createBars } from './bars';
import { createBeacon } from './beacon';
import { createBell } from './bell';
import { createBeyond } from './beyond';
import { createBolts } from './bolts';
import { createBonds } from './bonds';
import { createCoils } from './coils';
import { createCounters } from './counters';
import { createCraneEffects } from './crane';
import { createCrescents } from './crescents';
import { createDipper } from './dipper';
import { createDragonWaters } from './dragon';
import { createFerryEffects } from './ferry';
import { createFlourishes } from './flourishes';
import { createFormation } from './formation';
import { createFoxEffects } from './fox';
import { createGateEffects } from './gate';
import { createGhosts } from './ghosts';
import { createGiantEffects } from './giant';
import { createGroveEffects } from './grove';
import { createGuardEffects } from './guard';
import { createHomeward } from './homeward';
import { createHurls } from './hurls';
import { createIceEffects } from './ice';
import { createImpacts } from './impacts';
import { createClosing, createKit, createOpening } from './kit';
import { createIssen } from './issen';
import { createLightning } from './lightning';
import { createLockOn } from './lockon';
import { createLotuses } from './lotuses';
import { createMotions } from './motions';
import { createMyriad } from './myriad';
import { createNumbers } from './numbers';
import { createParry } from './parry';
import { createPages } from './pages';
import { createPassage } from './passage';
import { createPointing } from './pointing';
import { createRelics } from './relics';
import { createRideEffects } from './ride';
import { createRivalry } from './rivalry';
import { createRushes } from './rushes';
import { createScars } from './scars';
import { createSevered } from './severed';
import { createLastStroke } from './last';
import { createShockwaves } from './shockwaves';
import { createSlashes } from './slashes';
import { createSouls } from './souls';
import { createSpirits } from './spirits';
import { createSweeps } from './sweeps';
import { createTelegraphs } from './telegraphs';
import { createThrusts } from './thrusts';
import { createToads } from './toads';
import { createTollEffects } from './toll';
import { createTrails } from './trails';
import { createTraits } from './traits';
import { createWebs } from './webs';
import { createWindEffects } from './wind';
import { createWheel } from './wheel';

export function createVfxSystems(ctx: RenderContext): SceneSystem[] {
  const kit = createKit(ctx);
  return [
    createOpening(kit),
    createTelegraphs(kit),
    createLockOn(kit),
    createPointing(kit),
    createShockwaves(kit),
    createSlashes(kit),
    createTrails(kit),
    createCoils(kit),
    createPages(kit),
    createSpirits(kit),
    createSweeps(kit),
    createHomeward(kit),
    createThrusts(kit),
    createFormation(kit),
    createBell(kit),
    createTollEffects(kit),
    createCrescents(kit),
    createWheel(kit),
    createImpacts(kit),
    createScars(kit),
    createSevered(kit),
    createLastStroke(kit),
    createIssen(kit),
    createMyriad(kit),
    createCounters(kit),
    createRelics(kit),
    createArts(kit),
    createMotions(kit),
    createRideEffects(kit),
    createCraneEffects(kit),
    createGuardEffects(kit),
    createTraits(kit),
    createRushes(kit),
    createHurls(kit),
    createToads(kit),
    createWebs(kit),
    createGhosts(kit),
    createGateEffects(kit),
    createGroveEffects(kit),
    createFerryEffects(kit),
    createArmyEffects(kit),
    createIceEffects(kit),
    createWindEffects(kit),
    createRivalry(kit),
    createDragonWaters(kit),
    createGiantEffects(kit),
    createFoxEffects(kit),
    createLotuses(kit),
    createBonds(kit),
    createLightning(kit),
    createPassage(kit),
    createBeacon(kit),
    createSouls(kit),
    createBolts(kit),
    createDipper(kit),
    createParry(kit),
    createFlourishes(kit),
    createBars(kit),
    createNumbers(kit),
    createBeyond(kit),
    createClosing(kit),
  ];
}
