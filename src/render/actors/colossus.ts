/**
 * A giant of bones that nothing holds together but the places they are put in. The lord has such a body, and so has his soul.
 * A pose says how the trunk leans, where the head is and where the hands are; everything in between follows from that.
 */
import { MathUtils, Matrix4, Quaternion, Vector3, type Object3D } from 'three';

export interface Hand {
  /** The wrist, in the model's space, like all that follows. */
  readonly at: Vector3;
  /** Where the forearm ends. That is somewhere else once the hand has gone ahead under the ground. */
  readonly stump: Vector3;
  /** The turn from how it is at rest: stretched out to its side, palm down. */
  readonly turn: Quaternion;
  /** The way the elbow points. */
  readonly pole: Vector3;
  /** 0 flat, 1 a fist. */
  curl: number;
  /** 0 as at rest, 1 fingers apart. */
  spread: number;
}

export interface Pose {
  /** Of the trunk in radians: forwards, round to his left, and over to his right. */
  lean: number;
  twist: number;
  roll: number;
  /** Metres that he has come up out of the pond, or sunk into it. */
  rise: number;
  /** Where the skull sits on the neck, and its turn from looking straight ahead. */
  readonly head: Vector3;
  readonly gaze: Quaternion;
  /** 0 shut, 1 wide open. */
  jaw: number;
  /** His left at +X, and his right. */
  readonly hands: readonly [Hand, Hand];
}

/** What goes on in him whatever he does. */
export interface Life {
  time: number;
  dt: number;
  /** How far the ribs are open, -1 to 1, and how hard they rattle, 0 to 1. */
  breath: number;
  rattle: number;
  /** Size of the heart. */
  beat: number;
  /** Metres between the halves of his skull. */
  split: number;
}

export const LEFT = 0;
export const RIGHT = 1;
const SIDES = [LEFT, RIGHT] as const;
export type Side = (typeof SIDES)[number];
export const signOf = (side: Side) => (side === LEFT ? 1 : -1);

const newHand = (): Hand => ({ at: new Vector3(), stump: new Vector3(), turn: new Quaternion(), pole: new Vector3(), curl: 0, spread: 0 });
export const newPose = (): Pose => ({ lean: 0, twist: 0, roll: 0, rise: 0, head: new Vector3(), gaze: new Quaternion(), jaw: 0, hands: [newHand(), newHand()] });

/** So much of the way from one pose to another. */
export function mixPose(from: Pose, to: Pose, share: number, out: Pose): Pose {
  const mix = (a: number, b: number) => a + (b - a) * share;
  out.lean = mix(from.lean, to.lean);
  out.twist = mix(from.twist, to.twist);
  out.roll = mix(from.roll, to.roll);
  out.rise = mix(from.rise, to.rise);
  out.jaw = mix(from.jaw, to.jaw);
  out.head.lerpVectors(from.head, to.head, share);
  out.gaze.slerpQuaternions(from.gaze, to.gaze, share);
  for (const side of SIDES) {
    const [a, b, c] = [from.hands[side], to.hands[side], out.hands[side]];
    c.at.lerpVectors(a.at, b.at, share);
    c.stump.lerpVectors(a.stump, b.stump, share);
    c.turn.slerpQuaternions(a.turn, b.turn, share);
    c.pole.lerpVectors(a.pole, b.pole, share);
    c.curl = mix(a.curl, b.curl);
    c.spread = mix(a.spread, b.spread);
  }
  return out;
}

/** What he bends about at the hips, deep under water, and how much of the lean each vertebra has. */
const HIPS = new Vector3(0, -0.8, -0.9);
const BENDS = [0.06, 0.42, 0.9, 1, 1, 1];
/** The vertebra on which the chest is carried. */
const CHEST = 3;
/** Top of the spine, where the neck begins, and how far the skull is from there at rest and at the most. */
const NAPE = new Vector3(0, 5.35, 0.3);
export const NECK = { rest: 1.32, most: 1.9 };
/** Bones of the neck by their share of the way. */
const NECK_AT = [0.16, 0.46, 0.76];
/** What the necklace hangs from. */
const THROAT = new Vector3(0, 5.5, 0.5);
const JOINTS = 3;
const FINGERS = 5;
/** How much of a curl each joint adds, in radians. */
const CURLS = [0.8, 1.15, 0.85];
/** So far a shoulder comes out of its place for a hand that is out of reach. */
const SLACK = 0.9;
/** The necklace swings: how hard it is pulled back, and how soon it comes to rest. */
const SWING = { pull: 34, rest: 4.2 };

const X = new Vector3(1, 0, 0);
const Y = new Vector3(0, 1, 0);
const Z = new Vector3(0, 0, 1);
const PLAIN = new Quaternion();

const basis = new Matrix4();
const colX = new Vector3();
const colY = new Vector3();
const colZ = new Vector3();

/**
 * The turn that takes a limb from its place at rest, along `sign` times X, to `along`, and the side of it that looks
 * along `flat` times Y to `towards`, as near as that goes.
 */
function turnTo(out: Quaternion, sign: number, flat: number, along: Vector3, towards: Vector3): Quaternion {
  colX.copy(along).normalize();
  colY.copy(towards).addScaledVector(colX, -colX.dot(towards));
  if (colY.lengthSq() < 1e-6) colY.copy(Math.abs(colX.y) < 0.9 ? Y : Z).addScaledVector(colX, -colX.dot(Math.abs(colX.y) < 0.9 ? Y : Z));
  colY.normalize();
  colZ.crossVectors(colX, colY).multiplyScalar(sign * flat);
  basis.makeBasis(colX.multiplyScalar(sign), colY.multiplyScalar(flat), colZ);
  return out.setFromRotationMatrix(basis);
}

/** Turns a hand so that its fingers point along one way and its palm looks along the other. */
export const aimHand = (hand: Hand, side: Side, fingers: Vector3, palm: Vector3) => turnTo(hand.turn, signOf(side), -1, fingers, palm);

interface Finger {
  bones: Object3D[];
  homes: Vector3[];
  /** What it curls about. */
  axis: Vector3;
  thumb: boolean;
}

interface Limb {
  sign: number;
  collar: Object3D;
  collarHome: Vector3;
  arm: Object3D;
  shoulder: Vector3;
  fore: Object3D;
  palm: Object3D;
  wrist: Vector3;
  fingers: Finger[];
  upper: number;
  lower: number;
}

/** A bone that goes wherever the chest goes. */
interface Carried {
  bone: Object3D;
  home: Vector3;
}

export class Colossus {
  /** All of them, from the hips to the tips of his fingers, for whoever wants to scatter them. */
  readonly bones: readonly Object3D[];
  private readonly spine: readonly Carried[];
  private readonly ribs: readonly (Carried & { sign: number; at: number })[];
  private readonly plate: Carried;
  private readonly heart: Carried;
  private readonly beads: readonly Carried[];
  private readonly neck: readonly Object3D[];
  private readonly halves: readonly [Object3D, Object3D];
  private readonly jaw: Object3D;
  private readonly jawOff: Vector3;
  private readonly headHome: Vector3;
  private readonly limbs: readonly [Limb, Limb];
  /** The chest as it was last leant: a point of it, and its turn. */
  private readonly origin = new Vector3();
  private readonly turn = new Quaternion();
  private readonly spots = BENDS.map(() => new Vector3());
  private readonly turns = BENDS.map(() => new Quaternion());
  /** How far the necklace hangs away from the chest, forwards and aside, and how fast it moves. */
  private readonly swing = { x: 0, z: 0, dx: 0, dz: 0 };

  private readonly q = new Quaternion();
  private readonly r = new Quaternion();
  private readonly v = new Vector3();
  private readonly u = new Vector3();
  private readonly dir = new Vector3();
  private readonly out = new Vector3();
  private readonly elbow = new Vector3();
  private readonly end = new Vector3();
  private readonly hinge = new Vector3();
  private readonly nape = new Vector3();
  private readonly bow = new Vector3();

  /** `part` finds a bone by name. They all hang from the root and are not turned at rest. */
  constructor(part: (name: string) => Object3D) {
    const carried = (name: string): Carried => {
      const bone = part(name);
      return { bone, home: bone.position.clone() };
    };
    this.spine = BENDS.map((_, i) => carried(`spine_${i}`));
    this.ribs = (['L', 'R'] as const).flatMap((hand) => Array.from({ length: 6 }, (_, i) => ({ ...carried(`rib_${hand}${i}`), sign: hand === 'L' ? 1 : -1, at: i })));
    this.plate = carried('sternum');
    this.heart = carried('heart');
    this.beads = Array.from({ length: 9 }, (_, i) => carried(`bead_${i}`));
    this.neck = NECK_AT.map((_, i) => part(`neck_${i}`));
    this.halves = [part('skull_L'), part('skull_R')];
    this.jaw = part('jaw');
    this.headHome = this.halves[0].position.clone();
    this.jawOff = this.jaw.position.clone().sub(this.headHome);
    const limb = (hand: 'L' | 'R'): Limb => {
      const [collar, arm, fore, palm] = ['collar', 'arm', 'fore', 'palm'].map((name) => part(`${name}_${hand}`));
      const fingers = Array.from({ length: FINGERS }, (_, i): Finger => {
        const bones = Array.from({ length: JOINTS }, (_, k) => part(`finger_${hand}${i}${k}`));
        const homes = bones.map((bone) => bone.position.clone());
        const thumb = i === 0;
        // Towards the palm; the thumb goes across it.
        const folds = new Vector3(0, -1, thumb ? -1 : 0);
        return { bones, homes, thumb, axis: homes[1].clone().sub(homes[0]).normalize().cross(folds).normalize() };
      });
      return {
        sign: hand === 'L' ? 1 : -1,
        collar,
        collarHome: collar.position.clone(),
        arm,
        shoulder: arm.position.clone(),
        fore,
        palm,
        wrist: palm.position.clone(),
        fingers,
        upper: arm.position.distanceTo(fore.position),
        lower: fore.position.distanceTo(palm.position),
      };
    };
    this.limbs = [limb('L'), limb('R')];
    const arms = this.limbs.flatMap(({ collar, arm, fore, palm, fingers }) => [collar, arm, fore, palm, ...fingers.flatMap(({ bones }) => bones)]);
    this.bones = [...this.spine, ...this.ribs, this.plate, this.heart, ...this.beads].map(({ bone }) => bone).concat(this.neck, this.halves, this.jaw, arms);
  }

  /** Leans the trunk. What is asked of the chest after that is asked of this one. */
  bend({ lean, twist, roll, rise }: Pick<Pose, 'lean' | 'twist' | 'roll' | 'rise'>): void {
    const { q, spine, spots, turn, turns, v } = this;
    turn.setFromAxisAngle(Y, twist).multiply(q.setFromAxisAngle(X, lean)).multiply(q.setFromAxisAngle(Z, -roll));
    spine.forEach(({ home }, i) => {
      turns[i].slerpQuaternions(PLAIN, turn, BENDS[i]);
      if (i === 0) {
        spots[0].copy(home).sub(HIPS).applyQuaternion(turns[0]).add(HIPS);
        spots[0].y += rise;
        return;
      }
      q.slerpQuaternions(PLAIN, turn, (BENDS[i] + BENDS[i - 1]) / 2);
      spots[i].copy(spots[i - 1]).add(v.copy(home).sub(spine[i - 1].home).applyQuaternion(q));
    });
    this.origin.copy(spots[CHEST]);
  }

  /** Where a point of the chest at rest has got to. */
  onChest(home: Vector3, out: Vector3): Vector3 {
    return out.copy(home).sub(this.spine[CHEST].home).applyQuaternion(this.turn).add(this.origin);
  }

  /** Where the skull is carried: 0 as if the neck were as stiff as the chest, 1 as if the chest were upright. */
  carryHead(twist: number, upright: number, out: Vector3): Vector3 {
    const { headHome, nape, q, u } = this;
    this.onChest(NAPE, nape);
    u.copy(headHome).sub(NAPE).applyQuaternion(q.setFromAxisAngle(Y, twist)).add(nape);
    return this.onChest(headHome, out).lerp(u, upright);
  }

  /** The end of his spine, from where the neck goes on. */
  napeAt(out: Vector3): Vector3 {
    return this.onChest(NAPE, out);
  }

  /** How far he has to lean, from `least` to `most`, for a hand to get there, or his head if there is no side to it. */
  leanFor(target: Vector3, side: Side | null, twist: number, least: number, most: number): number {
    const home = side === null ? NAPE : this.limbs[side].shoulder;
    const reach = side === null ? NECK.most * 0.86 : (this.limbs[side].upper + this.limbs[side].lower) * 0.965;
    const isNear = (lean: number) => {
      this.bend({ lean, twist, roll: 0, rise: 0 });
      return this.onChest(home, this.v).distanceTo(target) <= reach;
    };
    if (isNear(least)) return least;
    let [low, high] = [least, most];
    for (let i = 0; i < 8; i++) {
      const middle = (low + high) / 2;
      if (isNear(middle)) high = middle;
      else low = middle;
    }
    return high;
  }

  /** Puts every bone in its place. */
  put(pose: Pose, life: Life): void {
    this.bend(pose);
    this.trunk(pose, life);
    this.skull(pose, life);
    for (const side of SIDES) this.limb(this.limbs[side], pose.hands[side], life);
  }

  private trunk({ lean, roll }: Pose, { beat, breath, dt, rattle, time }: Life): void {
    const { beads, heart, plate, q, r, ribs, spine, spots, swing, turn, turns, u, v } = this;
    spine.forEach(({ bone }, i) => {
      bone.position.copy(spots[i]);
      bone.quaternion.copy(turns[i]);
    });
    for (const { at, bone, home, sign } of ribs) {
      this.onChest(home, bone.position);
      // They open like a fan with every breath, and knock against each other when he reels.
      const open = 0.05 * breath * (0.5 + at * 0.16) + rattle * 0.09 * Math.sin(time * 37 + at * 1.9 + sign);
      bone.quaternion.copy(turn).multiply(q.setFromAxisAngle(Z, sign * open)).multiply(r.setFromAxisAngle(Y, -sign * open * 0.7));
    }
    this.onChest(plate.home, plate.bone.position);
    plate.bone.quaternion.copy(turn);
    plate.bone.position.add(v.set(0, 0.05 * breath, 0.05 * breath).applyQuaternion(turn));
    this.onChest(heart.home, heart.bone.position);
    heart.bone.quaternion.copy(turn);
    heart.bone.scale.setScalar(beat);

    // The necklace hangs straight down as far as the chest lets it.
    const step = Math.min(dt, 1 / 30);
    swing.dx += ((Math.max(0, lean * 0.92) - swing.x) * SWING.pull - swing.dx * SWING.rest) * step;
    swing.dz += ((roll * 0.8 - swing.z) * SWING.pull - swing.dz * SWING.rest) * step;
    swing.x += swing.dx * step;
    swing.z += swing.dz * step;
    if (swing.x < -0.04) Object.assign(swing, { x: -0.04, dx: Math.abs(swing.dx) * 0.3 });
    this.onChest(THROAT, u);
    q.copy(turn).multiply(r.setFromAxisAngle(X, -swing.x)).multiply(r.setFromAxisAngle(Z, swing.z));
    beads.forEach(({ bone, home }, i) => {
      bone.position.copy(home).sub(THROAT).applyQuaternion(q).add(u);
      bone.quaternion.copy(q).multiply(r.setFromAxisAngle(Y, 0.16 * Math.sin(time * 1.1 + i * 2.3) + swing.dz * 0.1));
    });
  }

  private skull({ head, gaze, jaw }: Pose, { split }: Life): void {
    const { bow, halves, jawOff, nape, neck, q, turn, v } = this;
    this.onChest(NAPE, nape);
    // It leaves the chest the way the spine does, and comes to the skull from behind.
    bow.set(0, 0.62, 0.42).applyQuaternion(turn).add(nape).lerp(v.set(0, -0.1, -0.55).applyQuaternion(gaze).add(head), 0.4);
    NECK_AT.forEach((t, i) => {
      const bone = neck[i];
      bone.position.copy(nape).multiplyScalar((1 - t) ** 2).addScaledVector(bow, 2 * t * (1 - t)).addScaledVector(head, t * t);
      bone.quaternion.slerpQuaternions(turn, gaze, t);
      const stretched = MathUtils.clamp(nape.distanceTo(head) / NECK.rest, 0.85, 1.3);
      bone.scale.setScalar(stretched);
    });
    halves.forEach((half, side) => {
      const sign = side === LEFT ? 1 : -1;
      half.position.copy(v.set(sign * split, -0.25 * split * split, 0).applyQuaternion(gaze)).add(head);
      half.quaternion.copy(gaze).multiply(q.setFromAxisAngle(Z, -sign * Math.min(1.5, split * 0.75)));
    });
    this.jaw.position.copy(jawOff).applyQuaternion(gaze).add(head);
    this.jaw.quaternion.copy(gaze).multiply(q.setFromAxisAngle(X, 0.62 * jaw));
  }

  private limb({ arm, collar, collarHome, fingers, fore, lower, palm, shoulder, sign, upper, wrist }: Limb, hand: Hand, { time }: Life): void {
    const { dir, elbow, end, hinge, out, q, r, turn, u, v } = this;
    const from = this.onChest(shoulder, arm.position);
    dir.copy(hand.stump).sub(from);
    const distance = Math.max(0.01, dir.length());
    dir.divideScalar(distance);
    const reach = Math.min(Math.max(distance, 1.2), upper + lower - 0.02);
    // Out of reach: the shoulder gives way before the wrist does.
    const slack = Math.min(SLACK, Math.max(0, distance - reach));
    from.addScaledVector(dir, slack);
    this.onChest(collarHome, collar.position).addScaledVector(dir, slack * 0.6);
    collar.quaternion.copy(turn);
    end.copy(from).addScaledVector(dir, reach);

    out.copy(hand.pole).addScaledVector(dir, -dir.dot(hand.pole));
    if (out.lengthSq() < 1e-4) out.copy(Y).addScaledVector(dir, -dir.y);
    out.normalize();
    const along = (upper * upper - lower * lower + reach * reach) / (2 * reach);
    const aside = Math.sqrt(Math.max(0, upper * upper - along * along));
    elbow.copy(from).addScaledVector(dir, along).addScaledVector(out, aside);
    hinge.crossVectors(out, dir);
    turnTo(arm.quaternion, sign, -sign, v.copy(elbow).sub(from), hinge);
    fore.position.copy(elbow);
    // Between elbow and wrist the two bones of the forearm wind about each other: half of it is all that can be shown.
    u.set(0, -sign, 0).applyQuaternion(hand.turn);
    if (u.dot(hinge) > -0.6) hinge.add(u).normalize();
    turnTo(fore.quaternion, sign, -sign, v.copy(end).sub(elbow), hinge);

    palm.position.copy(hand.at);
    palm.quaternion.copy(hand.turn);
    fingers.forEach(({ axis, bones, homes, thumb }, i) => {
      const curl = (hand.curl + 0.035 * Math.sin(time * 1.7 + i * 1.3 + sign)) * (thumb ? 0.62 : 1 + 0.05 * (i - 2));
      q.copy(hand.turn).multiply(r.setFromAxisAngle(Y, -sign * (2.2 - i) * 0.15 * hand.spread));
      bones.forEach((bone, k) => {
        if (k === 0) bone.position.copy(homes[0]).sub(wrist).applyQuaternion(hand.turn).add(hand.at);
        else bone.position.copy(homes[k]).sub(homes[k - 1]).applyQuaternion(bones[k - 1].quaternion).add(bones[k - 1].position);
        q.multiply(r.setFromAxisAngle(axis, curl * CURLS[k]));
        bone.quaternion.copy(q);
      });
    });
  }
}
