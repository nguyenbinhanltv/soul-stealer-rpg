/** The blades of the rival: a fan like the ronin's, out along a strip each, and home again. They only show what rival.ts has decided. */
import { createBlade, moveTo, pointAt, rememberPose, setBladePhase, settleRoll, springTo } from '../blade';
import { RIVAL, TICK } from '../config';
import { Math } from '../exact';
import { clamp, lerp, share, smoothstep, turnTowards } from '../math';
import { fanPose, type Bearer, type SlotPose } from '../places';
import type { BladeArchetype, BladeTier, TelegraphState } from '../types';
import { emit, findEnemy, type Enemy, type Fang, type Rival, type World } from '../world';
import { isAlive } from './common';

/** Seconds a blade needs to the end of its strip, and back. */
export const FANG = { flight: 0.2, home: 0.34 };
/** Lifted out of the fan, side by side over its head. */
const AIM = { height: 2.25, spacing: 0.42, behind: 0.1, frequency: 17, damping: 0.8 };
/** How a blade stands in the ground: height of the grip, and how steeply its point goes in. */
const PLANTED = { height: 0.98, slope: 0.36 };
const FOLLOW = { frequency: 15, damping: 0.7, lead: 0.5 };
const YAW = share(13);
const FOLD = share(12);
/** Used where the ronin has fewer blades than the rival wants. */
const SPARE: readonly BladeArchetype[] = ['slash', 'pierce', 'crush'];

const place: SlotPose = { x: 0, y: 0, z: 0, dx: 0, dy: 1, dz: 0 };
const bearer: Bearer = { x: 0, z: 0, yaw: 0, fold: 0, turn: 0 };

/** It carries what he carries, the best of it first. */
function forge(w: World, slot: number): Fang {
  const own = [...w.state.blades].sort((a, b) => b.tier - a.tier);
  const archetype = own[slot]?.archetype ?? SPARE[slot % SPARE.length];
  const tier: BladeTier = own[slot]?.tier ?? own[own.length - 1]?.tier ?? 1;
  return { ...createBlade(w, archetype, tier, slot), strip: null };
}

function snap(w: World, rival: Rival, host: Enemy, fang: Fang): void {
  Object.assign(fang, slotOf(w, rival, host, fang.slot));
  rememberPose(fang);
}

export function armRival(w: World, host: Enemy): void {
  const rival: Rival = { enemyId: host.id, combo: 0, blades: [], yaw: host.facing, fold: 0 };
  w.state.rival = rival;
  for (let slot = 0; slot < RIVAL.blades[0]; slot++) rival.blades.push(forge(w, slot));
  for (const fang of rival.blades) snap(w, rival, host, fang);
}

export function growFan(w: World, host: Enemy): void {
  const { rival } = w.state;
  if (!rival) return;
  for (let slot = rival.blades.length; slot < RIVAL.blades[1]; slot++) {
    const fang = forge(w, slot);
    rival.blades.push(fang);
    snap(w, rival, host, fang);
  }
}

function slotOf(w: World, rival: Rival, host: Enemy, slot: number): SlotPose {
  bearer.x = host.x;
  bearer.z = host.z;
  bearer.yaw = rival.yaw;
  bearer.fold = rival.fold;
  return fanPose(bearer, slot, rival.blades.length, w.state.still.clock, place);
}

/** Sends a blade down its strip. */
export function launchFang(w: World, fang: Fang, { facing, x, z, radius }: TelegraphState): void {
  setBladePhase(fang, 'flight');
  fang.fromX = fang.x;
  fang.fromY = fang.y;
  fang.fromZ = fang.z;
  fang.headX = Math.sin(facing);
  fang.headZ = Math.cos(facing);
  // The point goes in where the strip ends, so the grip stays a little behind.
  fang.aimX = x + fang.headX * (radius - PLANTED.slope);
  fang.aimZ = z + fang.headZ * (radius - PLANTED.slope);
  emit(w, { type: 'fangLaunch', x: fang.x, z: fang.z });
}

export function recallFangs(w: World, host: Enemy): void {
  let count = 0;
  for (const fang of w.state.rival?.blades ?? []) if (goHome(fang)) count++;
  if (count > 0) emit(w, { type: 'fangRecall', count, x: host.x, z: host.z });
}

function goHome(fang: Fang): boolean {
  if (fang.phase === 'orbit' || fang.phase === 'recall') return false;
  setBladePhase(fang, 'recall');
  fang.fromX = fang.x;
  fang.fromY = fang.y;
  fang.fromZ = fang.z;
  return true;
}

const isAiming = ({ anim, attack }: Enemy) => attack === 'swarm' && (anim === 'windup' || anim === 'attack');
const holdsBlades = (host: Enemy) => isAiming(host) || (host.attack === 'reap' && host.anim === 'windup');

export function updateFangs(w: World): void {
  const { rival } = w.state;
  if (!rival) return;
  const host = findEnemy(w, rival.enemyId);
  if (!host) {
    w.state.rival = null;
    return;
  }
  if (!isAlive(host)) {
    rival.blades.length = 0;
    return;
  }
  const rushing = host.anim === 'attack' && (host.attack === 'iai' || host.attack === 'evade');
  rival.yaw = turnTowards(rival.yaw, host.facing, YAW, 1);
  rival.fold += ((rushing ? 1 : 0) - rival.fold) * FOLD;
  for (const fang of rival.blades) {
    fang.phaseTime += TICK;
    // Whatever broke its attack off has also wiped the strips.
    if (!holdsBlades(host)) {
      fang.strip = null;
      if (fang.phase === 'aim') setBladePhase(fang, 'orbit');
      else goHome(fang);
    } else if (isAiming(host) && fang.phase === 'orbit') setBladePhase(fang, 'aim');
    drive(w, rival, host, fang);
  }
}

function drive(w: World, rival: Rival, host: Enemy, fang: Fang): void {
  const { x, z, vx, vz, facing } = host;
  switch (fang.phase) {
    case 'aim': {
      const aside = (fang.slot - (rival.blades.length - 1) / 2) * AIM.spacing;
      const fx = Math.sin(facing);
      const fz = Math.cos(facing);
      springTo(fang, x - fx * AIM.behind - fz * aside, AIM.height - Math.abs(aside) * 0.22, z - fz * AIM.behind + fx * aside, AIM.frequency, AIM.damping, vx, vz);
      // Along its own strip once that is painted, and at the ronin until then.
      const heading = fang.strip ? fang.strip.facing : facing;
      pointAt(fang, Math.sin(heading), -0.16, Math.cos(heading), 0.3);
      settleRoll(fang);
      break;
    }
    case 'flight': {
      const t = clamp(fang.phaseTime / FANG.flight, 0, 1);
      moveTo(fang, lerp(fang.fromX, fang.aimX, t), lerp(fang.fromY, PLANTED.height, smoothstep(t)), lerp(fang.fromZ, fang.aimZ, t));
      if (t < 0.75) pointAt(fang, fang.headX, -0.12, fang.headZ, 0.55, 0.6);
      else pointAt(fang, fang.headX * PLANTED.slope, -1, fang.headZ * PLANTED.slope, 0.55, 0.6);
      settleRoll(fang);
      if (t < 1) break;
      setBladePhase(fang, 'hold');
      fang.vx = fang.vy = fang.vz = 0;
      emit(w, { type: 'fangLand', x: fang.aimX + fang.headX * PLANTED.slope, z: fang.aimZ + fang.headZ * PLANTED.slope });
      break;
    }
    case 'hold':
      pointAt(fang, fang.headX * PLANTED.slope, -1, fang.headZ * PLANTED.slope, 0.4);
      settleRoll(fang);
      break;
    case 'recall': {
      const goal = slotOf(w, rival, host, fang.slot);
      const t = clamp(fang.phaseTime / FANG.home, 0, 1);
      const gone = 1 - (1 - t) * (1 - t);
      const fromX = fang.x;
      const fromZ = fang.z;
      moveTo(fang, lerp(fang.fromX, goal.x, gone), lerp(fang.fromY, goal.y, gone), lerp(fang.fromZ, goal.z, gone));
      if (t < 0.7) pointAt(fang, fang.x - fromX, 0.04, fang.z - fromZ, 0.5, 0.6);
      else pointAt(fang, goal.dx, goal.dy, goal.dz, 0.3);
      settleRoll(fang);
      if (t === 1) setBladePhase(fang, 'orbit');
      break;
    }
    default: {
      const goal = slotOf(w, rival, host, fang.slot);
      springTo(fang, goal.x, goal.y, goal.z, FOLLOW.frequency, FOLLOW.damping, vx * FOLLOW.lead, vz * FOLLOW.lead);
      pointAt(fang, goal.dx + (fang.x - goal.x) * 0.5, goal.dy + (fang.y - goal.y) * 0.5, goal.dz + (fang.z - goal.z) * 0.5, 0.2);
      settleRoll(fang, 0.07 * Math.sin(w.state.still.clock * 1.3 + fang.slot * 1.1));
    }
  }
}
