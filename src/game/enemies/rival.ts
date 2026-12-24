/**
 * Tâm Ma: the ronin's own reflection, risen from the pond with everything he
 * knows. It slashes in threes, goes through him in one step, sends its blades out
 * and calls them home through his back, and dashes clear of a volley if he throws
 * it while the rival is only waiting. What it cannot do is strike and be careful:
 * after every attack it stands open.
 */
import { distanceToRim, freeRun, freeSpot } from '../arena';
import { ARENA, RIVAL, TICK } from '../config';
import { Math } from '../exact';
import { covers, dropWarning, erase, isDue, paint, warn } from '../hazards';
import { clamp, countDown, length, turnTowards, wholeTicks } from '../math';
import type { TelegraphState } from '../types';
import { emit, type Enemy, type World } from '../world';
import { crown, enterSecondPhase, pickAttack, regainPoise, type BossMind } from './boss';
import {
  animDone,
  distanceToPlayer,
  facePlayer,
  finishAttack,
  halt,
  hurtPlayer,
  isAlive,
  isAloft,
  release,
  setAnim,
  showGait,
  strikesNow,
  walk,
  wander,
  windUp,
} from './common';
import { armRival, FANG, growFan, launchFang, recallFangs } from './fangs';

type Choice = 'cut' | 'iai' | 'swarm' | 'art';
/** What it picks from by weight. Its art comes in its own time instead. */
const CHOICES: readonly Choice[] = ['cut', 'iai', 'swarm'];
const LIKES = { cut: 1.5, iai: 1.1, swarm: 0.9 };

/** The three slashes of the ronin: two that sweep wide and one straight down, long and narrow. */
const CUTS = [
  { windup: 0.62, radius: 3.1, halfAngle: 1.2 },
  { windup: 0.42, radius: 3.1, halfAngle: 1.2 },
  { windup: 0.62, radius: 4.3, halfAngle: 0.5 },
] as const;
/** `strikeAt` is where slash_1 to slash_3 land, see SLASH.hitAt. It follows him while it draws back, but not to the end. */
const CUT = { from: 5.6, near: 1.8, attack: 0.36, strikeAt: 0.05, track: 0.6, turn: 6, step: 6.6, lunge: 4.5, breaksOff: 5.5, recover: 0.95 };
/** One strip at first, later three in a row. */
const IAI = { windup: 0.82, again: 0.56, chain: [1, 3], length: 9.5, width: 1.5, attack: 0.44, harm: 1.15, track: 0.62, turn: 9, turnAgain: 16, recover: 1.25 };
/** Every other blade is aimed where he will be. */
const SWARM = { windup: 0.7, every: 0.2, notice: 0.64, width: 0.95, beyond: 3.6, lead: 0.42, room: 3.8, harm: 0.8 };
const REAP = { windup: 0.86, attack: 0.5, width: 0.95, recover: 1.1 };
const ART = { windup: 0.7, before: 6.2, beyond: 5.4, width: 1.35, turn: 2.4, rest: 15, recover: 1.7 };
const EVADE = { length: 4.6, rest: [6.5, 4.8], sees: 9 };
const ROAR_TIME = 1.6;
const SECOND_PHASE_PACE = 1.18;
/** It circles between these distances. */
const NEAR = 3.4;
const FAR = 5.2;

export interface RivalMind extends BossMind {
  who: 'rival';
  /** Strikes of the same attack that came right before this one. */
  chain: number;
  /** What it does once it has gained some room. */
  next: Choice | null;
  evadeRest: number;
  artRest: number;
  /** Strips painted so far in the current swarm or art. */
  drawn: number;
  /** Heading of the next shadow. */
  swirl: number;
  /** Where the current step began, its direction and its length. */
  fromX: number;
  fromZ: number;
  dirX: number;
  dirZ: number;
  way: number;
}

export function crownRival(w: World, rival: Enemy): void {
  rival.mind = {
    who: 'rival',
    phase: 1,
    rest: 0.6,
    waited: CHOICES.map(() => 1),
    poise: 0,
    chain: 0,
    next: null,
    evadeRest: 2,
    artRest: 0,
    drawn: 0,
    swirl: 0,
    fromX: 0,
    fromZ: 0,
    dirX: 0,
    dirZ: 1,
    way: 0,
  };
  armRival(w, rival);
  crown(w, rival, RIVAL, RIVAL.art);
}

const pace = ({ phase }: RivalMind) => (phase === 2 ? SECOND_PHASE_PACE : 1);

/** Runs whatever it is doing, even while it is staggered. */
export function tickRival(mind: RivalMind): void {
  regainPoise(mind);
  mind.evadeRest = countDown(mind.evadeRest);
  mind.artRest = countDown(mind.artRest);
}

export function updateRival(w: World, rival: Enemy, mind: RivalMind): void {
  if (mind.phase === 1 && rival.hp <= rival.maxHp / 2 && !isAloft(rival)) {
    awaken(w, rival, mind);
    return;
  }
  switch (rival.anim) {
    case 'windup':
      prepare(w, rival, mind);
      break;
    case 'attack':
      perform(w, rival, mind);
      break;
    case 'recover':
      halt(rival, 7);
      if (animDone(rival)) rest(w, rival, mind);
      break;
    default:
      circle(w, rival, mind);
  }
}

/** Now it remembers all of his blades. */
function awaken(w: World, rival: Enemy, mind: RivalMind): void {
  dropWarning(w, rival);
  mind.next = null;
  enterSecondPhase(w, mind);
  growFan(w, rival);
  release(w, rival, 'roar', ROAR_TIME);
}

function rest(w: World, rival: Enemy, mind: RivalMind): void {
  mind.rest = w.rng.range(0.5, 1) / (mind.phase === 2 ? 1.6 : 1);
  finishAttack(w, rival, 0);
}

function recover(rival: Enemy, mind: RivalMind, seconds: number): void {
  setAnim(rival, 'recover', seconds / pace(mind));
}

// --- Waiting ------------------------------------------------------------------------

const weights = [0, 0, 0];

function choose(w: World, mind: RivalMind, distance: number): Choice | null {
  if (mind.phase === 2 && mind.artRest === 0) return 'art';
  weights[0] = distance < CUT.from ? LIKES.cut : 0;
  weights[1] = LIKES.iai * (distance > 2.4 ? 1 : 0.5);
  weights[2] = LIKES.swarm;
  const index = pickAttack(w, weights, mind.waited);
  return index < 0 ? null : CHOICES[index];
}

function circle(w: World, rival: Enemy, mind: RivalMind): void {
  const { player } = w.state;
  const distance = distanceToPlayer(w, rival);
  const dx = (player.x - rival.x) / distance;
  const dz = (player.z - rival.z) / distance;
  mind.rest -= TICK;
  wander(w, rival);
  facePlayer(w, rival, 7);
  if (mind.evadeRest === 0 && isThrownAt(w, rival)) {
    // To whichever side it is circling, across the line of the blades.
    evade(w, rival, mind, dz * rival.circle - dx * 0.35, -dx * rival.circle - dz * 0.35);
    return;
  }
  if (mind.rest <= 0) {
    const choice = choose(w, mind, distance);
    if (choice === 'swarm' && distance < SWARM.room) {
      mind.next = choice;
      evade(w, rival, mind, -dx + dz * rival.circle * 0.5, -dz - dx * rival.circle * 0.5);
      return;
    }
    if (choice) {
      mind.chain = 0;
      begin(w, rival, mind, choice);
      return;
    }
  }
  const inwards = distance < NEAR ? -1.1 : distance > FAR ? 1.6 : 0;
  walk(rival, dx * inwards + dz * rival.circle, dz * inwards - dx * rival.circle, rival.speed * (inwards > 0 ? 1.25 : 0.8), 6);
  showGait(rival);
}

/** Whether one of the ronin's blades is on its way to it and close. */
function isThrownAt(w: World, rival: Enemy): boolean {
  for (const { phase, targetId, x, z } of w.state.blades) {
    if (phase === 'flight' && targetId === rival.id && length(x - rival.x, z - rival.z) < EVADE.sees) return true;
  }
  return false;
}

/** Sets a step of its own path: from here, that way, as far as it can go. */
function stepOff(rival: Enemy, mind: RivalMind, dirX: number, dirZ: number, reach: number): void {
  const size = length(dirX, dirZ);
  mind.dirX = dirX / size;
  mind.dirZ = dirZ / size;
  mind.fromX = rival.x;
  mind.fromZ = rival.z;
  mind.way = freeRun(rival.x, rival.z, mind.dirX, mind.dirZ, rival.radius, reach).distance;
  rival.vx = rival.vz = rival.pushX = rival.pushZ = 0;
}

/** Where it is after a share of the step, fast at first. */
function travel(rival: Enemy, mind: RivalMind, t: number): void {
  const gone = mind.way * (1 - (1 - t) * (1 - t));
  rival.x = mind.fromX + mind.dirX * gone;
  rival.z = mind.fromZ + mind.dirZ * gone;
}

function evade(w: World, rival: Enemy, mind: RivalMind, dirX: number, dirZ: number): void {
  stepOff(rival, mind, dirX, dirZ, EVADE.length);
  // With the rim or a lantern in the way, the other side is better.
  if (mind.way < EVADE.length * 0.5) stepOff(rival, mind, -dirX, -dirZ, EVADE.length);
  mind.evadeRest = EVADE.rest[mind.phase - 1];
  rival.facing = turnTowards(rival.facing, Math.atan2(mind.dirX, mind.dirZ), 1, Math.PI);
  release(w, rival, 'evade', RIVAL.evade);
}

// --- Winding up -----------------------------------------------------------------------

function begin(w: World, rival: Enemy, mind: RivalMind, choice: Choice): void {
  const { chain } = mind;
  mind.next = null;
  mind.drawn = 0;
  switch (choice) {
    case 'cut': {
      const { windup, radius, halfAngle } = CUTS[chain];
      const duration = wholeTicks(windup / pace(mind));
      if (w.state.rival) w.state.rival.combo = chain as 0 | 1 | 2;
      windUp(w, rival, 'cut', duration);
      warn(w, rival, 'sector', radius, duration + wholeTicks(CUT.strikeAt), halfAngle);
      break;
    }
    case 'iai': {
      const duration = wholeTicks((chain ? IAI.again : IAI.windup) / pace(mind));
      windUp(w, rival, 'iai', duration);
      warn(w, rival, 'line', IAI.length, duration).width = IAI.width;
      aim(rival, mind);
      break;
    }
    case 'swarm':
      windUp(w, rival, 'swarm', wholeTicks(SWARM.windup / pace(mind)));
      break;
    case 'art':
      mind.artRest = ART.rest;
      windUp(w, rival, 'art', ART.windup);
  }
}

/** Paints the strip as far as it will really get. */
function aim(rival: Enemy, mind: RivalMind): void {
  const { warning } = rival;
  if (!warning) return;
  stepOff(rival, mind, Math.sin(rival.facing), Math.cos(rival.facing), IAI.length);
  warning.x = rival.x;
  warning.z = rival.z;
  warning.facing = rival.facing;
  warning.radius = mind.way + warning.width / 2;
}

function prepare(w: World, rival: Enemy, mind: RivalMind): void {
  const progress = rival.animTime / rival.animDuration;
  switch (rival.attack) {
    case 'cut':
      closeIn(w, rival, progress);
      break;
    case 'iai':
      halt(rival, 12);
      if (progress < IAI.track) facePlayer(w, rival, mind.chain ? IAI.turnAgain : IAI.turn);
      aim(rival, mind);
      break;
    case 'reap':
      halt(rival, 12);
      break;
    default:
      halt(rival, 8);
      facePlayer(w, rival, 5);
  }
  if (!animDone(rival)) return;
  switch (rival.attack) {
    case 'cut':
      rival.vx = Math.sin(rival.facing) * CUT.lunge;
      rival.vz = Math.cos(rival.facing) * CUT.lunge;
      release(w, rival, 'cut', CUT.attack);
      break;
    case 'iai':
      goThrough(w, rival);
      break;
    case 'swarm':
      release(w, rival, 'swarm', swarmTime(w));
      break;
    case 'reap':
      reap(w, rival);
      break;
    default:
      mind.swirl = w.rng.range(0, Math.PI * 2);
      release(w, rival, 'art', ART_TIME);
  }
}

/** Steps up to him while it draws back. The warning stays under its feet. */
function closeIn(w: World, rival: Enemy, progress: number): void {
  const { player } = w.state;
  const distance = distanceToPlayer(w, rival);
  if (progress < CUT.track) {
    facePlayer(w, rival, CUT.turn);
    if (distance > CUT.near) walk(rival, player.x - rival.x, player.z - rival.z, CUT.step, 9, distance);
    else halt(rival, 9);
  } else halt(rival, 14);
  const { warning } = rival;
  if (!warning) return;
  warning.x = rival.x;
  warning.z = rival.z;
  warning.facing = rival.facing;
}

// --- Striking ---------------------------------------------------------------------------

function perform(w: World, rival: Enemy, mind: RivalMind): void {
  switch (rival.attack) {
    case 'cut': {
      const { warning } = rival;
      halt(rival, 9);
      if (strikesNow(w, rival) && warning && covers(w, warning)) hurtPlayer(w, rival);
      if (animDone(rival)) followUp(w, rival, mind);
      break;
    }
    case 'iai':
      travel(rival, mind, clamp(rival.animTime / RIVAL.iai, 0, 1));
      if (animDone(rival)) sheathe(w, rival, mind);
      break;
    case 'evade':
      travel(rival, mind, clamp(rival.animTime / RIVAL.evade, 0, 1));
      if (animDone(rival)) counter(w, rival, mind);
      break;
    case 'swarm':
      halt(rival);
      facePlayer(w, rival, 4);
      swarm(w, rival, mind);
      if (animDone(rival)) callHome(w, rival, mind);
      break;
    case 'reap':
      halt(rival);
      if (animDone(rival)) recover(rival, mind, REAP.recover);
      break;
    case 'art':
      castShadows(w, rival, mind);
      if (animDone(rival)) goThrough(w, rival);
      break;
    default:
      halt(rival);
      if (animDone(rival)) rest(w, rival, mind);
  }
}

/** The second cut always comes; the third one only once it is awake. Nobody chases air. */
function followUp(w: World, rival: Enemy, mind: RivalMind): void {
  mind.chain++;
  if (mind.chain < 1 + mind.phase && distanceToPlayer(w, rival) < CUT.breaksOff) begin(w, rival, mind, 'cut');
  else recover(rival, mind, CUT.recover);
}

/** Everything on the strip is struck in the instant it sets off. */
function goThrough(w: World, rival: Enemy): void {
  const { warning } = rival;
  if (warning) {
    const { x, z, facing, radius } = warning;
    emit(w, { type: 'rivalCut', x, z, facing, length: radius, shadow: false });
    if (covers(w, warning)) hurtPlayer(w, rival, IAI.harm);
    // One blow too many has met the other sword.
    if (rival.anim === 'stagger' || !isAlive(rival)) return;
  }
  dropWarning(w, rival);
  release(w, rival, 'iai', IAI.attack);
}

function sheathe(w: World, rival: Enemy, mind: RivalMind): void {
  const afterArt = mind.drawn > 0;
  mind.chain++;
  if (!afterArt && mind.chain < IAI.chain[mind.phase - 1]) begin(w, rival, mind, 'iai');
  else recover(rival, mind, afterArt ? ART.recover : IAI.recover);
}

function counter(w: World, rival: Enemy, mind: RivalMind): void {
  finishAttack(w, rival, 0);
  mind.chain = 0;
  if (mind.next) begin(w, rival, mind, mind.next);
  else mind.rest = Math.min(mind.rest, 0.3);
}

// --- Blades -----------------------------------------------------------------------------

const countBlades = (w: World) => w.state.rival?.blades.length ?? 0;
const swarmTime = (w: World) => wholeTicks((countBlades(w) - 1) * SWARM.every + SWARM.notice + FANG.flight + 0.3);

/** Paints a strip for one blade after another. Each leaves as its time runs out, and stays where it strikes the ground. */
function swarm(w: World, rival: Enemy, mind: RivalMind): void {
  const blades = w.state.rival?.blades ?? [];
  const { player } = w.state;
  if (mind.drawn < blades.length && rival.animTime + TICK / 2 >= mind.drawn * SWARM.every) {
    const lead = mind.drawn % 2 ? SWARM.lead : 0;
    const dx = player.x + player.vx * lead - rival.x;
    const dz = player.z + player.vz * lead - rival.z;
    const distance = Math.max(1, length(dx, dz));
    const rim = distanceToRim(rival.x, rival.z, dx / distance, dz / distance, ARENA.radius - 0.6);
    blades[mind.drawn].strip = paint(w, rival, 'line', rival.x, rival.z, Math.atan2(dx, dz), Math.min(rim, distance + SWARM.beyond), SWARM.notice, Math.PI, SWARM.width);
    mind.drawn++;
  }
  for (const blade of blades) {
    const { strip } = blade;
    if (!strip || !isDue(strip)) continue;
    if (covers(w, strip)) hurtPlayer(w, rival, SWARM.harm);
    launchFang(w, blade, strip);
    erase(w, strip);
    blade.strip = null;
  }
}

/** All of them come back at once, so there is a strip from each to its hand. */
function callHome(w: World, rival: Enemy, mind: RivalMind): void {
  const duration = wholeTicks(REAP.windup / pace(mind));
  windUp(w, rival, 'reap', duration);
  for (const blade of w.state.rival?.blades ?? []) {
    if (blade.phase !== 'hold') continue;
    const dx = rival.x - blade.x;
    const dz = rival.z - blade.z;
    blade.strip = paint(w, rival, 'line', blade.x, blade.z, Math.atan2(dx, dz), length(dx, dz), duration, Math.PI, REAP.width);
  }
}

function reap(w: World, rival: Enemy): void {
  let caught = false;
  for (const blade of w.state.rival?.blades ?? []) {
    if (blade.strip) caught ||= covers(w, blade.strip);
    blade.strip = null;
  }
  dropWarning(w, rival);
  recallFangs(w, rival);
  if (caught) hurtPlayer(w, rival, SWARM.harm);
  release(w, rival, 'reap', REAP.attack);
}

// --- Shadows ----------------------------------------------------------------------------

const ART_TIME = wholeTicks(RIVAL.art.first + (RIVAL.art.shadows - 1) * RIVAL.art.every + RIVAL.art.notice);

/** It is nowhere to be seen while its shadows go through him from all sides. The last one is no shadow. */
function castShadows(w: World, rival: Enemy, mind: RivalMind): void {
  halt(rival);
  strikeShadows(w, rival);
  const { first, every, shadows, notice } = RIVAL.art;
  if (mind.drawn >= shadows || rival.animTime + TICK / 2 < first + mind.drawn * every) return;
  mind.drawn++;
  const { player } = w.state;
  mind.swirl += ART.turn;
  const dirX = Math.sin(mind.swirl);
  const dirZ = Math.cos(mind.swirl);
  const before = Math.min(ART.before, distanceToRim(player.x, player.z, -dirX, -dirZ, ARENA.radius - rival.radius));
  const spot = freeSpot(player.x - dirX * before, player.z - dirZ * before, rival.radius);
  if (mind.drawn < shadows) {
    const beyond = Math.min(ART.beyond, distanceToRim(player.x, player.z, dirX, dirZ, ARENA.radius - rival.radius));
    paint(w, rival, 'line', spot.x, spot.z, mind.swirl, before + beyond, notice, Math.PI, ART.width);
    return;
  }
  // It takes shape again where this one starts, and has to stop for stone like anybody else.
  rival.x = rival.px = spot.x;
  rival.z = rival.pz = spot.z;
  rival.facing = turnTowards(rival.facing, Math.atan2(player.x - spot.x, player.z - spot.z), 1, Math.PI);
  rival.warning = paint(w, rival, 'line', spot.x, spot.z, rival.facing, IAI.length, notice, Math.PI, IAI.width);
  aim(rival, mind);
}

function strikeShadows(w: World, rival: Enemy): void {
  let due: TelegraphState[] | null = null;
  for (const strip of w.state.telegraphs) if (strip.ownerId === rival.id && strip !== rival.warning && isDue(strip)) (due ??= []).push(strip);
  for (const strip of due ?? []) {
    erase(w, strip);
    emit(w, { type: 'rivalCut', x: strip.x, z: strip.z, facing: strip.facing, length: strip.radius, shadow: true });
    if (covers(w, strip)) hurtPlayer(w, rival);
  }
}
