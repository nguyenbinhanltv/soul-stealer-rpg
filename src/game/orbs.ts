/** Souls: they burst out of a defeated enemy, hang for a moment, then stream into the ronin's sheath. */
import { ARENA, TICK } from './config';
import { devour } from './arsenal';
import { Math } from './exact';
import { clamp, length, removeWhere, share, TAU } from './math';
import { findEnemy, nextId, numberOf, type Orb, type World } from './world';

const MAX_ORBS = 14;
const GRAVITY = 12;
const FLOOR = 0.35;
const BURST_TIME = 0.42;
const BURST_DRAG = share(1.6);
const HOVER_DRAG = share(9);
/** The sheath hangs at the ronin's left hip. */
const SHEATH_HEIGHT = 0.95;
const SHEATH_ASIDE = 0.18;
/** An orb that would need to go faster than this to be on time takes longer instead. */
const TOP_SPEED = 24;
/** Seconds a soul hangs in the air after a toad has let go of it, and how quickly it follows a tongue. */
const LET_GO = 0.25;
const CLING = share(40);
/** Freed souls rise and are gone at this height. */
const SKY = 7;

export function releaseSouls(w: World, x: number, y: number, z: number, souls: number): void {
  const { rng, state } = w;
  const count = Math.min(MAX_ORBS, souls);
  const start = rng.range(0, TAU);
  for (let i = 0; i < count; i++) {
    const angle = start + (i / count) * TAU + rng.range(-0.3, 0.3);
    const outwards = rng.range(1.4, 2.6) + count * 0.12;
    state.orbs.push({
      id: nextId(w),
      phase: 'burst',
      age: 0,
      x,
      y,
      z,
      px: x,
      py: y,
      pz: z,
      vx: Math.sin(angle) * outwards,
      vy: rng.range(4.4, 6.4),
      vz: Math.cos(angle) * outwards,
      value: Math.floor(souls / count) + (i < souls % count ? 1 : 0),
      phaseAge: 0,
      hoverFor: 0.12 + i * 0.045 + rng.range(0, 0.14),
      homeFor: 0,
      bend: rng.sign() * rng.range(2.4, 4.2),
      holderId: 0,
    });
  }
}

function setPhase(orb: Orb, phase: Orb['phase']): void {
  orb.phase = phase;
  orb.phaseAge = 0;
}

function move(orb: Orb): void {
  orb.x += orb.vx * TICK;
  orb.y = Math.max(FLOOR, orb.y + orb.vy * TICK);
  orb.z += orb.vz * TICK;
  const distance = length(orb.x, orb.z);
  if (distance > ARENA.radius) {
    orb.x *= ARENA.radius / distance;
    orb.z *= ARENA.radius / distance;
  }
}

function drag(orb: Orb, part: number): void {
  orb.vx -= orb.vx * part;
  orb.vy -= orb.vy * part;
  orb.vz -= orb.vz * part;
}

function setOff(w: World, orb: Orb): void {
  const { player } = w.state;
  const dx = player.x - orb.x;
  const dz = player.z - orb.z;
  const distance = Math.max(0.1, length(dx, dz));
  const nx = dx / distance;
  const nz = dz / distance;
  // Sideways and slightly back first, so it swings round and whips in.
  orb.vx = nz * orb.bend - nx * 1.2;
  orb.vz = -nx * orb.bend - nz * 1.2;
  orb.vy = 1.4;
  orb.homeFor = clamp(0.42 + distance * 0.045, 0.45, 1.05);
  setPhase(orb, 'homing');
}

/**
 * Accelerates so that the orb meets the sheath when its time is up, wherever
 * the ronin goes. That is what makes an endless orbit impossible.
 */
function flyHome(w: World, orb: Orb): boolean {
  const { player } = w.state;
  const dx = player.x + Math.cos(player.facing) * SHEATH_ASIDE - orb.x;
  const dy = SHEATH_HEIGHT - orb.y;
  const dz = player.z - Math.sin(player.facing) * SHEATH_ASIDE - orb.z;
  const distance = Math.sqrt(dx * dx + dy * dy + dz * dz);
  const left = orb.homeFor - orb.phaseAge;
  if (left <= TICK || distance < 0.2) return true;
  if (distance > TOP_SPEED * left) orb.homeFor += TICK / 2;
  const pull = 2 / (left * left);
  orb.vx += (dx - orb.vx * left) * pull * TICK;
  orb.vy += (dy - orb.vy * left) * pull * TICK;
  orb.vz += (dz - orb.vz * left) * pull * TICK;
  move(orb);
  return false;
}

/** Goes where the tongue goes. Once that is gone, the soul hangs in the air again for a moment. */
function stick(w: World, orb: Orb): void {
  const tongue = findEnemy(w, orb.holderId)?.tongue;
  if (!tongue) {
    orb.holderId = 0;
    orb.hoverFor = LET_GO;
    setPhase(orb, 'hover');
    return;
  }
  // Several of them crowd round the tip.
  const place = numberOf(w, orb.id) * 2.4;
  orb.x += (tongue.x + 0.13 * Math.sin(place) - orb.x) * CLING;
  orb.y += (tongue.y + 0.1 - orb.y) * CLING;
  orb.z += (tongue.z + 0.13 * Math.cos(place) - orb.z) * CLING;
}

/** Whether a tongue can still get hold of it. In its last moments before the sheath nothing can. */
export const isLoose = ({ phase, age, homeFor, phaseAge }: Orb) => age > 0.12 && phase !== 'caught' && (phase !== 'homing' || homeFor - phaseAge > 0.3);

/** Moves an orb and returns true once it has been devoured. */
function updateOrb(w: World, orb: Orb): boolean {
  orb.age += TICK;
  orb.phaseAge += TICK;
  switch (orb.phase) {
    case 'burst':
      orb.vy -= GRAVITY * TICK;
      drag(orb, BURST_DRAG);
      move(orb);
      if (orb.phaseAge >= BURST_TIME) setPhase(orb, 'hover');
      return false;
    case 'hover':
      drag(orb, HOVER_DRAG);
      move(orb);
      if (orb.phaseAge >= orb.hoverFor) setOff(w, orb);
      return false;
    case 'homing':
      return flyHome(w, orb);
    case 'caught':
      stick(w, orb);
      return false;
  }
}

export function updateOrbs(w: World): void {
  const { orbs } = w.state;
  let kept = 0;
  for (const orb of orbs) {
    if (updateOrb(w, orb)) devour(w, orb.x, orb.y, orb.z, orb.value);
    else orbs[kept++] = orb;
  }
  orbs.length = kept;
}

const hasLeft = (orb: Orb) => orb.y > SKY;

/** With the ronin fallen there is nobody to devour them: they drift up and are free. */
export function freeOrbs(w: World): void {
  for (const orb of w.state.orbs) {
    orb.age += TICK;
    orb.phase = 'hover';
    orb.holderId = 0;
    drag(orb, HOVER_DRAG / 3);
    orb.vy += 3 * TICK;
    move(orb);
  }
  removeWhere(w.state.orbs, hasLeft);
}
