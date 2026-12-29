/**
 * Băng Hồ, the frozen pond. In winter ice lies on the water all round the dais, and whatever is pushed slides further on it. Every blow
 * heavy enough to shake the ground breaks a hole, his own breakers as well as the fists of a brute, and so does whoever he has thrown
 * into the air when it comes down. The cold is quick: after a moment
 * the hole freezes over again from its rim inwards, and whoever still stands in it is caught. A foe sealed in ice can do nothing at
 * all, and if it falls like that it bursts, and the splinters fly at whoever is next to it.
 */
import { strikeAround } from './combat';
import { ARENA, GIANT, HURL, ICE, isBoss, TICK } from './config';
import { interrupt, isAlive, isAloft, isHittable } from './enemies/common';
import { Math } from './exact';
import { countDown, EPSILON, length, removeWhere } from './math';
import { powerOf } from './progression';
import { isUnderWay } from './passing';
import type { EnemyState, HoleState, SimState } from './types';
import { emit, findEnemy, nextId, type Enemy, type World } from './world';

const { chill, frost, hole: HOLE } = ICE;
/** Feet higher than this are not on the ice, nor in the water. */
const STANDS = 0.25;

/** Whether there is ice at all: only in winter, and not while the pond has risen over its banks of stone. */
export const hasIce = ({ biome, dragon, fox, ordeal }: Pick<SimState, 'biome' | 'dragon' | 'fox' | 'ordeal'>) => biome === 'winter' && !dragon && !fox?.maze && !ordeal;

/** How far open a hole is, 1 until it begins to freeze over, and 0 at the end. */
export const openness = ({ age }: Pick<HoleState, 'age'>) => (age <= HOLE.stays ? 1 : Math.max(0, 1 - (age - HOLE.stays) / HOLE.closes));

const isInside = ({ radius, x, z }: HoleState, body: { x: number; z: number }) => length(body.x - x, body.z - z) < radius;

/** Whether somebody there stands in one of them. */
export const isInHole = ({ holes }: Pick<SimState, 'holes'>, x: number, z: number) => holes.some((hole) => isInside(hole, { x, z }));

/** Lords and stone gates are too big for a hole, and some fly or live in the water. */
const isBound = (enemy: EnemyState) => !isBoss(enemy) && enemy.kind !== 'gate' && enemy.kind !== 'wisp' && enemy.kind !== 'mada';

/** Whether a foe is up to its thighs in one of them, and hardly gets on. */
export const isWading = (state: Pick<SimState, 'holes'>, enemy: EnemyState) => state.holes.length > 0 && enemy.y < STANDS && enemy.thrown === 0 && isBound(enemy) && isInHole(state, enemy.x, enemy.z);

/** Whether somebody there stands on ice, not on stone, nor in a hole. Round the giant none has ever held. */
export function isOnIce(state: SimState, x: number, z: number): boolean {
  if (!hasIce(state) || length(x, z) < ICE.inner) return false;
  if (state.giant && length(x - GIANT.home.x, z - GIANT.home.z) < ICE.thaws) return false;
  return !isInHole(state, x, z);
}

// --- Holes ------------------------------------------------------------------------

/** Whoever stood there goes through the ice instead of flying off over it. */
function plunge(w: World, hole: HoleState): void {
  for (const enemy of w.state.enemies) {
    if (!isInside(hole, enemy) || enemy.thrown > 0 || isAloft(enemy)) continue;
    enemy.pushX *= HOLE.drags;
    enemy.pushZ *= HOLE.drags;
    if (length(enemy.pushX, enemy.pushZ) < HURL.until) enemy.surge = null;
  }
}

/** Something heavy has come down here. Next to an open hole it only makes that one wider. */
function breakIce(w: World, x: number, z: number, reach: number): void {
  const { holes } = w.state;
  if (length(x, z) > ARENA.radius) return;
  const radius = Math.min(HOLE.widest, Math.max(HOLE.least, reach));
  const near = holes.find((hole) => length(hole.x - x, hole.z - z) < hole.radius);
  if (near) {
    // What has been broken stays broken a little longer, but not for ever.
    if (near.age > HOLE.stays * 0.5) near.age = HOLE.stays * 0.5;
    near.radius = Math.max(near.radius, radius);
    plunge(w, near);
    return;
  }
  if (!isOnIce(w.state, x, z)) return;
  if (holes.length >= HOLE.most) holes.shift();
  const hole: HoleState = { id: nextId(w), x, z, radius, age: 0 };
  holes.push(hole);
  emit(w, { type: 'iceBreak', holeId: hole.id, x, z, radius });
  plunge(w, hole);
}

const canFreeze = (enemy: Enemy) => isBound(enemy) && isAlive(enemy) && enemy.anim !== 'spawn' && isHittable(enemy) && !isAloft(enemy) && enemy.y < STANDS && enemy.thrown === 0;

function sealIn(w: World, enemy: Enemy): void {
  const lasts = enemy.kind === 'brute' || enemy.trait ? frost.heavy : frost.lasts;
  interrupt(w, enemy, 'stagger', lasts);
  Object.assign(enemy, { iced: lasts, vx: 0, vz: 0, pushX: 0, pushZ: 0, surge: null });
  emit(w, { type: 'iced', enemyId: enemy.id, x: enemy.x, z: enemy.z, duration: lasts });
}

function freezeOver(w: World, hole: HoleState): void {
  const { enemies, player } = w.state;
  let caught = 0;
  for (const enemy of enemies) {
    if (enemy.iced > 0 || !isInside(hole, enemy) || !canFreeze(enemy)) continue;
    sealIn(w, enemy);
    caught++;
  }
  emit(w, { type: 'iceSealed', holeId: hole.id, x: hole.x, z: hole.z, radius: hole.radius, caught });
  if (!isInside(hole, player) || player.action === 'dash' || player.action === 'ride' || player.action === 'issen' || isUnderWay(player) || player.dodgeLeft > 0) return;
  player.chilled = chill.lasts;
  emit(w, { type: 'chilled', x: player.x, z: player.z });
}

const isShut = ({ age }: HoleState) => age >= HOLE.stays + HOLE.closes - EPSILON;

// --- Sealed in ice ----------------------------------------------------------------

/** How much deeper a blow goes into somebody who cannot give way at all. */
export const stiffness = ({ iced }: Pick<Enemy, 'iced'>) => (iced > 0 ? frost.deeper : 1);

/** Share of a push that moves it: none while it is sealed in, and little while it wades. */
export const footing = (state: Pick<SimState, 'holes'>, enemy: EnemyState) => (enemy.iced > 0 ? 0 : isWading(state, enemy) ? HOLE.drags : 1);

/** One of them has fallen: it bursts, and what flies off may fell the next. */
function burst(w: World, enemy: Enemy): void {
  const { x, z } = enemy;
  enemy.iced = 0;
  // Nothing is left of it that could sink into the pond.
  enemy.animTime = Math.max(enemy.animTime, enemy.animDuration - frost.gone);
  emit(w, { type: 'iceBurst', enemyId: enemy.id, x, z, height: enemy.height });
  const { damage, poise, push, radius, stagger } = frost.burst;
  strikeAround(w, x, z, radius, { damage: damage * powerOf(w), push, stagger, poise, crit: false, source: 'ice' });
}

/** Share of his pace that the cold leaves him. */
export const coldPace = (w: World) => (w.state.player.chilled > 0 ? chill.pace : 1);

/** Lets time pass for the holes. */
export function ageIce(w: World, foesMove: boolean): void {
  const { holes, player } = w.state;
  player.chilled = countDown(player.chilled);
  // Whoever dashes tears himself loose.
  if (player.action === 'dash' || player.action === 'issen' || player.action === 'ride' || isUnderWay(player)) player.chilled = 0;
  if (!hasIce(w.state)) {
    holes.length = 0;
    for (const enemy of w.state.enemies) enemy.iced = 0;
    return;
  }
  if (!foesMove) return;
  for (const hole of holes) hole.age += TICK;
  for (const hole of holes) if (isShut(hole)) freezeOver(w, hole);
  removeWhere(holes, isShut);
}

/** One tick: whatever has struck the ground since event number `from` breaks the ice, and whoever fell in it bursts. */
export function updateIce(w: World, from: number, foesMove: boolean): void {
  if (hasIce(w.state)) {
    // Bursting may fell others who are sealed in, so the list grows meanwhile.
    for (let i = from; i < w.events.length; i++) {
      const event = w.events[i];
      if (event.type === 'groundImpact' || event.type === 'myriadFall' || event.type === 'landed') breakIce(w, event.x, event.z, event.radius);
      else if (event.type === 'kill') {
        const enemy = findEnemy(w, event.enemyId);
        if (enemy && enemy.iced > 0) burst(w, enemy);
      }
    }
  }
  ageIce(w, foesMove);
}
