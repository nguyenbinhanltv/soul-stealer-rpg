/** How the blades keep their places around the ronin while they are home. */
import { pointAt, rememberPose, settleRoll, springTo } from './blade';
import { TICK } from './config';
import { Math } from './exact';
import { advanceFormation } from './formation';
import { isFlashing } from './issen';
import { lerp, share, smoothstep, turnBetween } from './math';
import { between, placeIn, type Bearer, type SlotPose } from './places';
import { isPiercing } from './thrust';
import { findBlade, type Blade, type World } from './world';

/** The fan and the wings turn after the ronin like something heavy on a string. */
const YAW_STIFFNESS = 170;
const YAW_DAMPING = 19;
/** Dashing folds them together. */
const FOLD_RATE = share(12);

const FOLLOW = { frequency: 15, damping: 0.6, lead: 0.5 };
/** They take up a new formation one after another, `gap` seconds apart. Each needs `lasts` seconds and rises by `arc` metres on the way. */
const REGROUP = { gap: 0.035, lasts: 0.42, arc: 0.4 };
const TURN = share(15);
/** Blades that lag behind lean into the motion. */
const DRAG_LEAN = 0.6;
/** Two blades about to merge are lifted this far out of the row. */
const MERGE_RAISE = 0.3;

const bearer: Bearer = { x: 0, z: 0, yaw: 0, fold: 0, turn: 0 };
const old: SlotPose = { x: 0, y: 0, z: 0, dx: 0, dy: 1, dz: 0 };

/** Where a blade has its place right now. While the formation changes, that glides from the old place to the new one. */
export function homeOf(w: World, blade: Blade, out: SlotPose, slot = blade.slot, raise = 0): SlotPose {
  const { player, blades, formation, time } = w.state;
  const { length: count } = blades;
  bearer.x = player.x;
  bearer.z = player.z;
  bearer.yaw = w.fan.yaw;
  bearer.fold = w.fan.fold;
  bearer.turn = formation.turn;
  placeIn(formation.id, bearer, slot, count, time, out, raise);
  const t = (formation.time - REGROUP.gap * blade.slot) / REGROUP.lasts;
  if (t >= 1 || w.fan.before === formation.id) return out;
  const { x, y, z, dx, dy, dz } = placeIn(w.fan.before, bearer, slot, count, time, old, raise);
  const there = smoothstep(t);
  out.x = lerp(x, out.x, there);
  out.y = lerp(y, out.y, there) + REGROUP.arc * 4 * there * (1 - there);
  out.z = lerp(z, out.z, there);
  out.dx = lerp(dx, out.dx, there);
  out.dy = lerp(dy, out.dy, there);
  out.dz = lerp(dz, out.dz, there);
  return out;
}

export function updateFan(w: World): void {
  const { fan } = w;
  const { player } = w.state;
  fan.yawSpeed += (YAW_STIFFNESS * turnBetween(fan.yaw, player.facing) - YAW_DAMPING * fan.yawSpeed) * TICK;
  fan.yaw += fan.yawSpeed * TICK;
  fan.fold += ((player.action === 'dash' || player.action === 'ride' || isFlashing(player) || isPiercing(player) ? 1 : 0) - fan.fold) * FOLD_RATE;
  advanceFormation(w);
}

const place: SlotPose = { x: 0, y: 0, z: 0, dx: 0, dy: 1, dz: 0 };

/** Two blades about to merge meet halfway. */
function goalOf(w: World, blade: Blade): SlotPose {
  const { formation, blades } = w.state;
  const partner = findBlade(w, blade.partnerId);
  return partner ? homeOf(w, blade, place, between(formation.id, blade.slot, partner.slot, blades.length), MERGE_RAISE) : homeOf(w, blade, place);
}

/** Floats in its place, trailing and swinging as the ronin moves. */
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
  Object.assign(blade, homeOf(w, blade, place));
  blade.vx = blade.vy = blade.vz = blade.spin = blade.roll = 0;
  rememberPose(blade);
}

export function resetFan(w: World): void {
  w.fan.yaw = w.state.player.facing;
  w.fan.yawSpeed = 0;
  w.fan.fold = 0;
  w.fan.before = w.state.formation.id;
}
