/**
 * Something long in a hand, such as a sword. When every joint of an arm takes its
 * own shortest way into a new pose, the point of a sword may well go all the way
 * round. So the hand turns the way that is shortest for what it holds.
 */
import { Quaternion, Vector3, type Object3D } from 'three';
import { turnBy, turnFrom } from './turns';

/** The most that speed may add to a blend, in radians it would cover in that time. */
const SWING = 1.5;

export class Lead {
  /** From the top of the arm down to the bone above the hand. */
  private readonly chain: Object3D[] = [];
  private readonly along: Vector3;
  /** How the hand was turned in the last two frames, in the space of whatever carries the arm. */
  private readonly shown = new Quaternion();
  private readonly earlier = new Quaternion();
  /** How it was turned at the last cut, and is to be when the blend is over. */
  private readonly from = new Quaternion();
  private readonly goal = new Quaternion();
  /** Brings the sword into its new direction, and then the turn about itself that is left. */
  private readonly arc = new Vector3();
  private roll = 0;
  private readonly swing = new Vector3();
  private readonly arrival = new Vector3();

  private readonly above = new Quaternion();
  private readonly turn = new Quaternion();
  private readonly way = new Vector3();
  private readonly end = new Vector3();

  /** `along` is the direction in which it points, in the space of the hand. */
  constructor(
    private readonly hand: Object3D,
    top: Object3D,
    along: Vector3,
  ) {
    this.along = along.clone().normalize();
    for (let o = hand.parent; o; o = o.parent) {
      this.chain.unshift(o);
      if (o === top) return;
    }
    throw new Error(`"${hand.name}" does not hang from "${top.name}"`);
  }

  /** Remembers what is on screen now. */
  keep(): void {
    this.earlier.copy(this.shown);
    this.look(this.shown);
  }

  /** Aims for the pose the bones are in. */
  aim(blends: number): void {
    const { along, arc, earlier, end, from, goal, shown, swing, turn, way } = this;
    from.copy(shown);
    this.look(goal);
    way.copy(along).applyQuaternion(from);
    end.copy(along).applyQuaternion(goal);
    arc.crossVectors(way, end);
    const sin = arc.length();
    arc.multiplyScalar(sin > 1e-6 ? Math.atan2(sin, way.dot(end)) / sin : 0);
    turn.copy(from);
    turnBy(turn, arc);
    // Whatever is left between the two is a turn about the sword itself.
    this.roll = turnFrom(turn, goal, way).dot(end);
    turnFrom(earlier, shown, swing).multiplyScalar(blends).clampLength(0, SWING);
  }

  /** And for its speed there: the bones are where they will be a moment before that. */
  meet(blends: number): void {
    turnFrom(this.look(this.turn), this.goal, this.arrival).multiplyScalar(blends).clampLength(0, 2 * SWING);
  }

  /** Turns the hand once the joints above it have been placed. */
  reach(u: number): void {
    const { along, arc, arrival, from, hand, swing, turn, way } = this;
    const share = u * u * (3 - 2 * u);
    turn.copy(from);
    turnBy(turn, way.copy(arc).multiplyScalar(share));
    turnBy(turn, way.copy(along).applyQuaternion(turn).multiplyScalar(this.roll * share));
    turnBy(turn, way.copy(swing).multiplyScalar(u * (1 - u) * (1 - u)).addScaledVector(arrival, u * u * (u - 1)));
    hand.quaternion.copy(this.carried()).invert().multiply(turn);
  }

  private look(out: Quaternion): Quaternion {
    return out.copy(this.carried()).multiply(this.hand.quaternion);
  }

  private carried(): Quaternion {
    this.above.identity();
    for (const { quaternion } of this.chain) this.above.multiply(quaternion);
    return this.above;
  }
}
