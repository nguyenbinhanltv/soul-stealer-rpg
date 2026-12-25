/** Drowned Husk: runs in, rakes with its claws, and circles while others have their turn. */
import { TICK } from '../config';
import { Math } from '../exact';
import { inSector, warn } from '../hazards';
import type { Enemy, World } from '../world';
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
  strikesNow,
  walk,
  wander,
  windUp,
} from './common';
import { goesRound, mayWindUp } from './director';

const CLAW = {
  /** Starts an attack from this close, measured between centres, and closes in to `near` while it draws back. */
  range: 2.3,
  near: 1.25,
  creep: 2.6,
  radius: 1.9,
  halfAngle: 0.85,
  windup: 0.5,
  /** Share of the windup during which it still turns with the ronin. */
  track: 0.6,
  attack: 0.3,
  /** The claws reach their target this long into the attack. */
  strikeAt: 0.06,
  recover: 0.4,
  lunge: 2.4,
};
/** Distance kept while it waits for its turn. */
const WAIT = 2.9;

export function updateHusk(w: World, husk: Enemy): void {
  switch (husk.anim) {
    case 'windup':
      if (husk.animTime < CLAW.windup * CLAW.track) {
        facePlayer(w, husk, 6);
        creepUp(w, husk);
      } else halt(husk, 20);
      aimWarning(husk);
      if (animDone(husk)) release(w, husk, 'claw', CLAW.attack);
      break;
    case 'attack':
      if (strikesNow(w, husk)) {
        if (inSector(w, husk.x, husk.z, husk.facing, CLAW.radius * sizeOf(husk), CLAW.halfAngle)) hurtPlayer(w, husk);
        // His sword may have met them.
        if (husk.anim !== 'attack') return;
        husk.vx = Math.sin(husk.facing) * CLAW.lunge;
        husk.vz = Math.cos(husk.facing) * CLAW.lunge;
      } else halt(husk);
      if (animDone(husk)) setAnim(husk, 'recover', CLAW.recover);
      break;
    case 'recover':
      halt(husk);
      if (animDone(husk)) finishAttack(w, husk, w.rng.range(0.5, 1.1));
      break;
    default:
      hunt(w, husk);
  }
}

function creepUp(w: World, husk: Enemy): void {
  const { player } = w.state;
  if (distanceToPlayer(w, husk) > CLAW.near * sizeOf(husk)) walk(husk, player.x - husk.x, player.z - husk.z, CLAW.creep, 12);
  else halt(husk);
}

function aimWarning(husk: Enemy): void {
  if (!husk.warning) return;
  husk.warning.x = husk.x;
  husk.warning.z = husk.z;
  husk.warning.facing = husk.facing;
}

function hunt(w: World, husk: Enemy): void {
  husk.cooldown -= TICK;
  wander(w, husk);
  const { player } = w.state;
  const distance = distanceToPlayer(w, husk);
  const range = CLAW.range * sizeOf(husk);
  facePlayer(w, husk, 8);
  const ready = husk.cooldown <= 0 && mayWindUp(w, husk);
  if (ready && distance <= range) {
    windUp(w, husk, 'claw', CLAW.windup);
    warn(w, husk, 'sector', CLAW.radius * sizeOf(husk), CLAW.windup + CLAW.strikeAt, CLAW.halfAngle);
    halt(husk);
    return;
  }
  const dx = player.x - husk.x;
  const dz = player.z - husk.z;
  if (goesRound(w, husk)) {
    showGait(husk);
    return;
  }
  if (ready || distance > WAIT + 1.2) {
    // Aim a little ahead of a running ronin, and stop short of bumping into him.
    if (distance > range * 0.85) walk(husk, dx + player.vx * 0.35, dz + player.vz * 0.35, husk.speed, 7, distance);
    else halt(husk);
  } else {
    const inwards = (distance - WAIT) * 0.9;
    const nx = dx / distance;
    const nz = dz / distance;
    walk(husk, nx * inwards + nz * husk.circle, nz * inwards - nx * husk.circle, husk.speed * 0.5, 5);
  }
  showGait(husk);
}
