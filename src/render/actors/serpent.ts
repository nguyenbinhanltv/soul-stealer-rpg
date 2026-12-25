/** Thirty bones that are laid wherever the first of them has been. The dragon has such a body, and so has its soul. */
import { MathUtils, Matrix4, Quaternion, Vector3, type Object3D } from 'three';
import { DRAGON } from '../../game/config';
import { Wake } from './wake';

const { points: POINTS, step: STEP } = DRAGON.spine;
const FEELERS = ['L', 'R'] as const;
const JOINTS = 4;
/** Where the legs are, in points of the spine. */
const LEGS = [
  { name: 'leg_FL', at: 7, side: 1, beat: 0 },
  { name: 'leg_FR', at: 7, side: -1, beat: Math.PI },
  { name: 'leg_BL', at: 17, side: 1, beat: Math.PI * 0.5 },
  { name: 'leg_BR', at: 17, side: -1, beat: Math.PI * 1.5 },
] as const;
const UP = new Vector3(0, 1, 0);
/** Its left and its nose, for the head itself. */
const ACROSS = new Vector3(1, 0, 0);
const FORWARD = new Vector3(0, 0, 1);

/** A bone that is put somewhere by hand, wherever its parent may be. */
class Placed {
  /** Where it is in the model at rest, and which way it is turned there. */
  readonly home = new Vector3();
  readonly rest = new Quaternion();
  /** Out of the model and into the axes of its parent, which stays as it is. */
  private readonly inwards = new Matrix4();
  private readonly unturned = new Quaternion();

  constructor(readonly bone: Object3D) {
    bone.updateWorldMatrix(true, false);
    bone.getWorldQuaternion(this.rest);
    bone.getWorldPosition(this.home);
    this.inwards.copy(bone.parent!.matrixWorld).invert();
    this.unturned.setFromRotationMatrix(this.inwards);
  }

  /** `turn` is that of the body around it: none, and it looks the way it does at rest. */
  put(position: Vector3, turn: Quaternion): void {
    this.bone.position.copy(position).applyMatrix4(this.inwards);
    this.bone.quaternion.copy(this.unturned).multiply(turn).multiply(this.rest);
  }
}

/** What the head does: nose up in radians, and jaws open 0..1. */
export interface Bearing {
  pitch: number;
  jaws: number;
}

export class Serpent {
  readonly wake = new Wake(POINTS, STEP);
  /** Every point of the spine. The wake lays them where the head has been; they may be shifted from there before `bend`. */
  readonly at = this.wake.points;
  private readonly turns = Array.from({ length: POINTS }, () => new Quaternion());
  private readonly spine: Placed[];
  private readonly head: Placed;
  private readonly jaw: Object3D;
  private readonly pearl: Object3D;
  private readonly legs: readonly ((typeof LEGS)[number] & { bone: Placed })[];
  private readonly feelers: readonly (readonly Object3D[])[];
  private readonly jawRest: Quaternion;
  private readonly feelerRest: readonly (readonly Quaternion[])[];
  /** The axes of the head as the bones on it see them. */
  private readonly across: Vector3;
  private readonly forward: Vector3;
  private readonly upright: Vector3;
  private readonly ahead = new Vector3();
  private readonly left = new Vector3();
  private readonly over = new Vector3();
  private readonly spot = new Vector3();
  private readonly basis = new Matrix4();
  private readonly extra = new Quaternion();
  private readonly swing = new Quaternion();

  /** `part` finds a bone by name. */
  constructor(part: (name: string) => Object3D) {
    const placed = (name: string) => new Placed(part(name));
    this.spine = Array.from({ length: POINTS }, (_, i) => placed(`spine_${i}`));
    this.head = placed('head');
    this.jaw = part('jaw');
    this.pearl = part('pearl');
    this.legs = LEGS.map((leg) => ({ ...leg, bone: placed(leg.name) }));
    this.feelers = FEELERS.map((side) => Array.from({ length: JOINTS }, (_, i) => part(`whisker_${side}${i}`)));
    this.jawRest = this.jaw.quaternion.clone();
    this.feelerRest = this.feelers.map((chain) => chain.map((bone) => bone.quaternion.clone()));
    const inHead = this.head.rest.clone().invert();
    this.across = ACROSS.clone().applyQuaternion(inHead);
    this.forward = FORWARD.clone().applyQuaternion(inHead);
    this.upright = UP.clone().applyQuaternion(inHead);
  }

  /** Turns every point of the spine along the body, with its back up. */
  bend(facing: number): void {
    const { ahead, at, basis, left, over, spine, turns } = this;
    for (let i = 0; i < POINTS; i++) {
      ahead.subVectors(at[Math.max(0, i - 1)], at[Math.min(POINTS - 1, i + 1)]);
      if (ahead.lengthSq() < 1e-6) ahead.set(Math.sin(facing), 0, Math.cos(facing));
      ahead.normalize();
      left.crossVectors(UP, ahead);
      // Straight up or down there is no left: keep that of the point before.
      if (left.lengthSq() < 0.02 && i > 0) left.set(1, 0, 0).applyQuaternion(turns[i - 1]);
      left.normalize();
      over.crossVectors(ahead, left);
      turns[i].setFromRotationMatrix(basis.makeBasis(left, over, ahead));
      spine[i].put(at[i], turns[i]);
    }
  }

  /** Head, jaws, feelers and legs, after `bend`. `roll` leans the head over, and `alarm` swells the pearl. */
  pose({ pitch, jaws }: Bearing, facing: number, roll: number, alarm: number, time: number): void {
    const { across, at, extra, feelerRest, feelers, forward, head, jaw, jawRest, legs, pearl, spine, spot, swing, turns, upright } = this;
    extra.setFromAxisAngle(UP, facing).multiply(swing.setFromAxisAngle(ACROSS, -pitch));
    if (roll !== 0) extra.multiply(swing.setFromAxisAngle(FORWARD, roll));
    head.put(at[0], extra);
    // The first bit of neck turns with the head, or it would be wrung.
    spine[0].put(at[0], turns[0].slerp(extra, 0.75));
    spine[1].bone.quaternion.slerp(spine[0].bone.quaternion, 0.35);
    jaw.quaternion.setFromAxisAngle(across, jaws * 0.62).multiply(jawRest);
    pearl.scale.setScalar(1 + 0.12 * alarm + 0.05 * Math.sin(time * 3.1));
    feelers.forEach((chain, side) =>
      chain.forEach((bone, i) => {
        const way = side === 0 ? 1 : -1;
        bone.quaternion
          .setFromAxisAngle(upright, way * 0.24 * Math.sin(time * 2.3 - i * 0.9 + side))
          .multiply(swing.setFromAxisAngle(across, 0.26 * Math.sin(time * 1.9 - i * 1.1 + side * 2)))
          .multiply(extra.setFromAxisAngle(forward, 0.05 * way))
          .multiply(feelerRest[side][i]);
      }),
    );
    for (const { bone, at: point, side, beat } of legs) {
      const i = Math.min(POINTS - 1, point);
      spot.copy(bone.home);
      spot.z += i * STEP;
      spot.applyQuaternion(turns[i]).add(at[i]);
      swing.setFromAxisAngle(UP, side * (0.35 + 0.4 * Math.sin(time * 4.2 + beat)));
      bone.put(spot, extra.copy(turns[i]).multiply(swing));
    }
  }
}

/** Bends to either side that run down the body: how wide, radians a metre, radians a second, and metres behind the head where they begin. */
const SLITHER = { wide: 0.3, bend: 0.8, pace: 2.1, from: 2.5 };

/** Moves one point of a spine to the side, `s` metres behind the head. `size` is the share of the usual width. */
export function slither(at: readonly Vector3[], i: number, s: number, time: number, size: number): void {
  if (s <= SLITHER.from) return;
  const p = at[i];
  const q = at[i - 1];
  const dx = q.x - p.x;
  const dz = q.z - p.z;
  const way = Math.hypot(dx, dz) || 1;
  const bend = SLITHER.wide * MathUtils.smoothstep(s, SLITHER.from, SLITHER.from + 4) * size * Math.sin(s * SLITHER.bend - time * SLITHER.pace);
  p.x += (dz / way) * bend;
  p.z -= (dx / way) * bend;
}
