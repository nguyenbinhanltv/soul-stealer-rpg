/**
 * Giao Long, the flood dragon that holds one zone in three. It never stands
 * still: it swims round the ronin, bites, breaches across the pond, winds itself
 * about him and spits water. Under water nothing can touch it. In its second
 * phase it calls the flood, three walls of water with one gap in each.
 */
import { distanceToRim, freeRun, freeSpot } from '../arena';
import { ARENA, DRAGON, TICK } from '../config';
import { Math } from '../exact';
import { covers, dropWarning, inCircle, isDue, paint, sendBillow, sendShockwave } from '../hazards';
import { approach, clamp, countDown, length, lerp, smoothstep, TAU, turnBetween, turnTowards, wholeTicks } from '../math';
import type { TelegraphState } from '../types';
import { emit, type Enemy, type World } from '../world';
import { crown, enterSecondPhase, pickAttack, regainPoise, type BossMind } from './boss';
import { animDone, distanceToPlayer, facePlayer, finishAttack, halt, hurtPlayer, release, setAnim, strikesNow, windUp } from './common';

type Choice = 'bite' | 'breach' | 'coil' | 'jets';
const CHOICES: readonly Choice[] = ['bite', 'breach', 'coil', 'jets'];

const { depth: DEPTH, coil: COIL, billow: BILLOW } = DRAGON;
/** Metres a second at which it sinks and comes up. */
const SINKS = 9;
const RISES = 6.5;
/** How far from the ronin it swims, how it bends towards that distance, and how fast it can turn. */
const SWIM = { distance: 6, slack: 2.4, turn: 2.5, weave: 0.5, sway: 1.7 };

/** It bites whatever is within `reach` and no further round than it can turn its head in time. */
const BITE = { reach: 6.4, round: 1.95, windup: 0.8, again: 0.6, length: 5.8, width: 2.3, track: 0.6, turn: 5, lunge: 0.2, attack: 0.36, recover: 0.95 };
/** Metres per second at which its jaws come. */
export const BITE_SPEED = BITE.length / BITE.lunge;
const BREACH = { windup: 1.1, again: 0.85, width: 2.3, track: 0.5, turn: 5, attack: 0.72, height: 2, past: 3.5, margin: 1.3, longest: 17, near: 1.5, recover: 0.45, ring: { radius: 7, speed: 8.5, damage: 0.5 } };
const WIND = { windup: 1.35, attack: 0.3, strikeAt: 0.12, recover: 1.5, track: 0.24, ring: [0.2, 0.5], surfaces: [0.36, 0.68], turns: 1.35 };
const JETS = { windup: 0.95, turns: 0.25, every: 0.27, counts: [3, 5], spread: 0.35, width: 1.5, longest: 16, harm: 0.8, recover: 0.75, rear: 0.7 };
/** It goes down, comes up at the rim, and calls. */
const FLOOD = { windup: 1.35, at: 12.6, rear: 0.9, first: 0.15, after: 1.9, recover: 0.7, rest: 16 };
const ROAR_TIME = 1.6;
/** The share of its rising that passes before anything is seen of it. */
const SURFACES = 0.3;
/** Its second phase is this much quicker. */
const HASTE = 1.22;
/** How deep it has to be for nothing to reach it. */
const SPLASH = 0.35;

export interface DragonMind extends BossMind {
  who: 'dragon';
  artRest: number;
  /** The current attack is already the second of its kind. */
  encored: boolean;
  /** Seconds it has been swimming, and until it goes round the other way. */
  swum: number;
  turnsLeft: number;
  /** Where a leap or a dive began, and where it leads. */
  fromX: number;
  fromZ: number;
  toX: number;
  toZ: number;
  /** Metres of the leap that were already struck. */
  passed: number;
  /** Bearing from the middle of the coil at which its head goes into the ring, and how far out it was. */
  bearing: number;
  away: number;
  /** Jets or billows let loose so far, and which way the jets sweep. */
  shots: number;
  sweep: 1 | -1;
  /** Which way the next billow comes. */
  tide: number;
}

export function crownDragon(w: World, dragon: Enemy): void {
  dragon.y = dragon.py = -DEPTH;
  dragon.mind = {
    who: 'dragon',
    phase: 1,
    rest: 0.7,
    waited: CHOICES.map(() => 1),
    poise: 0,
    artRest: 0,
    encored: false,
    swum: 0,
    turnsLeft: 6,
    fromX: 0,
    fromZ: 0,
    toX: 0,
    toZ: 0,
    passed: 0,
    bearing: 0,
    away: 0,
    shots: 0,
    sweep: 1,
    tide: 0,
  };
  w.state.dragon = { enemyId: dragon.id, coilX: 0, coilZ: 0, grip: 0 };
  crown(w, dragon, DRAGON, DRAGON.art);
}

const pace = (mind: DragonMind) => (mind.phase === 2 ? HASTE : 1);

/** Runs whatever it is doing. */
export function tickDragon(mind: DragonMind): void {
  regainPoise(mind);
  mind.artRest = countDown(mind.artRest);
}

/** Its height is its own business in an attack. At all other times it lies in the water with its head up, and in death it goes under. */
export function floatDragon(w: World, dragon: Enemy): void {
  const { anim, attack } = dragon;
  const busy = attack !== null && attack !== 'roar' && (anim === 'windup' || anim === 'attack' || anim === 'recover');
  if (anim === 'death') {
    // The walls it has called up are harmless by now, and fall with it.
    if (dragon.animTime > BILLOW.falls) w.state.billows.length = 0;
    if (dragon.animTime > dragon.animDuration * 0.55) dragon.y = approach(dragon.y, -DEPTH, 1.6 * TICK);
    else dragon.y = approach(dragon.y, 0, RISES * TICK);
  } else if (anim === 'spawn') {
    if (dragon.animTime > dragon.animDuration * SURFACES) dragon.y = approach(dragon.y, 0, 4 * TICK);
  } else if (!busy) dragon.y = approach(dragon.y, 0, RISES * TICK);
  const { dragon: shown } = w.state;
  if (shown && !(attack === 'coil' && (anim === 'attack' || anim === 'recover'))) shown.grip = approach(shown.grip, 0, 2.4 * TICK);
  if (dragon.py > -SPLASH !== dragon.y > -SPLASH) emit(w, { type: 'splash', x: dragon.x, z: dragon.z, up: dragon.y > dragon.py, size: anim === 'attack' || anim === 'spawn' ? 1.5 : 1 });
}

export function updateDragon(w: World, dragon: Enemy, mind: DragonMind): void {
  if (mind.phase === 1 && dragon.hp <= dragon.maxHp / 2 && dragon.y > -SPLASH && dragon.attack !== 'breach') {
    dropWarning(w, dragon);
    enterSecondPhase(w, mind);
    mind.artRest = 0;
    release(w, dragon, 'roar', ROAR_TIME);
    return;
  }
  switch (dragon.anim) {
    case 'windup':
      prepare(w, dragon, mind);
      break;
    case 'attack':
      perform(w, dragon, mind);
      break;
    case 'recover':
      halt(dragon, 6);
      if (animDone(dragon)) rest(w, dragon, mind);
      break;
    default:
      swim(w, dragon, mind);
  }
}

function rest(w: World, dragon: Enemy, mind: DragonMind): void {
  mind.rest = w.rng.range(0.7, 1.3) / (mind.phase === 2 ? 1.6 : 1);
  finishAttack(w, dragon, 0);
}

// --- Swimming -----------------------------------------------------------------------

/** Round and round him like a ship that cannot turn on the spot, so that its body lies behind it in one long bend. */
function swim(w: World, dragon: Enemy, mind: DragonMind): void {
  const { player } = w.state;
  mind.rest -= TICK;
  mind.swum += TICK;
  mind.turnsLeft -= TICK;
  if (mind.turnsLeft <= 0) {
    dragon.circle = dragon.circle === 1 ? -1 : 1;
    mind.turnsLeft = w.rng.range(5, 9);
  }
  const distance = distanceToPlayer(w, dragon);
  if (mind.rest <= 0 && dragon.y >= 0) {
    begin(w, dragon, mind, choose(w, dragon, mind, distance), false);
    return;
  }
  const dx = (player.x - dragon.x) / distance;
  const dz = (player.z - dragon.z) / distance;
  const inwards = clamp((distance - SWIM.distance) / SWIM.slack, -1, 1) + SWIM.weave * Math.sin(mind.swum * SWIM.sway);
  const around = dragon.circle;
  steer(dragon, dx * inwards + dz * around, dz * inwards - dx * around, dragon.speed * pace(mind));
  if (dragon.anim !== 'move') setAnim(dragon, 'move');
}

function steer(dragon: Enemy, dirX: number, dirZ: number, speed: number): void {
  let wanted = Math.atan2(dirX, dirZ);
  // The rim and the lanterns are in nobody's way who turns in time.
  const { distance } = freeRun(dragon.x, dragon.z, Math.sin(wanted), Math.cos(wanted), dragon.radius, 3);
  if (distance < 2.5) {
    const left = freeRun(dragon.x, dragon.z, Math.sin(wanted + 0.9), Math.cos(wanted + 0.9), dragon.radius, 3).distance;
    const right = freeRun(dragon.x, dragon.z, Math.sin(wanted - 0.9), Math.cos(wanted - 0.9), dragon.radius, 3).distance;
    if (Math.max(left, right) > distance) wanted += left > right ? 0.9 : -0.9;
  }
  dragon.facing = turnTowards(dragon.facing, wanted, 0.2, SWIM.turn * TICK);
  dragon.vx += (Math.sin(dragon.facing) * speed - dragon.vx) * 0.12;
  dragon.vz += (Math.cos(dragon.facing) * speed - dragon.vz) * 0.12;
}

// --- Choosing --------------------------------------------------------------------------

const weights = [0, 0, 0, 0];

function choose(w: World, dragon: Enemy, mind: DragonMind, distance: number): Choice | 'art' {
  if (mind.phase === 2 && mind.artRest === 0) return 'art';
  const { player } = w.state;
  const round = Math.abs(turnBetween(dragon.facing, Math.atan2(player.x - dragon.x, player.z - dragon.z)));
  weights[0] = distance < BITE.reach && round < BITE.round ? 1.3 : 0;
  weights[1] = 1.1;
  weights[2] = 0.9;
  weights[3] = distance > 3 ? 1 : 0.4;
  return CHOICES[pickAttack(w, weights, mind.waited)] ?? 'breach';
}

function begin(w: World, dragon: Enemy, mind: DragonMind, choice: Choice | 'art', again: boolean): void {
  mind.encored = again;
  dragon.encore = again;
  mind.shots = 0;
  mind.fromX = dragon.x;
  mind.fromZ = dragon.z;
  const seconds = (time: number) => wholeTicks(time / pace(mind));
  if (choice === 'bite') {
    const windup = seconds(again ? BITE.again : BITE.windup);
    windUp(w, dragon, 'bite', windup);
    dragon.warning = paint(w, dragon, 'line', dragon.x, dragon.z, dragon.facing, BITE.length, windup, Math.PI, BITE.width);
    aimBite(dragon);
  } else if (choice === 'breach') {
    const windup = seconds(again ? BREACH.again : BREACH.windup);
    windUp(w, dragon, 'breach', windup);
    dragon.warning = paint(w, dragon, 'line', dragon.x, dragon.z, dragon.facing, 6, windup, Math.PI, BREACH.width);
    aimBreach(w, dragon, mind);
  } else if (choice === 'coil') {
    const windup = seconds(WIND.windup);
    windUp(w, dragon, 'coil', windup);
    dragon.warning = paint(w, dragon, 'circle', dragon.x, dragon.z, 0, COIL.radius, windup + WIND.strikeAt);
    aimCoil(w, dragon, mind);
  } else if (choice === 'jets') {
    windUp(w, dragon, 'jets', seconds(JETS.windup));
    mind.sweep = w.rng.sign();
  } else {
    windUp(w, dragon, 'art', seconds(FLOOD.windup));
    mind.artRest = FLOOD.rest;
    // It calls from where it can see all of the pond, on the side it is already on.
    const { x, z } = dragon;
    const distance = Math.max(0.001, length(x, z));
    const spot = freeSpot((x / distance) * FLOOD.at, (z / distance) * FLOOD.at, dragon.radius);
    mind.toX = spot.x;
    mind.toZ = spot.z;
  }
}

// --- Winding up --------------------------------------------------------------------------

function prepare(w: World, dragon: Enemy, mind: DragonMind): void {
  const progress = dragon.animTime / dragon.animDuration;
  switch (dragon.attack) {
    case 'bite':
      halt(dragon, 7);
      rise(dragon);
      if (progress < BITE.track) facePlayer(w, dragon, BITE.turn * pace(mind));
      aimBite(dragon);
      break;
    case 'breach':
      halt(dragon, 9);
      sink(dragon);
      if (progress < BREACH.track) {
        facePlayer(w, dragon, BREACH.turn * pace(mind));
        aimBreach(w, dragon, mind);
      }
      break;
    case 'coil':
      if (progress < WIND.track) aimCoil(w, dragon, mind);
      encircle(dragon, mind, progress);
      break;
    case 'jets':
      halt(dragon, 7);
      dragon.y = approach(dragon.y, JETS.rear, 2.2 * TICK);
      if (progress < JETS.turns) facePlayer(w, dragon, 9);
      else if (mind.shots === 0) paintJets(w, dragon, mind);
      break;
    default:
      travel(dragon, mind, progress);
  }
  if (animDone(dragon)) launch(w, dragon, mind);
}

const sink = (dragon: Enemy) => {
  dragon.y = approach(dragon.y, -DEPTH, SINKS * TICK);
};
const rise = (dragon: Enemy) => {
  dragon.y = approach(dragon.y, 0, RISES * TICK);
};

/** The strip is as long as the lunge will really be. */
function aimBite(dragon: Enemy): void {
  const { warning } = dragon;
  if (!warning) return;
  dragon.way = freeRun(dragon.x, dragon.z, Math.sin(dragon.facing), Math.cos(dragon.facing), dragon.radius, BITE.length - dragon.radius).distance;
  warning.x = dragon.x;
  warning.z = dragon.z;
  warning.facing = dragon.facing;
  warning.radius = dragon.way + dragon.radius;
}

/** From where it went down through the ronin, and some way past him. */
function aimBreach(w: World, dragon: Enemy, mind: DragonMind): void {
  const { warning } = dragon;
  if (!warning) return;
  const dirX = Math.sin(dragon.facing);
  const dirZ = Math.cos(dragon.facing);
  const room = Math.max(1, distanceToRim(dragon.x, dragon.z, dirX, dirZ, ARENA.radius - BREACH.margin));
  const reach = Math.min(room, BREACH.longest, Math.max(8, distanceToPlayer(w, dragon) + BREACH.past));
  const spot = freeSpot(dragon.x + dirX * reach, dragon.z + dirZ * reach, dragon.radius);
  mind.fromX = dragon.x;
  mind.fromZ = dragon.z;
  mind.toX = spot.x;
  mind.toZ = spot.z;
  dragon.way = length(spot.x - dragon.x, spot.z - dragon.z);
  warning.x = dragon.x;
  warning.z = dragon.z;
  warning.facing = Math.atan2(spot.x - dragon.x, spot.z - dragon.z);
  warning.radius = dragon.way;
}

function aimCoil(w: World, dragon: Enemy, mind: DragonMind): void {
  const { player, dragon: shown } = w.state;
  // The whole ring has to fit into the pond.
  const distance = Math.max(0.001, length(player.x, player.z));
  const part = Math.min(1, (ARENA.radius - COIL.ring - 0.6) / distance);
  const x = player.x * part;
  const z = player.z * part;
  mind.toX = x;
  mind.toZ = z;
  mind.bearing = Math.atan2(mind.fromX - x, mind.fromZ - z);
  mind.away = length(mind.fromX - x, mind.fromZ - z);
  if (shown) Object.assign(shown, { coilX: x, coilZ: z });
  if (dragon.warning) Object.assign(dragon.warning, { x, z });
}

/** Down, round him under water, and up again as a ring. */
function encircle(dragon: Enemy, mind: DragonMind, progress: number): void {
  const [near, there] = WIND.ring;
  const out = lerp(mind.away, COIL.ring, smoothstep((progress - near) / (there - near)));
  const angle = mind.bearing + dragon.circle * TAU * WIND.turns * smoothstep((progress - near * 0.6) / (1 - near * 0.6));
  goTo(dragon, mind.toX + Math.sin(angle) * out, mind.toZ + Math.cos(angle) * out);
  const [from, to] = WIND.surfaces;
  if (progress < from) sink(dragon);
  else dragon.y = Math.max(dragon.y, lerp(-DEPTH, 0, smoothstep((progress - from) / (to - from))));
}

/** Along a path of its own, looking where it goes. Where that would lead out of the pond, it follows the shore. */
function goTo(dragon: Enemy, wantedX: number, wantedZ: number): void {
  const part = Math.min(1, (ARENA.radius - dragon.radius) / Math.max(0.001, length(wantedX, wantedZ)));
  const x = wantedX * part;
  const z = wantedZ * part;
  const dx = x - dragon.x;
  const dz = z - dragon.z;
  if (length(dx, dz) > 1e-3) dragon.facing = turnTowards(dragon.facing, Math.atan2(dx, dz), 0.35, 14 * TICK);
  dragon.x = x;
  dragon.z = z;
  dragon.vx = dragon.vz = 0;
}

function paintJets(w: World, dragon: Enemy, mind: DragonMind): void {
  const count = JETS.counts[mind.phase - 1];
  const notice = dragon.animDuration - dragon.animTime;
  for (let i = 0; i < count; i++) {
    const facing = dragon.facing + mind.sweep * (i - (count - 1) / 2) * JETS.spread;
    const reach = Math.min(JETS.longest, Math.max(3, distanceToRim(dragon.x, dragon.z, Math.sin(facing), Math.cos(facing), ARENA.radius)));
    paint(w, dragon, 'line', dragon.x, dragon.z, facing, reach, notice + i * JETS.every, Math.PI, JETS.width);
  }
  mind.shots = count;
}

function travel(dragon: Enemy, mind: DragonMind, progress: number): void {
  const t = smoothstep((progress - 0.12) / 0.58);
  if (progress < 0.6) sink(dragon);
  else dragon.y = approach(dragon.y, FLOOD.rear, 9 * TICK);
  goTo(dragon, lerp(mind.fromX, mind.toX, t), lerp(mind.fromZ, mind.toZ, t));
  if (progress > 0.55) dragon.facing = turnTowards(dragon.facing, Math.atan2(-dragon.x, -dragon.z), 0.3, 12 * TICK);
}

// --- Attacking -----------------------------------------------------------------------------

function launch(w: World, dragon: Enemy, mind: DragonMind): void {
  switch (dragon.attack) {
    case 'bite':
      release(w, dragon, 'bite', BITE.attack);
      break;
    case 'breach':
      mind.passed = 0;
      dragon.facing = Math.atan2(mind.toX - mind.fromX, mind.toZ - mind.fromZ);
      release(w, dragon, 'breach', wholeTicks(BREACH.attack));
      break;
    case 'coil':
      release(w, dragon, 'coil', WIND.attack);
      mind.bearing = Math.atan2(dragon.x - mind.toX, dragon.z - mind.toZ);
      break;
    case 'jets':
      release(w, dragon, 'jets', (mind.shots - 1) * JETS.every + 0.3);
      break;
    default:
      mind.shots = 0;
      mind.tide = Math.atan2(-dragon.x, -dragon.z);
      release(w, dragon, 'art', FLOOD.first + (BILLOW.count - 1) * BILLOW.every + FLOOD.after);
  }
}

function perform(w: World, dragon: Enemy, mind: DragonMind): void {
  switch (dragon.attack) {
    case 'bite':
      snap(w, dragon);
      if (animDone(dragon)) follow(w, dragon, mind, BITE.recover);
      break;
    case 'breach':
      leap(w, dragon, mind);
      if (animDone(dragon)) plunge(w, dragon, mind);
      break;
    case 'coil':
      crush(w, dragon, mind);
      if (animDone(dragon)) setAnim(dragon, 'recover', WIND.recover / pace(mind));
      break;
    case 'jets':
      halt(dragon);
      spit(w, dragon);
      if (animDone(dragon)) setAnim(dragon, 'recover', JETS.recover / pace(mind));
      break;
    case 'art':
      halt(dragon);
      flood(w, dragon, mind);
      if (animDone(dragon)) setAnim(dragon, 'recover', FLOOD.recover);
      break;
    default:
      halt(dragon);
      if (animDone(dragon)) rest(w, dragon, mind);
  }
}

/** Bites and breaches come twice once it has lost its temper. */
function follow(w: World, dragon: Enemy, mind: DragonMind, recover: number): void {
  if (mind.phase === 2 && !mind.encored) begin(w, dragon, mind, dragon.attack as Choice, true);
  else setAnim(dragon, 'recover', recover / pace(mind));
}

/** Its jaws go along the strip, which stays dangerous until they have passed. */
function snap(w: World, dragon: Enemy): void {
  const { warning } = dragon;
  dragon.vx = dragon.vz = 0;
  if (dragon.way > 0) {
    const step = Math.min(dragon.way, BITE_SPEED * TICK);
    dragon.x += Math.sin(dragon.facing) * step;
    dragon.z += Math.cos(dragon.facing) * step;
    dragon.way -= step;
  }
  if (!warning) return;
  if (!dragon.struck && inCircle(w, dragon.x, dragon.z, dragon.radius + 0.5) && covers(w, warning)) {
    dragon.struck = true;
    hurtPlayer(w, dragon);
  }
  if (dragon.way <= 0) dropWarning(w, dragon);
}

function leap(w: World, dragon: Enemy, mind: DragonMind): void {
  const t = Math.min(1, dragon.animTime / dragon.animDuration);
  dragon.x = lerp(mind.fromX, mind.toX, t);
  dragon.z = lerp(mind.fromZ, mind.toZ, t);
  dragon.y = (DEPTH + BREACH.height) * Math.pow(Math.sin(Math.PI * t), 0.62) - DEPTH;
  dragon.vx = dragon.vz = 0;
  const { warning } = dragon;
  if (!warning || dragon.struck) return;
  const { player } = w.state;
  const along = (player.x - mind.fromX) * Math.sin(warning.facing) + (player.z - mind.fromZ) * Math.cos(warning.facing);
  if (Math.abs(along - t * warning.radius) > BREACH.near || !covers(w, warning)) return;
  dragon.struck = true;
  hurtPlayer(w, dragon);
}

function plunge(w: World, dragon: Enemy, mind: DragonMind): void {
  dropWarning(w, dragon);
  const { radius, speed, damage } = BREACH.ring;
  emit(w, { type: 'groundImpact', x: dragon.x, z: dragon.z, radius: 1.8, hostile: true });
  sendShockwave(w, dragon.x, dragon.z, radius, speed, { by: dragon.kind, damage: dragon.damage * damage });
  follow(w, dragon, mind, BREACH.recover);
}

/** The ring draws tight. Its head comes to lie by his side, out of breath. */
function crush(w: World, dragon: Enemy, mind: DragonMind): void {
  const t = smoothstep(dragon.animTime / dragon.animDuration);
  const { dragon: shown } = w.state;
  const out = COIL.ring * (1 - COIL.squeeze * t);
  const angle = mind.bearing + dragon.circle * 0.5 * t;
  goTo(dragon, mind.toX + Math.sin(angle) * out, mind.toZ + Math.cos(angle) * out);
  if (shown) shown.grip = Math.max(shown.grip, t);
  if (!strikesNow(w, dragon)) return;
  emit(w, { type: 'groundImpact', x: mind.toX, z: mind.toZ, radius: COIL.radius, hostile: true });
  if (inCircle(w, mind.toX, mind.toZ, COIL.radius)) hurtPlayer(w, dragon, 1.15);
}

function spit(w: World, dragon: Enemy): void {
  const { telegraphs } = w.state;
  let next: TelegraphState | null = null;
  for (let i = telegraphs.length - 1; i >= 0; i--) {
    const strip = telegraphs[i];
    if (strip.ownerId !== dragon.id) continue;
    if (!isDue(strip)) {
      if (!next || strip.duration < next.duration) next = strip;
      continue;
    }
    telegraphs.splice(i, 1);
    dragon.facing = strip.facing;
    emit(w, { type: 'jet', x: strip.x, z: strip.z, facing: strip.facing, length: strip.radius, width: strip.width });
    if (covers(w, strip)) hurtPlayer(w, dragon, JETS.harm);
  }
  if (next) dragon.facing = turnTowards(dragon.facing, next.facing, 0.14, 6 * TICK);
}

/** One wall of water after the other, each from another side. The gap is never far from him, and never where he stands. */
function flood(w: World, dragon: Enemy, mind: DragonMind): void {
  if (mind.shots >= BILLOW.count || dragon.animTime + TICK / 2 < FLOOD.first + mind.shots * BILLOW.every) return;
  const { player } = w.state;
  const dirX = Math.sin(mind.tide);
  const dirZ = Math.cos(mind.tide);
  const aside = player.x * dirZ - player.z * dirX;
  let gap = aside + w.rng.sign() * w.rng.range(BILLOW.strays[0], BILLOW.strays[1]);
  if (Math.abs(gap) > BILLOW.widest) gap = aside - (gap - aside);
  sendBillow(w, mind.tide, clamp(gap, -BILLOW.widest, BILLOW.widest), dragon.damage * BILLOW.damage);
  mind.shots++;
  mind.tide += w.rng.sign() * w.rng.range(1.2, 2);
}
