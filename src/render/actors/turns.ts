/** Headings and bone rotations. */
import { Quaternion, type Object3D, type Vector3 } from 'three';

const TAU = Math.PI * 2;

/** Signed shortest turn from one heading to another, -PI..PI. */
export function turnBetween(from: number, to: number): number {
  const turn = (to - from) % TAU;
  return turn > Math.PI ? turn - TAU : turn < -Math.PI ? turn + TAU : turn;
}

/** Closes the gap between two headings the short way, at `rate` per second. */
export const dampAngle = (from: number, to: number, rate: number, dt: number) => from + turnBetween(from, to) * (1 - Math.exp(-rate * dt));

const step = new Quaternion();

/** The shortest turn from one rotation to another, as axis times angle. */
export function turnFrom(from: Quaternion, to: Quaternion, out: Vector3): Vector3 {
  step.copy(from).invert().premultiply(to);
  const side = step.w < 0 ? -1 : 1;
  out.set(step.x, step.y, step.z).multiplyScalar(side);
  const sin = out.length();
  return sin > 1e-6 ? out.multiplyScalar((2 * Math.atan2(sin, step.w * side)) / sin) : out.multiplyScalar(2);
}

/** Applies such a turn on top of a rotation. */
export function turnBy(rotation: Quaternion, { x, y, z }: Vector3): void {
  const angle = Math.sqrt(x * x + y * y + z * z);
  if (angle < 1e-6) return;
  const sin = Math.sin(angle / 2) / angle;
  rotation.premultiply(step.set(x * sin, y * sin, z * sin, Math.cos(angle / 2)));
}

const above = new Quaternion();

/** Turns a bone about axes given in the model's space instead of the bone's own. */
export function turnBone(bone: Object3D, turn: Quaternion, model: Object3D): void {
  above.identity();
  for (let o = bone.parent; o && o !== model; o = o.parent) above.premultiply(o.quaternion);
  bone.quaternion.premultiply(above).premultiply(turn).premultiply(above.invert());
}
