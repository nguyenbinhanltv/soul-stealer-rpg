/**
 * Hair, hems, the end of the sash and the tassels: chains of bones no clip moves.
 * They follow the body late, settle by themselves, and stay out of his legs.
 *
 * Every bone pulls back to where the pose would have it, and what it hangs on has
 * weight. This is the way VRM figures sway, so the chains behave here as they did
 * in the workshop, where they were tuned. The file brings them along, see
 * scripts/ronin/build.mjs.
 */
import { Quaternion, Vector3, type Object3D } from 'three';
import type { Body } from './body';

type Triple = [number, number, number];

interface Spec {
  chains: {
    bones: string[];
    /** The loose end, seen from the last bone. */
    tip: Triple;
    /** Pull back into the pose, pull of the ground, and share of the speed lost, each per step of a sixtieth of a second. */
    stiffness: number;
    gravity: number;
    drag: number;
    /** Thickness, and the obstacles it may touch. */
    radius: number;
    clear: number[];
  }[];
  /** Balls, or capsules if they reach `to` a second point, each on a bone. */
  colliders: { bone: string; at: Triple; to?: Triple; radius: number }[];
}

/** How much of his way over the ground they feel. All of it would press them flat whenever he runs. */
const FELT = 0.3;
/** The numbers in the file count steps of this length. */
const STEP = 1 / 60;
/** Longer frames are divided. */
const LONGEST = 1 / 45;
/** Metres per second no motion of his reaches: he has been put somewhere else. */
const JUMP_SPEED = 45;

interface Obstacle {
  bone: Object3D;
  at: Vector3;
  to: Vector3 | null;
  radius: number;
  /** Both ends in the world. */
  a: Vector3;
  b: Vector3;
}

interface Link {
  bone: Object3D;
  /** The way to the next joint while nothing pulls, in the space of the bone above, and how far that is. */
  rest: Vector3;
  length: number;
  /** Where the next joint is, and where it was one step ago. */
  now: Vector3;
  before: Vector3;
}

interface Chain {
  carrier: Object3D;
  links: Link[];
  stiffness: number;
  gravity: number;
  drag: number;
  radius: number;
  clear: Obstacle[];
}

const vector = (values: Triple) => new Vector3(...values);

export class Sway {
  private readonly chains: Chain[];
  private readonly obstacles: Obstacle[];
  private readonly root = new Vector3();
  private readonly lastRoot = new Vector3();
  private step = STEP;
  private hung = false;

  private readonly above = new Quaternion();
  private readonly turn = new Quaternion();
  private readonly joint = new Vector3();
  private readonly pull = new Vector3();
  private readonly next = new Vector3();
  private readonly way = new Vector3();
  private readonly axis = new Vector3();
  private readonly scale = new Vector3();

  constructor(private readonly body: Body) {
    const spec = body.part('root').userData.sway as Spec | undefined;
    if (!spec) throw new Error('The model does not say what sways on it');
    this.obstacles = spec.colliders.map(({ bone, at, to, radius }) => ({ bone: body.part(bone), at: vector(at), to: to ? vector(to) : null, radius, a: new Vector3(), b: new Vector3() }));
    this.chains = spec.chains.map(({ bones, tip, clear, ...feel }) => {
      const joints = bones.map((name) => body.part(name));
      const links = joints.map((bone, i) => {
        // At rest no bone is turned, so places of children are ways in the space of the model.
        const rest = i + 1 < joints.length ? joints[i + 1].position.clone() : vector(tip);
        const length = rest.length();
        return { bone, rest: rest.divideScalar(length), length, now: new Vector3(), before: new Vector3() };
      });
      return { ...feel, carrier: joints[0].parent!, links, clear: clear.map((i) => this.obstacles[i]) };
    });
  }

  /** Lets everything hang anew in the next update. */
  hang(): void {
    this.hung = false;
  }

  /** Call once the matrices of the body are final for this frame. */
  update(dt: number): void {
    this.root.setFromMatrixPosition(this.body.model.matrixWorld);
    for (const { bone, at, to, a, b } of this.obstacles) {
      a.copy(at).applyMatrix4(bone.matrixWorld);
      if (to) b.copy(to).applyMatrix4(bone.matrixWorld);
    }
    if (!this.hung || this.root.distanceTo(this.lastRoot) > Math.max(1, JUMP_SPEED * dt)) this.drop();
    this.way.subVectors(this.root, this.lastRoot).multiplyScalar(1 - FELT);
    for (const { links } of this.chains) {
      for (const { now, before } of links) {
        now.add(this.way);
        before.add(this.way);
      }
    }
    this.lastRoot.copy(this.root);
    const steps = Math.ceil(dt / LONGEST);
    for (let i = 0; i < steps; i++) this.advance(dt / steps);
    // Even while time stands still the body may have been placed anew.
    if (steps === 0) this.advance(0);
    for (const { links } of this.chains) links[0].bone.updateMatrixWorld(true);
  }

  /** Puts every joint where the pose alone would have it. */
  private drop(): void {
    const { above, joint, next, scale } = this;
    for (const { carrier, links } of this.chains) {
      carrier.matrixWorld.decompose(joint, above, scale);
      joint.setFromMatrixPosition(links[0].bone.matrixWorld);
      for (const { rest, length, now, before } of links) {
        next.copy(rest).applyQuaternion(above).multiplyScalar(length).add(joint);
        now.copy(next);
        before.copy(next);
        joint.copy(next);
      }
    }
    this.lastRoot.copy(this.root);
    this.step = STEP;
    this.hung = true;
  }

  private advance(h: number): void {
    const { above, joint, next, pull, scale, turn } = this;
    const pace = h / this.step;
    // The file counts in steps of a sixtieth: a pull adds up with the square of the time it lasts.
    const force = (h * h) / STEP;
    for (const { carrier, clear, drag, gravity, links, radius, stiffness } of this.chains) {
      const keep = (1 - drag) ** (h / STEP) * pace;
      carrier.matrixWorld.decompose(joint, above, scale);
      joint.setFromMatrixPosition(links[0].bone.matrixWorld);
      for (const { bone, rest, length, now, before } of links) {
        next.copy(now);
        if (h > 0) {
          next.addScaledVector(pull.subVectors(now, before), keep);
          next.addScaledVector(pull.copy(rest).applyQuaternion(above), stiffness * force);
          next.y -= gravity * force;
        }
        this.keepLength(next, joint, length);
        for (const obstacle of clear) if (this.pushOut(next, obstacle, radius)) this.keepLength(next, joint, length);
        if (h > 0) before.copy(now);
        now.copy(next);
        // The turn that leads from the pose to where the joint ended up, in the space of the bone above.
        pull.subVectors(next, joint).divideScalar(length).applyQuaternion(turn.copy(above).invert());
        bone.quaternion.setFromUnitVectors(rest, pull);
        above.multiply(bone.quaternion);
        joint.copy(next);
      }
    }
    if (h > 0) this.step = h;
  }

  private keepLength(point: Vector3, from: Vector3, length: number): void {
    point.sub(from).setLength(length).add(from);
  }

  /** Moves a point out of an obstacle, and says whether it had to. */
  private pushOut(point: Vector3, { a, b, radius, to }: Obstacle, thickness: number): boolean {
    const { axis, way } = this;
    way.subVectors(point, a);
    if (to) {
      axis.subVectors(b, a);
      way.addScaledVector(axis, -Math.min(1, Math.max(0, way.dot(axis) / axis.lengthSq())));
    }
    const clear = radius + thickness;
    const distance = way.length();
    if (distance >= clear || distance === 0) return false;
    point.addScaledVector(way, clear / distance - 1);
    return true;
  }
}
