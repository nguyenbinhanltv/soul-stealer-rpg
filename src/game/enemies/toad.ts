/**
 * Thiềm Thừ, the Moon Toad. It squats near the fight and waits for souls to come loose. Its tongue snatches them out of the
 * air, and it makes off with them. With an empty belly it has nothing to lose, and throws itself onto the ronin.
 */
import { bendRoundLanterns, freeRun, freeSpot } from '../arena';
import { ARENA, TICK, TOAD } from '../config';
import { Math } from '../exact';
import { inCircle, sendShockwave, warn } from '../hazards';
import { countDown, length, TAU, turnBetween, turnTowards } from '../math';
import { isLoose } from '../orbs';
import { emit, type Enemy, type Orb, type Tongue, type World } from '../world';
import {
  animDone,
  distanceToPlayer,
  facePlayer,
  finishAttack,
  halt,
  hurtPlayer,
  isAlive,
  mayWindUp,
  release,
  setAnim,
  sizeOf,
  strikesNow,
  wander,
  windUp,
} from './common';

/** One hop: it pushes off and lands at these times, as in the clip `move`, and rests for a while before the next. */
const HOP = { time: 0.46, push: 0.08, land: 0.4, length: 1.75, turn: 8, rest: [0.12, 0.5], hurried: [0.02, 0.16] } as const;
/** It squats this far from the ronin, and is content once it has got away this far with its loot. */
const LURKS = 4.4;
const SAFE = 9;
/** Directions it weighs up before every hop. */
const WAYS = 10;
const LASH = { windup: 0.3, turn: 14, swallow: 0.45, miss: 0.3 };
/** Tongues that are out at the same time, whatever the others are up to. */
const MOST = 2;
/** The mouth: metres ahead of its middle and above the water. */
const MOUTH = { ahead: 0.72, height: 0.58 };
const POUNCE = { min: 1.2, max: 6, windup: 0.8, track: 0.55, attack: 0.55, height: 1.45, recover: 0.55 };
const CROAK = { windup: 1, attack: 0.45, recover: 0.4 };

export function updateToad(w: World, toad: Enemy): void {
  toad.digestLeft = countDown(toad.digestLeft);
  switch (toad.anim) {
    case 'windup':
      halt(toad, 14);
      if (toad.attack === 'tongue') takeAim(w, toad);
      else if (toad.attack === 'pounce') crouch(w, toad);
      else if (animDone(toad)) croak(w, toad);
      break;
    case 'attack':
      halt(toad, 14);
      if (toad.attack === 'tongue') lash(w, toad);
      else if (toad.attack === 'pounce') fly(w, toad);
      else if (animDone(toad)) setAnim(toad, 'recover', CROAK.recover);
      break;
    case 'recover':
      halt(toad, 14);
      if (animDone(toad)) finishAttack(w, toad, w.rng.range(...restAfter(toad)));
      break;
    case 'move':
      hop(w, toad);
      break;
    default:
      squat(w, toad);
  }
}

/** The tongue is soon ready again. A leap leaves it breathless. */
const restAfter = ({ attack }: Enemy): [number, number] => (attack === 'tongue' ? [0.5, 1] : [1.5, 2.4]);

// --- Squatting and hopping ------------------------------------------------------------

function squat(w: World, toad: Enemy): void {
  halt(toad, 14);
  toad.cooldown -= TICK;
  toad.restLeft -= TICK;
  wander(w, toad);
  if (toad.belly > 0 && toad.digestLeft === 0) {
    windUp(w, toad, 'croak', CROAK.windup);
    warn(w, toad, 'circle', TOAD.croak * sizeOf(toad), CROAK.windup);
    return;
  }
  if (toad.cooldown <= 0) {
    if (toad.belly < TOAD.belly && tonguesOut(w) < MOST && ripest(w, toad)) {
      windUp(w, toad, 'tongue', LASH.windup);
      return;
    }
    const distance = distanceToPlayer(w, toad);
    if (toad.belly === 0 && distance >= POUNCE.min && distance <= POUNCE.max && mayWindUp(w, toad)) {
      windUp(w, toad, 'pounce', POUNCE.windup);
      warn(w, toad, 'circle', TOAD.pounce * sizeOf(toad), POUNCE.windup + POUNCE.attack);
      aimLeap(w, toad);
      return;
    }
  }
  const wanted = whereTo(w, toad);
  toad.facing = turnTowards(toad.facing, wanted, 0.3, HOP.turn * TICK);
  if (toad.anim !== 'idle') setAnim(toad, 'idle');
  if (toad.restLeft <= 0 && Math.abs(turnBetween(toad.facing, wanted)) < 0.25) setAnim(toad, 'move', HOP.time);
}

const way = { x: 0, z: 0 };

/** Weighs up a hop in every direction. With something in its belly it wants to get away, else to stay near the fight. */
function whereTo(w: World, toad: Enemy): number {
  const { player } = w.state;
  const distance = distanceToPlayer(w, toad);
  const towards = Math.atan2(player.x - toad.x, player.z - toad.z);
  let best = toad.facing;
  let most = -Infinity;
  for (let i = 0; i < WAYS; i++) {
    const angle = towards + (i / WAYS) * TAU;
    const dirX = Math.sin(angle);
    const dirZ = Math.cos(angle);
    const { distance: free } = freeRun(toad.x, toad.z, dirX, dirZ, toad.radius, HOP.length);
    const x = toad.x + dirX * free;
    const z = toad.z + dirZ * free;
    const off = length(player.x - x, player.z - z);
    // Never into a corner, and round the ronin rather than past him.
    let worth = 0.7 * free - 0.8 * Math.max(0, length(x, z) - (ARENA.radius - 3));
    worth += toad.belly > 0 ? 1.6 * Math.min(off, SAFE) : -1.2 * Math.abs(off - LURKS);
    worth += 0.35 * toad.circle * Math.sin(angle - towards) - 0.25 * Math.abs(turnBetween(toad.facing, angle));
    if (distance < 3 && off < distance) worth -= 1;
    if (worth <= most) continue;
    most = worth;
    best = angle;
  }
  way.x = Math.sin(best);
  way.z = Math.cos(best);
  bendRoundLanterns(way, toad.x, toad.z, toad.radius, HOP.length);
  return Math.atan2(way.x, way.z);
}

/** Goes only while it is off the ground. */
function hop(w: World, toad: Enemy): void {
  toad.cooldown -= TICK;
  if (toad.animTime >= HOP.push && toad.animTime < HOP.land) {
    toad.vx = Math.sin(toad.facing) * toad.speed;
    toad.vz = Math.cos(toad.facing) * toad.speed;
  } else halt(toad, 30);
  if (!animDone(toad)) return;
  const [least, most] = toad.belly > 0 ? HOP.hurried : HOP.rest;
  toad.restLeft = w.rng.range(least, most);
  setAnim(toad, 'idle');
}

// --- The tongue ---------------------------------------------------------------------------

function tonguesOut(w: World): number {
  let count = 0;
  for (const { attack, anim } of w.state.enemies) if (attack === 'tongue' && anim !== 'recover') count++;
  return count;
}

const mouthX = (toad: Enemy) => toad.x + Math.sin(toad.facing) * MOUTH.ahead * sizeOf(toad);
const mouthZ = (toad: Enemy) => toad.z + Math.cos(toad.facing) * MOUTH.ahead * sizeOf(toad);

const reachOf = (toad: Enemy) => TOAD.reach * sizeOf(toad);

/** The closest soul within reach that still fits in. */
function ripest(w: World, toad: Enemy): Orb | null {
  let best: Orb | null = null;
  let nearest = reachOf(toad);
  for (const orb of w.state.orbs) {
    if (!isLoose(orb) || toad.belly + orb.value > TOAD.belly) continue;
    const distance = length(orb.x - toad.x, orb.z - toad.z);
    if (distance >= nearest) continue;
    nearest = distance;
    best = orb;
  }
  return best;
}

function takeAim(w: World, toad: Enemy): void {
  const prey = ripest(w, toad);
  if (prey) toad.facing = turnTowards(toad.facing, Math.atan2(prey.x - toad.x, prey.z - toad.z), 0.4, LASH.turn * TICK);
  if (!animDone(toad)) return;
  if (!prey) {
    finishAttack(w, toad, LASH.miss);
    return;
  }
  const x = mouthX(toad);
  const z = mouthZ(toad);
  const y = MOUTH.height * sizeOf(toad);
  const distance = length(prey.x - x, prey.z - z);
  release(w, toad, 'tongue', distance / TOAD.out + distance / TOAD.home + TICK);
  toad.tongue = { x, y, z, px: x, py: y, pz: z, orbId: prey.id, home: false };
}

/** Moves the tip towards a point and returns true once it is there. */
function stretch(tongue: Tongue, x: number, y: number, z: number, step: number): boolean {
  const dx = x - tongue.x;
  const dy = y - tongue.y;
  const dz = z - tongue.z;
  const distance = Math.sqrt(dx * dx + dy * dy + dz * dz);
  const share = distance > step ? step / distance : 1;
  tongue.x += dx * share;
  tongue.y += dy * share;
  tongue.z += dz * share;
  return share === 1;
}

function lash(w: World, toad: Enemy): void {
  const { tongue } = toad;
  if (!tongue) {
    setAnim(toad, 'recover', LASH.miss);
    return;
  }
  const x = mouthX(toad);
  const z = mouthZ(toad);
  if (tongue.home) {
    if (stretch(tongue, x, MOUTH.height * sizeOf(toad), z, TOAD.home * TICK)) swallow(w, toad);
    return;
  }
  const prey = w.state.orbs.find(({ id }) => id === tongue.orbId);
  const there = !prey || !isLoose(prey) || stretch(tongue, prey.x, prey.y, prey.z, TOAD.out * TICK);
  grab(w, toad, tongue);
  if (there || length(tongue.x - x, tongue.z - z) >= reachOf(toad)) tongue.home = true;
}

/** Souls close to the tip stick to it, as many as there is room for. */
function grab(w: World, toad: Enemy, tongue: Tongue): void {
  let room = TOAD.belly - toad.belly;
  for (const { holderId, value } of w.state.orbs) if (holderId === toad.id) room -= value;
  for (const orb of w.state.orbs) {
    if (!isLoose(orb) || orb.value > room) continue;
    const dx = orb.x - tongue.x;
    const dy = orb.y - tongue.y;
    const dz = orb.z - tongue.z;
    if (dx * dx + dy * dy + dz * dz > TOAD.sticky * TOAD.sticky) continue;
    Object.assign(orb, { phase: 'caught', phaseAge: 0, holderId: toad.id, vx: 0, vy: 0, vz: 0 });
    room -= orb.value;
  }
}

function swallow(w: World, toad: Enemy): void {
  const { orbs } = w.state;
  let souls = 0;
  let kept = 0;
  for (const orb of orbs) {
    if (orb.holderId === toad.id) souls += orb.value;
    else orbs[kept++] = orb;
  }
  orbs.length = kept;
  toad.tongue = null;
  if (souls === 0) {
    setAnim(toad, 'recover', LASH.miss);
    return;
  }
  if (toad.belly === 0) toad.digestLeft = TOAD.digests;
  toad.belly += souls;
  setAnim(toad, 'recover', LASH.swallow);
  emit(w, { type: 'swallow', enemyId: toad.id, x: mouthX(toad), y: MOUTH.height * sizeOf(toad), z: mouthZ(toad), souls, belly: toad.belly });
}

// --- The leap and the croak ------------------------------------------------------------------

/** Paints where it will come down: on the ronin, as far as it can leap. */
function aimLeap(w: World, toad: Enemy): void {
  const { warning } = toad;
  if (!warning) return;
  const { player } = w.state;
  const distance = distanceToPlayer(w, toad);
  const far = Math.min(1, POUNCE.max / distance);
  const spot = freeSpot(toad.x + (player.x - toad.x) * far, toad.z + (player.z - toad.z) * far, toad.radius);
  warning.x = spot.x;
  warning.z = spot.z;
}

function crouch(w: World, toad: Enemy): void {
  if (toad.animTime < POUNCE.windup * POUNCE.track) {
    facePlayer(w, toad, HOP.turn);
    aimLeap(w, toad);
  }
  if (animDone(toad)) release(w, toad, 'pounce', POUNCE.attack);
}

function fly(w: World, toad: Enemy): void {
  const { warning, animTime, animDuration } = toad;
  toad.vx = toad.vz = toad.pushX = toad.pushZ = 0;
  if (warning) {
    const share = Math.min(1, TICK / Math.max(TICK, animDuration - animTime + TICK));
    toad.x += (warning.x - toad.x) * share;
    toad.z += (warning.z - toad.z) * share;
  }
  const t = Math.min(1, animTime / animDuration);
  toad.y = 4 * POUNCE.height * t * (1 - t);
  if (!animDone(toad)) return;
  toad.y = 0;
  if (strikesNow(w, toad)) {
    const radius = TOAD.pounce * sizeOf(toad);
    emit(w, { type: 'groundImpact', x: toad.x, z: toad.z, radius, hostile: true });
    if (inCircle(w, toad.x, toad.z, radius)) hurtPlayer(w, toad);
  }
  setAnim(toad, 'recover', POUNCE.recover);
}

/** What was in its belly is gone for good, and does it good. */
function croak(w: World, toad: Enemy): void {
  const { x, z, damage } = toad;
  release(w, toad, 'croak', CROAK.attack);
  if (strikesNow(w, toad) && inCircle(w, x, z, TOAD.croak * sizeOf(toad))) hurtPlayer(w, toad);
  sendShockwave(w, x, z, TOAD.ring.radius, TOAD.ring.speed, { by: toad.kind, damage: damage * TOAD.ring.damage });
  toad.belly = 0;
  if (isAlive(toad)) toad.hp = Math.min(toad.maxHp, toad.hp + Math.round(toad.maxHp * TOAD.mends));
}
