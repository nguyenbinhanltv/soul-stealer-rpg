/**
 * Đẩu Chuyển Tinh Di: the Dipper turns, and the stars move. Fire that meets his
 * cut changes sides, and flies back to whoever spat it.
 */
import { blankReturn, combatPool, releaseReturn, releaseShot } from './combatPool';
import { callingOf, landsAt } from './callings';
import { strikeEnemy } from './combat';
import { ARENA, DIPPER, TICK } from './config';
import { isHittable } from './enemies/common';
import { Math } from './exact';
import { EPSILON, length, turnBetween, turnTowards } from './math';
import { emit, findEnemy, nextId, type Enemy, type Projectile, type ReturnedBolt, type World } from './world';

/** Fire that will pass him by at more than this is no concern of his. */
const PASSES = 1;
/** Metres beyond the rim at which it burns out. */
const BEYOND = 1.5;

/** Seconds until a bolt is at his chest, or Infinity if it misses him. */
function arrival(w: World, { x, z, vx, vz, spent }: Projectile): number {
  const { player } = w.state;
  const speed = length(vx, vz);
  const dx = player.x - x;
  const dz = player.z - z;
  const ahead = (dx * vx + dz * vz) / speed;
  return spent || ahead < 0 || Math.abs(dx * vz - dz * vx) / speed > PASSES ? Infinity : ahead / speed;
}

/** The bolt he would have to cut next, if one is close enough for that. */
export function comingFire(w: World): Projectile | null {
  let next: Projectile | null = null;
  let soonest: number = DIPPER.notice;
  for (const bolt of w.state.projectiles) {
    const time = arrival(w, bolt);
    if (time >= soonest) continue;
    next = bolt;
    soonest = time;
  }
  return next;
}

/** Whom it goes back to: its owner, or else whoever is closest to the way it came. */
function culprit(w: World, bolt: Projectile): Enemy | null {
  const owner = findEnemy(w, bolt.ownerId);
  if (owner && isHittable(owner)) return owner;
  const back = Math.atan2(-bolt.vx, -bolt.vz);
  let best: Enemy | null = null;
  let least = Infinity;
  for (const enemy of w.state.enemies) {
    if (!isHittable(enemy)) continue;
    const dx = enemy.x - bolt.x;
    const dz = enemy.z - bolt.z;
    const effort = length(dx, dz) * (1 + Math.abs(turnBetween(back, Math.atan2(dx, dz))));
    if (effort >= least) continue;
    best = enemy;
    least = effort;
  }
  return best;
}

/** Sends back every bolt within the sweep of his cut. */
export function turnBolts(w: World, facing: number, range: number, halfAngle: number): void {
  const { player, projectiles, returned } = w.state;
  const { strength, crit } = callingOf(w);
  let count = 0;
  let perfect = false;
  let sumX = 0;
  let sumZ = 0;
  let kept = 0;
  for (const bolt of projectiles) {
    const dx = bolt.x - player.x;
    const dz = bolt.z - player.z;
    if (bolt.spent || length(dx, dz) - bolt.radius > range || Math.abs(turnBetween(facing, Math.atan2(dx, dz))) > halfAngle) {
      projectiles[kept++] = bolt;
      continue;
    }
    const foe = culprit(w, bolt);
    const angle = foe ? Math.atan2(foe.x - bolt.x, foe.z - bolt.z) : Math.atan2(dx, dz);
    const { kind, x, y, z, radius } = bolt;
    const precise = w.state.school && player.action === 'slash' &&
      player.actionTime >= landsAt(w) - EPSILON && player.actionTime <= landsAt(w) + 2*TICK && arrival(w,bolt) <= .16;
    if (precise) perfect = true;
    const damage = strength * crit.harm * DIPPER.damage[kind] * player.damageMul * (precise ? 1.4 : 1);
    const back = combatPool(w).returns.pop() ?? blankReturn();
    back.id = nextId(w);
    back.kind = kind;
    back.x = back.px = x;
    back.y = back.py = y;
    back.z = back.pz = z;
    back.vx = Math.sin(angle) * DIPPER.speed;
    back.vz = Math.cos(angle) * DIPPER.speed;
    back.radius = radius;
    back.age = 0;
    back.damage = damage;
    back.preyId = foe ? foe.id : 0;
    returned.push(back);
    releaseShot(w, bolt);
    count++;
    sumX += x;
    sumZ += z;
  }
  projectiles.length = kept;
  if (perfect && w.state.school) w.state.school.perfects++;
  if (count) emit(w, { type: 'boltTurned', perfect, x: sumX / count, z: sumZ / count, facing, count });
}

/** Moves them on. After the fall they only burn out. */
export function updateReturned(w: World): void {
  const { returned } = w.state;
  let kept = 0;
  for (const bolt of returned) {
    const hit = fly(w, bolt);
    if (!hit && bolt.age < DIPPER.lasts - EPSILON && length(bolt.x, bolt.z) < ARENA.radius + BEYOND) {
      returned[kept++] = bolt;
      continue;
    }
    releaseReturn(w, bolt);
    emit(w, { type: 'returnEnd', x: bolt.x, y: bolt.y, z: bolt.z, hit });
  }
  returned.length = kept;
}

/** Returns whether it has struck somebody. */
function fly(w: World, bolt: ReturnedBolt): boolean {
  bolt.age += TICK;
  const prey = findEnemy(w, bolt.preyId);
  if (prey && isHittable(prey)) {
    const angle = turnTowards(Math.atan2(bolt.vx, bolt.vz), Math.atan2(prey.x - bolt.x, prey.z - bolt.z), 1, DIPPER.homing * TICK);
    bolt.vx = Math.sin(angle) * DIPPER.speed;
    bolt.vz = Math.cos(angle) * DIPPER.speed;
  }
  bolt.x += bolt.vx * TICK;
  bolt.z += bolt.vz * TICK;
  if (w.state.phase !== 'playing') return false;
  for (const enemy of w.state.enemies) {
    if (!isHittable(enemy) || length(enemy.x - bolt.x, enemy.z - bolt.z) > enemy.radius + bolt.radius) continue;
    burn(w, enemy, bolt);
    return true;
  }
  return false;
}

/** A wisp is nothing but fire, and goes out in its own. */
function burn(w: World, enemy: Enemy, { kind, damage, vx, vz }: ReturnedBolt): void {
  const { push, stagger } = DIPPER;
  const deadly = enemy.kind === 'wisp' ? enemy.maxHp * (enemy.trait ? DIPPER.snuffs.elite : DIPPER.snuffs.plain) : 0;
  strikeEnemy(w, enemy, { damage: Math.max(damage, deadly), dirX: vx, dirZ: vz, push, stagger, poise: callingOf(w).posture.fire[kind], crit: true, source: 'turned' });
}
