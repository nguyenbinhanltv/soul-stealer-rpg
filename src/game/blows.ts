/** How the blow of a skill lands on everybody it finds, for whoever has no sword that would do it. */
import { callingOf } from './callings';
import type { Arc } from './callings/calling';
import { strikeEnemy } from './combat';
import { GIFTS, LAST } from './config';
import { isHittable } from './enemies/common';
import { Math } from './exact';
import type { Force } from './force';
import { toss, within } from './forms';
import { length, turnBetween } from './math';
import { isStill } from './still';
import { callLightning } from './thunder';
import type { EnemyState, SimState } from './types';
import type { Enemy, World } from './world';

/** Whom a blow finds: everybody in an arc before him, or only that one. */
export function inArc(w: World, x: number, z: number, facing: number, arc: Arc, last = false): Enemy[] {
  return w.state.enemies.filter((enemy) => {
    if (!isHittable(enemy) && !(last && enemy.kneels > 0)) return false;
    const dx = enemy.x - x;
    const dz = enemy.z - z;
    return within(arc, length(dx, dz), turnBetween(facing, Math.atan2(dx, dz)), enemy.radius);
  });
}

/** Lands the same blow on all of them, away from (x, z), and returns how many have felt it. */
export function strike(w: World, foes: readonly Enemy[], blow: Force, x: number, z: number): number {
  const { player, blessings } = w.state;
  const { strength, crit } = callingOf(w);
  const chance = crit.chance + GIFTS.thunder.crit * blessings.thunder;
  const opened: Enemy[] = [];
  let count = 0;
  for (const enemy of foes) {
    const open = w.rng.chance(chance) || isStill(w) || enemy.kneels > 0;
    const damage = strength * blow.power * player.damageMul * (open ? crit.harm : 1);
    const { push, stagger, poise, source, family, last } = blow;
    if (!strikeEnemy(w, enemy, { damage, dirX: enemy.x - x, dirZ: enemy.z - z, push, stagger, poise, crit: open, source, family, last })) continue;
    count++;
    if (blow.lifts) toss(w, enemy);
    if (open) opened.push(enemy);
  }
  callLightning(w, opened);
  return count;
}

/** A lord on his knees whom a last stroke would reach. */
export function kneelingLord<E extends EnemyState>({ state: { player, enemies } }: { state: Pick<SimState, 'player'> & { enemies: readonly E[] } }): E | null {
  return enemies.find((enemy) => enemy.kneels > 0 && length(enemy.x - player.x, enemy.z - player.z) - enemy.radius <= LAST.reach) ?? null;
}
