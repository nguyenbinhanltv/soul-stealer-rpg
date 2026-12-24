/**
 * Thần Binh. A flying blade of the last tier is awake: where it strikes, a power of its own breaks loose. The sabre leaves
 * a moon in the pond, the thunder sword calls the sky down, the breaker raises mountains. Each family does so once in every volley.
 */
import { distanceToRim } from './arena';
import { bladeLength } from './blade';
import { damageOf, strikeEnemy } from './combat';
import { ARENA, HEAVEN, MAX_TIER, MOON, PEAKS, RELIC, TICK } from './config';
import { isHittable } from './enemies/common';
import { Math } from './exact';
import { EPSILON, length } from './math';
import type { BladeState } from './types';
import { drawIn } from './wheel';
import { emit, nextId, type Blade, type Enemy, type Moon, type Ridge, type World } from './world';

export const isAwake = ({ tier }: Pick<BladeState, 'tier'>) => tier === MAX_TIER;

/** The first of the ridge stands this far behind the point where the breaker came down. */
const FOOT = 0.4;
/** Lightning leaves the sword at its pommel. */
const POMMEL = 1.35;

/** The blade has just struck, or come to rest. */
export function letLoose(w: World, blade: Blade): void {
  const { spent } = w.volley;
  const { archetype: family, id: bladeId, headX: dirX, headZ: dirZ } = blade;
  if (!isAwake(blade) || spent.includes(family)) return;
  spent.push(family);
  let kin = 0;
  for (const other of w.state.blades) if (other.archetype === family && isAwake(other)) kin++;
  const damage = damageOf(w, blade) * (1 + RELIC.more * (kin - 1));
  // A sabre hangs in the air, the other two stand in the ground.
  const half = family === 'slash' ? bladeLength(blade) / 2 : 0;
  const atX = half ? blade.x + blade.dx * half : blade.aimX;
  const atZ = half ? blade.z + blade.dz * half : blade.aimZ;
  // A blade may come to rest beyond the rim, but what it sets loose belongs to the pond.
  const inside = Math.min(1, ARENA.radius / Math.max(EPSILON, length(atX, atZ)));
  const x = atX * inside;
  const z = atZ * inside;
  emit(w, { type: 'relic', family, bladeId, x, z, dirX, dirZ });
  if (family === 'slash') raiseMoon(w, x, z, damage);
  else if (family === 'pierce') callHeaven(w, x, z, damage);
  else raisePeaks(w, x, z, dirX, dirZ, damage);
}

function raiseMoon(w: World, x: number, z: number, damage: number): void {
  const { radius, lasts: duration, beat, damage: share } = MOON;
  w.state.moons.push({ id: nextId(w), x, z, radius, time: 0, duration, damage: damage * share, rest: beat });
}

function raisePeaks(w: World, x: number, z: number, dirX: number, dirZ: number, damage: number): void {
  const fromX = x - dirX * FOOT;
  const fromZ = z - dirZ * FOOT;
  const reach = Math.min(PEAKS.length, Math.max(1, distanceToRim(fromX, fromZ, dirX, dirZ, ARENA.radius)));
  w.state.ridges.push({ id: nextId(w), x: fromX, z: fromZ, dirX, dirZ, run: 0, length: reach, damage: damage * PEAKS.damage, struck: [] });
}

function callHeaven(w: World, x: number, z: number, damage: number): void {
  const { reach, most, damage: share, push, stagger, poise } = HEAVEN;
  const near: { enemy: Enemy; distance: number }[] = [];
  for (const enemy of w.state.enemies) {
    const distance = length(enemy.x - x, enemy.z - z) - enemy.radius;
    if (isHittable(enemy) && distance <= reach) near.push({ enemy, distance });
  }
  near.sort((a, b) => a.distance - b.distance);
  for (const { enemy } of near.slice(0, most)) {
    emit(w, { type: 'thunder', divine: true, fromX: x, fromY: POMMEL, fromZ: z, x: enemy.x, y: enemy.y + enemy.height * 0.55, z: enemy.z });
    strikeEnemy(w, enemy, { damage: damage * share, dirX: enemy.x - x, dirZ: enemy.z - z, push, stagger, poise, crit: false, source: 'heaven', family: 'pierce' });
  }
}

/** What the blades have set loose. After the fall it only dies away. */
export function updateRelics(w: World): void {
  const { moons, ridges, phase } = w.state;
  const alive = phase === 'playing';
  let kept = 0;
  for (const moon of moons) {
    moon.time = Math.min(moon.duration, moon.time + TICK);
    if (alive) shine(w, moon);
    if (moon.time < moon.duration - EPSILON) moons[kept++] = moon;
  }
  moons.length = kept;
  kept = 0;
  for (const ridge of ridges) {
    ridge.run = Math.min(ridge.length, ridge.run + PEAKS.speed * TICK);
    if (alive) upheave(w, ridge);
    if (ridge.run < ridge.length) ridges[kept++] = ridge;
  }
  ridges.length = kept;
}

/** The moon draws them in, and cuts whoever stands in its light. */
function shine(w: World, moon: Moon): void {
  const { x, z, radius, damage } = moon;
  moon.rest -= TICK;
  const cuts = moon.rest <= EPSILON;
  if (cuts) moon.rest += MOON.beat;
  for (const enemy of w.state.enemies) {
    const dx = x - enemy.x;
    const dz = z - enemy.z;
    const distance = length(dx, dz);
    drawIn(enemy, dx, dz, distance, radius * 0.3, MOON.draw, MOON.pull);
    if (!cuts || distance - enemy.radius > radius) continue;
    // Its light goes round, so the blow comes from the side.
    strikeEnemy(w, enemy, { damage, dirX: -dz, dirZ: dx, push: 0, stagger: 0, poise: MOON.poise, crit: false, source: 'moon', family: 'slash' });
  }
}

/** Throws aside whoever the ridge has reached. */
function upheave(w: World, { x, z, dirX, dirZ, run, damage, struck }: Ridge): void {
  const { halfWidth, push, stagger, poise } = PEAKS;
  for (const enemy of w.state.enemies) {
    const dx = enemy.x - x;
    const dz = enemy.z - z;
    const ahead = dx * dirX + dz * dirZ;
    const aside = dx * dirZ - dz * dirX;
    if (Math.abs(aside) > halfWidth + enemy.radius || ahead > run + enemy.radius || ahead < -enemy.radius || struck.includes(enemy.id)) continue;
    const way = aside < 0 ? -1 : 1;
    const blow = { damage, dirX: dirX * 0.6 + dirZ * way, dirZ: dirZ * 0.6 - dirX * way, push, stagger, poise, crit: false, source: 'peaks', family: 'crush' } as const;
    if (strikeEnemy(w, enemy, blow)) struck.push(enemy.id);
  }
}
