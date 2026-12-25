/**
 * Trùng Lãng, wave upon wave: whoever is struck hard enough flies across the
 * water, dead or alive, and takes along whoever stands in the way. Those fly on
 * in turn, each struck harder than the last, until the wave has spent itself. A stone lantern ends it early.
 */
import { strikeEnemy } from './combat';
import { HURL } from './config';
import { interrupt, isAlive, isAloft, isHeavy, isHittable, isSunken } from './enemies/common';
import { Math } from './exact';
import { length } from './math';
import { powerOf } from './progression';
import { reachesBell, strikeBell } from './toll';
import { emit, type Enemy, type World } from './world';

const speedOf = ({ pushX, pushZ }: Enemy) => length(pushX, pushZ);

/** A blow has just pushed it: off it goes, if that was hard enough and it is not flying already. */
export function hurl(enemy: Enemy): void {
  if (enemy.surge || isAloft(enemy) || speedOf(enemy) < HURL.from) return;
  enemy.surge = { left: HURL.most, struck: [enemy.id] };
}

/** Whom it runs into next: somebody on its way whom this wave has not struck yet. */
function inTheWay(w: World, enemy: Enemy): Enemy | null {
  const { surge, pushX, pushZ } = enemy;
  let next: Enemy | null = null;
  let nearest = Infinity;
  for (const other of w.state.enemies) {
    if (surge!.struck.includes(other.id) || !isHittable(other) || isAloft(other) || isSunken(other) || other.thrown > 0) continue;
    const dx = other.x - enemy.x;
    const dz = other.z - enemy.z;
    const distance = length(dx, dz);
    if (distance > enemy.radius + other.radius + HURL.slack || distance >= nearest) continue;
    // Whoever only stands beside its way is brushed, not struck.
    if (dx * pushX + dz * pushZ <= HURL.square * distance * speedOf(enemy)) continue;
    next = other;
    nearest = distance;
  }
  return next;
}

/** Off its feet, even if the blow that sent it flying has made it flinch already. But not again and again. */
function knockOver(w: World, enemy: Enemy, reels: number): void {
  if (!isAlive(enemy) || enemy.anim === 'spawn' || isHeavy(enemy) || enemy.kind === 'mada' || enemy.groundedLeft > 0) return;
  interrupt(w, enemy, 'stagger', reels);
  enemy.groundedLeft = HURL.rest;
}

/** Both of them feel it: the one struck flies on, the other is as good as stopped. */
function crash(w: World, enemy: Enemy, other: Enemy): void {
  const surge = enemy.surge!;
  const speed = speedOf(enemy);
  const x = other.x - enemy.x;
  const z = other.z - enemy.z;
  const size = Math.max(1e-6, length(x, z));
  const dirX = x / size;
  const dirZ = z / size;
  const count = HURL.most - surge.left + 1;
  const blow = { damage: HURL.damage * (1 + HURL.swells * (count - 1)) * powerOf(w), stagger: HURL.stagger, crit: false, source: 'hurl' } as const;
  surge.left--;
  surge.struck.push(other.id);
  emit(w, { type: 'collide', enemyId: enemy.id, otherId: other.id, x: enemy.x + dirX * enemy.radius, z: enemy.z + dirZ * enemy.radius, dirX, dirZ, count });
  strikeEnemy(w, other, { ...blow, dirX, dirZ, push: speed * HURL.passes, poise: HURL.poise });
  knockOver(w, other, HURL.stagger);
  other.surge = speedOf(other) > HURL.until ? surge : null;
  enemy.pushX *= HURL.keeps;
  enemy.pushZ *= HURL.keeps;
  if (isAlive(enemy)) strikeEnemy(w, enemy, { ...blow, damage: blow.damage * HURL.own, dirX: -dirX, dirZ: -dirZ, push: 0, poise: 0 });
  knockOver(w, enemy, HURL.stagger);
}

/** Moves every wave on by a tick. Comes before they shoulder each other aside. */
export function rollOn(w: World): void {
  for (const enemy of w.state.enemies) {
    if (!enemy.surge) continue;
    if (enemy.surge.left > 0 && speedOf(enemy) > HURL.until && !isAloft(enemy)) {
      const other = inTheWay(w, enemy);
      if (other) crash(w, enemy, other);
    }
    if (enemy.surge.left <= 0 || speedOf(enemy) <= HURL.until || isAloft(enemy)) enemy.surge = null;
  }
}

/** It has flown against a stone lantern or the great bell, which stands towards (dirX, dirZ). */
export function smash(w: World, enemy: Enemy, dirX: number, dirZ: number): void {
  if (!enemy.surge || enemy.pushX * dirX + enemy.pushZ * dirZ < HURL.until) return;
  const { radius } = enemy;
  enemy.surge = null;
  if (reachesBell(enemy.x, enemy.z, radius + HURL.slack)) strikeBell(w, 'foe', dirX, dirZ);
  enemy.pushX = enemy.pushZ = 0;
  emit(w, { type: 'collide', enemyId: enemy.id, otherId: 0, x: enemy.x + dirX * radius, z: enemy.z + dirZ * radius, dirX, dirZ, count: 1 });
  if (isAlive(enemy)) strikeEnemy(w, enemy, { damage: HURL.damage * HURL.stone * powerOf(w), stagger: HURL.reels, crit: false, source: 'hurl', dirX: -dirX, dirZ: -dirZ, push: HURL.rebound, poise: 0 });
  knockOver(w, enemy, HURL.reels);
}
