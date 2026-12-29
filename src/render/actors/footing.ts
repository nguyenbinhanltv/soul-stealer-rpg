/**
 * Leaves a foot that stands where it is. A clip carries its feet as if the body went straight on at an even pace; it does
 * neither. Whatever the body does over a foot on the ground, hip and knee make up for it, until the foot is lifted
 * anyway, or has been left so far behind that he takes a step.
 */
import { MathUtils, Quaternion, Vector3, type Object3D } from 'three';
import type { Body } from './body';
import { turnBetween } from './turns';

/** What he stands on, from the heel to the ball of the foot: the bone that carries it, and how far in front of him it is at rest, in metres. The tips of the toes come last. */
const SOLE = [
  ['foot', -0.09],
  ['foot', 0.05],
  ['toes', 0.1],
] as const;
/** A sole this low is on the ground, in metres, and one that is lower than that has sunk in. */
const TOUCH = 0.02;
const GIVE = 0.01;
/** How far a foot may be left behind, in metres and radians, before he takes a step: standing, at a walk, and running. */
const REACH = { stands: { way: 0.17, turn: 0.55 }, walks: { way: 0.3, turn: 0.9 }, goes: { way: 0.3, turn: 0.9 } } as const;
/** Beyond this it goes at once, even if the other one is in the air. */
const FAR = 1.8;
/** Seconds a step takes, and how high it goes, in metres. */
const STEP = { stands: { takes: 0.2, high: 0.07 }, walks: { takes: 0.15, high: 0.05 }, goes: { takes: 0.12, high: 0.05 } } as const;
/** And how far behind him a foot in the air may be, unless it was further off to begin with. */
const TRAILS = 0.4;
/** Once he has stood still this long he puts right whatever is further off than that. */
const SETTLES = { after: 0.35, way: 0.045, turn: 0.12 } as const;
/** How firmly a foot in the air is drawn back to where the clip has it, and how fast it may still drift away from there, in metres a second. */
const RETURN = 20;
const DRIFT = 3;
/** Share of its length to which a leg may be stretched. */
const STRAIGHT = 0.9995;

/** What the legs are doing: standing on both feet, walking, running, or neither, when nothing holds them. */
export type Stance = 'stands' | 'walks' | 'goes' | 'flies';

/** How high a step has lifted a foot by now, in metres. It is picked up quickly and put down gently. */
const rise = ({ high, u }: { high: number; u: number }) => high * Math.sin(Math.PI * u ** 0.7);

interface Foot {
  thigh: Object3D;
  shin: Object3D;
  foot: Object3D;
  toes: Object3D;
  /** The sole, seen from the bones that carry it, and where it was in the world in the last picture. */
  sole: { at: Vector3; toes: boolean; now: Vector3; was: Vector3 }[];
  /** How far it stands from where the clip has it: metres along the axes of the world, and radians. */
  x: number;
  z: number;
  turn: number;
  /** How fast that changes, a second. */
  dx: number;
  dz: number;
  dturn: number;
  /** Which way it pointed, in the world. */
  yaw: number;
  low: boolean;
  /** How long it has been left alone, in seconds. */
  still: number;
  /** From which spot in the world it set off, which way it pointed there, and how far that was from where it is to go. */
  step: { x: number; z: number; yaw: number; way: number; u: number; takes: number; high: number } | null;
}

const UP = new Vector3(0, 1, 0);
const hipsTurn = new Quaternion();
const thighTurn = new Quaternion();
const shinTurn = new Quaternion();
const footTurn = new Quaternion();
const above = new Quaternion();
const turned = new Quaternion();
const extra = new Quaternion();
const hip = new Vector3();
const knee = new Vector3();
const ankle = new Vector3();
const goal = new Vector3();
const upper = new Vector3();
const lower = new Vector3();
const axis = new Vector3();
const along = new Vector3();

export class Footing {
  private readonly feet: Foot[];
  /** There has been a picture to compare with. */
  private known = false;

  private readonly model: Object3D;

  /** The body has to be at rest. `tip` is how far in front of him his toes end. */
  constructor(body: Pick<Body, 'model' | 'part'>, tip: number) {
    this.model = body.model;
    this.feet = ['L', 'R'].map((side) => {
      const [thigh, shin, foot, toes] = ['thigh', 'shin', 'foot', 'toes'].map((name) => body.part(`${name}_${side}`));
      const bones = { foot, toes };
      const sole = [...SOLE, ['toes', tip] as const].map(([name, z]) => {
        const bone = bones[name];
        frame(bone, body.model);
        const at = new Vector3(knee.x, 0, z).sub(knee).applyQuaternion(shinTurn.invert());
        return { at, toes: name === 'toes', now: new Vector3(), was: new Vector3() };
      });
      return { thigh, shin, foot, toes, sole, x: 0, z: 0, turn: 0, dx: 0, dz: 0, dturn: 0, yaw: 0, low: false, still: 0, step: null };
    });
  }

  /** Lets go of the ground, and of whatever was left of the last steps. */
  lift(): void {
    this.known = false;
    for (const foot of this.feet) Object.assign(foot, { x: 0, z: 0, turn: 0, dx: 0, dz: 0, dturn: 0, low: false, still: 0, step: null });
  }

  /** `at` is the spot between his feet in the world, `facing` the heading of his model. */
  update(dt: number, at: Readonly<Vector3>, facing: number, stance: Stance): void {
    for (const foot of this.feet) this.place(foot, dt, at, facing, stance);
    this.known = true;
  }

  private place(foot: Foot, dt: number, at: Readonly<Vector3>, facing: number, stance: Stance): void {
    const { shin, sole, thigh, toes } = foot;
    frame(thigh, this.model);
    // Where the clip has the leg, seen from him.
    hipsTurn.copy(above);
    hip.copy(knee);
    thighTurn.copy(shinTurn);
    knee.copy(shin.position).applyQuaternion(thighTurn).add(hip);
    shinTurn.multiply(shin.quaternion);
    ankle.copy(foot.foot.position).applyQuaternion(shinTurn).add(knee);
    footTurn.copy(shinTurn).multiply(foot.foot.quaternion);

    let lowest = sole[0];
    for (const spot of sole) {
      spot.now.copy(spot.at);
      if (spot.toes) spot.now.applyQuaternion(toes.quaternion).add(toes.position);
      spot.now.applyQuaternion(footTurn);
      if (spot.now.y < lowest.now.y) lowest = spot;
    }
    const height = ankle.y + lowest.now.y;
    const low = height < TOUCH;
    along.set(0, 0, 1).applyQuaternion(footTurn);
    const yaw = facing + Math.atan2(along.x, along.z);
    const { x, z, turn } = foot;
    this.hold(foot, low && stance !== 'flies' && this.known, lowest, dt, at, facing, yaw, stance);
    if (dt > 0) {
      foot.dx = (foot.x - x) / dt;
      foot.dz = (foot.z - z) / dt;
      foot.dturn = (foot.turn - turn) / dt;
    }

    const sin = Math.sin(facing);
    const cos = Math.cos(facing);
    const high = Math.max(0, -GIVE - height) + (foot.step ? rise(foot.step) : 0);
    if (high || Math.abs(foot.x) + Math.abs(foot.z) + Math.abs(foot.turn) > 1e-4) {
      goal.set(ankle.x + foot.x * cos - foot.z * sin, ankle.y + high, ankle.z + foot.x * sin + foot.z * cos);
      // It turns on the spot that carries it, not about the ankle.
      extra.setFromAxisAngle(UP, foot.turn);
      this.bend(foot);
      footTurn.premultiply(extra);
      foot.foot.quaternion.copy(shinTurn.invert()).multiply(footTurn);
      for (const spot of sole) spot.now.applyQuaternion(extra);
    }
    for (const { now, was } of sole) {
      now.add(ankle);
      was.set(at.x + now.x * cos + now.z * sin, now.y, at.z + now.z * cos - now.x * sin);
    }
    foot.yaw = yaw + foot.turn;
    foot.low = low;
  }

  /** Works out how far from where the clip has it the foot is to be. */
  private hold(foot: Foot, stays: boolean, lowest: Foot['sole'][number], dt: number, at: Readonly<Vector3>, facing: number, yaw: number, stance: Stance): void {
    const sin = Math.sin(facing);
    const cos = Math.cos(facing);
    const ankleX = at.x + ankle.x * cos + ankle.z * sin;
    const ankleZ = at.z + ankle.z * cos - ankle.x * sin;
    if (stance === 'flies') foot.step = null;
    if (foot.step) {
      const { step } = foot;
      step.u = Math.min(1, step.u + dt / Math.min(step.takes, STEP[stance === 'goes' ? 'goes' : 'stands'].takes));
      if (step.u < 0.5 || rise(step) > TOUCH) {
        const left = 1 - step.u * step.u * (3 - 2 * step.u);
        foot.x = (step.x - ankleX) * left;
        foot.z = (step.z - ankleZ) * left;
        const trails = Math.max(1, Math.hypot(foot.x, foot.z) / Math.max(TRAILS, step.way * left));
        foot.x /= trails;
        foot.z /= trails;
        foot.turn = turnBetween(yaw, step.yaw) * left;
        return;
      }
      // Once the sole is down it stays where it has come down, even if he is on his way again by then.
      if (step.u === 1) foot.step = null;
    }
    if (!stays || !foot.low || stance === 'flies') {
      foot.x = settle(foot.x, foot.dx, dt);
      foot.z = settle(foot.z, foot.dz, dt);
      foot.turn = settle(foot.turn, foot.dturn, dt);
      foot.still = 0;
      return;
    }
    foot.turn = turnBetween(yaw, foot.yaw);
    // Where that spot of the sole would be now, seen from the ankle with the foot turned as it was, and from there how far off it is.
    extra.setFromAxisAngle(UP, foot.turn);
    goal.copy(lowest.now).applyQuaternion(extra).add(ankle);
    foot.x = lowest.was.x - (at.x + goal.x * cos + goal.z * sin);
    foot.z = lowest.was.z - (at.z + goal.z * cos - goal.x * sin);

    const way = Math.hypot(foot.x, foot.z);
    const turn = Math.abs(foot.turn);
    foot.still = stance === 'stands' ? foot.still + dt : 0;
    const { [stance]: most } = REACH;
    // Whoever stands or sets off slowly does not wait until the leg is too short and drags the foot along.
    goal.set(ankle.x + foot.x * cos - foot.z * sin, ankle.y, ankle.z + foot.x * sin + foot.z * cos);
    const short = stance !== 'goes' && way > SETTLES.way && goal.distanceTo(hip) > (hip.distanceTo(knee) + knee.distanceTo(ankle)) * STRAIGHT;
    const far = Math.max(way / most.way, turn / most.turn);
    const settles = foot.still > SETTLES.after && (way > SETTLES.way || turn > SETTLES.turn);
    // At a walk the next foot may set off while the last one is on its way down.
    const other = this.feet.some((one) => one !== foot && one.step && !(stance === 'walks' && one.step.u > 0.5));
    if (far > FAR || (!other && (far > 1 || short || settles))) {
      const { high, takes } = STEP[stance];
      foot.step = { x: ankleX + foot.x, z: ankleZ + foot.z, yaw: foot.yaw, way, u: 0, takes, high: Math.min(high, 0.02 + way * 0.4 + turn * 0.08) };
      foot.still = 0;
    }
  }

  /** Bends hip and knee until the ankle is at the goal, or as close as the leg will go. */
  private bend({ shin, thigh }: Foot): void {
    upper.subVectors(hip, knee);
    lower.subVectors(ankle, knee);
    const a = upper.length();
    const b = lower.length();
    along.subVectors(goal, hip);
    const far = MathUtils.clamp(along.length(), Math.abs(a - b) * 1.05 + 0.01, (a + b) * STRAIGHT);
    along.normalize();
    const open = Math.acos(MathUtils.clamp((a * a + b * b - far * far) / (2 * a * b), -1, 1));
    // A straight leg does not say which way it bends.
    axis.crossVectors(upper, lower);
    if (axis.length() < 0.02 * a * b) axis.set(-1, 0, 0).applyQuaternion(hipsTurn);
    axis.normalize();
    shinTurn.premultiply(turned.setFromAxisAngle(axis, open - upper.angleTo(lower)));
    lower.applyQuaternion(turned);
    // And then the whole leg swings towards the goal.
    ankle.copy(knee).add(lower).sub(hip).normalize();
    turned.setFromUnitVectors(ankle, along);
    thighTurn.premultiply(turned);
    shinTurn.premultiply(turned);
    ankle.copy(along).multiplyScalar(far).add(hip);
    thigh.quaternion.copy(hipsTurn.invert()).multiply(thighTurn);
    shin.quaternion.copy(thighTurn.invert()).multiply(shinTurn);
  }
}

/** What is left of a distance after `dt` seconds, if it goes on at the speed it had and is drawn to nothing. */
function settle(way: number, speed: number, dt: number): number {
  const left = Math.exp(-RETURN * dt);
  return (way + (MathUtils.clamp(speed, -DRIFT, DRIFT) + RETURN * way) * dt) * left;
}

/** Sees a bone from the model: `knee` is its place, `shinTurn` its rotation and `above` that of the bone it hangs on. */
function frame(bone: Object3D, model: Object3D): void {
  above.identity();
  knee.copy(bone.position);
  for (let o = bone.parent; o && o !== model; o = o.parent) {
    knee.applyQuaternion(o.quaternion).add(o.position);
    above.premultiply(o.quaternion);
  }
  shinTurn.copy(above).multiply(bone.quaternion);
}
