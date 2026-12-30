/**
 * Lôi Ấn: a critical cut of the katana calls lightning, which leaps on from the
 * one it struck to others near by. Phong Lôi: a dash calls it down from the sky.
 */
import { callingOf } from './callings';
import { strikeEnemy } from './combat';
import { BOUND, GIFTS } from './config';
import { isHittable } from './enemies/common';
import { length } from './math';
import { emit, type Enemy, type World } from './world';

/** Takes everyone a slash has struck critically. Lightning seeks those it did not. */
export function callLightning(w: World, opened: readonly Enemy[]): void {
  if (w.state.blessings.thunder === 0) return;
  const struck = opened.map((enemy) => enemy.id);
  for (const first of opened) leapOn(w, first, struck);
}

/** Down on the first a dash has cut, and on from there. */
export function callDown(w: World, enemy: Enemy): void {
  emit(w, { type: 'thunder', divine: false, fromX: enemy.x, fromY: BOUND.storm.sky, fromZ: enemy.z, x: enemy.x, y: heart(enemy), z: enemy.z });
  if (isHittable(enemy)) strike(w, enemy, 0, 0, BOUND.storm.share);
  leapOn(w, enemy, [enemy.id]);
}

/** One leap for each level of the gift, never twice to the same enemy. */
function leapOn(w: World, first: Enemy, struck: number[]): void {
  let from = first;
  for (let leap = 0; leap < w.state.blessings.thunder; leap++) {
    const next = nearestTo(w, from, struck);
    if (!next) return;
    struck.push(next.id);
    emit(w, { type: 'thunder', divine: false, fromX: from.x, fromY: heart(from), fromZ: from.z, x: next.x, y: heart(next), z: next.z });
    strike(w, next, next.x - from.x, next.z - from.z, GIFTS.thunder.share);
    from = next;
  }
}

function strike(w: World, enemy: Enemy, dirX: number, dirZ: number, share: number): void {
  const { push, stagger } = GIFTS.thunder;
  const { strength, crit } = callingOf(w);
  const damage = strength * crit.harm * w.state.player.damageMul * share;
  strikeEnemy(w, enemy, { damage, dirX, dirZ, push, stagger, poise: 0, crit: false, source: 'thunder' });
}

const heart = (enemy: Enemy) => enemy.y + enemy.height * 0.55;

function nearestTo(w: World, from: Enemy, struck: readonly number[]): Enemy | null {
  let best: Enemy | null = null;
  let closest: number = GIFTS.thunder.range;
  for (const enemy of w.state.enemies) {
    if (!isHittable(enemy) || struck.includes(enemy.id)) continue;
    const distance = length(enemy.x - from.x, enemy.z - from.z) - enemy.radius;
    if (distance >= closest) continue;
    best = enemy;
    closest = distance;
  }
  return best;
}
