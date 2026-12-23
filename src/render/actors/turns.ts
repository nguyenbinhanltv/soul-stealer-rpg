/** Headings and bone rotations. */
import { Quaternion, type Object3D } from 'three';

const TAU = Math.PI * 2;

/** Signed shortest turn from one heading to another, -PI..PI. */
export function turnBetween(from: number, to: number): number {
  const turn = (to - from) % TAU;
  return turn > Math.PI ? turn - TAU : turn < -Math.PI ? turn + TAU : turn;
}

/** Closes the gap between two headings the short way, at `rate` per second. */
export const dampAngle = (from: number, to: number, rate: number, dt: number) => from + turnBetween(from, to) * (1 - Math.exp(-rate * dt));

const above = new Quaternion();

/** Turns a bone about axes given in the model's space instead of the bone's own. */
export function turnBone(bone: Object3D, turn: Quaternion, model: Object3D): void {
  above.identity();
  for (let o = bone.parent; o && o !== model; o = o.parent) above.premultiply(o.quaternion);
  bone.quaternion.premultiply(above).premultiply(turn).premultiply(above.invert());
}
