/** The peacock fan of blades floating behind the ronin's back. */
import { rememberPose, pointAt, settleRoll, springTo } from './blade';
import { TICK } from './config';
import { share, turnBetween } from './math';
import { findBlade, type Blade, type World } from './world';

/** Outermost blades lean this far to either side. */
const SPREAD = (62 * Math.PI) / 180;
const HEIGHT = 1.28;
const BEHIND = 0.42;
const GRIP_RADIUS = 0.38;
/** Tips lean back a little. */
const LEAN = 0.2;

/** The fan turns after the ronin like something heavy on a string. */
const YAW_STIFFNESS = 170;
const YAW_DAMPING = 19;
/** Dashing folds it together. */
const FOLDED = 0.45;
const FOLD_RATE = share(12);

const FOLLOW = { frequency: 15, damping: 0.6, lead: 0.5 };
const TURN = share(15);
/** Blades that lag behind lean into the motion. */
const DRAG_LEAN = 0.6;

export interface SlotPose {
  x: number;
  y: number;
  z: number;
  dx: number;
  dy: number;
  dz: number;
}

/** Angle from straight up, positive towards the ronin's left. Slots may be fractions between two blades. */
const slotAngle = (slot: number, count: number) => (count < 2 ? 0 : SPREAD * (1 - (2 * slot) / (count - 1)));

/** Whoever carries a fan: where he stands, which way it looks, and how far it is folded, 0 to 1. */
export interface Bearer {
  x: number;
  z: number;
  yaw: number;
  fold: number;
}

/** Where a place in a fan of `count` blades is. `raise` lifts it out along its own direction. */
export function fanPose({ x, z, yaw, fold }: Bearer, slot: number, count: number, time: number, out: SlotPose, raise = 0): SlotPose {
  const fx = Math.sin(yaw);
  const fz = Math.cos(yaw);
  const breath = Math.sin(time * 1.55 + slot * 0.7);
  const angle = slotAngle(slot, count) * (1 + 0.02 * breath) * (1 - FOLDED * fold);
  const aside = Math.sin(angle);
  const up = Math.cos(angle);
  const radius = GRIP_RADIUS + 0.02 * breath + raise;
  // The ronin's left is (fz, -fx).
  out.x = x - fx * BEHIND + fz * aside * radius;
  out.y = HEIGHT + 0.035 * Math.sin(time * 1.9) + up * radius;
  out.z = z - fz * BEHIND - fx * aside * radius;
  const lean = LEAN + 0.35 * fold;
  const flat = Math.cos(lean);
  const back = Math.sin(lean);
  out.dx = fz * aside * flat - fx * back;
  out.dy = up * flat;
  out.dz = -fx * aside * flat - fz * back;
  return out;
}

const bearer: Bearer = { x: 0, z: 0, yaw: 0, fold: 0 };

/** Where a place in the ronin's fan is right now. */
export function slotPose(w: World, slot: number, out: SlotPose, raise = 0): SlotPose {
  const { player, blades, time } = w.state;
  bearer.x = player.x;
  bearer.z = player.z;
  bearer.yaw = w.fan.yaw;
  bearer.fold = w.fan.fold;
  return fanPose(bearer, slot, blades.length, time, out, raise);
}

export function updateFan(w: World): void {
  const { fan } = w;
  const { player } = w.state;
  fan.yawSpeed += (YAW_STIFFNESS * turnBetween(fan.yaw, player.facing) - YAW_DAMPING * fan.yawSpeed) * TICK;
  fan.yaw += fan.yawSpeed * TICK;
  fan.fold += ((player.action === 'dash' ? 1 : 0) - fan.fold) * FOLD_RATE;
}

const place: SlotPose = { x: 0, y: 0, z: 0, dx: 0, dy: 1, dz: 0 };

/** Two blades about to merge meet halfway, lifted out of the fan. */
function goalOf(w: World, blade: Blade): SlotPose {
  const partner = findBlade(w, blade.partnerId);
  return partner ? slotPose(w, (blade.slot + partner.slot) / 2, place, 0.3) : slotPose(w, blade.slot, place);
}

/** Floats in the fan, trailing and swinging as the ronin moves. */
export function followFan(w: World, blade: Blade): void {
  const { player, time } = w.state;
  const goal = goalOf(w, blade);
  springTo(blade, goal.x, goal.y, goal.z, FOLLOW.frequency, FOLLOW.damping, player.vx * FOLLOW.lead, player.vz * FOLLOW.lead);
  const lagX = blade.x - goal.x;
  const lagY = blade.y - goal.y;
  const lagZ = blade.z - goal.z;
  pointAt(blade, goal.dx + lagX * DRAG_LEAN, goal.dy + lagY * DRAG_LEAN, goal.dz + lagZ * DRAG_LEAN, TURN);
  settleRoll(blade, 0.07 * Math.sin(time * 1.3 + blade.slot * 1.1));
}

/** Puts a blade straight into its place, for resets only. */
export function snapToFan(w: World, blade: Blade): void {
  Object.assign(blade, slotPose(w, blade.slot, place));
  blade.vx = blade.vy = blade.vz = blade.spin = blade.roll = 0;
  rememberPose(blade);
}

export function resetFan(w: World): void {
  w.fan.yaw = w.state.player.facing;
  w.fan.yawSpeed = 0;
  w.fan.fold = 0;
}
