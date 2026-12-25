/** Paper Umbrella: hops about out of reach, then throws itself open and skims over the water as a spinning blade. */
import { freeRun } from '../arena';
import { RUSH, TICK } from '../config';
import { Math } from '../exact';
import { covers, dropWarning, inCircle, warn } from '../hazards';
import { emit, type Enemy, type World } from '../world';
import {
  animDone,
  distanceToPlayer,
  facePlayer,
  finishAttack,
  halt,
  hurtPlayer,
  release,
  setAnim,
  showGait,
  sizeOf,
  walk,
  wander,
  windUp,
} from './common';
import { mayShoot } from './director';

const NEAR = 4.2;
const FAR = 6.2;
/** It sets out from between these distances. */
const RANGE = { min: 2, max: 6.8 };
const TURN = 5;
/** Seconds it takes to open, the first time and when it comes straight back, and the share of them in which it still aims. */
const OPENING = 0.9;
const REOPENING = 0.65;
const TRACK = 0.6;
/** From this wave on it comes back once before it has to rest. */
const RETURN_WAVE = 11;
/** Strips painted at once, whatever the others are up to. */
const MOST = 2;
/** Speed at which a lantern throws it back. */
const REBOUND = 5;

export function updateKasa(w: World, kasa: Enemy): void {
  switch (kasa.anim) {
    case 'windup':
      halt(kasa, 8);
      if (kasa.animTime < kasa.animDuration * TRACK) facePlayer(w, kasa, TURN);
      aim(kasa);
      if (animDone(kasa)) release(w, kasa, 'rush', Math.max(TICK, kasa.way / RUSH.speed));
      break;
    case 'attack':
      rush(w, kasa);
      break;
    case 'recover':
      halt(kasa, 6);
      if (animDone(kasa)) finishAttack(w, kasa, w.rng.range(1.2, 2.2));
      break;
    default:
      prowl(w, kasa);
  }
}

const isRushing = ({ attack, anim }: Enemy) => attack === 'rush' && anim !== 'recover';

function mayRush(w: World): boolean {
  let busy = 0;
  for (const enemy of w.state.enemies) if (isRushing(enemy)) busy++;
  return busy < MOST;
}

function open(w: World, kasa: Enemy, encore: boolean): void {
  const duration = encore ? REOPENING : OPENING;
  kasa.encore = encore;
  windUp(w, kasa, 'rush', duration);
  warn(w, kasa, 'line', RUSH.length, duration).width = RUSH.width * sizeOf(kasa);
  aim(kasa);
}

/** Paints the strip as far as it will really get: the rim and the lanterns are in its way. */
function aim(kasa: Enemy): void {
  const { warning } = kasa;
  if (!warning) return;
  kasa.way = freeRun(kasa.x, kasa.z, Math.sin(kasa.facing), Math.cos(kasa.facing), kasa.radius, RUSH.length * sizeOf(kasa)).distance;
  warning.x = kasa.x;
  warning.z = kasa.z;
  warning.facing = kasa.facing;
  warning.radius = kasa.way + warning.width / 2;
}

/** The strip stays dangerous until it has gone by, so the paint disappears under it. */
function rush(w: World, kasa: Enemy): void {
  const { warning } = kasa;
  const step = Math.min(kasa.way, RUSH.speed * TICK);
  kasa.x += Math.sin(kasa.facing) * step;
  kasa.z += Math.cos(kasa.facing) * step;
  kasa.way -= step;
  if (warning) {
    warning.x = kasa.x;
    warning.z = kasa.z;
    warning.radius -= step;
    if (!kasa.struck && inCircle(w, kasa.x, kasa.z, warning.width / 2) && covers(w, warning)) {
      kasa.struck = true;
      hurtPlayer(w, kasa);
      // His sword may have thrown it off its way.
      if (kasa.anim !== 'attack') return;
    }
  }
  if (kasa.way <= 0) land(w, kasa);
}

function land(w: World, kasa: Enemy): void {
  dropWarning(w, kasa);
  // Blows that fell on the way could not turn it aside, and do not now.
  kasa.vx = kasa.vz = kasa.pushX = kasa.pushZ = 0;
  const dirX = Math.sin(kasa.facing);
  const dirZ = Math.cos(kasa.facing);
  const { stone } = freeRun(kasa.x, kasa.z, dirX, dirZ, kasa.radius, 0.1);
  if (stone) {
    kasa.pushX = -dirX * REBOUND;
    kasa.pushZ = -dirZ * REBOUND;
    emit(w, { type: 'crash', enemyId: kasa.id, x: kasa.x + dirX * kasa.radius, z: kasa.z + dirZ * kasa.radius, dirX, dirZ });
  } else if (!kasa.encore && w.state.wave.number >= RETURN_WAVE && mayShoot(w, REOPENING)) {
    open(w, kasa, true);
    return;
  }
  setAnim(kasa, 'recover', stone ? RUSH.crash : RUSH.reel);
}

function prowl(w: World, kasa: Enemy): void {
  kasa.cooldown -= TICK;
  wander(w, kasa);
  const { player } = w.state;
  const distance = distanceToPlayer(w, kasa);
  const dx = (player.x - kasa.x) / distance;
  const dz = (player.z - kasa.z) / distance;
  facePlayer(w, kasa, TURN);
  if (kasa.cooldown <= 0 && distance >= RANGE.min && distance <= RANGE.max && mayRush(w) && mayShoot(w, OPENING)) {
    // It never sets out against a lantern of its own accord. Someone has to step behind one while it opens.
    if (!freeRun(kasa.x, kasa.z, dx, dz, kasa.radius, distance).stone) {
      open(w, kasa, false);
      return;
    }
  }
  const inwards = distance < NEAR ? -1.2 : distance > FAR ? 1.4 : 0;
  walk(kasa, dx * inwards + dz * kasa.circle, dz * inwards - dx * kasa.circle, kasa.speed, 5);
  showGait(kasa);
}
