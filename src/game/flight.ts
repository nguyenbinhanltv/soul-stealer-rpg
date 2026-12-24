/**
 * The paths of the flying blades: three ways out of their own, one for all of them abreast, one way home. Every function
 * here moves a blade by one tick. Targets move while a blade is under way, so
 * paths are bent towards them instead of being planned once.
 */
import { distanceToRim } from './arena';
import { bladeLength, moveTo, pointAt, settleRoll, spinAt, springTo } from './blade';
import { ARENA, BLADES, GEESE, TICK } from './config';
import { Math } from './exact';
import { homeOf } from './fan';
import { approach, clamp, length, lerp, smoothstep, TAU } from './math';
import type { SlotPose } from './places';
import type { Blade, World } from './world';

const CHEST = 1.1;
/** How deep a planted blade sits in the ground, measured along the blade. */
const BURIED = 0.3;
/** Planted blades stay this far inside the rim. */
const RIM_MARGIN = 0.4;

/** Kinh Lôi: a straight thrust that carries on past the target and dips into the ground. */
const PIERCE = { takeoff: 0.07, level: 2.6, overshoot: 3.5, dip: 2.3, pitch: 0.75, turn: 0.06, fall: 0.4, spin: 16 };
/** Nguyệt Đao: a wide swing that crosses the target from the side. */
const SWING = { width: 0.42, min: 1.3, max: 3.6, lanes: [1, 0.6, 0.35], easeIn: 1.35, drift: 2.1, driftTime: 0.34, spin: 18 };
/** Phá Sơn: up, over and straight down. */
const LOB = { apex: 5, peak: 0.46, climb: 6.5, rise: 1.1, pitch: 1.4, easeIn: 1.15, spin: 6 };
/** Nhạn Hành: a sabre lies across the way with its point swept back, a heavy blade turns end over end and needs more height for that. */
const GLIDE = { takeoff: 0.1, level: 3, height: { slash: 1, pierce: 1, crush: 1.7 }, dip: 2.4, swept: 0.5, brake: 0.22, turnOver: 7 };
/** The lanes home lie side by side: together the blades cleave a broad strip instead of circling round it. */
const HOME = { speed: 24, pull: 0.32, min: 0.42, max: 0.85, width: 0.35, narrowest: 1.2, widest: 2.8, lanes: [0.45, 0.85, 1.25], spin: 22 };

function bezier(a: number, b: number, c: number, d: number, u: number): number {
  const v = 1 - u;
  return v * v * v * a + 3 * v * v * u * b + 3 * v * u * u * c + u * u * u * d;
}

/** Marks the current position as the start of a path towards a point on the ground. */
function setOut(blade: Blade, toX: number, toZ: number): void {
  const dx = toX - blade.x;
  const dz = toZ - blade.z;
  const span = length(dx, dz);
  if (span > 0.05) {
    blade.headX = dx / span;
    blade.headZ = dz / span;
  }
  blade.span = span;
  blade.fromX = blade.x;
  blade.fromY = blade.y;
  blade.fromZ = blade.z;
  blade.flown = 0;
  blade.beyond = -1;
  blade.landed = false;
}

export function startFlight(blade: Blade): void {
  setOut(blade, blade.aimX, blade.aimZ);
  const { speed } = BLADES[blade.archetype];
  if (blade.archetype === 'slash') blade.duration = clamp((blade.span + swingWidth(blade) * 1.3) / speed, 0.32, 0.72);
  else if (blade.archetype === 'crush') blade.duration = clamp((blade.span + LOB.climb) / speed, 0.55, 0.95);
  else blade.duration = blade.span / speed;
}

export function startReturn(blade: Blade, homeX: number, homeZ: number): void {
  setOut(blade, homeX, homeZ);
  blade.duration = clamp(HOME.pull + blade.span / HOME.speed, HOME.min, HOME.max);
}

/**
 * Moves a blade along its way out. Returns true on the tick it strikes home:
 * when it plants itself or, for a swing, when it crosses the target. `landed`
 * is set once it has come to rest.
 */
export function fly(blade: Blade): boolean {
  switch (blade.archetype) {
    case 'pierce':
      return thrust(blade);
    case 'slash':
      return swing(blade);
    case 'crush':
      return lob(blade);
  }
}

function thrust(blade: Blade): boolean {
  const step = BLADES.pierce.speed * Math.min(1, blade.phaseTime / PIERCE.takeoff) * TICK;
  steer(blade, step);
  const shown = bladeLength(blade) - BURIED;
  const tip = Math.cos(PIERCE.pitch) * shown;
  const toRim = distanceToRim(blade.x, blade.z, blade.headX, blade.headZ, ARENA.radius - RIM_MARGIN) - tip;
  const past = blade.beyond < 0 ? Infinity : PIERCE.overshoot - tip - blade.beyond;
  const left = Math.max(0, Math.min(toRim, past));
  const go = Math.min(step, left);
  blade.flown += go;
  if (blade.beyond >= 0) blade.beyond += go;

  // Level out at chest height early, then dip over the last stretch.
  const dip = smoothstep((left - go) / PIERCE.dip);
  const cruise = lerp(blade.fromY, CHEST, smoothstep(blade.flown / PIERCE.level));
  const ground = Math.sin(PIERCE.pitch) * shown;
  const y = approach(blade.y, lerp(ground, cruise, dip), PIERCE.fall);
  moveTo(blade, blade.x + blade.headX * go, y, blade.z + blade.headZ * go);
  pointDown(blade, PIERCE.pitch * (1 - dip), 0.6);
  spinAt(blade, PIERCE.spin);
  blade.landed = left - go <= 0 && y <= ground;
  if (blade.landed) {
    // It struck the ground here, not at the target it went through.
    blade.aimX = blade.x + blade.headX * tip;
    blade.aimZ = blade.z + blade.headZ * tip;
  }
  return blade.landed;
}

/** Follows the target until it is passed. Close up it keeps its line, so it cannot circle. */
function steer(blade: Blade, step: number): void {
  if (blade.beyond >= 0) return;
  const dx = blade.aimX - blade.x;
  const dz = blade.aimZ - blade.z;
  const ahead = dx * blade.headX + dz * blade.headZ;
  if (ahead <= step) {
    blade.beyond = 0;
    return;
  }
  if (ahead < 1.2) return;
  const aside = (dx * blade.headZ - dz * blade.headX) / length(dx, dz);
  const turn = clamp(aside, -PIERCE.turn, PIERCE.turn);
  const x = blade.headX + blade.headZ * turn;
  const z = blade.headZ - blade.headX * turn;
  const size = length(x, z);
  blade.headX = x / size;
  blade.headZ = z / size;
}

const swingWidth = (blade: Blade) => clamp(blade.span * SWING.width, SWING.min, SWING.max) * SWING.lanes[blade.lane];

function swing(blade: Blade): boolean {
  const { headX, headZ, span } = blade;
  const width = swingWidth(blade) * blade.side;
  const asideX = headZ * width;
  const asideZ = -headX * width;
  // The last control point lies beside the target, which is what makes the blade cross it sideways.
  const nearX = asideX * 0.95 - headX * span * 0.12;
  const nearZ = asideZ * 0.95 - headZ * span * 0.12;
  const t = blade.phaseTime / blade.duration;
  spinAt(blade, blade.beyond < 0 ? SWING.spin : 0);

  if (t < 1) {
    const u = Math.pow(t, SWING.easeIn);
    const x = bezier(blade.fromX, blade.fromX + asideX * 1.15 + headX * span * 0.1, blade.aimX + nearX, blade.aimX, u);
    const y = bezier(blade.fromY, blade.fromY + 0.15, CHEST + 0.3, CHEST, u);
    const z = bezier(blade.fromZ, blade.fromZ + asideZ * 1.15 + headZ * span * 0.1, blade.aimZ + nearZ, blade.aimZ, u);
    moveTo(blade, x, y, z);
    // Point first but swept sideways, so the edge draws a broad arc.
    const speed = Math.max(1, length(blade.vx, blade.vz));
    pointAt(blade, headX + (0.5 * blade.vx) / speed, 0.05, headZ + (0.5 * blade.vz) / speed, 0.4);
    return false;
  }

  const crossing = blade.beyond < 0;
  blade.beyond = blade.phaseTime - blade.duration;
  const reach = length(nearX, nearZ);
  const outX = -nearX / reach;
  const outZ = -nearZ / reach;
  const drift = clamp(distanceToRim(blade.aimX, blade.aimZ, outX, outZ, ARENA.radius - RIM_MARGIN), 0, SWING.drift);
  // Runs out of speed at the rate that makes the end of the curve and the drift one motion.
  const speed = (3 * reach * SWING.easeIn) / blade.duration;
  const glide = drift * (1 - Math.exp((-blade.beyond * speed) / Math.max(drift, 0.01)));
  moveTo(blade, blade.aimX + outX * glide, CHEST + 0.08 * glide, blade.aimZ + outZ * glide);
  blade.landed = blade.beyond >= SWING.driftTime;
  return crossing;
}

function lob(blade: Blade): boolean {
  const { headX, headZ } = blade;
  const t = Math.min(1, blade.phaseTime / blade.duration);
  const u = Math.pow(t, LOB.easeIn);
  const shown = bladeLength(blade) - BURIED;
  const grip = Math.cos(LOB.pitch) * shown;
  const ground = Math.sin(LOB.pitch) * shown;
  const rising = u < LOB.peak;
  const v = rising ? 1 - u / LOB.peak : (u - LOB.peak) / (1 - LOB.peak);
  const y = rising ? lerp(LOB.apex, blade.fromY, v * v) : lerp(LOB.apex, ground, v * v);
  moveTo(blade, lerp(blade.fromX, blade.aimX - headX * grip, u), y, lerp(blade.fromZ, blade.aimZ - headZ * grip, u));
  // Turns over forwards at the top, always through the line of flight.
  pointDown(blade, lerp(-LOB.rise, LOB.pitch, smoothstep((u - 0.15) / 0.6)), 0.6);
  spinAt(blade, LOB.spin * (1 - t));
  blade.landed = t >= 1;
  return blade.landed;
}

/** Sets out with the rest of the flock along a unit vector, into a lane this far to the left of where the blade is now. */
export function startGlide(blade: Blade, dirX: number, dirZ: number, aside: number): void {
  setOut(blade, blade.x + dirX, blade.z + dirZ);
  const tip = blade.archetype === 'slash' ? 0 : bladeLength(blade);
  const toRim = distanceToRim(blade.x + dirZ * aside, blade.z - dirX * aside, dirX, dirZ, ARENA.radius - RIM_MARGIN);
  blade.aside = aside;
  blade.span = clamp(toRim - tip, 0.5, GEESE.range);
}

/** One tick abreast with the others. Returns true on the tick the blade strikes the ground, which a sabre never does: it comes to rest in the air. */
export function glide(blade: Blade): boolean {
  const { archetype, headX, headZ, aside, span } = blade;
  const floats = archetype === 'slash';
  const step = GEESE.speed * Math.min(1, blade.phaseTime / GLIDE.takeoff) * TICK;
  const go = Math.min(step, floats ? (span - blade.flown) * GLIDE.brake + 0.004 : Infinity, span - blade.flown);
  blade.flown += go;
  const left = span - blade.flown;
  const out = smoothstep(blade.flown / GLIDE.level);
  const x = blade.fromX + headX * blade.flown + headZ * aside * out;
  const z = blade.fromZ + headZ * blade.flown - headX * aside * out;
  const cruise = lerp(blade.fromY, GLIDE.height[archetype], out);
  if (floats) {
    moveTo(blade, x, cruise, z);
    const across = Math.cos(GLIDE.swept) * blade.side;
    const back = Math.sin(GLIDE.swept);
    pointAt(blade, headZ * across - headX * back, 0.06, -headX * across - headZ * back, 0.35);
    spinAt(blade, SWING.spin * Math.min(1, left));
    blade.landed = left < 0.02;
    return false;
  }
  const pitch = archetype === 'pierce' ? PIERCE.pitch : LOB.pitch;
  const shown = bladeLength(blade) - BURIED;
  const ground = Math.sin(pitch) * shown;
  const dip = smoothstep(left / GLIDE.dip);
  moveTo(blade, x, approach(blade.y, lerp(ground, cruise, dip), PIERCE.fall), z);
  if (archetype === 'pierce') pointDown(blade, pitch * (1 - dip), 0.6);
  else pointDown(blade, (pitch + TAU * Math.floor(span / GLIDE.turnOver)) * (blade.flown / span), 1);
  spinAt(blade, archetype === 'pierce' ? PIERCE.spin : 0);
  blade.landed = left <= 0 && blade.y <= ground;
  if (blade.landed) {
    blade.aimX = blade.x + headX * Math.cos(pitch) * shown;
    blade.aimZ = blade.z + headZ * Math.cos(pitch) * shown;
  }
  return blade.landed;
}

function pointDown(blade: Blade, pitch: number, part: number): void {
  const flat = Math.cos(pitch);
  pointAt(blade, blade.headX * flat, -Math.sin(pitch), blade.headZ * flat, part);
}

/** Waits where it struck: planted and still quivering, or hovering. */
export function linger(blade: Blade): void {
  const t = blade.phaseTime;
  if (blade.archetype === 'slash') {
    springTo(blade, blade.fromX, blade.fromY + 0.06 * Math.sin(t * 2.4), blade.fromZ, 7, 1);
    settleRoll(blade);
    return;
  }
  const pitch = blade.archetype === 'pierce' ? PIERCE.pitch : LOB.pitch;
  const quiver = (blade.archetype === 'pierce' ? 0.1 : 0.04) * Math.exp(-6 * t) * Math.sin(40 * t);
  moveTo(blade, blade.x, blade.y, blade.z);
  pointDown(blade, pitch + quiver, 0.7);
  blade.spin = 0;
}

/** Fixes the spot a blade lingers at. */
export function comeToRest(blade: Blade): void {
  blade.fromX = blade.x + blade.vx * TICK;
  blade.fromY = blade.y;
  blade.fromZ = blade.z + blade.vz * TICK;
}

const home: SlotPose = { x: 0, y: 0, z: 0, dx: 0, dy: 1, dz: 0 };

/** Pulls free, swings wide and slots back into its place. Returns true on arrival. */
export function flyHome(w: World, blade: Blade): boolean {
  const since = blade.phaseTime - blade.delay;
  if (since <= 0) {
    moveTo(blade, blade.x, blade.y, blade.z);
    return false;
  }
  homeOf(w, blade, home);
  const t = Math.min(1, since / blade.duration);
  const u = t * t * (1.9 - 0.9 * t);
  const { headX, headZ } = blade;
  const width = clamp(blade.span * HOME.width, HOME.narrowest, HOME.widest) * HOME.lanes[blade.lane] * blade.side;
  const asideX = headZ * width;
  const asideZ = -headX * width;
  const x = bezier(blade.fromX, blade.fromX + asideX - headX * 0.5, home.x + asideX * 0.6 - headX * 1.3, home.x, u);
  const y = bezier(blade.fromY, blade.fromY + 1.1, home.y + 0.4, home.y, u);
  const z = bezier(blade.fromZ, blade.fromZ + asideZ - headZ * 0.5, home.z + asideZ * 0.6 - headZ * 1.3, home.z, u);
  moveTo(blade, x, y, z);

  // Dragged home by the grip with the point swinging outwards, then upright into its place.
  const speed = Math.max(4, length(blade.vx, blade.vz));
  const settle = smoothstep((t - 0.6) / 0.4);
  pointAt(
    blade,
    lerp((-0.6 * blade.vx) / speed + (0.8 * asideX) / Math.abs(width), home.dx, settle),
    lerp(0.1, home.dy, settle),
    lerp((-0.6 * blade.vz) / speed + (0.8 * asideZ) / Math.abs(width), home.dz, settle),
    0.28,
  );
  if (t < 0.7) spinAt(blade, HOME.spin);
  else settleRoll(blade);
  return t >= 1;
}
