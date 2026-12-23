/**
 * The Lantern Warden: a handful of readable attacks, a faster second phase, and
 * habits that change with the season it rises in.
 */
import { freeSpot } from '../arena';
import { BOSS_ARTS, BOSS_NAMES, TICK, zoneOf } from '../config';
import { dropWarning, fireBolt, inCircle, inSector, sendShockwave, warn } from '../hazards';
import { approach, countDown, lerp, TAU, wholeTicks } from '../math';
import type { BiomeId } from '../types';
import { emit, type Enemy, type World } from '../world';
import { ART_TIME, performArt } from './arts';
import {
  animDone,
  distanceToPlayer,
  facePlayer,
  finishAttack,
  halt,
  hurtPlayer,
  interrupt,
  isAlive,
  isAloft,
  mayWindUp,
  release,
  setAnim,
  showGait,
  spawnEnemy,
  strikesNow,
  walk,
  windUp,
} from './common';

type Choice = 'cleave' | 'leap' | 'barrage' | 'summon' | 'art';
/** What he picks from by weight. The art of his season comes in its own time instead. */
const CHOICES: readonly Choice[] = ['cleave', 'leap', 'barrage', 'summon'];

/** Seconds at the pace of the first phase; windups and attacks match the clips in contract.json. */
const MOVES: Record<Choice, { windup: number; attack: number; recover: number }> = {
  cleave: { windup: 0.9, attack: 0.4, recover: 0.7 },
  leap: { windup: 0.7, attack: 0.7, recover: 0.8 },
  barrage: { windup: 0.8, attack: 1.2, recover: 0.5 },
  summon: { windup: 0.8, attack: 0.6, recover: 0.4 },
  art: { windup: 1, attack: ART_TIME, recover: 0.6 },
};
const CLEAVE = { range: 4.8, radius: 5.6, halfAngle: 1.05, strikeAt: 0.1, track: 0.6, turn: 3 };
const LEAP = { radius: 3.4, hopRadius: 2.5, height: 4.6, track: 0.65, ring: { radius: 9.5, speed: 8.5, damage: 0.55 }, secondRing: 0.45 };
const BARRAGE = { height: 1.2, start: 1.5, speed: 6.2, radius: 0.3, damage: 0.45 };
const SPIRAL = { every: 0.1, turn: 0.38, arms: [2, 3], turnsBackAt: 6 };
const RINGS = { every: 0.4, bolts: 20, gap: 0.36, gaps: 3, shift: 0.55 };
const ROAR_TIME = 1.6;
const SECOND_PHASE_PACE = 1.28;
/** A follow-up strike is wound up in this share of the usual time. */
const ENCORE_WINDUP = 0.72;
const SUMMON_REST = 15;
/** Seconds between two arts. The first follows the roar. */
const ART_REST = 15;
const MAX_WAITED = 4;

const POISE = { limit: 100, recovery: 2.5, stagger: 1.2, steady: 8 };

/** What each season's warden likes to do. The weights are relative; the rest is its one twist. */
interface Habit {
  cleave: number;
  leap: number;
  barrage: number;
  /** Attack it repeats at once, faster. */
  encore: Choice | null;
  /** Fires a spiral that turns back on itself instead of rings. */
  spiral: boolean;
}

const HABITS: Record<BiomeId, Habit> = {
  // Keeps the pond full of drifting petals of light.
  spring: { cleave: 1, leap: 0.8, barrage: 1.4, encore: null, spiral: true },
  // Presses in close, and every cut is followed by its mirror image.
  autumn: { cleave: 1.6, leap: 0.8, barrage: 0.7, encore: 'cleave', spiral: false },
  // Comes from above, twice: a hop, then the full weight.
  winter: { cleave: 0.8, leap: 1.6, barrage: 0.9, encore: 'leap', spiral: false },
};

export interface WardenMind {
  /** The season he rose in, whatever comes after. */
  season: BiomeId;
  habit: Habit;
  phase: 1 | 2;
  /** Seconds before it picks another attack. */
  rest: number;
  /** For each choice, how many others it has made since: 0 for the latest one. */
  waited: number[];
  /** The current attack is already the follow-up. */
  encored: boolean;
  /** How far its balance is shaken. */
  poise: number;
  summonRest: number;
  artRest: number;
  /** Figures his art has drawn so far. */
  drawn: number;
  fromX: number;
  fromZ: number;
  landX: number;
  landZ: number;
  /** Seconds until the second ring of a landing (0 for none), and where that landing was. */
  ringLeft: number;
  ringX: number;
  ringZ: number;
  shots: number;
  swirl: number;
  swirlWay: 1 | -1;
}

/** Turns a freshly risen warden into the boss of the wave. */
export function crown(w: World, warden: Enemy): void {
  const { biome } = w.state;
  warden.mind = {
    season: biome,
    habit: HABITS[biome],
    phase: 1,
    rest: 0.5,
    waited: CHOICES.map(() => 1),
    encored: false,
    poise: 0,
    summonRest: 0,
    artRest: 0,
    drawn: 0,
    fromX: 0,
    fromZ: 0,
    landX: 0,
    landZ: 0,
    ringLeft: 0,
    ringX: 0,
    ringZ: 0,
    shots: 0,
    swirl: 0,
    swirlWay: 1,
  };
  const { name, epithet } = BOSS_NAMES[biome];
  w.state.boss = { enemyId: warden.id, name, epithet, art: BOSS_ARTS[biome], hp: warden.hp, maxHp: warden.maxHp, phase: 1 };
  emit(w, { type: 'bossSpawn', enemyId: warden.id, name, epithet });
}

const pace = (mind: WardenMind) => (mind.phase === 2 ? SECOND_PHASE_PACE : 1);

/** Runs whatever it is doing, even while it is staggered. */
export function tickMind(w: World, warden: Enemy, mind: WardenMind): void {
  mind.poise = approach(mind.poise, 0, POISE.recovery * TICK);
  mind.summonRest = countDown(mind.summonRest);
  mind.artRest = countDown(mind.artRest);
  if (mind.ringLeft <= 0) return;
  mind.ringLeft = countDown(mind.ringLeft);
  if (mind.ringLeft === 0) sendRing(w, warden, mind);
}

export function updateWarden(w: World, warden: Enemy, mind: WardenMind): void {
  if (mind.phase === 1 && warden.hp <= warden.maxHp / 2 && !isAloft(warden)) {
    roar(w, warden, mind);
    return;
  }
  switch (warden.anim) {
    case 'windup':
      prepare(w, warden, mind);
      break;
    case 'attack':
      perform(w, warden, mind);
      break;
    case 'recover':
      halt(warden);
      if (animDone(warden)) rest(w, warden, mind);
      break;
    default:
      stalk(w, warden, mind);
  }
}

function roar(w: World, warden: Enemy, mind: WardenMind): void {
  dropWarning(w, warden);
  mind.phase = 2;
  mind.poise = 0;
  mind.encored = false;
  if (w.state.boss) w.state.boss.phase = 2;
  emit(w, { type: 'bossPhase', phase: 2 });
  release(w, warden, 'roar', ROAR_TIME);
}

function rest(w: World, warden: Enemy, mind: WardenMind): void {
  mind.rest = w.rng.range(0.6, 1.1) / (mind.phase === 2 ? 1.7 : 1);
  finishAttack(warden, 0);
}

// --- Choosing ---------------------------------------------------------------------

function minionsLeft(w: World): number {
  let count = 0;
  for (const enemy of w.state.enemies) if (enemy.kind !== 'warden' && isAlive(enemy)) count++;
  return count;
}

const weights = [0, 0, 0, 0];

/** Never the same thing twice in a row, and the longer something has not come, the likelier it is. */
function choose(w: World, warden: Enemy, mind: WardenMind, distance: number): Choice | null {
  if (mind.phase === 2 && mind.artRest === 0) return 'art';
  const { habit, waited } = mind;
  const melee = mayWindUp(w, warden) ? 1 : 0;
  weights[0] = distance < CLEAVE.range ? habit.cleave * melee : 0;
  weights[1] = habit.leap * melee * (distance > 3.5 ? 1.2 : 0.5);
  weights[2] = habit.barrage * (distance > 2.5 ? 1 : 0.6);
  weights[3] = mind.phase === 2 && mind.summonRest === 0 && minionsLeft(w) < 2 ? 1.3 : 0;
  for (let i = 0; i < weights.length; i++) weights[i] *= waited[i];
  const index = w.rng.weighted(weights);
  if (index < 0) return null;
  for (let i = 0; i < waited.length; i++) waited[i] = i === index ? 0 : Math.min(MAX_WAITED, waited[i] + 1);
  return CHOICES[index];
}

function stalk(w: World, warden: Enemy, mind: WardenMind): void {
  const { player } = w.state;
  const distance = distanceToPlayer(w, warden);
  mind.rest -= TICK;
  facePlayer(w, warden, 2.6);
  if (mind.rest <= 0) {
    const choice = choose(w, warden, mind, distance);
    if (choice) {
      mind.encored = false;
      begin(w, warden, mind, choice, 1);
      return;
    }
  }
  if (distance > 3.2) walk(warden, player.x - warden.x, player.z - warden.z, warden.speed * (mind.phase === 2 ? 1.25 : 1), 4, distance);
  else halt(warden, 5);
  showGait(warden);
}

function begin(w: World, warden: Enemy, mind: WardenMind, choice: Choice, haste: number): void {
  const windup = wholeTicks((MOVES[choice].windup * haste) / pace(mind));
  windUp(w, warden, choice, windup);
  warden.encore = mind.encored;
  if (choice === 'cleave') {
    warn(w, warden, 'sector', CLEAVE.radius, windup + wholeTicks(CLEAVE.strikeAt), CLEAVE.halfAngle);
  } else if (choice === 'leap') {
    warn(w, warden, 'circle', landingRadius(mind), windup + wholeTicks(MOVES.leap.attack / pace(mind)));
    markLanding(w, warden, mind);
  } else if (choice === 'art') mind.artRest = ART_REST;
}

// --- Winding up ---------------------------------------------------------------------

function markLanding(w: World, warden: Enemy, mind: WardenMind): void {
  const spot = freeSpot(w.state.player.x, w.state.player.z, warden.radius);
  mind.landX = spot.x;
  mind.landZ = spot.z;
  if (!warden.warning) return;
  warden.warning.x = spot.x;
  warden.warning.z = spot.z;
}

function prepare(w: World, warden: Enemy, mind: WardenMind): void {
  const progress = warden.animTime / warden.animDuration;
  halt(warden, 6);
  switch (warden.attack) {
    case 'cleave':
      if (progress < CLEAVE.track) facePlayer(w, warden, CLEAVE.turn * pace(mind));
      if (warden.warning) {
        warden.warning.x = warden.x;
        warden.warning.z = warden.z;
        warden.warning.facing = warden.facing;
      }
      break;
    case 'leap':
      if (progress < LEAP.track) markLanding(w, warden, mind);
      facePlayer(w, warden, 4);
      break;
    default:
      facePlayer(w, warden, 2.6);
  }
  if (animDone(warden)) launch(w, warden, mind, warden.attack as Choice);
}

function launch(w: World, warden: Enemy, mind: WardenMind, choice: Choice): void {
  // The figures of an art keep their own time, however fast he is.
  release(w, warden, choice, wholeTicks(MOVES[choice].attack / (choice === 'art' ? 1 : pace(mind))));
  mind.fromX = warden.x;
  mind.fromZ = warden.z;
  mind.shots = 0;
  mind.drawn = 0;
  if (choice === 'barrage') {
    const { player } = w.state;
    mind.swirl = Math.atan2(player.x - warden.x, player.z - warden.z);
    mind.swirlWay = w.rng.sign();
  } else if (choice === 'summon') callMinions(w, warden, mind);
}

// --- Attacking --------------------------------------------------------------------------

function perform(w: World, warden: Enemy, mind: WardenMind): void {
  switch (warden.attack) {
    case 'cleave':
      halt(warden);
      if (strikesNow(w, warden) && inSector(w, warden.x, warden.z, warden.facing, CLEAVE.radius, CLEAVE.halfAngle)) hurtPlayer(w, warden);
      break;
    case 'leap':
      soar(warden, mind);
      if (animDone(warden)) land(w, warden, mind);
      break;
    case 'barrage':
      halt(warden);
      facePlayer(w, warden, 1.2);
      if (mind.habit.spiral) fireSpiral(w, warden, mind);
      else fireRings(w, warden, mind);
      break;
    case 'art':
      halt(warden);
      mind.drawn = performArt(w, warden, mind.season, mind.drawn);
      break;
    default:
      halt(warden);
  }
  if (animDone(warden)) wrapUp(w, warden, mind);
}

function wrapUp(w: World, warden: Enemy, mind: WardenMind): void {
  const { attack } = warden;
  if (attack === 'roar' || attack === null) {
    rest(w, warden, mind);
    return;
  }
  const choice = attack as Choice;
  if (hasEncore(mind, choice) && mayWindUp(w, warden)) {
    mind.encored = true;
    begin(w, warden, mind, choice, ENCORE_WINDUP);
    return;
  }
  setAnim(warden, 'recover', MOVES[choice].recover / pace(mind));
}

const hasEncore = (mind: WardenMind, choice: Choice) => mind.habit.encore === choice && !mind.encored;
const landingRadius = (mind: WardenMind) => (hasEncore(mind, 'leap') ? LEAP.hopRadius : LEAP.radius);

function soar(warden: Enemy, mind: WardenMind): void {
  const t = Math.min(1, warden.animTime / warden.animDuration);
  warden.x = lerp(mind.fromX, mind.landX, t);
  warden.z = lerp(mind.fromZ, mind.landZ, t);
  warden.y = LEAP.height * 4 * t * (1 - t);
  warden.vx = 0;
  warden.vz = 0;
}

function land(w: World, warden: Enemy, mind: WardenMind): void {
  warden.y = 0;
  if (!strikesNow(w, warden)) return;
  const radius = landingRadius(mind);
  emit(w, { type: 'groundImpact', x: warden.x, z: warden.z, radius, hostile: true });
  if (inCircle(w, warden.x, warden.z, radius)) hurtPlayer(w, warden);
  // The hop sends no rings: a dash cannot recover in time for both landings.
  if (hasEncore(mind, 'leap')) return;
  mind.ringX = warden.x;
  mind.ringZ = warden.z;
  sendRing(w, warden, mind);
  if (mind.phase === 2) mind.ringLeft = LEAP.secondRing;
}

function sendRing(w: World, warden: Enemy, mind: WardenMind): void {
  const { radius, speed, damage } = LEAP.ring;
  sendShockwave(w, mind.ringX, mind.ringZ, radius, speed, warden.damage * damage);
}

function shootAt(w: World, warden: Enemy, angle: number): void {
  const x = warden.x + Math.sin(angle) * BARRAGE.start;
  const z = warden.z + Math.cos(angle) * BARRAGE.start;
  fireBolt(w, 'lantern', x, BARRAGE.height, z, angle, BARRAGE.speed, BARRAGE.radius, warden.damage * BARRAGE.damage);
}

const announceShot = (w: World, warden: Enemy) =>
  emit(w, { type: 'shoot', x: warden.x, y: BARRAGE.height, z: warden.z, kind: 'lantern' });

/** Two or three arms that wind round, then turn back halfway through. */
function fireSpiral(w: World, warden: Enemy, mind: WardenMind): void {
  if (warden.animTime * pace(mind) < mind.shots * SPIRAL.every) return;
  const arms = SPIRAL.arms[mind.phase - 1];
  for (let i = 0; i < arms; i++) shootAt(w, warden, mind.swirl + (i / arms) * TAU);
  announceShot(w, warden);
  mind.shots++;
  const way = mind.shots <= SPIRAL.turnsBackAt ? mind.swirlWay : -mind.swirlWay;
  mind.swirl += SPIRAL.turn * way;
}

/** Full rings with gaps to stand in. The gaps move a step each time, always within reach. */
function fireRings(w: World, warden: Enemy, mind: WardenMind): void {
  if (warden.animTime * pace(mind) < mind.shots * RINGS.every) return;
  const open = mind.swirl + mind.swirlWay * RINGS.shift * (mind.shots % 2 === 0 ? 0.5 : -0.5);
  const between = TAU / RINGS.gaps;
  for (let i = 0; i < RINGS.bolts; i++) {
    const angle = (i / RINGS.bolts) * TAU;
    const toGap = angle % between;
    if (Math.min(toGap, between - toGap) > RINGS.gap) shootAt(w, warden, open + angle);
  }
  announceShot(w, warden);
  mind.shots++;
}

function callMinions(w: World, warden: Enemy, mind: WardenMind): void {
  mind.summonRest = SUMMON_REST;
  const start = w.rng.range(0, TAU);
  const husks = 2 + Math.min(2, zoneOf(w.state.wave.number));
  for (let i = 0; i <= husks; i++) {
    const angle = start + (i / (husks + 1)) * TAU;
    const kind = i === husks ? 'wisp' : 'husk';
    const minion = spawnEnemy(w, kind, warden.x + Math.sin(angle) * 3.4, warden.z + Math.cos(angle) * 3.4);
    minion.summoned = true;
  }
}

// --- Balance ------------------------------------------------------------------------------

/** Crush blades wear down its balance until it staggers. */
export function shakePoise(w: World, warden: Enemy, amount: number): void {
  const { mind } = warden;
  if (!mind || amount <= 0 || warden.steadyLeft > 0 || warden.anim === 'stagger') return;
  mind.poise += amount;
  if (mind.poise < POISE.limit) return;
  mind.poise = 0;
  mind.encored = false;
  interrupt(w, warden, 'stagger', POISE.stagger);
  warden.steadyLeft = POISE.steady;
}
