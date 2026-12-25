/**
 * A flying blade and the only ways its pose may change. Everything that moves a
 * blade goes through these functions, and none of them can make it jump or flip.
 */
import { BLADES, TICK, TIER_SCALE } from './config';
import { Math } from './exact';
import { clamp, length, share, TAU } from './math';
import type { BladeArchetype, BladePhase, BladeTier } from './types';
import { nextId, type Blade, type World } from './world';

/** Most a blade may turn in one tick, in radians. */
const MAX_TURN = 0.3;
const SPIN_UP = share(9);
/** Settling a roll: a spring just short of critical damping. */
const ROLL_FREQUENCY = 10;
const ROLL_DAMPING = 0.9;

export function createBlade(w: World, archetype: BladeArchetype, tier: BladeTier, slot: number): Blade {
  return {
    id: nextId(w),
    archetype,
    tier,
    slot,
    phase: 'orbit',
    phaseTime: 0,
    x: 0,
    y: 0,
    z: 0,
    px: 0,
    py: 0,
    pz: 0,
    dx: 0,
    dy: 1,
    dz: 0,
    pdx: 0,
    pdy: 1,
    pdz: 0,
    roll: 0,
    proll: 0,
    evolveLeft: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    spin: 0,
    delay: 0,
    bearing: 0,
    side: 1,
    lane: 0,
    aside: 0,
    fromX: 0,
    fromY: 0,
    fromZ: 0,
    headX: 0,
    headZ: 1,
    span: 0,
    duration: 0,
    aimX: 0,
    aimZ: 0,
    targetId: 0,
    markId: 0,
    flown: 0,
    beyond: -1,
    landed: false,
    struck: [],
    settleLeft: 0,
    partnerId: 0,
  };
}

export function setBladePhase(blade: Blade, phase: BladePhase): void {
  blade.phase = phase;
  blade.phaseTime = 0;
}

export const bladeLength = (blade: Blade) => BLADES[blade.archetype].length * TIER_SCALE[blade.tier];

/** Copies the pose into the previous-tick fields. */
export function rememberPose(blade: Blade): void {
  blade.px = blade.x;
  blade.py = blade.y;
  blade.pz = blade.z;
  blade.pdx = blade.dx;
  blade.pdy = blade.dy;
  blade.pdz = blade.dz;
  blade.proll = blade.roll;
}

/** Pulls the grip towards a point like a damped spring. The lead is a velocity it should not have to catch up with. */
export function springTo(
  blade: Blade,
  x: number,
  y: number,
  z: number,
  frequency: number,
  damping: number,
  leadX = 0,
  leadZ = 0,
): void {
  const pull = frequency * frequency * TICK;
  const drag = 2 * damping * frequency * TICK;
  blade.vx += pull * (x - blade.x) - drag * (blade.vx - leadX);
  blade.vy += pull * (y - blade.y) - drag * blade.vy;
  blade.vz += pull * (z - blade.z) - drag * (blade.vz - leadZ);
  blade.x += blade.vx * TICK;
  blade.y += blade.vy * TICK;
  blade.z += blade.vz * TICK;
}

/** Puts the grip on a path, keeping its velocity so that a spring can take over later. */
export function moveTo(blade: Blade, x: number, y: number, z: number): void {
  blade.vx = (x - blade.x) / TICK;
  blade.vy = (y - blade.y) / TICK;
  blade.vz = (z - blade.z) / TICK;
  blade.x = x;
  blade.y = y;
  blade.z = z;
}

/** Turns the point towards a direction of any length, closing `part` of the angle. */
export function pointAt(blade: Blade, x: number, y: number, z: number, part: number, maxTurn = MAX_TURN): void {
  const size = Math.sqrt(x * x + y * y + z * z);
  if (size < 1e-6) return;
  let tx = x / size;
  let ty = y / size;
  let tz = z / size;
  let cos = clamp(tx * blade.dx + ty * blade.dy + tz * blade.dz, -1, 1);
  const angle = Math.acos(cos);
  if (angle < 1e-5) return;
  if (cos < -0.9995) {
    // Straight behind: every way round is equally short, so pick a fixed one.
    const level = Math.abs(blade.dy) < 0.9;
    tx = level ? blade.dz : 1;
    ty = 0;
    tz = level ? -blade.dx : 0;
    cos = tx * blade.dx + tz * blade.dz;
  }
  // The part of the target that is at right angles to the blade spans the plane to turn in.
  const ox = tx - cos * blade.dx;
  const oy = ty - cos * blade.dy;
  const oz = tz - cos * blade.dz;
  const across = Math.sqrt(ox * ox + oy * oy + oz * oz);
  const step = Math.min(angle * part, maxTurn);
  const keep = Math.cos(step);
  const turn = Math.sin(step) / across;
  const dx = blade.dx * keep + ox * turn;
  const dy = blade.dy * keep + oy * turn;
  const dz = blade.dz * keep + oz * turn;
  const norm = Math.sqrt(dx * dx + dy * dy + dz * dz);
  blade.dx = dx / norm;
  blade.dy = dy / norm;
  blade.dz = dz / norm;
}

/** Spins about the long axis, winding up to `speed` radians per second. */
export function spinAt(blade: Blade, speed: number): void {
  blade.spin += (speed - blade.spin) * SPIN_UP;
  blade.roll += blade.spin * TICK;
}

/** Lets the roll come to rest on a whole number of turns, offset by a little sway. */
export function settleRoll(blade: Blade, sway = 0): void {
  const rest = TAU * Math.round((blade.roll + blade.spin * 0.1) / TAU) + sway;
  blade.spin += (ROLL_FREQUENCY * ROLL_FREQUENCY * (rest - blade.roll) - 2 * ROLL_DAMPING * ROLL_FREQUENCY * blade.spin) * TICK;
  blade.roll += blade.spin * TICK;
}

/** Distance on the ground from a point to the stretch a blade covered this tick. */
export function distanceToPath(blade: Blade, x: number, z: number): number {
  const sx = blade.x - blade.px;
  const sz = blade.z - blade.pz;
  const size = sx * sx + sz * sz;
  const t = size > 0 ? clamp(((x - blade.px) * sx + (z - blade.pz) * sz) / size, 0, 1) : 0;
  return length(x - blade.px - sx * t, z - blade.pz - sz * t);
}

export const isHome = ({ phase }: Pick<Blade, 'phase'>): boolean => phase === 'orbit';
