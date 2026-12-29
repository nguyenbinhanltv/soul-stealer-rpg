/**
 * Ngự Kiếm Phi Hành, riding the sword. Whoever does not let go of the dash steps on to the best blade at his side, and crosses the
 * pond on it for as long as he holds on. What lies on the water passes beneath him, and those in his way are thrown aside.
 * Where he leaps off, the blade shoots on ahead of him and then comes home by itself.
 */
import { bendRoundLanterns } from './arena';
import { distanceToPath, moveTo, pointAt, setBladePhase, settleRoll, spinAt, springTo } from './blade';
import { damageOf, strikeEnemy } from './combat';
import { callingOf } from './callings';
import { ARENA, BLADES, PLAYER, RIDE, TICK, TIER_SCALE } from './config';
import { isHittable } from './enemies/common';
import { Math } from './exact';
import { startReturn } from './flight';
import { approach, clamp, EPSILON, length, lerp, share, smoothstep, turnBetween } from './math';
import type { PlayerInput, PlayerState } from './types';
import { setAction } from './vitals';
import { emit, findBlade, type Blade, type World } from './world';

/** Along the rim he follows the shore, from this many metres before it. */
const SHORE = 1.6;
/** Springs that bring a blade under his feet: quick enough to be there with him, and never ahead of him. */
const CARRY = { frequency: 32, damping: 1, turn: 0.45, maxTurn: 0.5 };
/** It bobs a little on its way. */
const BOB = { height: 0.03, rate: 7 };
/** The height at which it flies on, and the metres it takes to get there. */
const LEVEL = { height: 0.95, after: 3, sinks: 0.2 };
const SPIN = 24;
/** How quickly he leans into a turn, and stands up straight again once he is off, per tick. */
const LEANS = share(9);
const RIGHTS = 6 * TICK;

export const isRiding = ({ action }: Pick<PlayerState, 'action'>): boolean => action === 'ride';

/** The best blade at his side. One that is about to merge has other things to do. */
function mountFor(w: World): Blade | null {
  let best: Blade | null = null;
  for (const blade of w.state.blades) {
    if (blade.phase !== 'orbit' || blade.partnerId !== 0) continue;
    if (!best || blade.tier > best.tier) best = blade;
  }
  return best;
}

/** At the end of a dash. Returns false if there is nothing to step on to. */
export function stepOn(w: World): boolean {
  const { player, volley } = w.state;
  const blade = player.heldBy === 0 && volley.phase !== 'wheel' ? mountFor(w) : null;
  if (!blade) return false;
  const { x, z, dashX, dashZ } = player;
  Object.assign(w.state.ride, { bladeId: blade.id, headX: dashX, headZ: dashZ });
  setBladePhase(blade, 'ride');
  blade.struck.length = 0;
  setAction(player, 'ride', RIDE.lasts);
  emit(w, { type: 'rideStart', bladeId: blade.id, archetype: blade.archetype, x, z, dirX: dashX, dirZ: dashZ });
  return true;
}

/** Whether he leaps off now: he has let go, the blade is spent, or he wants all of them for something else. */
function wantsOff(w: World, input: PlayerInput): boolean {
  const { player } = w.state;
  if (player.actionTime >= player.actionDuration - EPSILON) return true;
  return !input.dashHeld && player.actionTime >= RIDE.least - EPSILON;
}

const callsBlades = ({ state: { player, volley, wheel } }: World) => volley.phase === 'ready' && (player.volleyBuffer > 0 || (player.wheelBuffer > 0 && wheel.ready));

/** One tick on the blade: whether he stays, and which way it carries him. */
export function ride(w: World, input: PlayerInput): void {
  const { player, ride } = w.state;
  // Whoever rides has no feet to dash with.
  player.dashCooldownLeft = player.dashCooldown;
  if (callsBlades(w) || !findBlade(w, w.state.ride.bladeId)) return leapOff(w, false);
  if (wantsOff(w, input)) return leapOff(w, true);
  steer(w, input);
  const speed = RIDE.speed * lerp(RIDE.sets, 1, smoothstep(player.actionTime / RIDE.gathers));
  player.vx = ride.headX * speed;
  player.vz = ride.headZ * speed;
  ram(w);
}

/** He leans into a turn, so it takes him some room. Lanterns and the shore turn him as well. */
function steer(w: World, input: PlayerInput): void {
  const { player, ride } = w.state;
  const wants = length(input.moveX, input.moveZ);
  const way = wants > 0.1 ? { x: input.moveX / wants, z: input.moveZ / wants } : { x: ride.headX, z: ride.headZ };
  const out = length(player.x, player.z);
  if (out > ARENA.radius - PLAYER.radius - SHORE) {
    const nx = player.x / out;
    const nz = player.z / out;
    const outward = way.x * nx + way.z * nz;
    if (outward > 0) {
      // Whichever way round he is already going.
      const side = ride.headX * nz - ride.headZ * nx < 0 ? -1 : 1;
      const along = Math.sqrt(1 - 0.12 * 0.12);
      way.x = nz * side * along - nx * 0.12;
      way.z = -nx * side * along - nz * 0.12;
    }
  }
  bendRoundLanterns(way, player.x, player.z, PLAYER.radius, Infinity);
  const heading = Math.atan2(ride.headX, ride.headZ);
  const turn = clamp(turnBetween(heading, Math.atan2(way.x, way.z)), -RIDE.turn * TICK, RIDE.turn * TICK);
  ride.lean += (turn / (RIDE.turn * TICK) - ride.lean) * LEANS;
  ride.headX = Math.sin(heading + turn);
  ride.headZ = Math.cos(heading + turn);
}

/** Whoever is in his way feels the blade, once in each ride, and is thrown to the side. */
function ram(w: World): void {
  const { player, enemies, ride } = w.state;
  const { headX, headZ, bladeId } = ride;
  const blade = findBlade(w, bladeId);
  if (!blade) return;
  const { reach, harm, push, stagger } = RIDE.ram;
  for (const enemy of enemies) {
    const dx = enemy.x - player.x;
    const dz = enemy.z - player.z;
    if (!isHittable(enemy) || blade.struck.includes(enemy.id) || length(dx, dz) - enemy.radius > reach) continue;
    blade.struck.push(enemy.id);
    const aside = dx * headZ - dz * headX < 0 ? -1 : 1;
    strikeEnemy(w, enemy, {
      damage: damageOf(w, blade) * harm,
      dirX: headX * 0.5 + headZ * aside,
      dirZ: headZ * 0.5 - headX * aside,
      push,
      stagger,
      poise: 0,
      crit: false,
      source: 'ride',
      family: blade.archetype,
    });
  }
}

/** `shoots`: the blade goes on without him. Otherwise it is wanted at his side. */
export function leapOff(w: World, shoots: boolean): void {
  const { player, ride } = w.state;
  const { headX, headZ, bladeId } = ride;
  const { x, z } = player;
  const { speed } = callingOf(w);
  player.vx = headX * speed;
  player.vz = headZ * speed;
  setAction(player, 'idle');
  dismiss(w, shoots);
  emit(w, { type: 'rideEnd', bladeId, x, z, dirX: headX, dirZ: headZ, shoots });
}

/** Lets go of the blade under his feet, whatever has become of him. */
function dismiss(w: World, shoots: boolean): void {
  const { ride } = w.state;
  const { headX, headZ, bladeId } = ride;
  ride.bladeId = 0;
  const blade = findBlade(w, bladeId);
  if (!blade || blade.phase !== 'ride') return;
  blade.struck.length = 0;
  if (!shoots) {
    setBladePhase(blade, 'orbit');
    return;
  }
  setBladePhase(blade, 'dart');
  Object.assign(blade, { headX, headZ, flown: 0 });
}

/** A blow, a fall or a call of the ten thousand swords ends a ride as well. Runs before the blades move. */
export function watchRide(w: World): void {
  const { player, ride } = w.state;
  if (isRiding(player)) return;
  if (ride.bladeId !== 0) dismiss(w, false);
  ride.lean = approach(ride.lean, 0, RIGHTS);
}

/** Flat under his feet, with its point ahead. */
export function carry(w: World, blade: Blade): void {
  const { player, ride, time } = w.state;
  const { headX, headZ } = ride;
  const { vx, vz } = player;
  // He has already moved in this tick, the spring is about to.
  const back = RIDE.length * RIDE.stands;
  const x = player.x - headX * back - vx * TICK;
  const z = player.z - headZ * back - vz * TICK;
  springTo(blade, x, RIDE.height + BOB.height * Math.sin(time * BOB.rate), z, CARRY.frequency, CARRY.damping, vx, vz);
  pointAt(blade, headX, 0.05, headZ, CARRY.turn, CARRY.maxTurn);
  settleRoll(blade);
}

/** Straight ahead and through everybody, until its way or the pond ends. Then it turns for home. */
export function dart(w: World, blade: Blade): void {
  const { speed, range, harm, push, stagger } = RIDE.dart;
  const step = speed * TICK;
  const { headX, headZ } = blade;
  blade.flown += step;
  // One that comes out of a web starts from higher up, and only sinks a little.
  const y = Math.max(blade.y - LEVEL.sinks * step, lerp(RIDE.height, LEVEL.height, smoothstep(blade.flown / LEVEL.after)));
  moveTo(blade, blade.x + headX * step, y, blade.z + headZ * step);
  pointAt(blade, headX, 0, headZ, 0.6);
  spinAt(blade, SPIN);
  const reach = BLADES[blade.archetype].reach * TIER_SCALE[blade.tier];
  for (const enemy of w.state.enemies) {
    if (!isHittable(enemy) || blade.struck.includes(enemy.id) || distanceToPath(blade, enemy.x, enemy.z) > reach + enemy.radius) continue;
    blade.struck.push(enemy.id);
    strikeEnemy(w, enemy, { damage: damageOf(w, blade) * harm, dirX: headX, dirZ: headZ, push, stagger, poise: 0, crit: false, source: 'ride', family: blade.archetype });
  }
  if (blade.flown < range && length(blade.x, blade.z) < ARENA.radius) return;
  const { player } = w.state;
  blade.struck.length = 0;
  blade.delay = 0;
  blade.lane = 0;
  startReturn(blade, player.x, player.z);
  setBladePhase(blade, 'recall');
}
