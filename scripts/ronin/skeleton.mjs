/** The ronin's joints at rest: arms out, palms down, in metres. Y is up, he looks along +Z, his left is +X. */
import { Vector3 } from 'three';

export const SIDES = [
  ['left', 1],
  ['right', -1],
];
export const FINGERS = ['Index', 'Middle', 'Ring', 'Little'];
export const PHALANGES = ['Proximal', 'Intermediate', 'Distal'];
export const THUMB = ['Metacarpal', 'Proximal', 'Distal'];

/** Joints of the trunk, then those of his left side. */
const TRUNK = { hips: [0, 0.93, -0.004], spine: [0, 1.02, -0.002], chest: [0, 1.12, -0.002], upperChest: [0, 1.24, -0.016], neck: [0, 1.385, -0.032], head: [0, 1.487, -0.014] };
const LEFT = {
  Shoulder: [0.03, 1.365, -0.032], UpperArm: [0.15, 1.332, -0.042], LowerArm: [0.4121, 1.332, -0.042], Hand: [0.61851, 1.332, -0.042],
  UpperLeg: [0.088, 0.895, -0.006], LowerLeg: [0.09621, 0.48897, -0.00795], Foot: [0.05861, 0.105, -0.018], Toes: [0.06461, 0.042, 0.112],
  ThumbMetacarpal: [0.63996, 1.31407, -0.01322], ThumbProximal: [0.6686, 1.31407, 0.01542], ThumbDistal: [0.69438, 1.31407, 0.0412],
  IndexProximal: [0.7044, 1.34075, -0.00137], IndexIntermediate: [0.74498, 1.34075, -0.00137], IndexDistal: [0.76837, 1.34075, -0.00137],
  MiddleProximal: [0.7058, 1.34078, -0.02634], MiddleIntermediate: [0.75233, 1.34078, -0.02634], MiddleDistal: [0.77711, 1.34078, -0.02634],
  RingProximal: [0.70468, 1.33974, -0.04989], RingIntermediate: [0.74804, 1.33974, -0.04989], RingDistal: [0.77023, 1.33974, -0.04989],
  LittleProximal: [0.70052, 1.33662, -0.07106], LittleIntermediate: [0.73714, 1.33662, -0.07106], LittleDistal: [0.7567, 1.33662, -0.07106],
};
const PARENTS = {
  spine: 'hips', chest: 'spine', upperChest: 'chest', neck: 'upperChest', head: 'neck',
  Shoulder: 'upperChest', UpperArm: 'Shoulder', LowerArm: 'UpperArm', Hand: 'LowerArm', UpperLeg: 'hips', LowerLeg: 'UpperLeg', Foot: 'LowerLeg', Toes: 'Foot',
  ThumbMetacarpal: 'Hand', ThumbProximal: 'ThumbMetacarpal', ThumbDistal: 'ThumbProximal',
  ...Object.fromEntries(FINGERS.flatMap((f) => [[`${f}Proximal`, 'Hand'], [`${f}Intermediate`, `${f}Proximal`], [`${f}Distal`, `${f}Intermediate`]])),
};

export const JOINTS = {};
/** Name of every joint's parent; parents come before their children. */
export const PARENT = {};
for (const [name, at] of Object.entries(TRUNK)) {
  JOINTS[name] = new Vector3(...at);
  if (PARENTS[name]) PARENT[name] = PARENTS[name];
}
for (const [side, m] of SIDES) {
  for (const [part, [x, y, z]] of Object.entries(LEFT)) {
    JOINTS[side + part] = new Vector3(x * m, y, z);
    PARENT[side + part] = PARENTS[part] in TRUNK ? PARENTS[part] : side + PARENTS[part];
  }
}
export const NAMES = Object.keys(JOINTS);

/** The sole under the ankle: from the heel to where the toes bend, and to their tips. */
export const SOLE = { heel: -0.064, ball: 0.13, tip: 0.2 };
/** Middle of the right fist from the wrist, for a hand at rest; the left one mirrors it. */
export const GRIP = new Vector3(-0.076, -0.02, 0.006);
/** Along the sword from the middle of the right fist: where the left one holds, the guard, the point. */
export const SWORD = { pommel: -0.133, second: -0.086, guard: 0.118, tip: 0.853, bow: 0.035 };
/** The mouth of the scabbard and the way it points. */
export const MOUTH = new Vector3(0.15, 1.082, 0.098);
export const SCABBARD = new Vector3(0.3, -0.86, -0.4).normalize();
/** Its far end as seen from its mouth: it is slightly bent. */
export const SCABBARD_END = new Vector3(0.219, -0.681, -0.273);
/** Where the edge of the blade in it looks: up, away from the bend. */
export const SCABBARD_EDGE = SCABBARD.clone().multiplyScalar(SCABBARD_END.dot(SCABBARD)).sub(SCABBARD_END).normalize();
/** The hat: middle of its brim as seen from the head's joint, its radius, height, and how far it leans forward in degrees. `joint` is the bone it hangs on. */
export const HAT = { at: new Vector3(0, 0.069, 0.009), radius: 0.345, height: 0.175, lean: 4.2, joint: new Vector3(0, 0.073, 0.004) };
