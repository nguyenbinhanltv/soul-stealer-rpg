/**
 * Xuyên Vân, through the clouds: the thrust of his third cut at its full length. He draws the sword back past his hip, and then he
 * goes after its point, through everybody in a line. Until he leaves he can be stopped, and nothing shields him on the way.
 */
import { strikeEnemy } from './combat';
import { GIFTS, PLAYER, SLASH, THRUST, TICK } from './config';
import { isHittable } from './enemies/common';
import { isBarred } from './enemies/gate';
import { Math } from './exact';
import { cutLamps } from './ferry';
import { cutStalks } from './grove';
import { isInTheWay } from './issen';
import { approach, EPSILON, length, turnBetween } from './math';
import { cutDens } from './maze';
import { isStill } from './still';
import { callLightning } from './thunder';
import type { PlayerInput, PlayerState } from './types';
import { setAction } from './vitals';
import { cutWebs } from './webs';
import { cutWhirls } from './wind';
import { emit, findEnemy, type Enemy, type Player, type World } from './world';

/** He is drawing the sword back and has not left yet. */
export const isDrawing = ({ action, actionTime }: Readonly<PlayerState>) => action === 'thrust' && actionTime < THRUST.leaves - EPSILON;
/** On his way, and nothing makes him stop. */
export const isPiercing = ({ action, actionTime }: Readonly<PlayerState>) => action === 'thrust' && actionTime >= THRUST.leaves - EPSILON && actionTime <= THRUST.arrives + EPSILON;
/** Neither a dash nor the ten thousand swords cut it short before this. */
export const isThrusting = ({ action, actionTime }: Readonly<PlayerState>) => action === 'thrust' && actionTime < THRUST.frees - EPSILON;

/** With his hands free, or with a cut behind him that has landed. */
const isFree = ({ action, slashLanded }: Player) => action === 'idle' || action === 'run' || action === 'sheathe' || action === 'recall' || (action === 'slash' && slashLanded);

/** The nearest one he can get at, but nobody he steers away from. Doors come last. */
function preyOf(w: World, input: PlayerInput): Enemy | null {
  const { player, enemies } = w.state;
  const steers = length(input.moveX, input.moveZ) > 0.1;
  const heading = Math.atan2(input.moveX, input.moveZ);
  let best: Enemy | null = null;
  let closest = Infinity;
  for (const enemy of enemies) {
    if (!isHittable(enemy)) continue;
    const dx = enemy.x - player.x;
    const dz = enemy.z - player.z;
    const gap = length(dx, dz) - enemy.radius;
    if (gap > THRUST.length || (steers && Math.abs(turnBetween(heading, Math.atan2(dx, dz))) > THRUST.cone)) continue;
    const score = gap + (isBarred(enemy) ? THRUST.length : 0);
    if (score >= closest) continue;
    best = enemy;
    closest = score;
  }
  return best;
}

function aimAt(player: Player, x: number, z: number): void {
  const size = length(x, z);
  if (size < EPSILON) return;
  player.thrust.dirX = x / size;
  player.thrust.dirZ = z / size;
}

/** The key is down, or was a moment ago. */
export function tryThrust(w: World, input: PlayerInput): void {
  const { player } = w.state;
  if (player.thrustBuffer <= 0 || player.thrustLeft > 0 || player.heldBy !== 0 || w.state.phase !== 'playing' || !isFree(player)) return;
  const { thrust } = player;
  const prey = preyOf(w, input);
  thrust.preyId = prey?.id ?? 0;
  thrust.met.length = 0;
  aimAt(player, Math.sin(player.facing), Math.cos(player.facing));
  if (prey) aimAt(player, prey.x - player.x, prey.z - player.z);
  else if (length(input.moveX, input.moveZ) > 0.1) aimAt(player, input.moveX, input.moveZ);
  player.thrustBuffer = 0;
  player.thrustLeft = THRUST.rests;
  setAction(player, 'thrust', THRUST.lasts);
  emit(w, { type: 'thrust', x: player.x, z: player.z, dirX: thrust.dirX, dirZ: thrust.dirZ });
}

/** Something has stopped him. Before he has left it has cost him only half. */
export function breakThrust(player: Player): void {
  if (isDrawing(player)) player.thrustLeft = Math.min(player.thrustLeft, THRUST.rests / 2);
}

/** Sets the speed at which he goes. */
export function pierce(w: World): void {
  const { player } = w.state;
  const { thrust, actionTime } = player;
  if (isDrawing(player)) {
    const prey = findEnemy(w, thrust.preyId);
    if (prey && isHittable(prey)) aimAt(player, prey.x - player.x, prey.z - player.z);
    player.vx = approach(player.vx, 0, PLAYER.accel * TICK);
    player.vz = approach(player.vz, 0, PLAYER.accel * TICK);
    return;
  }
  player.vx = player.vz = 0;
  if (!isPiercing(player)) return;
  if (actionTime < THRUST.leaves + EPSILON) {
    thrust.fromX = player.x;
    thrust.fromZ = player.z;
    player.pushX = player.pushZ = 0;
    emit(w, { type: 'thrustLeave', x: player.x, z: player.z, dirX: thrust.dirX, dirZ: thrust.dirZ });
    const facing = Math.atan2(thrust.dirX, thrust.dirZ);
    const line = { range: THRUST.length, halfAngle: 0, halfWidth: THRUST.halfWidth };
    cutStalks(w, facing, line);
    cutLamps(w, facing, line);
    cutWebs(w, facing, line);
    cutDens(w, facing, line);
    cutWhirls(w, facing, line);
  }
  const speed = THRUST.length / (THRUST.arrives - THRUST.leaves + TICK);
  player.vx = thrust.dirX * speed;
  player.vz = thrust.dirZ * speed;
}

/** Whoever he has gone through by now, each of them once. */
export function runThrough(w: World): void {
  const { player, enemies, blessings } = w.state;
  const { thrust } = player;
  if (!isPiercing(player) || player.actionTime < THRUST.bites - EPSILON) return;
  const chance = SLASH.critChance + GIFTS.thunder.crit * blessings.thunder;
  const opened: Enemy[] = [];
  for (const enemy of enemies) {
    if (!isHittable(enemy) || thrust.met.includes(enemy.id) || !isInTheWay(enemy, thrust.fromX, thrust.fromZ, player.x, player.z, THRUST.halfWidth)) continue;
    thrust.met.push(enemy.id);
    const crit = w.rng.chance(chance) || isStill(w);
    const damage = SLASH.damage * THRUST.damage * player.damageMul * (crit ? SLASH.critMul : 1);
    const { push, stagger } = THRUST;
    if (strikeEnemy(w, enemy, { damage, dirX: thrust.dirX, dirZ: thrust.dirZ, push, stagger, poise: 0, crit, source: 'thrust' }) && crit) opened.push(enemy);
  }
  callLightning(w, opened);
  if (player.actionTime < THRUST.arrives - EPSILON) return;
  emit(w, { type: 'thrustArrive', fromX: thrust.fromX, fromZ: thrust.fromZ, x: player.x, z: player.z, dirX: thrust.dirX, dirZ: thrust.dirZ, count: thrust.met.length });
}
