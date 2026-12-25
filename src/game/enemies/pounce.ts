/** The leap onto the ronin. A toad and a silk spider do it the same way: they crouch, fly where the circle is, and need a moment afterwards. */
import { freeSpot } from '../arena';
import { TICK } from '../config';
import { Math } from '../exact';
import { inCircle, warn } from '../hazards';
import { emit, type Enemy, type World } from '../world';
import { animDone, distanceToPlayer, facePlayer, hurtPlayer, release, setAnim, sizeOf, strikesNow, windUp } from './common';
import { mayWindUp } from './director';

export interface PounceSpec {
  /** Metres it may be away from him, at least and at most. */
  min: number;
  max: number;
  /** Seconds it crouches, for which share of them it follows him, how long it flies and how long it needs then. */
  windup: number;
  track: number;
  attack: number;
  recover: number;
  /** How high it flies, how wide it lands, and how fast it turns. */
  height: number;
  radius: number;
  turn: number;
}

/** Whether it could leap at him from here, and there are not too many about to strike already. */
export function mayPounce(w: World, enemy: Enemy, { min, max }: PounceSpec): boolean {
  const distance = distanceToPlayer(w, enemy);
  return distance >= min && distance <= max && mayWindUp(w, enemy);
}

export function beginPounce(w: World, enemy: Enemy, spec: PounceSpec): void {
  windUp(w, enemy, 'pounce', spec.windup);
  warn(w, enemy, 'circle', spec.radius * sizeOf(enemy), spec.windup + spec.attack);
  aimLeap(w, enemy, spec);
}

/** Paints where it will come down: on the ronin, as far as it can leap. */
function aimLeap(w: World, enemy: Enemy, { max }: PounceSpec): void {
  const { warning } = enemy;
  if (!warning) return;
  const { player } = w.state;
  const distance = distanceToPlayer(w, enemy);
  const far = Math.min(1, max / distance);
  const spot = freeSpot(enemy.x + (player.x - enemy.x) * far, enemy.z + (player.z - enemy.z) * far, enemy.radius);
  warning.x = spot.x;
  warning.z = spot.z;
}

export function crouch(w: World, enemy: Enemy, spec: PounceSpec): void {
  if (enemy.animTime < spec.windup * spec.track) {
    facePlayer(w, enemy, spec.turn);
    aimLeap(w, enemy, spec);
  }
  if (animDone(enemy)) release(w, enemy, 'pounce', spec.attack);
}

export function fly(w: World, enemy: Enemy, spec: PounceSpec): void {
  const { warning, animTime, animDuration } = enemy;
  enemy.vx = enemy.vz = enemy.pushX = enemy.pushZ = 0;
  if (warning) {
    const share = Math.min(1, TICK / Math.max(TICK, animDuration - animTime + TICK));
    enemy.x += (warning.x - enemy.x) * share;
    enemy.z += (warning.z - enemy.z) * share;
  }
  const t = Math.min(1, animTime / animDuration);
  enemy.y = 4 * spec.height * t * (1 - t);
  if (!animDone(enemy)) return;
  enemy.y = 0;
  if (strikesNow(w, enemy)) {
    const radius = spec.radius * sizeOf(enemy);
    emit(w, { type: 'groundImpact', x: enemy.x, z: enemy.z, radius, hostile: true });
    if (inCircle(w, enemy.x, enemy.z, radius)) hurtPlayer(w, enemy);
  }
  setAnim(enemy, 'recover', spec.recover);
}
