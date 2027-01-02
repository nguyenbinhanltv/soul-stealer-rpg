import { createSchoolMarks } from './school';
import { Latecomer } from '../late';
/** Everything combat throws into the air. Each effect reads the simulation and writes into shared batches. */
import type { RenderContext, SceneSystem } from '../contracts';
import { flags } from '../../flags';
import { effectsOf, ofCalling } from '../callings';
import { createArts } from './arts';
import { createBars } from './bars';
import { createBeacon } from './beacon';
import { createBeckons } from './beckons';
import { createBell } from './bell';
import { createBeyond } from './beyond';
import { createBolts } from './bolts';
import { createBonds } from './bonds';
import { createCoils } from './coils';
import { createCounters } from './counters';
import { createCrafts } from './crafts';
import { createCrescents } from './crescents';
import { createDipper } from './dipper';
import { createFlourishes } from './flourishes';
import { createFormation } from './formation';
import { createGroveEffects } from './grove';
import { createGuardEffects } from './guard';
import { createHomeward } from './homeward';
import { createHurls } from './hurls';
import { createIceEffects } from './ice';
import { createImpacts } from './impacts';
import { createClosing, createKit, createOpening } from './kit';
import { createIssen } from './issen';
import { createSwordLayers } from './layered';
import { createLightning } from './lightning';
import { createLockOn } from './lockon';
import { createMoonlit } from './moonlit';
import { createSwells } from './swells';
import { createWinded } from './winded';
import { createLotuses } from './lotuses';
import { createMotions } from './motions';
import { createMyriad } from './myriad';
import { createJaws } from './jaws';
import { createMaples } from './maples';
import { createMends } from './mends';
import { createNumbers } from './numbers';
import { createParry } from './parry';
import { createPages } from './pages';
import { createPassage } from './passage';
import { createPointing } from './pointing';
import { createRelics } from './relics';
import { createRideEffects } from './ride';
import { createRivalry } from './rivalry';
import { createRushes } from './rushes';
import { createLanterns } from './lanterns';
import { createFangs } from './fangs';
import { createHandprints } from './handprints';
import { createRakes } from './rakes';
import { createReaps } from './reaps';
import { createScars } from './scars';
import { createSlabs } from './slabs';
import { createSevered } from './severed';
import { createLastStroke } from './last';
import { createShockwaves } from './shockwaves';
import { createSlashes } from './slashes';
import { createPounces } from './pounces';
import { createSpits } from './spits';
import { createSouls } from './souls';
import { createSpirits } from './spirits';
import { createSweeps } from './sweeps';
import { createTelegraphs } from './telegraphs';
import { createThrusts } from './thrusts';
import { createTollEffects } from './toll';
import { createTrails } from './trails';
import { createTraits } from './traits';
import { createWindEffects } from './wind';
import { createWheel } from './wheel';

export function createVfxSystems(ctx: RenderContext) {
  const kit = createKit(ctx);
  let effects: typeof import('./encounters');
  const loadEffects = async () => { effects = await import('./encounters'); };
  // Use the same clock, batches and draw order as the rest of the effects.
  const late = (name: keyof typeof effects) =>
    new Latecomer(ctx, name, (stage) => effects[name]({ ...kit, ctx: stage }));
  const systems: SceneSystem[] = [
    createOpening(kit),
    createSchoolMarks(kit),
    createTelegraphs(kit),
    ...(flags.swells ? [createSwells(kit)] : []),
    createLockOn(kit),
    ...(flags.winded ? [createWinded(kit)] : []),
    ...(flags.moonlit ? [createMoonlit(kit)] : []),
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
    ...(kit.deep ? [createSwordLayers(kit, kit.deep)] : []),
    createScars(kit),
    createSevered(kit),
    createLastStroke(kit),
    createIssen(kit),
    late('createMoon'),
    ofCalling(ctx, 'sword', 'myriad', (stage) => createMyriad({ ...kit, ctx: stage })),
    createCounters(kit),
    createRelics(kit),
    createArts(kit),
    createMotions(kit),
    createRideEffects(kit),
    late('createCraneEffects'),
    createGuardEffects(kit),
    createTraits(kit),
    createRushes(kit),
    createHurls(kit),
    late('createToads'),
    late('createWebs'),
    late('createGhosts'),
    late('createGateEffects'),
    createGroveEffects(kit),
    late('createFerryEffects'),
    late('createArmyEffects'),
    createIceEffects(kit),
    createWindEffects(kit),
    createRivalry(kit),
    late('createDragonWaters'),
    late('createGiantEffects'),
    late('createFoxEffects'),
    createLotuses(kit),
    createBonds(kit),
    createLightning(kit),
    createPassage(kit),
    createBeacon(kit),
    createSouls(kit),
    createBolts(kit),
    ...(flags.savage ? [createSpits(kit), createPounces(kit), createSlabs(kit), createRakes(kit), createReaps(kit), createLanterns(kit), createHandprints(kit), createFangs(kit), createMaples(kit), createJaws(kit), createCrafts(kit)] : []),
    createDipper(kit),
    createParry(kit),
    createFlourishes(kit),
    ...(flags.mends ? [createMends(kit)] : []),
    createBars(kit),
    createNumbers(kit),
    createBeyond(kit),
    ...(flags.beckons ? [createBeckons(kit)] : []),
    ...effectsOf(kit),
    createClosing(kit),
  ];
  return { systems, loadEffects };
}
