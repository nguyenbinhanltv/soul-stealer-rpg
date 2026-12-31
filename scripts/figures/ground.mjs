/** Sets somebody on the ground with the soles they really have: the clips are made for the joints alone. */
import { Vector3 } from 'three';
import { skinned } from './shape.mjs';

const at = new Vector3();
export const lowest = (shape, pose) => Math.min(...shape.soles.map((by) => skinned(by, pose, at).y));

/** Who stands is let down until a sole touches. Whoever may be in the air is only kept out of the ground. */
export function grounded(shape, clip) {
  const { loop, stands } = clip;
  const own = loop ? clip.poses.slice(0, -1) : clip.poses;
  const n = own.length;
  const near = (list, i) => list[loop ? (i + n) % n : Math.min(n - 1, Math.max(0, i))];
  const off = own.map((pose) => { const y = lowest(shape, pose); return stands ? y : Math.min(0, y); });
  // In time, so that it is not seen as a jerk.
  const deep = stands ? off : off.map((y, i) => Math.min(near(off, i - 1), y, near(off, i + 1)));
  const poses = own.map((pose, i) => {
    const by = (near(deep, i - 1) + 2 * deep[i] + near(deep, i + 1)) / 4;
    return { ...pose, place: Object.fromEntries(Object.entries(pose.place).map(([joint, p]) => [joint, p.clone().setY(p.y - by)])) };
  });
  if (loop) poses.push(poses[0]);
  return { ...clip, poses };
}
