/** Stone Brute: slow, heavy, and hard to interrupt. Its slam cracks the ground ahead of it. */
import { TICK } from '../config';
import { Math } from '../exact';
import { inCircle, sendShockwave, warn } from '../hazards';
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
  strikesNow,
  walk,
  windUp,
} from './common';
import { mayWindUp } from './director';

const SLAM = {
  range: 3.3,
  /** Centre of the circle ahead of the brute. */
  ahead: 1.7,
  radius: 2.7,
  windup: 0.95,
  track: 0.6,
  attack: 0.35,
  strikeAt: 0.08,
  recover: 0.9,
};
/** From this wave on, the slam also sends out a ring. */
const RING_WAVE = 6;
const RING = { radius: 6.5, speed: 8, damage: 0.6 };

export function updateBrute(w: World, brute: Enemy): void {
  switch (brute.anim) {
    case 'windup':
      halt(brute);
      if (brute.animTime < SLAM.windup * SLAM.track) {
        facePlayer(w, brute, 3.4);
        aimWarning(brute);
      }
      if (animDone(brute)) release(w, brute, 'slam', SLAM.attack);
      break;
    case 'attack':
      halt(brute);
      if (strikesNow(w, brute)) slam(w, brute);
      if (animDone(brute)) setAnim(brute, 'recover', SLAM.recover);
      break;
    case 'recover':
      halt(brute);
      if (animDone(brute)) finishAttack(w, brute, w.rng.range(0.9, 1.6));
      break;
    default:
      advance(w, brute);
  }
}

function aimWarning(brute: Enemy): void {
  if (!brute.warning) return;
  brute.warning.x = brute.x + Math.sin(brute.facing) * SLAM.ahead;
  brute.warning.z = brute.z + Math.cos(brute.facing) * SLAM.ahead;
  brute.warning.facing = brute.facing;
}

function advance(w: World, brute: Enemy): void {
  brute.cooldown -= TICK;
  const { player } = w.state;
  const distance = distanceToPlayer(w, brute);
  facePlayer(w, brute, 3.4);
  if (distance <= SLAM.range && brute.cooldown <= 0 && mayWindUp(w, brute)) {
    windUp(w, brute, 'slam', SLAM.windup);
    warn(w, brute, 'circle', SLAM.radius, SLAM.windup + SLAM.strikeAt);
    aimWarning(brute);
    return;
  }
  if (distance > SLAM.range * 0.75) walk(brute, player.x - brute.x, player.z - brute.z, brute.speed, 4, distance);
  else halt(brute, 5);
  showGait(brute);
}

function slam(w: World, brute: Enemy): void {
  const x = brute.x + Math.sin(brute.facing) * SLAM.ahead;
  const z = brute.z + Math.cos(brute.facing) * SLAM.ahead;
  emit(w, { type: 'groundImpact', x, z, radius: SLAM.radius, hostile: true });
  const struck = inCircle(w, x, z, SLAM.radius);
  if (struck) hurtPlayer(w, brute);
  if (w.state.wave.number < RING_WAVE) return;
  sendShockwave(w, x, z, RING.radius, RING.speed, { by: brute.kind, damage: brute.damage * RING.damage });
}
