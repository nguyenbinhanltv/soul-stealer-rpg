/** Which enemy the flying blades are locked on. */
import { ARENA, VOLLEY } from './config';
import { isHittable, isVanished } from './enemies/common';
import { isBarred } from './enemies/gate';
import { Math } from './exact';
import { length, TAU, turnBetween } from './math';
import { emit, findEnemy, type Blade, type Enemy, type World } from './world';
import { undoes } from './wounds';

/** A lock is kept a little beyond the range in which it can be made. */
const GRACE = 1.5;
/** Another enemy has to be this much closer to take the lock over. */
const HYSTERESIS = 1.2;
/** What it costs a blade that hunts for itself to pick prey that lies further round, further off, or is already taken. It likes what it undoes. */
const PREFER = { turn: 1, distance: 0.08, taken: 1.4, boss: -1.2, undone: -1, barred: 1.6 };
/** Shut doors count as this much further away, so that a gate is only locked on to with nobody else about, or once it opens. */
const BARRED = 6;
/** Without prey it flies this far straight out. */
const BLIND_RANGE = 7;

const distanceTo = (w: World, enemy: Enemy) => length(enemy.x - w.state.player.x, enemy.z - w.state.player.z);
/** The same, with the detour that shut doors are worth. */
const effortFor = (w: World, enemy: Enemy) => distanceTo(w, enemy) + (isBarred(enemy) ? BARRED : 0);
const bearing = (w: World, enemy: Enemy) => Math.atan2(enemy.x - w.state.player.x, enemy.z - w.state.player.z);

/** The closest enemy to a point that blades can hit. */
export function nearestEnemy(w: World, x: number, z: number, range: number): Enemy | null {
  let best: Enemy | null = null;
  let bestDistance = range;
  for (const enemy of w.state.enemies) {
    const distance = length(enemy.x - x, enemy.z - z) + (isBarred(enemy) ? BARRED : 0);
    if (distance >= bestDistance || !isHittable(enemy)) continue;
    best = enemy;
    bestDistance = distance;
  }
  return best;
}

/** The current target if it can stay locked. An airborne warden can, although blades miss it; one that has turned to smoke cannot. */
function held(w: World): Enemy | null {
  const enemy = findEnemy(w, w.state.lockId);
  const keep = enemy && enemy.anim !== 'death' && !isVanished(enemy) && distanceTo(w, enemy) <= VOLLEY.lockRange + GRACE;
  return keep ? enemy : null;
}

function preferred(w: World, current: Enemy | null): Enemy | null {
  const { boss, player } = w.state;
  if (boss) {
    const lord = findEnemy(w, boss.enemyId);
    if (lord && lord === current) return current;
    if (lord && isHittable(lord) && distanceTo(w, lord) <= VOLLEY.lockRange) return lord;
  }
  const nearest = nearestEnemy(w, player.x, player.z, VOLLEY.lockRange);
  if (!current || !nearest) return current ?? nearest;
  return effortFor(w, nearest) < effortFor(w, current) - HYSTERESIS ? nearest : current;
}

/** The next target going round the ronin. */
function nextRound(w: World, current: Enemy | null): Enemy | null {
  const from = current ? bearing(w, current) : w.state.player.facing;
  let best = current;
  let bestTurn = TAU;
  for (const enemy of w.state.enemies) {
    if (enemy === current || !isHittable(enemy) || distanceTo(w, enemy) > VOLLEY.lockRange) continue;
    const turn = (((bearing(w, enemy) - from) % TAU) + TAU) % TAU;
    if (turn >= bestTurn) continue;
    best = enemy;
    bestTurn = turn;
  }
  return best;
}

export function updateLock(w: World, cycle: boolean): void {
  const current = held(w);
  if (!current) w.volley.manualLock = false;
  let next = current;
  if (cycle) {
    next = nextRound(w, current);
    w.volley.manualLock = next !== null;
  } else if (!w.volley.manualLock) {
    next = preferred(w, current);
  }
  const id = next ? next.id : 0;
  if (id === w.state.lockId) return;
  w.state.lockId = id;
  if (id !== 0) emit(w, { type: 'lock', enemyId: id });
}

/** The prey that costs a blade the least, seen from (x, z) along its heading. `taken` counts the blades that have picked each. */
export function preyFor(w: World, blade: Blade, x: number, z: number, heading: number, taken: ReadonlyMap<number, number>): Enemy | null {
  const { boss, enemies } = w.state;
  let best: Enemy | null = null;
  let bestCost = Infinity;
  for (const enemy of enemies) {
    const dx = enemy.x - x;
    const dz = enemy.z - z;
    const distance = length(dx, dz);
    if (!isHittable(enemy) || distance > VOLLEY.lockRange) continue;
    const cost =
      Math.abs(turnBetween(heading, Math.atan2(dx, dz))) * PREFER.turn +
      distance * PREFER.distance +
      (taken.get(enemy.id) ?? 0) * PREFER.taken +
      (enemy.id === boss?.enemyId ? PREFER.boss : 0) +
      (undoes(blade.archetype, enemy) ? PREFER.undone : isBarred(enemy) ? PREFER.barred : 0);
    if (cost >= bestCost) continue;
    best = enemy;
    bestCost = cost;
  }
  return best;
}

/**
 * Gives every blade prey of its own: the one that costs it the least turning,
 * unless others have already picked it. The blades stand round (x, z), and each
 * looks out along its heading.
 */
export function assignPrey(w: World, blades: readonly Blade[], x: number, z: number, headingOf: (blade: Blade) => number): void {
  const taken = new Map<number, number>();
  for (const blade of blades) {
    const heading = headingOf(blade);
    const best = preyFor(w, blade, x, z, heading, taken);
    if (best) taken.set(best.id, (taken.get(best.id) ?? 0) + 1);
    const farX = x + Math.sin(heading) * BLIND_RANGE;
    const farZ = z + Math.cos(heading) * BLIND_RANGE;
    const fit = Math.min(1, (ARENA.radius - 1) / length(farX, farZ));
    blade.targetId = best ? best.id : 0;
    blade.aimX = best ? best.x : farX * fit;
    blade.aimZ = best ? best.z : farZ * fit;
    blade.struck.length = 0;
  }
}
