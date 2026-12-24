/** Where every blade of a formation has its place. Pure geometry: nothing here changes the world. */
import { Math } from './exact';
import { lerp, TAU } from './math';
import type { FormationId } from './types';

export interface SlotPose {
  x: number;
  y: number;
  z: number;
  dx: number;
  dy: number;
  dz: number;
}

/** Whoever carries the blades: where he stands, which way they look, how far a dash has folded them, 0 to 1, and how far the bell has turned. */
export interface Bearer {
  x: number;
  z: number;
  yaw: number;
  fold: number;
  turn: number;
}

/** The peacock's fan: the outermost blades lean `spread` to either side, and all of them a little back. A dash folds it together. */
const FAN = { spread: (62 * Math.PI) / 180, height: 1.28, behind: 0.42, radius: 0.38, lean: 0.2, folded: 0.45, swept: 0.35 };
/** The bell: hilts up in a ring over his shoulders, points down and out, where a bell is widest. A dash draws it in. */
const RING = { radius: 0.98, height: 1.95, lean: 0.62, folded: 0.3, raised: 0.8 };
/**
 * The geese: a wing from either shoulder. Its longest feather points `lead` radians away from straight ahead, each one
 * after it `step` further back, and the odd one is the tail. They slope up a little, and a dash folds them back.
 */
const WINGS = { lead: 1.22, step: 0.4, root: 0.36, behind: 0.22, height: 1.4, slope: 0.2, beat: 0.09, folded: 0.55, raised: 0.7 };
/** A flock on its way: level, points ahead, each further out, further back and higher than the one before. The odd one leads over his head. */
const FLOCK = { first: 0.4, aside: 0.6, behind: 0.1, back: 0.36, height: 1.3, rise: 0.12, crown: 0.8 };

/** Angle from straight up, positive towards the ronin's left. Slots may be fractions between two blades. */
const slotAngle = (slot: number, count: number) => (count < 2 ? 0 : FAN.spread * (1 - (2 * slot) / (count - 1)));

/** A place in a fan of `count` blades. `raise` lifts it out along its own direction. */
export function fanPose({ x, z, yaw, fold }: Bearer, slot: number, count: number, time: number, out: SlotPose, raise = 0): SlotPose {
  const fx = Math.sin(yaw);
  const fz = Math.cos(yaw);
  const breath = Math.sin(time * 1.55 + slot * 0.7);
  const angle = slotAngle(slot, count) * (1 + 0.02 * breath) * (1 - FAN.folded * fold);
  const aside = Math.sin(angle);
  const up = Math.cos(angle);
  const radius = FAN.radius + 0.02 * breath + raise;
  // The ronin's left is (fz, -fx).
  out.x = x - fx * FAN.behind + fz * aside * radius;
  out.y = FAN.height + 0.035 * Math.sin(time * 1.9) + up * radius;
  out.z = z - fz * FAN.behind - fx * aside * radius;
  const lean = FAN.lean + FAN.swept * fold;
  const flat = Math.cos(lean);
  const back = Math.sin(lean);
  out.dx = fz * aside * flat - fx * back;
  out.dy = up * flat;
  out.dz = -fx * aside * flat - fz * back;
  return out;
}

/** Which way a place in the bell lies, seen from the ronin. The turn is the way the blade wheel goes, too. */
export const ringAngle = (turn: number, slot: number, count: number) => turn + (slot * TAU) / count;

function ringPose({ x, z, fold, turn }: Bearer, slot: number, count: number, time: number, out: SlotPose, raise: number): SlotPose {
  const angle = ringAngle(turn, slot, count);
  const outX = Math.sin(angle);
  const outZ = Math.cos(angle);
  const radius = RING.radius * (1 - RING.folded * fold);
  const lean = RING.lean + 0.05 * Math.sin(time * 1.7 + slot * 2.1);
  out.x = x + outX * radius;
  out.y = RING.height + raise * RING.raised;
  out.z = z + outZ * radius;
  out.dx = outX * Math.sin(lean);
  out.dy = -Math.cos(lean);
  out.dz = outZ * Math.sin(lean);
  return out;
}

/** Steps from the middle of the row, positive towards the ronin's left. */
export const wingOf = (slot: number, count: number) => (count - 1) / 2 - slot;

function wingPose({ x, z, yaw, fold }: Bearer, slot: number, count: number, time: number, out: SlotPose, raise: number): SlotPose {
  const fx = Math.sin(yaw);
  const fz = Math.cos(yaw);
  const wing = wingOf(slot, count);
  const step = Math.abs(wing);
  // The tail lies between the wings; places halfway to it belong to blades that merge.
  const spread = Math.min(1, step * 2);
  const back = WINGS.lead + WINGS.step * ((count - 1) / 2 - step);
  const swept = lerp(back, Math.PI * 0.94, Math.max(1 - spread, WINGS.folded * fold));
  const angle = Math.sign(wing || 1) * swept;
  const ahead = Math.cos(angle);
  const aside = Math.sin(angle);
  const dirX = fx * ahead + fz * aside;
  const dirZ = fz * ahead - fx * aside;
  // The points of the wings beat after their roots.
  const slope = WINGS.slope * (1 - 0.6 * fold) + WINGS.beat * Math.sin(time * 2.3 - step * 0.8) + raise * WINGS.raised;
  const level = Math.sqrt(1 - Math.pow(Math.min(slope, 0.95), 2));
  out.x = x - fx * WINGS.behind + dirX * WINGS.root;
  out.y = WINGS.height + 0.3 * slope;
  out.z = z - fz * WINGS.behind + dirZ * WINGS.root;
  out.dx = dirX * level;
  out.dy = Math.min(slope, 0.95);
  out.dz = dirZ * level;
  return out;
}

/** A place in a flock of `count` blades that is about to leave, all pointing along the unit vector (nx, nz) and `drawn` metres back. */
export function flockPose(x: number, z: number, nx: number, nz: number, slot: number, count: number, drawn: number, out: SlotPose): SlotPose {
  const wing = wingOf(slot, count);
  const step = Math.abs(wing);
  const over = Math.max(0, 1 - step * 2);
  const aside = Math.sign(wing) * (FLOCK.first + FLOCK.aside * Math.max(0, step - 0.5)) * (1 - over);
  const behind = FLOCK.behind + FLOCK.back * step + drawn;
  out.x = x - nx * behind + nz * aside;
  out.y = FLOCK.height + FLOCK.rise * step + FLOCK.crown * over;
  out.z = z - nz * behind - nx * aside;
  out.dx = nx;
  out.dy = 0;
  out.dz = nz;
  return out;
}

/** A place in a formation of `count` blades. `raise` lifts it out of the row. */
export function placeIn(formation: FormationId, bearer: Bearer, slot: number, count: number, time: number, out: SlotPose, raise = 0): SlotPose {
  switch (formation) {
    case 'peacock':
      return fanPose(bearer, slot, count, time, out, raise);
    case 'bell':
      return ringPose(bearer, slot, count, time, out, raise);
    case 'geese':
      return wingPose(bearer, slot, count, time, out, raise);
  }
}

/** Halfway between two places. Round the bell that is the shorter way. */
export function between(formation: FormationId, a: number, b: number, count: number): number {
  const middle = (a + b) / 2;
  return formation === 'bell' && Math.abs(a - b) > count / 2 ? middle + count / 2 : middle;
}
