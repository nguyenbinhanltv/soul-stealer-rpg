/**
 * Mê Hồn, the maze of lost souls. The nine-tailed fox goes into the mist, and where it clears she sits round the dais several times
 * over. One of them is real, and only she is mirrored in the pond. He has as long as they sit there to look for her: a touch of steel
 * finds the fox, and costs her a tail and her balance, or bursts a shadow, which is nothing but fire. Whoever is left leaps at him.
 */
import { distanceToRim, freeSpot } from './arena';
import { callingOf } from './callings';
import { ARENA, FOX, TICK, type FormSpec } from './config';
import { hurtPlayer, interrupt, isAlive } from './enemies/common';
import { Math } from './exact';
import { within } from './forms';
import { cutBySteel } from './grove';
import { covers, erase, isDue, paint } from './hazards';
import { approach, clamp, EPSILON, length, turnBetween } from './math';
import { releaseSouls } from './orbs';
import type { DenState } from './types';
import { emit, findEnemy, nextId, type Den, type Enemy, type Fox, type Maze, type World } from './world';

type Arc = Pick<FormSpec, 'range' | 'halfAngle' | 'halfWidth'>;

const { maze: MAZE } = FOX;
/** Between the lanterns. In the east hangs the bell, and in the south they would sit with their backs to whoever looks on. */
const PLACES = [1, 3, 4, 5, 6, 7].map((eighth) => ({ x: Math.sin((eighth * Math.PI) / 4) * MAZE.out, z: Math.cos((eighth * Math.PI) / 4) * MAZE.out }));
/** Nobody sits down on him. */
const SHY = 2.8;
/** A leap goes on beyond the ronin for as long as there is water, and ends this far from the rim. */
const MARGIN = 1.6;
/** Seconds in which the pond grows still, and in which it begins to stir again. */
const STILLS = 0.7;

/** They can be told apart by now, and it has neither leapt nor been touched. */
export const isSitting = ({ time }: Pick<Maze, 'time'>, { gone, leaps }: DenState) => time >= MAZE.settles && gone < 0 && leaps < 0;

/** Where a fox is so many seconds after it has leapt from there. */
export function leapAt({ x, z, toX, toZ }: DenState, leaps: number): { x: number; z: number } {
  const t = clamp(leaps / MAZE.leap, 0, 1);
  return { x: x + (toX - x) * t, z: z + (toZ - z) * t };
}

/** The mist has come down: so many of them, in any order, and she is any one of them. Returns the place that is hers. */
export function layMaze(w: World, fox: Enemy, count: number): Den | null {
  const { fox: shown, player } = w.state;
  if (!shown) return null;
  const free = PLACES.filter(({ x, z }) => length(x - player.x, z - player.z) > SHY);
  const ranks = Array.from({ length: Math.min(count, free.length) }, (_, rank) => rank);
  const dens: Den[] = [];
  while (ranks.length > 0) {
    const [{ x, z }] = free.splice(w.rng.int(free.length), 1);
    const [rank] = ranks.splice(w.rng.int(ranks.length), 1);
    dens.push({ id: nextId(w), real: false, x, z, toX: x, toZ: z, facing: Math.atan2(player.x - x, player.z - z), leaps: -1, gone: -1, by: 'leap', rank, warning: null });
  }
  const own = w.rng.pick(dens);
  own.real = true;
  shown.maze = { time: 0, dens };
  emit(w, { type: 'mazeRise', x: fox.x, z: fox.z, count: dens.length });
  return own;
}

// --- Steel ------------------------------------------------------------------------

function unpaint(w: World, den: Den): void {
  if (den.warning) erase(w, den.warning);
  den.warning = null;
}

function vanish(w: World, den: Den, by: DenState['by']): void {
  unpaint(w, den);
  den.gone = 0;
  den.by = by;
}

/** Everyone who is still there goes, and whatever is painted for them. */
function scatter(w: World, { dens }: Maze): void {
  for (const den of dens) {
    if (den.gone < 0) vanish(w, den, 'truth');
    else unpaint(w, den);
  }
}

/** A tail goes out, whatever was left of the ninth of her life that hung on it. */
function loseTail(fox: Enemy, tails: number): void {
  if (tails > 1) fox.hp = Math.min(fox.hp, Math.floor((fox.maxHp * (tails - 1)) / FOX.tails));
}

function touch(w: World, shown: Fox, maze: Maze, den: Den): void {
  const fox = findEnemy(w, shown.enemyId);
  if (!fox) return;
  const { x, z } = den;
  if (!den.real) {
    const { after, radius } = MAZE.burst;
    vanish(w, den, 'steel');
    den.warning = paint(w, den, 'circle', x, z, 0, radius, after);
    emit(w, { type: 'shadeCut', x, z, radius, duration: after });
    return;
  }
  scatter(w, maze);
  loseTail(fox, shown.tails);
  interrupt(w, fox, 'stagger', MAZE.reels);
  emit(w, { type: 'foxFound', enemyId: fox.id, x, z });
}

/** Calls `cut` with everyone who can be touched right now. */
function eachSitting(w: World, cut: (den: Den, shown: Fox, maze: Maze, number: number) => void): void {
  const { fox } = w.state;
  if (!fox?.maze) return;
  const { maze } = fox;
  maze.dens.forEach((den, number) => {
    if (isSitting(maze, den)) cut(den, fox, maze, number);
  });
}

/** One stroke of his katana touches one of them, the closest in its arc. */
export function cutDens(w: World, facing: number, arc: Arc, from: Readonly<{ x: number; z: number }> = w.state.player): void {
  let nearest = Infinity;
  let closest: (() => void) | null = null;
  eachSitting(w, (den, shown, maze) => {
    const dx = den.x - from.x;
    const dz = den.z - from.z;
    const distance = length(dx, dz);
    if (distance >= nearest || !within(arc, distance, turnBetween(facing, Math.atan2(dx, dz)), MAZE.girth)) return;
    nearest = distance;
    closest = () => touch(w, shown, maze, den);
  });
  (closest as (() => void) | null)?.();
}

/** The closest of them he could reach from where he stands: what a slash is for that is meant for nobody. */
export function denInReach(w: World): { x: number; z: number } | null {
  const { player } = w.state;
  let best: { x: number; z: number } | null = null;
  let nearest = callingOf(w).blows[0].reach + MAZE.girth;
  eachSitting(w, (den) => {
    const distance = length(den.x - player.x, den.z - player.z);
    if (distance > nearest) return;
    best = den;
    nearest = distance;
  });
  return best;
}

/** The one he looks at: what a volley is for that is meant for nobody. */
export function denAhead(w: World): { x: number; z: number } | null {
  const { player } = w.state;
  let best: { x: number; z: number } | null = null;
  let least: number = MAZE.sight;
  eachSitting(w, (den) => {
    const off = Math.abs(turnBetween(player.facing, Math.atan2(den.x - player.x, den.z - player.z)));
    if (off > least) return;
    best = den;
    least = off;
  });
  return best;
}

// --- Their turn -------------------------------------------------------------------

/** A strip from where it sits, through the ronin, to the far side of the pond. */
function aim(w: World, fox: Enemy, den: Den): void {
  const { player } = w.state;
  const { x, z } = den;
  const size = Math.max(EPSILON, length(player.x - x, player.z - z));
  const dirX = (player.x - x) / size;
  const dirZ = (player.z - z) / size;
  const way = distanceToRim(x, z, dirX, dirZ, ARENA.radius - MARGIN);
  const spot = den.real ? freeSpot(x + dirX * way, z + dirZ * way, fox.radius) : { x: x + dirX * way, z: z + dirZ * way };
  den.toX = spot.x;
  den.toZ = spot.z;
  den.facing = Math.atan2(dirX, dirZ);
  den.warning = paint(w, den, 'line', x, z, den.facing, way, MAZE.notice, Math.PI, MAZE.width);
}

function leap(w: World, fox: Enemy, den: Den): void {
  const { warning } = den;
  if (!warning) return;
  if (covers(w, warning)) hurtPlayer(w, fox, MAZE.harm);
  unpaint(w, den);
  den.leaps = 0;
  emit(w, { type: 'denLeap', x: den.x, z: den.z, facing: warning.facing, length: warning.radius, width: warning.width, real: den.real });
}

function burst(w: World, fox: Enemy, den: Den): void {
  const { warning } = den;
  if (!warning) return;
  if (covers(w, warning)) hurtPlayer(w, fox, MAZE.burst.harm);
  unpaint(w, den);
  emit(w, { type: 'shadeBurst', x: den.x, z: den.z, radius: warning.radius });
}

function tickDen(w: World, fox: Enemy, { time }: Maze, den: Den): void {
  if (den.gone >= 0) {
    if (den.warning && isDue(den.warning)) burst(w, fox, den);
    den.gone += TICK;
    return;
  }
  if (den.leaps >= 0) {
    den.leaps += TICK;
    if (den.leaps >= MAZE.leap - EPSILON) vanish(w, den, 'leap');
  } else if (den.warning) {
    if (isDue(den.warning)) leap(w, fox, den);
  } else if (time >= MAZE.settles + MAZE.seeks + den.rank * MAZE.every - EPSILON) aim(w, fox, den);
  else den.facing = Math.atan2(w.state.player.x - den.x, w.state.player.z - den.z);
}

/** Her tails go out one by one. What hung on them is free. */
function countTails(w: World, shown: Fox, fox: Enemy): void {
  const left = isAlive(fox) && fox.kneels === 0 ? Math.max(1, Math.ceil((fox.hp / fox.maxHp) * FOX.tails - EPSILON)) : Math.min(1, shown.tails);
  while (shown.tails > left) {
    shown.tails--;
    const y = fox.y + fox.height;
    releaseSouls(w, fox.x, y, fox.z, FOX.souls);
    emit(w, { type: 'tailLost', enemyId: fox.id, left: shown.tails, x: fox.x, y, z: fox.z });
  }
}

/** One tick. They keep to the time of his foes; his steel finds them at any time. */
export function updateFox(w: World, foesMove: boolean): void {
  const { fox: shown, phase } = w.state;
  if (!shown) return;
  const fox = findEnemy(w, shown.enemyId);
  if (!fox) {
    w.state.fox = null;
    return;
  }
  if (phase === 'playing') {
    eachSitting(w, (den, _, maze, number) => {
      if (cutBySteel(w, den, number, MAZE.girth) !== null) touch(w, shown, maze, den);
    });
  }
  countTails(w, shown, fox);
  if (!foesMove) return;
  const { maze } = shown;
  shown.still = approach(shown.still, maze?.dens.some(({ gone }) => gone < 0) ? 1 : 0, TICK / STILLS);
  if (!maze) return;
  maze.time += TICK;
  // Without her there is nobody to cast a shadow, and without him nobody to cast one for.
  if (!isAlive(fox) || fox.kneels > 0 || fox.anim === 'stagger' || phase === 'dead') scatter(w, maze);
  for (const den of maze.dens) tickDen(w, fox, maze, den);
  if (maze.dens.every(({ gone, warning }) => gone >= MAZE.fades && !warning)) shown.maze = null;
}
