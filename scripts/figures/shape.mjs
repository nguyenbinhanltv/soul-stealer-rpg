/**
 * How much room a figure takes: for every bone of its trunk, its head and its thighs, how far its flesh, armour and cloth
 * reach in each direction. With it a clip can be told where an arm or a weapon goes through somebody.
 */
import { Quaternion, Vector3 } from 'three';
import { io } from '../assets/lib.mjs';
import { BONE } from '../ronin/names.mjs';
import { JOINTS, NAMES } from '../ronin/skeleton.mjs';
import { figureOf } from './build.mjs';

const JOINT = Object.fromEntries(NAMES.map((joint) => [BONE[joint], joint]));
/** Metres of a slice, and slices of a turn. */
const HIGH = 0.02;
const AROUND = 24;
/** A part of the body from one joint to the next, and the bones whose flesh counts as its own. */
const SEGMENTS = {
  hips: { to: 'spine', from: -0.12, of: /^(hips)$/ },
  spine: { to: 'chest', of: /^(spine|hips|ribs)$/ },
  chest: { to: 'upperChest', of: /^(ribs|spine|chest)$/ },
  upperChest: { to: 'neck', of: /^(chest|ribs|neck)$/ },
  neck: { to: 'head', of: /^neck$/ },
  head: { of: /^head$/, until: 0.2 },
  leftUpperLeg: { to: 'leftLowerLeg', of: /^thigh_L$/ },
  rightUpperLeg: { to: 'rightLowerLeg', of: /^thigh_R$/ },
  // What hangs from the hips when somebody stands. It gives way to an arm, but nothing long goes through it.
  robe: { joint: 'hips', down: 0.78, from: -0.06, of: /^hem_/, soft: true },
};

const shapes = {};
export async function shapeOf(name) {
  return (shapes[name] ??= await measured(name));
}

async function measured(name) {
  const figure = await figureOf(io, name);
  const { names, parts } = figure;
  const points = [];
  for (const primitive of parts.body.getMesh().listPrimitives()) {
    const [position, joints, weights] = ['POSITION', 'JOINTS_0', 'WEIGHTS_0'].map((key) => primitive.getAttribute(key));
    const material = primitive.getMaterial().getName();
    for (const i of new Set(primitive.getIndices().getArray())) {
      const share = weights.getElement(i, []);
      const by = joints.getElement(i, []).map((j, k) => [names[j], share[k]]).filter(([, w]) => w > 0);
      points.push({ at: new Vector3(...position.getElement(i, [])), by, material });
    }
  }
  const room = {};
  for (const [part, { joint = part, to, from = 0, until, down, of, soft }] of Object.entries(SEGMENTS)) {
    const start = JOINTS[joint].clone();
    // The middle of a robe is between the legs.
    if (down) start.z = JOINTS.leftUpperLeg.z;
    const axis = to ? JOINTS[to].clone().sub(start) : new Vector3(0, down ? -1 : 1, 0);
    const long = to ? axis.length() : (until ?? down);
    axis.normalize();
    const side = new Vector3(1, 0, 0);
    const front = side.clone().cross(axis).normalize();
    side.crossVectors(axis, front);
    const rows = Math.ceil((long - from) / HIGH);
    const reach = Array.from({ length: rows }, () => new Float32Array(AROUND));
    for (const { at, by, material } of points) {
      if (material === 'M_Hair' && part !== 'head') continue;
      const share = by.reduce((sum, [bone, w]) => sum + (of.test(bone) ? w : 0), 0);
      if (share < 0.55) continue;
      const v = at.clone().sub(start);
      const row = Math.floor((v.dot(axis) - from) / HIGH);
      if (row < 0 || row >= rows) continue;
      const [x, z] = [v.dot(side), v.dot(front)];
      const k = Math.floor(((Math.atan2(z, x) / Math.PI + 1) / 2) * AROUND) % AROUND;
      reach[row][k] = Math.max(reach[row][k], Math.hypot(x, z));
    }
    // Where no point happens to be, its neighbours say how far it is.
    for (const row of reach) {
      const own = [...row];
      row.forEach((r, k) => { if (!r) row[k] = Math.max(own[(k + 1) % AROUND], own[(k + AROUND - 1) % AROUND]) * 0.97; });
    }
    const widest = Math.max(...reach.map((row) => Math.max(...row)));
    if (widest > 0) room[part] = { joint, off: start.clone().sub(JOINTS[joint]), axis, side, front, from, long, reach, high: HIGH, widest, soft };
  }
  const arm = (s) => {
    const all = points.filter(({ by }) => by.reduce((sum, [bone, w]) => sum + (new RegExp(`^(lower_arm|hand|thumb|index|middle|ring|little).*_${s}$`).test(bone) ? w : 0), 0) > 0.97);
    // Every one of a few hundred places is as good as all of them.
    const kept = new Map();
    for (const p of all) kept.set(p.at.toArray().map((v) => Math.round(v / 0.016)).join(), p);
    return [...kept.values()].map(({ at, by }) => ({ at, by: by.filter(([bone]) => JOINT[bone]).map(([bone, w]) => [JOINT[bone], w, at.clone().sub(JOINTS[JOINT[bone]])]) }));
  };
  const soles = points.filter(({ at, by }) => at.y < 0.008 && by.every(([bone]) => /^(foot|toes)_/.test(bone))).map(({ by, at }) => by.map(([bone, w]) => [JOINT[bone], w, at.clone().sub(JOINTS[JOINT[bone]])]));
  const rear = parts.brush === undefined && figure.calling === 'seal' ? rearOf(figure) : null;
  return { name, room, arms: { left: arm('L'), right: arm('R') }, soles, rear, figure };
}

/** The two ends of the brush, seen from the wrist of the hand that holds it, and the way from one to the other. */
function rearOf({ worn }) {
  const position = worn[0].mesh.listPrimitives()[0].getAttribute('POSITION');
  const points = Array.from({ length: position.getCount() }, (_, i) => new Vector3(...position.getElement(i, [])).sub(JOINTS.rightHand));
  const front = points.reduce((a, b) => (b.z > a.z ? b : a));
  const back = points.reduce((a, b) => (b.z < a.z ? b : a));
  return { front, back };
}

const v = new Vector3();
const q = new Quaternion();
/** How deep a point is in somebody who stands like that, in metres, and in which part. `robe` counts what hangs from the hips too. */
export function depth(shape, { spin, place }, point, robe = false) {
  let most = 0;
  let where = null;
  for (const [part, { joint, off, axis, side, front, from, long, reach, high, widest, soft }] of Object.entries(shape.room)) {
    if (soft && !robe) continue;
    v.copy(point).sub(place[joint]).applyQuaternion(q.copy(spin[joint]).invert()).sub(off);
    const t = v.dot(axis);
    if (t < from || t >= long) continue;
    const [x, z] = [v.dot(side), v.dot(front)];
    const far = Math.hypot(x, z);
    if (far > widest) continue;
    const row = reach[Math.min(reach.length - 1, Math.floor((t - from) / high))];
    const n = row.length;
    const turn = ((Math.atan2(z, x) / Math.PI + 1) / 2) * n - 0.5;
    const k = Math.floor(turn);
    const r = row[(k + n) % n] * (1 - turn + k) + row[(k + 1) % n] * (turn - k);
    if (r - far > most) { most = r - far; where = part; }
  }
  return { most, where };
}

/** Where a point of the skin is in a pose. */
export function skinned(by, { spin, place }, to = new Vector3()) {
  to.set(0, 0, 0);
  for (const [joint, w, off] of by) to.addScaledVector(v.copy(off).applyQuaternion(spin[joint]).add(place[joint]), w);
  return to;
}
