/** Things on the field that can hurt the ronin: painted warnings, bolts, shockwaves and walls of water. */
import { blankShot, combatPool, releaseShot } from './combatPool';
import { ARENA, DRAGON, OBSTACLES, PLAYER, TICK } from './config';
import { Math } from './exact';
import { EPSILON, length, removeWhere } from './math';
import { isRiding } from './ride';
import type { Bane, BillowState, ProjectileState, TelegraphState } from './types';
import { strikePlayer } from './vitals';
import { emit, nextId, type Billow, type Enemy, type Projectile, type Shockwave, type World } from './world';

/** Warnings are honest: only standing inside the painted shape counts, give or take a toe. */
const TOLERANCE = 0.15;
const BOLT_LIFE = 6;
const RING_WIDTH = 0.8;

// --- Warnings ---------------------------------------------------------------

/** Paints a shape anywhere on the field. Its owner, an enemy or a core, may have any number of them. */
export function paint(
  w: World,
  owner: { id: number },
  shape: TelegraphState['shape'],
  x: number,
  z: number,
  facing: number,
  radius: number,
  duration: number,
  halfAngle = Math.PI,
  width = 0,
): TelegraphState {
  const warning: TelegraphState = { id: nextId(w), ownerId: owner.id, shape, x, z, facing, radius, halfAngle, width, time: 0, duration };
  w.state.telegraphs.push(warning);
  return warning;
}

/** Paints the one warning of an ordinary attack, where its owner stands. */
export function warn(w: World, owner: Enemy, shape: TelegraphState['shape'], radius: number, duration: number, halfAngle = Math.PI): TelegraphState {
  dropWarning(w, owner);
  owner.warning = paint(w, owner, shape, owner.x, owner.z, owner.facing, radius, duration, halfAngle);
  return owner.warning;
}

/** Wipes a single shape. */
export function erase(w: World, warning: TelegraphState): void {
  const { telegraphs } = w.state;
  const index = telegraphs.indexOf(warning);
  if (index >= 0) telegraphs.splice(index, 1);
}

/** Wipes everything painted by one owner. */
export function wipe(w: World, ownerId: number): void {
  const { telegraphs } = w.state;
  let kept = 0;
  for (const warning of telegraphs) if (warning.ownerId !== ownerId) telegraphs[kept++] = warning;
  telegraphs.length = kept;
}

export function dropWarning(w: World, owner: Enemy): void {
  wipe(w, owner.id);
  owner.warning = null;
}

export function advanceWarnings(w: World): void {
  for (const warning of w.state.telegraphs) warning.time = Math.min(warning.duration, warning.time + TICK);
}

/** True once standing in the shape is no longer safe. */
export const isDue = (warning: TelegraphState) => warning.time >= warning.duration - EPSILON;

export function inCircle(w: World, x: number, z: number, radius: number): boolean {
  const { player } = w.state;
  return length(player.x - x, player.z - z) <= radius + TOLERANCE;
}

export function inSector(w: World, x: number, z: number, facing: number, radius: number, halfAngle: number): boolean {
  const { player } = w.state;
  const dx = player.x - x;
  const dz = player.z - z;
  const distance = length(dx, dz);
  if (distance > radius + TOLERANCE) return false;
  const ahead = dx * Math.sin(facing) + dz * Math.cos(facing);
  return distance < PLAYER.radius || ahead >= distance * Math.cos(halfAngle);
}

/** A strip that starts at a point and runs ahead. */
export function inLine(w: World, x: number, z: number, facing: number, reach: number, width: number): boolean {
  const { player } = w.state;
  const dx = player.x - x;
  const dz = player.z - z;
  const ahead = dx * Math.sin(facing) + dz * Math.cos(facing);
  const aside = dx * Math.cos(facing) - dz * Math.sin(facing);
  return ahead >= -TOLERANCE && ahead <= reach + TOLERANCE && Math.abs(aside) <= width / 2 + TOLERANCE;
}

/** Whether the ronin stands inside a painted shape. */
export function covers(w: World, { shape, x, z, facing, radius, halfAngle, width }: TelegraphState): boolean {
  if (shape === 'circle') return inCircle(w, x, z, radius);
  return shape === 'sector' ? inSector(w, x, z, facing, radius, halfAngle) : inLine(w, x, z, facing, radius, width);
}

// --- Bolts --------------------------------------------------------------------

const SPAT_BY: Record<ProjectileState['kind'], Bane> = { wisp: 'wisp', lantern: 'warden', skull: 'giant', foxfire: 'fox' };

export function fireBolt(
  w: World,
  owner: { id: number },
  kind: ProjectileState['kind'],
  x: number,
  y: number,
  z: number,
  angle: number,
  speed: number,
  radius: number,
  damage: number,
): void {
  const bolt = combatPool(w).shots.pop() ?? blankShot();
  bolt.id = nextId(w);
  bolt.ownerId = owner.id;
  bolt.kind = kind;
  bolt.x = bolt.px = x;
  bolt.y = bolt.py = y;
  bolt.z = bolt.pz = z;
  bolt.vx = Math.sin(angle) * speed;
  bolt.vz = Math.cos(angle) * speed;
  bolt.radius = radius;
  bolt.age = 0;
  bolt.damage = damage;
  bolt.spent = false;
  w.state.projectiles.push(bolt);
}

function hitsStone(bolt: Projectile): boolean {
  for (const stone of OBSTACLES) {
    if (length(bolt.x - stone.x, bolt.z - stone.z) < stone.radius + bolt.radius * 0.5) return true;
  }
  return false;
}

/** Moves a bolt and returns true once it is gone. */
function moveBolt(w: World, bolt: Projectile): boolean {
  bolt.age += TICK;
  bolt.x += bolt.vx * TICK;
  bolt.z += bolt.vz * TICK;
  const { player, phase } = w.state;
  if (bolt.age > BOLT_LIFE || length(bolt.x, bolt.z) > ARENA.radius + bolt.radius || hitsStone(bolt)) return true;
  if (bolt.spent || phase !== 'playing') return false;
  if (length(player.x - bolt.x, player.z - bolt.z) > bolt.radius + PLAYER.radius * 0.8) return false;
  // A dodged bolt flies on, but it has had its chance.
  bolt.spent = player.dodgeLeft > 0;
  strikePlayer(w, SPAT_BY[bolt.kind], bolt.damage, bolt.vx, bolt.vz);
  return !bolt.spent;
}

function updateBolts(w: World): void {
  const { projectiles } = w.state;
  let kept = 0;
  for (const bolt of projectiles) {
    if (moveBolt(w, bolt)) {
      emit(w, { type: 'projectileEnd', x: bolt.x, y: bolt.y, z: bolt.z, kind: bolt.kind });
      releaseShot(w, bolt);
    } else projectiles[kept++] = bolt;
  }
  projectiles.length = kept;
}

/** Breaks every bolt within reach of a point. */
export function shatterBolts(w: World, x: number, z: number, reach: number): void {
  const { projectiles } = w.state;
  let kept = 0;
  for (const bolt of projectiles) {
    if (length(bolt.x - x, bolt.z - z) - bolt.radius > reach) projectiles[kept++] = bolt;
    else {
      emit(w, { type: 'projectileEnd', x: bolt.x, y: bolt.y, z: bolt.z, kind: bolt.kind });
      releaseShot(w, bolt);
    }
  }
  projectiles.length = kept;
}

// --- Shockwaves -----------------------------------------------------------------

/** `blow`: whom it comes from and what it does to the ronin. Without one it does him no harm. */
export function sendShockwave(w: World, x: number, z: number, maxRadius: number, speed: number, blow: Shockwave['blow'] = null): void {
  w.state.shockwaves.push({
    id: nextId(w),
    x,
    z,
    radius: 0.4,
    pradius: 0.4,
    maxRadius,
    width: RING_WIDTH,
    hostile: blow !== null,
    speed,
    blow,
  });
}

const hasFaded = (ring: Shockwave) => ring.radius >= ring.maxRadius;

function updateShockwaves(w: World): void {
  const { shockwaves, player } = w.state;
  for (const ring of shockwaves) {
    ring.radius = Math.min(ring.maxRadius, ring.radius + ring.speed * TICK);
    if (!ring.blow) continue;
    const dx = player.x - ring.x;
    const dz = player.z - ring.z;
    // It passes beneath whoever rides a blade.
    if (isRiding(player) || Math.abs(length(dx, dz) - ring.radius) > ring.width / 2 + PLAYER.radius * 0.4) continue;
    const { by, damage } = ring.blow;
    ring.blow = null;
    strikePlayer(w, by, damage, dx, dz);
  }
  removeWhere(shockwaves, hasFaded);
}

// --- Walls of water ---------------------------------------------------------------

/** Sets out from beyond the rim, towards `facing`, with its gap so many metres to the left of its middle. */
export function sendBillow(w: World, facing: number, gap: number, damage: number): void {
  const { starts, opening } = DRAGON.billow;
  const dirX = Math.sin(facing);
  const dirZ = Math.cos(facing);
  const x = -dirX * starts;
  const z = -dirZ * starts;
  w.state.billows.push({ id: nextId(w), x, z, px: x, pz: z, dirX, dirZ, gap, opening, spent: false, damage });
  emit(w, { type: 'billow', x, z, dirX, dirZ });
}

const hasBroken = ({ x, z, dirX, dirZ }: Billow) => x * dirX + z * dirZ >= DRAGON.billow.starts;

/** How far in front of a wall a point lies, and how far to the left of its gap. */
export const beforeBillow = ({ x, z, dirX, dirZ }: BillowState, px: number, pz: number) => (px - x) * dirX + (pz - z) * dirZ;
export const besideGap = ({ dirX, dirZ, gap }: BillowState, px: number, pz: number) => px * dirZ - pz * dirX - gap;

function updateBillows(w: World): void {
  const { billows, player } = w.state;
  const { speed, thick } = DRAGON.billow;
  for (const wall of billows) {
    wall.x += wall.dirX * speed * TICK;
    wall.z += wall.dirZ * speed * TICK;
    if (wall.spent || Math.abs(beforeBillow(wall, player.x, player.z)) > thick / 2 + PLAYER.radius * 0.4) continue;
    // Whoever is in the gap has it on both sides for as long as it takes to pass.
    if (Math.abs(besideGap(wall, player.x, player.z)) <= wall.opening + TOLERANCE) continue;
    wall.spent = true;
    strikePlayer(w, 'dragon', wall.damage, wall.dirX, wall.dirZ);
  }
  removeWhere(billows, hasBroken);
}

export function updateHazards(w: World): void {
  updateBolts(w);
  updateShockwaves(w);
  updateBillows(w);
}
