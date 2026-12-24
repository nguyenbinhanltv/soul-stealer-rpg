/** Lôi Ấn: a critical cut of the katana calls lightning, which leaps on from the one it struck to others near by. */
import { strikeEnemy } from './combat';
import { GIFTS, SLASH } from './config';
import { isHittable } from './enemies/common';
import { length } from './math';
import { emit, type Enemy, type World } from './world';

/** Takes everyone a slash has struck critically. Lightning seeks those it did not. */
export function callLightning(w: World, opened: readonly Enemy[]): void {
  const { blessings, player } = w.state;
  if (blessings.thunder === 0 || opened.length === 0) return;
  const { share, push, stagger } = GIFTS.thunder;
  const damage = SLASH.damage * SLASH.critMul * player.damageMul * share;
  const struck = opened.map((enemy) => enemy.id);
  for (const first of opened) {
    let from = first;
    for (let leap = 0; leap < blessings.thunder; leap++) {
      const next = nearestTo(w, from, struck);
      if (!next) break;
      struck.push(next.id);
      emit(w, { type: 'thunder', divine: false, fromX: from.x, fromY: heart(from), fromZ: from.z, x: next.x, y: heart(next), z: next.z });
      strikeEnemy(w, next, { damage, dirX: next.x - from.x, dirZ: next.z - from.z, push, stagger, poise: 0, crit: false, source: 'thunder' });
      from = next;
    }
  }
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
