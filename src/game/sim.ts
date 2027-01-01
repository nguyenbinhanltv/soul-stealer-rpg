/** Puts the simulation together: one step per tick, resets, and the debug shortcuts. */
import { combatPool, releaseReturn, releaseShot } from './combatPool';
import { updateArmy } from './army';
import { ageIce, updateIce } from './ice';
import { addBlade, dropWeakest, updateArsenal } from './arsenal';
import { letFly } from './bolts';
import { createBlade, rememberPose, setBladePhase } from './blade';
import { beginOffer, bless } from './blessings';
import { callingOf, CALLINGS } from './callings';
import { ARMS, DUEL, INTERMISSION, MAX_BLADES, rankFrom, SOUL, TICK, VOLLEY } from './config';
import { updateCores } from './cores';
import { callCrane, mournFor, rememberCrane, updateCrane } from './crane';
import { updateCrescents } from './crescent';
import { raise, updateEnemies } from './enemies';
import { defeat, isAlive } from './enemies/common';
import { dailyTerms, isDaily } from './daily';
import { callOut, updateDuel } from './duel';
import { Math } from './exact';
import { resetFan, snapToFan } from './fan';
import { direct, giveGround, hang, holdStill, presentBlade } from './gallery';
import { updateFerry } from './ferry';
import { growOn, updateGrove } from './grove';
import { armored, guardTicks } from './schoolCombat';
import { canLink } from './actionTimeline';
import { enroll } from './schoolBuild';
import { swordArts } from './arts';
import { dismiss, takeLord, updateGuard } from './guard';
import { advanceWarnings, updateHazards } from './hazards';
import { updateLock } from './lock';
import { countDown } from './math';
import { advanceOmen, seekLight } from './omens';
import { swear, takeUp } from './oaths';
import { advanceOrdeal, beginOrdeal } from './ordeal';
import { freeOrbs, updateOrbs } from './orbs';
import { restInPeace, updatePlayer } from './player';
import { drainFervor, refreshMultipliers } from './progression';
import { gatherIntent } from './myriad';
import { updateRelics } from './relics';
import { isRiding, leapOff } from './ride';
import { Rng } from './rng';
import { openFloor } from './workshops/route';
import { playWorkshop, clearHazards, lessonInput } from './workshops/play';
import { omenOf } from './signs';
import { flow } from './still';
import { updateToll } from './toll';
import { updateReturned } from './turning';
import type { BladeArchetype, BladeTier, CallingId, EnemyKind, Exhibit, GameEvent, OathId, PlayerInput, RunOptions, Sim } from './types';
import { setAction, wearMail } from './vitals';
import { vowsIn } from './vows';
import { beginVigil, keepVigil, updateBlades } from './volley';
import { changeSeason, startWave, updateWaves } from './waves';
import { weighFervor } from './wheel';
import { updateFox } from './maze';
import { ageWebs, updateWebs } from './webs';
import { ageWind, updateWind } from './wind';
import { createBlessings, createCrane, createFormation, createGuard, createIntent, createMyriad, createPlayer, createRide, createStill, createToll, createWind, createWorld, emit, findEnemy, type World } from './world';

type BladeSet = readonly (readonly [BladeArchetype, BladeTier])[];

const TITLE_FACING = 0.4;
const TITLE_BLADES: BladeSet = [
  ['slash', 3],
  ['pierce', 2],
  ['crush', 3],
  ['pierce', 4],
  ['slash', 2],
];
const FIRST_INTERMISSION = 1.8;
/** An enemy's hit flash fades within this many seconds. */
const FLASH_TIME = 0.18;

// --- One tick -------------------------------------------------------------------

/** Remembers where everything was, and lets clocks and fading marks run on. The enemies follow if they take a step, too. */
function beginTick(w: World, foesMove: boolean): void {
  const { state } = w;
  const { player } = state;
  state.tick++;
  const school = state.school;
  if (school && state.tick >= school.recoverAt && school.poise < school.stats.poise) {
    school.poise = Math.min(school.stats.poise, school.poise + .5);
  }
  if (state.decoy && state.tick >= state.decoy.until) delete state.decoy;
  state.time += TICK;
  player.px = player.x;
  player.pz = player.z;
  player.actionTime += TICK;
  for (const blade of state.blades) {
    rememberPose(blade);
    blade.phaseTime += TICK;
    blade.evolveLeft = countDown(blade.evolveLeft);
  }
  for (const enemy of state.enemies) enemy.flash = Math.max(0, enemy.flash - TICK / FLASH_TIME);
  for (const orb of state.orbs) {
    orb.px = orb.x;
    orb.py = orb.y;
    orb.pz = orb.z;
  }
  for (const crescent of state.crescents) {
    crescent.px = crescent.x;
    crescent.pz = crescent.z;
  }
  for (const bolt of state.returned) {
    bolt.px = bolt.x;
    bolt.pz = bolt.z;
  }
  state.wheel.px = state.wheel.x;
  state.wheel.pz = state.wheel.z;
  state.wheel.pangle = state.wheel.angle;
  state.formation.pturn = state.formation.turn;
  state.ride.plean = state.ride.lean;
  rememberCrane(state.crane);
  if (foesMove) beginStep(w);
}

/** The same for the enemies and all they have set in motion. */
function beginStep(w: World): void {
  const { state } = w;
  for (const enemy of state.enemies) {
    enemy.px = enemy.x;
    enemy.py = enemy.y;
    enemy.pz = enemy.z;
    enemy.animTime += TICK;
    const { tongue } = enemy;
    if (tongue) Object.assign(tongue, { px: tongue.x, py: tongue.y, pz: tongue.z });
  }
  for (const fang of state.rival?.blades ?? []) rememberPose(fang);
  for (const bolt of state.projectiles) {
    bolt.px = bolt.x;
    bolt.py = bolt.y;
    bolt.pz = bolt.z;
  }
  for (const ring of state.shockwaves) ring.pradius = ring.radius;
  for (const wall of state.billows) {
    wall.px = wall.x;
    wall.pz = wall.z;
  }
  const { giant } = state;
  if (giant) giant.pbearing = giant.bearing;
  advanceWarnings(w);
}

function moveFoes(w: World): void {
  updateEnemies(w);
  updateHazards(w);
  updateCores(w);
  advanceOmen(w);
  advanceOrdeal(w);
}

const hasFallen = (w: World) => w.state.phase === 'dead';

/** Whatever his skills have set in motion. */
function goOn(w: World): void {
  const { q, e, r, f } = callingOf(w).keys;
  e.goOn?.(w);
  r.goOn?.(w);
  q.goOn?.(w);
  f.goOn?.(w);
}

function play(w: World, input: PlayerInput, foesMove: boolean): void {
  const heard = w.events.length;
  w.state.stats.time += TICK;
  seekLight(w);
  updatePlayer(w, input);
  if (foesMove) moveFoes(w);
  if (w.state.workshop?.site) playWorkshop(w, foesMove);
  if (hasFallen(w)) {
    beginVigil(w);
    return;
  }
  updateCrescents(w);
  updateReturned(w);
  updateLock(w, input.cycleTarget);
  goOn(w);
  letFly(w, heard);
  updateToll(w, heard);
  updateGuard(w, heard);
  updateRelics(w);
  updateGrove(w, heard, foesMove);
  updateFerry(w, foesMove);
  updateArmy(w, foesMove);
  updateFox(w, foesMove);
  updateWebs(w, heard, foesMove);
  if (!w.state.workshop?.site) {
    updateIce(w, heard, foesMove);
    updateWind(w, foesMove);
  }
  // Bamboo, a pole and spears fell him as well.
  if (hasFallen(w)) {
    beginVigil(w);
    return;
  }
  updateCrane(w);
  updateOrbs(w);
  updateArsenal(w);
  if (w.state.duel) updateDuel(w);
  else updateWaves(w);
  drainFervor(w);
  wearMail(w);
  weighFervor(w);
  refreshMultipliers(w);
  gatherIntent(w, heard);
  callingOf(w).hears?.(w, heard);
}

/** After the fall the pond goes on living without its ronin. */
function mourn(w: World, foesMove: boolean): void {
  restInPeace(w);
  if (foesMove) moveFoes(w);
  updateCrescents(w);
  updateReturned(w);
  updateRelics(w);
  growOn(w, foesMove);
  updateFerry(w, foesMove);
  updateArmy(w, foesMove);
  updateFox(w, foesMove);
  ageWebs(w, foesMove);
  ageIce(w, foesMove);
  ageWind(w, foesMove);
  mournFor(w);
  dismiss(w);
  keepVigil(w);
  freeOrbs(w);
}

/** One tick of an open page. */
function exhibit(w: World): void {
  const { blades, gallery } = w.state;
  if (gallery.exhibit?.sort === 'blade') {
    for (const blade of blades) presentBlade(blade);
    return;
  }
  if (!gallery.acting) {
    holdStill(w);
    return;
  }
  const heard = w.events.length;
  updatePlayer(w, giveGround(w));
  moveFoes(w);
  updateWebs(w, heard, true);
  updateFox(w, true);
  updateOrbs(w);
  direct(w);
}

function step(w: World, input: PlayerInput): void {
  if (w.state.workshop?.complete) return;
  if (w.state.workshop?.options.demo) input = lessonInput(w.state, input);
  const foesMove = flow(w);
  beginTick(w, foesMove);
  if (hasFallen(w)) mourn(w, foesMove);
  else if (w.state.phase === 'playing') play(w, input, foesMove);
  else if (w.state.phase === 'gallery') exhibit(w);
  else updateBlades(w);
}

// --- Resets ------------------------------------------------------------------------

/** Clears everything that walks, flies or glows, and brings the blades home. */
function clearField(w: World): void {
  const { state, director } = w;
  if (state.workshop) clearHazards(state.workshop);
  state.enemies.length = 0;
  state.orbs.length = 0;
  for (const bolt of state.projectiles) releaseShot(w, bolt);
  for (const bolt of state.returned) releaseReturn(w, bolt);
  state.projectiles.length = 0;
  state.returned.length = 0;
  state.telegraphs.length = 0;
  state.shockwaves.length = 0;
  state.billows.length = 0;
  state.crescents.length = 0;
  state.moons.length = 0;
  state.ridges.length = 0;
  state.cores.length = 0;
  state.boss = null;
  state.rival = null;
  state.dragon = null;
  state.giant = null;
  state.fox = null;
  state.gallery.exhibit = null;
  state.gallery.acting = false;
  state.duel = null;
  state.offer = null;
  state.lockId = 0;
  state.volley.phase = 'ready';
  state.volley.cooldownLeft = 0;
  state.wheel.presence = 0;
  w.bell = null;
  dismiss(w);
  w.heard.length = 0;
  state.toll.age = -1;
  state.grove.stalks.length = 0;
  state.grove.fades = -1;
  state.ferry = null;
  state.army = null;
  state.ordeal = null;
  director.trial = 0;
  director.gift = false;
  state.webs.length = 0;
  state.holes.length = 0;
  state.whirls.length = 0;
  Object.assign(state.wind, createWind());
  state.player.chilled = 0;
  if (isRiding(state.player)) setAction(state.player, 'idle');
  Object.assign(state.still, createStill());
  Object.assign(state.ride, createRide());
  Object.assign(state.myriad, createMyriad());
  w.volley.manualLock = false;
  w.volley.called = false;
  w.volley.free = false;
  w.volley.holds = false;
  w.volley.pointed = false;
  w.arsenal.mergeLeft = 0;
  director.groups = [];
  director.queue.length = 0;
  resetFan(w);
  for (const blade of state.blades) {
    blade.partnerId = blade.markId = 0;
    setBladePhase(blade, 'orbit');
    snapToFan(w, blade);
  }
}

/** Drops what has not been reported yet, except a change of season, which nothing else would repeat. */
function forgetEvents(w: World): void {
  const season = w.events.findLast((event) => event.type === 'biome');
  w.events = season ? [season] : [];
}

/**
 * Back to a fresh ronin at the centre of the pond with the given blades. The
 * objects in the state are refilled, not replaced, so views may hold on to them.
 */
function reset(w: World, seed: number, blades: BladeSet, calling: CallingId = 'sword'): void {
  const { state } = w;
  forgetEvents(w);
  w.rng = new Rng(seed);
  w.before = w.lastId;
  w.mainTower = false;
  w.invulnerable = false;
  w.pattern = undefined;
  state.contact.tick = -100;
  delete state.school;
  delete state.workshop;
  delete state.stance;
  delete state.decoy;
  delete state.fist;
  delete state.seal;
  w.glass = false;
  w.arts = undefined;
  w.bufferedAim = undefined;
  w.dashAim = undefined;
  w.arsenal = { gained: 0, surplus: 0, manifestLeft: -1, mergeLeft: 0 };
  state.seed = seed;
  state.tick = 0;
  state.time = 0;
  // Slashing by hand is the player's choice, not part of the run.
  state.calling = calling;
  const { health } = callingOf(w);
  Object.assign(state.player, createPlayer(TITLE_FACING), { hp: health, maxHp: health, autoSlash: state.player.autoSlash });
  state.blades.length = 0;
  for (const [archetype, tier] of blades) state.blades.push(createBlade(w, archetype, tier, state.blades.length));
  Object.assign(state.soul, { gauge: 0, need: SOUL.baseNeed, fervor: 0, edge: 0, devoured: 0 });
  Object.assign(state.intent, createIntent());
  state.wheel.ready = false;
  Object.assign(state.crane, createCrane());
  Object.assign(state.toll, createToll());
  Object.assign(state.guard, createGuard());
  state.volley.cooldown = VOLLEY.cooldown;
  Object.assign(state.formation, createFormation());
  Object.assign(state.blessings, createBlessings());
  state.arms = 'pair';
  state.oath = null;
  state.vows = [];
  state.laden = 0;
  Object.assign(state.rank, { index: 0, points: 0, floor: 0, next: rankFrom(1), tempered: 0 });
  Object.assign(state.stats, { time: 0, kills: 0, bossKills: 0, merges: 0, damageDealt: 0, damageTaken: 0 });
  Object.assign(state.wave, { number: 1, remaining: 0, phase: 'intermission', timer: 0 });
  callingOf(w).begins?.(w);
  clearField(w);
  changeSeason(w, state.biome, null);
}

function showTitle(w: World, calling: CallingId = 'sword'): void {
  reset(w, w.state.seed, CALLINGS[calling].blades ? TITLE_BLADES : [], calling);
  w.state.phase = 'title';
}

function show(w: World, page: Exhibit, acting: boolean): void {
  reset(w, w.state.seed, page.sort === 'blade' ? [[page.archetype, page.tier]] : []);
  w.state.phase = 'gallery';
  hang(w, page, acting);
}

function startRun(w: World, options: RunOptions = {}): void {
  const { state } = w;
  const { seed = state.seed + 1, calling = 'sword', vows = [] } = options;
  const { arms: chosen = 'pair', biome = state.biome } = isDaily(seed) ? dailyTerms(seed) : options;
  // Whoever has no blades has no arms to choose from either.
  const armed = CALLINGS[calling].blades;
  const arms = armed ? chosen : 'pair';
  const { blades, health, intent } = armed ? ARMS[arms] : { blades: [], health: 0, intent: 0 };
  reset(w, seed, blades, calling);
  state.arms = arms;
  state.player.maxHp += health;
  state.player.hp = state.player.maxHp;
  if (!isDaily(seed)) state.vows = vowsIn(vows);
  for (const id of state.vows) takeUp(w, id);
  Object.assign(state.intent, { charge: intent, ready: intent >= 1 });
  state.phase = 'playing';
  state.wave.timer = FIRST_INTERMISSION;
  // The board supplies the seed. No input byte chooses a site, a floor, or whether the workshops exist.
  if (!isDaily(seed) && !state.vows.length && !options.pondOnly) {
    if (options.workshop) {
      const { site, step, demo, legacySeal } = options.workshop;
      state.wave.number = site && Number.isInteger(step) ? Math.max(1, Math.min(5, step)) : 1;
      const route = { site, step: state.wave.number, demo: !!site && demo, ...(legacySeal && { legacySeal }) };
      state.workshop = openFloor(route, seed, state.wave.number);
      w.invulnerable = !!route.demo;
    } else w.mainTower = true;
  }
  emit(w, { type: 'runStart' });
  if (state.intent.ready) emit(w, { type: 'intentReady' });
  changeSeason(w, biome, omenOf(seed, 1));
}

/** The season stays as it is, and no omen hangs over it. */
function startDuel(w: World, kind: EnemyKind, seed = w.state.seed + 1): void {
  reset(w, seed, DUEL.blades);
  w.state.phase = 'playing';
  emit(w, { type: 'runStart' });
  callOut(w, kind);
}

function drain(w: World, reuse?: GameEvent[]): GameEvent[] {
  const { events } = w;
  w.events = reuse && reuse.length === 0 && reuse !== events ? reuse : [];
  return events;
}

// --- Debug shortcuts -----------------------------------------------------------------

function gotoWave(w: World, number: number): void {
  if (w.state.phase !== 'playing') startRun(w);
  const { player, wave } = w.state;
  clearField(w);
  if (player.action === 'cast' || player.action === 'point' || player.action === 'recall' || player.action === 'myriad') setAction(player, 'idle');
  wave.number = Math.max(1, Math.round(number));
  changeSeason(w, w.state.biome, omenOf(w.state.seed, wave.number));
  startWave(w);
}

function grantBlade(w: World, archetype: BladeArchetype, tier: BladeTier): void {
  if (w.state.blades.length >= MAX_BLADES) {
    // It may be the one he stands on.
    if (isRiding(w.state.player)) leapOff(w, false);
    dropWeakest(w);
  }
  addBlade(w, archetype, tier);
}

function hurtBoss(w: World, fraction: number): void {
  const { boss } = w.state;
  const warden = boss ? findEnemy(w, boss.enemyId) : null;
  if (!warden || !isAlive(warden)) return;
  warden.hp = Math.max(0, warden.hp - warden.maxHp * fraction);
  warden.flash = 1;
  if (warden.hp === 0) defeat(w, warden);
}

function offerNow(w: World, oath?: OathId): void {
  if (w.state.phase !== 'playing') return;
  clearField(w);
  w.state.wave.phase = 'intermission';
  beginOffer(w, oath);
}

function callOrdeal(w: World, rank: number): void {
  if (w.state.phase !== 'playing') return;
  clearField(w);
  Object.assign(w.state.wave, { phase: 'intermission', timer: INTERMISSION });
  w.director.trial = Math.max(1, Math.round(rank));
  beginOrdeal(w);
}

function windows(w: World) {
  const { player, tick, school } = w.state;
  return {
    canCancel: !!school && player.action==='slash' && canLink(w),
    dodge: player.dodgeLeft, dash: player.dashBuffer, slash: player.slashBuffer, volley: player.volleyBuffer,
    follow: school && school.followUntil >= tick ? school.followUntil - tick + 1 : 0,
    grace: school && school.graceUntil >= tick ? school.graceUntil - tick + 1 : 0,
    guarding: player.action==='guard',
    precise: school ? guardTicks(school) : 0,
    armored: !!school && !!school.poise && armored(school,player),
    strike: w.state.contact.tick === tick,
    bolts: w.state.projectiles.reduce((sum,b)=>sum+Number(!b.spent),0),
    waves: w.state.shockwaves.reduce((sum,b)=>sum+Number(!!b.blow),0),
  };
}
export function createSim(): Sim & { capture():()=>void; windows():ReturnType<typeof windows> } {
  const w = createWorld();
  combatPool(w);
  showTitle(w);
  return {
    state: w.state,
    windows: () => windows(w),
    capture() {
      // Clone the complete world (including Maps, director and RNG), never external JSON.
      const saved = structuredClone(w);
      return () => {
        const restored = structuredClone(saved);
        Object.setPrototypeOf(restored.rng,Rng.prototype);
        // Optional mode fields may be missing when rewinding across a transition.
        delete w.state.school;
        delete w.state.workshop;
        delete w.state.stance;
        delete w.state.decoy;
        delete w.state.fist;
        delete w.state.seal;
        Object.assign(w.state,restored.state);
        Object.assign(w,restored,{state:w.state,events:[]});
      };
    },
    step: (input) => step(w, input),
    drainEvents: (reuse) => drain(w,reuse),
    startRun: (options) => startRun(w, options),
    startDuel: (kind, seed) => startDuel(w, kind, seed),
    toTitle: (calling) => showTitle(w, calling),
    show: (page, acting) => show(w, page, acting),
    // The trial of the day is the same for everybody.
    setBiome: (biome) => {
      if (w.state.phase !== 'playing' || !isDaily(w.state.seed)) changeSeason(w, biome);
    },
    debug: {
      school: (build, effects) => {
        const { state } = w;
        if (state.school || state.tick !== 0 || state.phase !== 'playing' || state.duel) return;
        const sheet = state.school = enroll(build, effects);
        state.player.hp += sheet.stats.health;
        state.player.maxHp += sheet.stats.health;
        refreshMultipliers(w);
      },
      glass: () => { w.glass = true; },
      arts: () => { w.arts = swordArts(); w.state.stance = 'Edge'; },
      drill: (pattern, formation) => {
        w.pattern = pattern;
        if (formation) w.state.formation.id = formation;
      },
      holdDashDirection: (on) => {
        w.dashAim = on ? { x: 0, z: 1, moving: false } : undefined;
      },
      setInvulnerable: (on) => {
        w.invulnerable = on;
      },
      grantBlade: (archetype, tier) => grantBlade(w, archetype, tier),
      gotoWave: (number) => gotoWave(w, number),
      spawn: (kind, x, z, trait) => raise(w, kind, x, z, trait).id,
      hurtBoss: (fraction) => hurtBoss(w, fraction),
      offer: (oath) => offerNow(w, oath),
      callCrane: () => callCrane(w),
      takeLord: (kind) => takeLord(w, kind),
      bless: (blessing) => bless(w, blessing),
      swear: (oath) => swear(w, oath),
      omen: (id) => changeSeason(w, w.state.biome, id),
      ordeal: (rank) => callOrdeal(w, rank),
    },
  };
}
