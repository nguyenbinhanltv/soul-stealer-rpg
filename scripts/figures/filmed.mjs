/**
 * How a Brawler moves. The takes were filmed from two sides and read joint by joint (see docs/concepts/prompts/vo-phu-hai-goc.md);
 * here they become clips on the joints of the game: with the names, the lengths and the frames in which a blow lands that the
 * fight goes by. Turns come from the takes, feet are set on the ground, and blows go as far as the camera of the game asks for.
 */
import { readFileSync } from 'node:fs';
import { Matrix4, Quaternion, Vector3 } from 'three';
import { fistClips } from '../vophu/clips.mjs';
import { vophuBearing } from '../vophu/bearing.mjs';
import { TURN, turning } from '../ronin/bearing.mjs';
import { Figure, FPS } from '../ronin/stance.mjs';
import { JOINTS, NAMES, PARENT, SOLE } from '../ronin/skeleton.mjs';

const RAD = Math.PI / 180, X = new Vector3(1, 0, 0), Y = new Vector3(0, 1, 0), Q = Quaternion, V = Vector3;
const sm = (x) => ((x = Math.min(1, Math.max(0, x))), x * x * (3 - 2 * x));
const here = (f) => new URL(f, import.meta.url);
/** Joints of the workshop's figure at rest, in the axes of the game, and what the takes call them. */
const own = JSON.parse(readFileSync(here('takes/rest.json'), 'utf8'));
const TAKE = { hips: 'hips', spine: 'spine', chest: 'chest', upperChest: 'upperChest', neck: 'neck', head: 'head' };
for (const [s, e] of [['left', 'L'], ['right', 'R']]) for (const [a, b] of Object.entries({ Shoulder: 'shoulder', UpperArm: 'upper_arm', LowerArm: 'lower_arm', Hand: 'hand', UpperLeg: 'upper_leg', LowerLeg: 'lower_leg', Foot: 'foot', Toes: 'toes' })) TAKE[s + a] = `${b}.${e}`;
const PARTS = Object.keys(TAKE).sort((a, b) => (b === 'hips') - (a === 'hips')), REST = Object.fromEntries(PARTS.map((j) => [j, new V(...own[TAKE[j]])]));
const legOf = (J) => J.leftLowerLeg.distanceTo(J.leftUpperLeg) + J.leftFoot.distanceTo(J.leftLowerLeg);
const TALL = legOf(JOINTS) / legOf(REST);

const takes = {};
export function take(id) {
  return (takes[id] ??= (() => {
    const { joints, frames: rows } = JSON.parse(readFileSync(here(`takes/${id}.json`), 'utf8'));
    // Ten thousandths, four for the turn of each joint and three for the place of the hips.
    const frames = rows.map((row) => {
      const part = (i, n) => row.slice(i, i + n).map((v) => v / 1e4);
      const q = Object.fromEntries(joints.map((joint, i) => [joint, part(i * 4, 4)]));
      return { q: Object.fromEntries(PARTS.map((j) => [j, new Q(...q[TAKE[j]]).normalize()])), h: new V(...part(joints.length * 4, 3)) };
    });
    if (id === 'm-fall') { mendBody(frames, 62, 72); mendArms(frames, 77, 91, ['right']); mendArms(frames, 66, 88, ['left']); }
    return frames;
  })());
}
/** Between two frames the reader took his crouch, seen between his knees, for a turn. He only rocks onto his feet. */
function mendBody(F, a, b) {
  const own = (f, j) => (j === 'hips' ? f.q.hips.clone() : f.q.hips.clone().invert().multiply(f.q[j]));
  for (const j of PARTS) {
    const from = own(F[a], j), to = own(F[b], j);
    for (let i = a + 1; i < b; i++) { const q = from.clone().slerp(to, sm((i - a) / (b - a))); F[i].q[j] = j === 'hips' ? q : F[i].q.hips.clone().multiply(q); }
  }
}
/** While he sits up the arms were not seen: they go from where they were to where they are again. */
function mendArms(F, a, b, sides = ['left', 'right']) {
  for (const s of sides) for (const part of ['Shoulder', 'UpperArm', 'LowerArm', 'Hand']) {
    const j = s + part, own = (f) => f.q.upperChest.clone().invert().multiply(f.q[j]);
    const from = own(F[a]), to = own(F[b]);
    for (let i = a + 1; i < b; i++) F[i].q[j] = F[i].q.upperChest.clone().multiply(from.clone().slerp(to, sm((i - a) / (b - a))));
  }
}
const mixed = (a, b, k) => ({ q: Object.fromEntries(PARTS.map((j) => [j, a.q[j].clone().slerp(b.q[j], k)])), h: a.h.clone().lerp(b.h, k) });
function sample(id, x) {
  const F = take(id), i = Math.max(0, Math.min(F.length - 1, Math.floor(x))), j = Math.min(F.length - 1, i + 1);
  return mixed(F[i], F[j], Math.max(0, Math.min(1, x - i)));
}
/** A line through all points that never turns back between two of them. */
function pchip(P) {
  const n = P.length, d = [], m = [];
  for (let i = 0; i < n - 1; i++) d.push((P[i + 1][1] - P[i][1]) / (P[i + 1][0] - P[i][0]));
  for (let i = 0; i < n; i++) m.push(i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : (2 * d[i - 1] * d[i]) / (d[i - 1] + d[i]));
  return (x) => {
    if (x <= P[0][0]) return P[0][1];
    if (x >= P[n - 1][0]) return P[n - 1][1];
    let i = 0;
    while (x > P[i + 1][0]) i++;
    const h = P[i + 1][0] - P[i][0], t = (x - P[i][0]) / h;
    return (1 + 2 * t) * (1 - t) ** 2 * P[i][1] + t * (1 - t) ** 2 * h * m[i] + t * t * (3 - 2 * t) * P[i + 1][1] + t * t * (t - 1) * h * m[i + 1];
  };
}

/** Name of the clip: which take, and which frame of it is seen at which frame of the clip. */
export const PLAN = {
  idle: { stands: true, id: 'x-idle', loop: [20, 74], seam: 20 }, stance: { low: -0.03, stands: true, id: 'x-stance', loop: [20, 74], seam: 20 },
  walk: { faces: 15, knees: 15, ankle: 30, stays: 0.045, clear: 0.04, low: 0.035, id: 'm-walk', loop: [19, 50], seam: 6, goes: true }, run: { stays: 0.045, meets: 0.045, mid: -0.03, knees: 18, toes: 22, looks: 4, lifts: 5, wide: 1, duty: 0.25, id: 'm-run', loop: [18, 38], seam: 5, goes: true, only: true }, sprint: { faces: 12, toes: 14, knees: 10, ankle: 35, stays: 0.06, lifts: 5, eases: 2, slack: 0.01, lean: 30, looks: 8, id: 'g-sprint', loop: [61, 82], seam: 5, goes: true }, prowl: { wide: 1.5, duty: 0.4, id: 'g-prowl', loop: [67, 103], seam: 6, goes: true },
  slash_1: { hits: [7], in: 0, out: [12,22,0.9], home: 9, id: 'm-punch', map: [[0, 17.5], [4, 19], [7, 23], [22, 36]] }, slash_2: { hits: [7], in: 4, out: [11,22,0.9], push: [[7, 0.1]], home: 9, id: 'm-cross', map: [[0, 2], [7, 7.5], [13, 8.4], [22, 10.4]] }, slash_3: { hits: [10], in: 0, out: [17,30,0.9], push: [[10, 0.17]], home: 13, id: 'm-push', map: [[0, 16], [4, 22], [10, 33], [20, 45], [30, 60]] },
  thrust: { steps: { right: [0, 4.5], left: [3.5, 9] }, hits: [10], in: 0, out: [17,30,0.85], push: [[10, 0.2]], home: 13, id: 'm-thrust', map: [[0, 24], [10, 32.5], [20, 45], [30, 58]] }, whirl: { in: 3, out: null, home: 12, id: 'g-whirl', map: [[0, 46], [10, 57], [20, 72], [30, 84]] },
  rush: { hits: [12, 22], in: 0, out: [25,30,0.35], still: 12, home: 22, id: 'm-rush', map: [[0, 0], [12, 6], [17, 7.5], [22, 10.5], [30, 13]] },
  chain_thrust: { hits: [10, 18, 26], in: 6, out: [29,40,0.9], home: 29, id: 'm-flurry', map: [[0, 7], [10, 13], [18, 19.6], [26, 25.5], [27, 26], [31, 45], [40, 54]], join: [27, 31, 26, 45], push: [[26, 0.3]] },
  chain_push: { hits: [10, 18, 26], in: 0, out: [30,40,0.9], home: 29, id: 'm-cpush', map: [[0, 0], [10, 6], [18, 12], [21, 75], [26, 85], [40, 98]], join: [18, 22, 12, 78], carry: true, push: [[26, 0.15]] },
  chain_whirl: { hits: [10, 18, 26], push: [[10, 0.12], [18, 0.1]], home: 29, id: 'g-whirl', map: [[0, 1], [10, 9], [14, 14], [18, 21], [19, 22], [22, 50], [26, 58], [40, 84]], join: [19, 22, 22, 50] },
  quake: { strikes: [17, 24, 33, 44], home: 30, id: 'm-quake', map: [[0, 3], [12, 11], [18, 14], [24, 20], [36, 31], [54, 41]] },
  ward: { stands: 'ward' !== 'ward', id: 'm-guard', map: [[0, 8], [8, 22], [24, 40]] }, ward_hold: { stands: true, id: 'm-guard', loop: [40, 88], seam: 10 }, ward_out: { hits: [8], in: 0, out: [15,24,0.85], home: 11, id: 'm-burst', map: [[0, 8], [8, 17], [24, 42]] },
  cast: { stands: 'cast' !== 'ward', id: 'm-gather', map: [[0, 6], [10, 20], [27, 45]] }, dash: { mend: [4, 9], still: 99, id: 'm-dash', map: [[0, 6], [5, 14], [10, 22], [14, 28]] }, guard: { from: 3, stands: 'guard' !== 'ward', id: 'm-block1', map: [[0, 19], [3, 21.5], [19, 28]] },
  parry_1: { firm: true, home: 12, id: 'x-parry1', map: [[0, 6], [4, 14], [8, 21], [15, 40], [17, 59], [24, 64]] }, parry_2: { low: 0.02, home: 12, id: 'g-parry1', map: [[0, 24], [4, 38], [6, 64], [10, 75], [14, 90], [24, 108]] },
  hurt: { firm: true, home: 9, id: 'm-hit', map: [[0, 4], [4, 12], [10, 20], [18, 32]] }, stagger: { hold: ['left'], down: { right: [7, 26] }, from: 5, to: 9, home: 20, id: 'm-kneel', map: [[0, 6], [8, 20], [18, 42], [26, 72], [36, 97]] },
  fall: { ik: (k) => 1 - sm((k - 5) / 4), from: 8, id: 'm-fall', map: [[0, 8], [8, 12.5], [13, 20], [18, 27], [24, 36], [32, 49]], lies: true }, get_up: { ik: (k) => sm((k - 18) / 7), to: 13, slow: 39, id: 'm-fall', map: [[0, 49], [5, 57], [19, 74], [40, 96]], lies: true },
  death: { rests: [46, 54], ik: () => 1, from: 9, id: 'm-die', map: [[0, 6], [10, 16], [40, 50], [60, 64], [84, 73]], lies: true },
  title: { clasp: [22, 82], stands: true, id: 'm-salute', map: [[0, 10], [30, 23], [70, 32], [100, 42]], then: ['g-idle', 60, 98, 100, 124] },
};

/** What makes a strike of it. The takes show the way of each move, but the camera of the game is far up: there it has to go further.
 * `turn`: at a frame, where chest and hips face in degrees, how much further he leans and how much lower he is, in metres.
 * `fists`: which arm, from when, there from, until, gone at, and where the fist goes; without a last number as far as the arm is long.
 * `spread`: which arm goes out to its side while he turns, from when, there from, until, gone at, and how far aside, up and ahead of the shoulder.
 * `lunge`: which foot goes further out, from when, there from, until, gone at, by how much. */
const FORCE = {
  slash_1: { turn: [[3, -6, -22, 2], [7.5, -92, -50, 3], [11, -84, -48, 2]], fists: [['left', 0, 3, 3, 7, 0.15, 1.13, 0.27], ['left', 3, 7.5, 11, 17, 0, 1.15], ['right', 3, 8, 12, 19, -0.15, 1.04, 0.1]] },
  slash_2: { turn: [[3, -66, -40, 2], [7.5, 68, 22, 4], [11, 62, 20, 3]], fists: [['right', 0, 3, 3, 7, -0.2, 1.02, 0.02], ['right', 3, 7.5, 11, 17, 0.03, 1.14], ['left', 3, 8, 12, 19, 0.19, 1.02, 0.2]] },
  slash_3: { turn: [[4, -26, -26, 8, 0.03], [10.5, -2, -8, 5, 0.03], [15, -2, -8, 4, 0.03]], fists: [['left', 0, 4, 4, 9, 0.13, 0.92, 0.1], ['right', 0, 4, 4, 9, -0.15, 0.92, 0.08], ['left', 4, 10, 15, 22, 0.1, 1.06], ['right', 4, 10, 15, 22, -0.1, 1.06]], palms: true },
  thrust: { turn: [[4, -80, -50, 0, 0], [10.5, 86, 32, -5, -0.08], [15, 84, 30, -5, -0.07]], fists: [['right', 0, 4, 4, 9, -0.2, 1.0, -0.06], ['right', 4.5, 10.5, 15, 23, 0.04, 1.0], ['left', 4, 10, 16, 24, 0.2, 0.86, 0.22]], lunge: [['left', 4, 9.5, 16, 26, 0.2], ['right', 0, 4.5, 17, 28, 0.2]] },
  rush: { turn: [[6, 12, -6, 20, 0.08], [12.5, -94, -50, 4, 0.05], [15.5, -92, -50, 3, 0.04], [22.5, 80, 28, 7, 0.04], [26, 76, 26, 6, 0.03]], fists: [['left', 1, 6, 7, 12, 0.18, 0.84, 0.22], ['right', 1, 6, 8, 13, -0.24, 0.86, 0.12], ['left', 7, 12.5, 15, 20, 0, 1.08], ['right', 8, 13, 16, 21, -0.16, 1.0, 0.12], ['right', 17, 22.5, 26, 32, 0.04, 1.1], ['left', 18, 23, 27, 33, 0.18, 0.98, 0.3]] },
  chain_thrust: { turn: [[5, 16, 0, 7, 0.03], [10.5, -100, -58, 4, 0.05], [13, -90, -54, 6, 0.06], [18.5, 76, 24, 5, 0.06], [20.5, 70, 22, 5, 0.07], [26.5, -112, -66, 0, 0.12], [31, -110, -64, 0, 0.12]], fists: [['left', 1, 5, 5, 10, 0.17, 0.94, 0.1], ['left', 5, 10.5, 13, 18, 0, 1.02], ['right', 5, 11, 13, 17, -0.2, 0.96, 0.06], ['right', 14, 18.5, 20.5, 25, 0.03, 1.0], ['left', 14, 19, 21, 25, 0.2, 0.92, 0.1], ['left', 21.5, 26.5, 31, 37, -0.03, 1.02], ['right', 21, 26, 32, 38, -0.2, 0.92, 0.04]], lunge: [['left', 20.5, 26, 31, 39.5, 0.42]] },
  chain_push: { turn: [[5, -4, -10, 6, 0.03], [10.5, -98, -54, 4, 0.05], [12.5, -92, -52, 4, 0.05], [18.5, 70, 22, 5, 0.05], [20, 60, 18, 8, 0.06], [23.5, -10, -10, 16, 0.08], [26.5, -2, -5, 10, 0.05], [31, -2, -5, 9, 0.05]], fists: [['left', 1, 5, 5, 10, 0.17, 0.98, 0.1], ['left', 5, 10.5, 12.5, 17, 0, 1.08], ['right', 5, 11, 13, 17, -0.18, 1.0, 0.12], ['right', 13.5, 18.5, 20, 23, 0.03, 1.06], ['left', 14, 19, 20, 23, 0.2, 0.96, 0.2], ['left', 20, 23, 23.5, 26, 0.14, 0.86, 0.3], ['right', 20, 23, 23.5, 26, -0.14, 0.86, 0.28], ['left', 23, 26.5, 31, 38, 0.1, 1.04], ['right', 23, 26.5, 31, 38, -0.1, 1.04]], palms: true },
  chain_whirl: { fade: 5, turn: [[5, 16, 0, 7, 0.03], [10.5, -104, -58, 5, 0.06], [13, -92, -54, 6, 0.06], [18.5, 80, 26, 5, 0.06], [19.5, 76, 24, 5, 0.06]], fists: [['left', 1, 5, 5, 10, 0.17, 0.96, 0.02], ['left', 5, 10.5, 13, 18, 0, 1.02], ['right', 5, 11, 13, 17, -0.2, 0.96, -0.02], ['right', 14, 18.5, 20, 23, 0.03, 1.0], ['left', 14, 19, 20, 23, 0.2, 0.92, 0]] },
  whirl: { spread: [['left', 4, 9.5, 17, 25, 0.86, -0.02, 0.3], ['right', 4, 9.5, 17, 25, 0.86, -0.02, 0.3]] },
  ward_out: { turn: [[3, -30, -34, 8, 0.05], [8.5, 0, -8, 4, 0.03], [13, 0, -8, 4, 0.03]], fists: [['left', 1, 4, 4, 8, 0.15, 0.92, 0.2], ['right', 1, 4, 4, 8, -0.15, 0.92, 0.16], ['left', 4, 8.5, 13, 19, 0.09, 1.06], ['right', 4, 8.5, 13, 19, -0.09, 1.04]], palms: true },
  parry_1: { turn: [[8, -18, -30, 0], [12, -92, -50, 3], [16, -84, -48, 3]], fists: [['left', 8, 12, 16, 22, 0, 1.15], ['right', 8, 12, 17, 23, -0.15, 1.04, 0.1]] },
  parry_2: { turn: [[7, -14, -14, 0], [11, 68, 20, 4], [15, 62, 18, 4]], fists: [['right', 7, 11, 15, 21, 0.03, 1.14], ['left', 7, 11, 16, 22, 0.19, 1.0, 0.16]] },
};
const yawOf = (q) => { const v = new V(0, 0, 1).applyQuaternion(q); return Math.atan2(v.x, v.z) / RAD; };
/** Chest and hips go where the strike wants them, the arms with them, and he keeps his eyes on whom he meets. */
function force(frames, { turn, fade = 11 }, n) {
  const first = turn[0][0], last = turn.at(-1)[0], line = [1, 2, 3, 4].map((c) => pchip(turn.map((t) => [t[0], t[c] ?? 0])));
  const [chest, hips, head] = ['upperChest', 'hips', 'head'].map((j) => unwound(frames.map(({ spin }) => yawOf(spin[j]))));
  // He may have been round once: what is wanted is the nearest of the same way.
  const near = (want, is) => want + 360 * Math.round((is - want) / 360);
  frames.forEach((f, k) => {
    const w = k < first ? sm(k / first) : 1 - sm((k - last) / Math.min(fade, n - last)), [c, h, lean, low] = line.map((l) => l(k));
    if (w <= 0) return;
    const dc = (near(c, chest[k]) - chest[k]) * w, dh = (near(h, hips[k]) - hips[k]) * w, de = (near(0, head[k]) - head[k]) * w * 0.85, tip = new Q().setFromAxisAngle(X, lean * w * RAD);
    for (const j of PARTS) {
      if (/Leg$|Foot$|Toes$/.test(j)) continue;
      const by = { hips: dh, spine: dh + 0.3 * (dc - dh), chest: dh + 0.7 * (dc - dh), neck: 0.5 * (dc + de), head: de }[j] ?? dc;
      f.spin[j].premultiply(new Q().setFromAxisAngle(Y, by * RAD));
      if (j !== 'hips') f.spin[j].premultiply(/neck|head/.test(j) ? new Q().slerp(tip, 0.3) : j === 'spine' ? new Q().slerp(tip, 0.5) : tip);
    }
    f.hips.y -= (low ?? 0) * w;
  });
}
/** One arm on its way to a place, the elbow where it was. */
function strike(figure, side, w, [x, y, z], full) {
  const { spin, place } = figure, a = JOINTS[side + 'LowerArm'].distanceTo(JOINTS[side + 'UpperArm']), b = JOINTS[side + 'Hand'].distanceTo(JOINTS[side + 'LowerArm']);
  const arm = NAMES.filter((j) => j.startsWith(side) && /(UpperArm|LowerArm|Hand|Thumb|Index|Middle|Ring|Little)/.test(j)), again = (list) => { for (const j of NAMES) if (list.includes(j)) figure.put(j, spin[j]); };
  if (z === undefined) {
    // The shoulder goes along.
    const root = place[side + 'Shoulder'], bone = place[side + 'UpperArm'].clone().sub(root), to = new V(x, y, root.z + 0.6).sub(root), angle = bone.angleTo(to), axis = bone.clone().cross(to);
    if (axis.length() > 1e-4) { const t = new Q().setFromAxisAngle(axis.normalize(), Math.min(14 * RAD, angle) * w); for (const j of [side + 'Shoulder', ...arm]) spin[j].premultiply(t); again([side + 'Shoulder', ...arm]); }
  }
  const s = place[side + 'UpperArm'].clone(), long = (a + b) * full, goal = new V(x, y, z ?? 0);
  if (z === undefined) goal.z = s.z + Math.sqrt(Math.max(0.01, long * long - (x - s.x) ** 2 - (y - s.y) ** 2));
  const now = place[side + 'Hand'].clone(), hand = now.clone().sub(s), want = goal.clone().sub(s), near = Math.sqrt(a * a + b * b - 2 * a * b * Math.cos(48 * RAD)), far = Math.max(near, Math.min(want.length(), long)), d = hand.length() + (far - hand.length()) * w;
  // Round the shoulder and out from it, not through the chest.
  const along = hand.clone().normalize().applyQuaternion(new Q().slerp(new Q().setFromUnitVectors(hand.clone().normalize(), want.clone().normalize()), w));
  const elbow = place[side + 'LowerArm'].clone().sub(s), out = elbow.addScaledVector(along, -elbow.dot(along)), low = new V(side === 'left' ? 0.35 : -0.35, -1, 0);
  low.addScaledVector(along, -low.dot(along)).normalize();
  if (out.length() < 0.03) out.copy(low); else out.normalize().lerp(low, 0.5 * w);
  out.normalize();
  const bend = Math.acos(Math.max(-1, Math.min(1, (a * a + d * d - b * b) / (2 * a * d)))), upper = along.clone().multiplyScalar(Math.cos(bend)).addScaledVector(out, Math.sin(bend));
  const joint = s.clone().addScaledVector(upper, a), lower = s.clone().addScaledVector(along, d).sub(joint).normalize(), rest = new V(side === 'left' ? 1 : -1, 0, 0);
  const aim = (j, dir) => new Q().setFromUnitVectors(rest.clone().applyQuaternion(spin[j]), dir).multiply(spin[j]);
  const wrist = spin[side + 'LowerArm'].clone().invert().multiply(spin[side + 'Hand']);
  spin[side + 'UpperArm'] = aim(side + 'UpperArm', upper); spin[side + 'LowerArm'] = aim(side + 'LowerArm', lower);
  spin[side + 'Hand'] = spin[side + 'LowerArm'].clone().multiply(z === undefined ? wrist.slerp(new Q(), 0.8 * w) : wrist);
  again(arm);
}
/** How much of it there is at a frame. A blow is fastest when it lands. */
const much = (k, [from, at, until, gone], blow) => { const t = Math.min(1, Math.max(0, (k - from) / (at - from))); return k <= at ? (blow ? t ** 1.8 : sm(t)) : 1 - sm((k - until) / (gone - until)); };

const ABOVE = PARTS.filter((j) => !/Leg$|Foot$|Toes$|^hips$/.test(j));
/** Everything above the hips on its way to or from the guard. */
function guarded(p, w) {
  if (w <= 0) return p;
  const g = sample('x-idle', 0), q = { ...p.q }, a = p.q.hips.clone().invert(), b = g.q.hips.clone().invert();
  // The hips of the guard are turned aside, and the chest with them: what counts is how he stands in the world.
  for (const j of ABOVE) q[j] = p.q.hips.clone().multiply(a.clone().multiply(p.q[j]).slerp(a.clone().multiply(g.q[j]).slerp(b.clone().multiply(g.q[j]), 0.35), w));
  return { q, h: p.h };
}
const UP = { neck: 'upperChest', head: 'neck' };
for (const s of ['left', 'right']) Object.assign(UP, { [s + 'Shoulder']: 'upperChest', [s + 'UpperArm']: s + 'Shoulder', [s + 'LowerArm']: s + 'UpperArm', [s + 'Hand']: s + 'LowerArm' });
/** A shoulder goes only so far, and no part of an arm turns over between two frames: such a jump is a mistake of the reader. */
const MOST = 52 * RAD, SHOULDER = 38 * RAD;
/** Takes back what a hinge is bent too far. `along` is where the bone points at rest. */
function unbend(q, along, most) {
  const d = along.clone().applyQuaternion(q), a = d.angleTo(along) / RAD;
  if (a > most) q.premultiply(new Q().setFromAxisAngle(d.cross(along).normalize(), (a - most) * RAD));
}
function calm(list, loop, hits, slow) {
  const n = list.length, at = Object.fromEntries(Object.keys(UP).map((j) => [j, list.map((p) => p.q[UP[j]].clone().invert().multiply(p.q[j]))]));
  let count = 0;
  for (const s of ['left', 'right']) at[s + 'Shoulder'].forEach((q, k) => {
    if (q.w < 0) q.set(-q.x, -q.y, -q.z, -q.w);
    const a = 2 * Math.acos(Math.min(1, q.w));
    if (a > SHOULDER) {
      // What the shoulder does not do the upper arm does.
      const was = q.clone(); q.copy(new Q().slerp(was, SHOULDER / a));
      const arm = at[s + 'UpperArm'][k]; arm.premultiply(was).premultiply(q.clone().invert());
    }
  });
  for (const [s, m] of [['left', 1], ['right', -1]]) at[s + 'LowerArm'].forEach((q) => unbend(q, new V(m, 0, 0), 132));
  for (const j of Object.keys(UP)) {
    const T = at[j], most = /Hand|neck|head/.test(j) ? Math.min(40, slow ?? 40) * RAD : slow ? slow * RAD : MOST;
    for (let round = 0; round < 60; round++) {
      let calmNow = true;
      for (let i = loop ? 0 : 1; i < n; i++) {
        const h = (i - 1 + n) % n, a = T[h].angleTo(T[i]);
        if (a <= most) continue;
        calmNow = false; count++;
        const over = (a - most) / a, first = hits.includes(h) ? 0.1 : 0.5, last = hits.includes(i) ? 0.1 : 0.5, x = T[h].clone(), y = T[i].clone();
        T[h].slerp(y, over * first); T[i].slerp(x, over * last);
      }
      if (calmNow) break;
    }
  }
  list.forEach((p, k) => {
    const q = { ...p.q };
    for (const j of ['neck', 'head', 'leftShoulder', 'leftUpperArm', 'leftLowerArm', 'leftHand', 'rightShoulder', 'rightUpperArm', 'rightLowerArm', 'rightHand']) q[j] = q[UP[j]].clone().multiply(at[j][k]);
    list[k] = { q, h: p.h };
  });
  return count;
}
const turnOf = (a, b) => new Q().setFromUnitVectors(a.clone().normalize(), b.clone().normalize());
/** The workshop's leg is not quite as straight as the one of the game. */
const LEG = {};
for (const s of ['left', 'right']) for (const [a, b] of [['UpperLeg', 'LowerLeg'], ['LowerLeg', 'Foot']]) LEG[s + a] = turnOf(JOINTS[s + b].clone().sub(JOINTS[s + a]), REST[s + b].clone().sub(REST[s + a]));

/** Every joint in the world for turns and the place of the hips. */
function placed(spin, hips) {
  const place = { hips: hips.clone() };
  for (const j of NAMES) if (PARENT[j]) place[j] = JOINTS[j].clone().sub(JOINTS[PARENT[j]]).applyQuaternion(spin[PARENT[j]] ?? new Q()).add(place[PARENT[j]]);
  return place;
}
function raw(name, plan, k, n) {
  if (plan.loop) {
    const [a, b] = plan.loop, x = a + ((b - a) * (k % n)) / n, w = plan.seam ? sm((x - (b - plan.seam)) / plan.seam) : 0;
    // The end runs into the beginning, seen a little earlier; a take without anything before it holds its first frame.
    const there = sample(plan.id, x);
    return w ? mixed(there, sample(plan.id, Math.max(0, x - (b - a))), w) : there;
  }
  const line = (plan.line ??= pchip(plan.map));
  let p = sample(plan.id, line(k));
  if (plan.carry && k > plan.join[0]) p.h.add(sample(plan.id, plan.join[2]).h.sub(sample(plan.id, plan.join[3]).h).setY(0));
  if (plan.carry && k > plan.join[0] && k < plan.join[1]) {
    const a = sample(plan.id, plan.join[2]), b = sample(plan.id, plan.join[3]);
    return mixed(a, { q: b.q, h: a.h.clone().setY(b.h.y) }, sm((k - plan.join[0]) / (plan.join[1] - plan.join[0])));
  }
  if (plan.join && k > plan.join[0] && k < plan.join[1]) p = mixed(sample(plan.id, plan.join[2]), sample(plan.id, plan.join[3]), sm((k - plan.join[0]) / (plan.join[1] - plan.join[0])));
  if (plan.in && k < plan.in) p = guarded(p, 1 - sm(k / plan.in));
  if (plan.out && k > plan.out[0]) p = guarded(p, plan.out[2] * sm((k - plan.out[0]) / (plan.out[1] - plan.out[0])));
  if (plan.then && k > plan.then[3]) {
    const [id, a, b, from, to] = plan.then, back = sm((k - (n - 24)) / 24);
    // A long breath at ease, there and back, and into the greeting again.
    const u = (k - from) / (n - from), rest = sample(id, a + (b - a) * (0.5 - 0.5 * Math.cos(u * 2 * Math.PI)));
    const last = p.h.clone();
    p = mixed(p, { q: rest.q, h: rest.h.clone().sub(sample(id, a).h).add(last).setY(rest.h.y) }, sm((k - from) / (to - from)));
    if (back) p = mixed(p, sample(plan.id, plan.map[0][1]), back);
  }
  return p;
}
/** What one foot does, as the game's figure takes it: place of the ball, lift, turn and pitch. */
function footOf(spin, place, side) {
  const q = spin[side + 'Foot'], ankle = place[side + 'Foot'], ahead = new V(0, 0, 1).applyQuaternion(q);
  const flat = Math.hypot(ahead.x, ahead.z), yaw = Math.atan2(ahead.x, ahead.z) / RAD, pitch = Math.atan2(-ahead.y, flat) / RAD;
  const up = JOINTS.leftFoot.y, spots = [SOLE.heel, SOLE.ball, SOLE.tip].map((z) => new V(0, -up, z).applyQuaternion(q).add(ankle));
  const knee = place[side + 'LowerLeg'], hip = place[side + 'UpperLeg'], along = ankle.clone().sub(hip).normalize(), out = knee.clone().sub(hip);
  out.addScaledVector(along, -out.dot(along));
  return { ball: spots[1], low: Math.min(...spots.map((p) => p.y)), yaw, pitch, out: out.length() > 0.02 ? out.normalize() : null };
}
/** How thick he is around each joint, in metres. */
const THICK = { hips: 0.12, spine: 0.13, upperChest: 0.13, head: 0.1, leftFoot: 0.07, rightFoot: 0.07, leftHand: 0.04, rightHand: 0.04, leftLowerArm: 0.05, rightLowerArm: 0.05, leftLowerLeg: 0.06, rightLowerLeg: 0.06 };
const smooth = (list, sigma, loop) => {
  const r = Math.ceil(sigma * 3), n = list.length, w = Array.from({ length: 2 * r + 1 }, (_, i) => Math.exp(-0.5 * ((i - r) / sigma) ** 2)), all = w.reduce((a, b) => a + b);
  return list.map((_, i) => w.reduce((sum, k, d) => sum + k * list[loop ? (((i + d - r) % n) + n) % n : Math.min(n - 1, Math.max(0, i + d - r))], 0) / all);
};
const unwound = (list) => list.reduce((out, v) => (out.push(out.length ? v + 360 * Math.round((out.at(-1) - v) / 360) : v), out), []);

let ground;
/** All clips of a Brawler. The keyed ones say how long each is and what the fingers do. */
export function filmedClips(report = {}) {
  const keyed = { ...fistClips(), ...vophuBearing() }, out = {};
  for (const [name, plan] of Object.entries(PLAN)) out[name] = { ...clip(name, plan, keyed[name], (report[name] = {})), stands: !FLIES.test(name) };
  for (const [name, way] of [['turn_l', 1], ['turn_r', -1]]) out[name] = { ...round(way, keyed[name]), stands: true };
  return Object.fromEntries(Object.keys(keyed).map((name) => [name, out[name]]));
}
/** Clips in which both feet may be off the ground. */
const FLIES = /^(run|sprint|fall|get_up|death|dash|prowl)$/;
/** Sets a foot down. The shin is a little bent, so the leg misses its ankle by up to three centimetres: he aims so much the other way. */
function tread(figure, side, stance) {
  const key = side === 'left' ? 'foot_L' : 'foot_R', want = stance[key], aim = [...want];
  for (let round = 0; round < 3; round++) {
    figure.leg(side, { ...stance, [key]: aim });
    const miss = figure.misses[side];
    if (figure.legs[side] > 0.99 || miss.length() > 0.08) break;
    aim[0] = want[0] + miss.x; aim[1] = want[1] - miss.z; aim[2] = want[2] + miss.y;
  }
}
/** Round on the spot is not in the videos. His feet step as in the clip of today, from where they stand now, and he carries his guard along. */
function round(way, was) {
  const { spin, hips, held } = clip.stand, figure = new Figure(), n = TURN.frames;
  const feet = turning(way, { foot_L: held.left.foot_L, foot_R: held.right.foot_R, knee_L: held.left.knee_L, knee_R: held.right.knee_R, hips: [hips.x, -hips.z, 0] }, { dip: 0.05, trails: 0.25, grinds: 0.4 });
  const part = (f, a, b) => { const t = Math.min(1, Math.max(0, (f - a) / (b - a))); return t * t * (3 - 2 * t); };
  const behind = (f, a, b) => way * 90 * (part(f, a, b) - part(f, ...TURN.hips));
  const poses = Array.from({ length: n + 1 }, (_, f) => {
    const by = (deg) => new Q().setFromAxisAngle(Y, deg * RAD), chest = behind(f, 1.5, 11), head = behind(f, 0, 9), arms = behind(f, 3, 14);
    const turned = { hips: 0, spine: 0.4 * chest, chest: 0.7 * chest, upperChest: chest, neck: 0.5 * (chest + head), head };
    figure.spin = {}; figure.place = { hips: hips.clone().setY(hips.y - 0.05 * Math.sin(Math.PI * part(f, 0, n)) ** 2) };
    for (const j of NAMES) {
      if (/Leg$|Foot$|Toes$/.test(j)) continue;
      const q = by(turned[j] ?? (/Shoulder/.test(j) ? chest : 0.75 * chest + 0.25 * arms)).multiply(spin[j]);
      if (PARENT[j]) figure.put(j, q); else figure.spin[j] = q;
    }
    for (const [s, key] of [['left', 'L'], ['right', 'R']]) tread(figure, s, { ['foot_' + key]: feet['foot_' + key][f][1], ['knee_' + key]: feet['knee_' + key][f][1], knee_rise: held[s].knee_rise });
    return { spin: Object.fromEntries(NAMES.map((j) => [j, figure.spin[j].clone()])), place: Object.fromEntries(NAMES.map((j) => [j, figure.place[j].clone()])), legs: { ...figure.legs } };
  });
  return { poses, seconds: was.seconds };
}
function clip(name, plan, was, note) {
  const n = was.poses.length - 1, loop = !!plan.loop || name === 'title', count = loop ? n : n + 1;
  let list = Array.from({ length: count }, (_, k) => raw(name, plan, k, n));
  if (plan.mend) mendArms(list, ...plan.mend);
  note.calmed = calm(list, loop, plan.hits ?? [], plan.slow);
  // The joints of the game, and the hips as high as its longer legs carry them.
  let frames = list.map(({ q, h }) => {
    const spin = Object.fromEntries(PARTS.map((j) => [j, LEG[j] ? q[j].clone().multiply(LEG[j]) : q[j].clone()]));
    const hips = h.clone().sub(REST.hips.clone().setX(0).setZ(0)).multiplyScalar(TALL).add(new V(0, JOINTS.hips.y, JOINTS.hips.z));
    return { spin, hips };
  });
  if (plan.lies) for (const { spin } of frames) for (const s of ['left', 'right']) {
    const q = spin[s + 'UpperLeg'].clone().invert().multiply(spin[s + 'LowerLeg']);
    unbend(q, new V(0, -1, 0), 150);
    const foot = spin[s + 'LowerLeg'].clone().invert().multiply(spin[s + 'Foot']), toes = spin[s + 'Foot'].clone().invert().multiply(spin[s + 'Toes']);
    spin[s + 'LowerLeg'] = spin[s + 'UpperLeg'].clone().multiply(q); spin[s + 'Foot'] = spin[s + 'LowerLeg'].clone().multiply(foot); spin[s + 'Toes'] = spin[s + 'Foot'].clone().multiply(toes);
  }
  if (plan.lean) {
    const trunk = (f) => { const d = placed(f.spin, f.hips), v = d.neck.sub(d.hips); return Math.atan2(v.z, v.y) / RAD; };
    for (let round = 0; round < 3; round++) {
      const by = plan.lean - frames.reduce((s, f) => s + trunk(f), 0) / n;
      for (const { spin } of frames) for (const j of ABOVE) spin[j] = new Q().setFromAxisAngle(X, by * RAD * (/neck|head/.test(j) ? 0.3 : 1)).multiply(spin[j]);
    }
  }
  if (plan.clasp) frames.forEach((f, k) => {
    // Fist in palm: what the reader left between the two hands.
    const w = sm((k - plan.clasp[0]) / 8) * sm((plan.clasp[1] - k) / 8), gap = () => { const d = placed(f.spin, f.hips); return d.leftHand.distanceTo(d.rightHand); };
    for (let i = 0; i < 12 * w && gap() > 0.125; i++) for (const [s, m] of [['left', -1], ['right', 1]]) for (const part of ['UpperArm', 'LowerArm', 'Hand']) f.spin[s + part] = new Q().setFromAxisAngle(Y, m * 0.5 * RAD).multiply(f.spin[s + part]);
  });
  if (plan.loop) {
    // It ends where it began.
    const [a, b] = plan.loop, drift = sample(plan.id, b).h.clone().sub(sample(plan.id, a).h).multiplyScalar(TALL).setY(0);
    frames.forEach((f, k) => f.hips.addScaledVector(drift, -k / n));
    const mean = frames.reduce((s, f) => s.add(f.hips), new V()).divideScalar(n);
    if (plan.goes) frames.forEach((f) => ((f.hips.x -= mean.x), (f.hips.z -= mean.z - 0.03)));
  }
  if (plan.lies) {
    // Nothing of him is in the ground or above it.
    const low = frames.map(({ spin, hips }) => { const p = placed(spin, hips); return Math.min(...Object.entries(THICK).map(([j, r]) => p[j].y - r)); });
    const off = smooth(low, 1.5, false);
    frames.forEach((f, k) => (f.hips.y -= off[k] * (1 - (plan.from ? 1 - sm(k / plan.from) : 0))));
    note.off = [Math.min(...off), Math.max(...off)].map((v) => +(v * 100).toFixed(1));
  }
  let feet = frames.map((f) => { const place = placed(f.spin, f.hips); return { left: footOf(f.spin, place, 'left'), right: footOf(f.spin, place, 'right') }; });
  // Where he looks straight ahead the reader still has his trunk turned to the right, by some 15 degrees, over feet that go straight.
  if (plan.faces) for (const { spin } of frames) for (const j of PARTS) {
    const share = /Leg$|Foot$|Toes$/.test(j) ? 0 : j === 'head' ? 0.4 : j === 'neck' ? 0.7 : 1;
    if (share) spin[j] = new Q().setFromAxisAngle(Y, plan.faces * share * RAD).multiply(spin[j]);
  }
  // The hips of the reader jump: from 18 degrees to one side to 12 to the other within three frames, and stand still. They drag the leg on the ground along. Eased, they turn as far as they carry him.
  if (plan.eases) {
    const first = frames[0].spin.hips, turns = frames.map(({ spin }) => (spin.hips.dot(first) < 0 ? spin.hips.toArray().map((v) => -v) : spin.hips.toArray()));
    const eased = [0, 1, 2, 3].map((c) => smooth(turns.map((q) => q[c]), plan.eases, loop));
    frames.forEach(({ spin }, k) => (spin.hips = new Q(...eased.map((c) => c[k])).normalize()));
  }
  // Whoever runs carries his head upright and looks where he goes. The reader has it bowed and on his right shoulder in every frame alike, by over twenty degrees: that goes, and how it moves stays.
  if (plan.looks !== undefined) {
    const held = (j) => frames.map(({ spin }) => { const ahead = new V(0, 0, 1).applyQuaternion(spin[j]), side = new V(1, 0, 0).applyQuaternion(spin[j]); return { ahead, down: Math.asin(-ahead.y) / RAD, aside: Math.asin(side.y / Math.hypot(ahead.x, ahead.z)) / RAD }; });
    const mean = (list, key) => list.reduce((sum, f) => sum + f[key], 0) / n, up = mean(held('head'), 'down') - plan.looks;
    for (const [j, share] of [['neck', 0.5], ['head', 1]]) {
      const was = held(j), aside = mean(was, 'aside');
      frames.forEach(({ spin }, k) => {
        const { ahead } = was[k], across = new V(1, 0, 0).applyAxisAngle(Y, Math.atan2(ahead.x, ahead.z));
        spin[j] = new Q().setFromAxisAngle(across, -up * share * RAD).multiply(new Q().setFromAxisAngle(ahead, -aside * RAD)).multiply(spin[j]);
      });
    }
  }
  // Somebody who stands or fights has a sole on the ground in every frame. What the video says about the height is a little off.
  if (!plan.lies) {
    const low = feet.map((f) => Math.min(f.left.low, f.right.low)), sorted = [...low].sort((a, b) => a - b), base = sorted[Math.floor(low.length * 0.15)];
    let off = low.map((y) => (plan.goes && name !== 'walk' && name !== 'prowl' ? base : y));
    off = smooth(off, 2, loop);
    frames.forEach((f, k) => (f.hips.y -= off[k]));
    feet.forEach((f, k) => { for (const s of ['left', 'right']) { f[s].ball.y -= off[k]; f[s].low -= off[k]; } });
    note.off = [Math.min(...off), Math.max(...off)].map((v) => +(v * 100).toFixed(1));
  }
  // Seen from where he stood before it.
  if (!plan.goes) {
    const at = (f) => f.left.ball.clone().add(f.right.ball).multiplyScalar(0.5);
    if (name === 'idle') ground = at(feet[0]).setY(0).sub(new V(-0.0525, 0, 0.065));
    const shift = name === 'idle' ? ground.clone() : name === 'get_up' ? clip.fell.clone() : at(feet[0]).setY(0).sub(new V(-0.0525, 0, 0.065));
    if (name === 'fall') clip.fell = shift.clone();
    frames.forEach((f) => f.hips.sub(shift));
    feet.forEach((f) => { f.left.ball.sub(shift); f.right.ball.sub(shift); });
  }
  const wasAt = (k) => was.poses[Math.min(n, k)].place.hips;
  if (plan.still) {
    let shift = new V();
    frames.forEach((f, k) => {
      if (k <= plan.still) shift = new V(f.hips.x - wasAt(k).x, 0, f.hips.z - wasAt(k).z);
      f.hips.sub(shift); feet[k].left.ball.sub(shift); feet[k].right.ball.sub(shift);
    });
  }
  if (plan.home) {
    const end = frames.at(-1).hips, way = new V(wasAt(n).x - end.x, 0, wasAt(n).z - end.z), much = way.length();
    note.home = +(much * 100).toFixed(0);
    if (much > 0.06) frames.forEach((f, k) => f.hips.addScaledVector(way, sm((k - plan.home) / (n - plan.home)) * (1 - 0.06 / much)));
  }
  if (plan.low) frames.forEach((f) => (f.hips.y -= plan.low));
  for (const [at, much] of plan.push ?? []) frames.forEach((f, k) => (f.hips.z += much * (k < at ? sm(1 - (at - k) / 5) : sm(1 - (k - at - 4) / 9))));
  const blow = FORCE[name];
  if (blow?.turn) force(frames, blow, n);
  const figure = new Figure(), poses = [];
  const held = planted(feet, plan, loop, note);
  for (const [side, ...when] of blow?.lunge ?? []) held.forEach((h, k) => (h[side][side === 'left' ? 'foot_L' : 'foot_R'][1] -= when[4] * much(k, when)));
  if (!plan.lies) {
    const near = (list, k) => Math.max(...[-2, -1, 0, 1, 2].map((d) => list[loop ? (k + d + count) % count : Math.min(count - 1, Math.max(0, k + d))]));
    const reach = (k, side, down, pitch) => {
      const { spin, hips } = frames[k], f = new Figure(), key = side === 'left' ? 'foot_L' : 'foot_R', foot = [...held[k][side][key]];
      if (pitch !== undefined) foot[4] = Math.max(foot[4], pitch);
      f.spin = { hips: spin.hips }; f.place = { hips: hips.clone().setY(hips.y - down) };
      f.leg(side, { ...held[k][side], [key]: foot });
      return f.legs[side];
    };
    // A shin leans only so far over a flat foot, or the ankle gives: whoever goes on over it lifts his heel, at about a third of the pace.
    if (plan.ankle) for (const side of ['left', 'right']) {
      const key = side === 'left' ? 'foot_L' : 'foot_R', bent = (k, pitch) => {
        const f = new Figure();
        f.spin = { hips: frames[k].spin.hips }; f.place = { hips: frames[k].hips };
        f.leg(side, { ...held[k][side], [key]: held[k][side][key].with(4, pitch) });
        return Math.asin(-new V(0, 0, 1).applyQuaternion(f.spin[side + 'Foot']).dot(f.place[side + 'Foot'].clone().sub(f.place[side + 'LowerLeg']).normalize())) / RAD;
      };
      const up = frames.map((_, k) => {
        let e = held[k][side][key][4];
        if (e < 0) return 0;
        while (held[k][side].firm && e < 50 && bent(k, e) > plan.ankle) e += 0.5;
        return e;
      });
      // One that comes down does so on its heel, and one that goes is let go of softly.
      const down = smooth(held.map((h) => (h[side].firm ? 1 : 0)), 1.6, loop);
      smooth(up, 1.6, loop).forEach((e, k) => { const foot = held[k][side][key]; if (foot[4] >= 0) foot[4] += Math.max(0, e - foot[4]) * Math.min(1, 2 * down[k]); });
    }
    // A leg that is all but straight can no longer be aimed (see tread), and its foot jumps aside. Slack keeps it bent by that much more.
    const slack = plan.slack ?? 0;
    // A foot that is left behind gives way at the heel first,
    for (const side of ['left', 'right']) {
      const key = side === 'left' ? 'foot_L' : 'foot_R';
      const up = frames.map(({ hips }, k) => {
        if (held[k][side].firm < 0.5 || -held[k][side][key][1] > hips.z + 0.02) return 0;
        let e = plan.stays ? Math.max(0, held[k][side][key][4]) : 0;
        while (e < 50 && reach(k, side, 0, e) > 0.985 - slack) e += 2.5;
        return e;
      });
      const wide = smooth(plan.stays ? up : up.map((_, k) => near(up, k)), 1.6, loop);
      note.heel = Math.max(note.heel ?? 0, Math.round(Math.max(...wide)));
      wide.forEach((e, k) => e > 1 && (held[k][side][key][4] = Math.max(held[k][side][key][4], e)));
    }
    // and then the hips come down.
    const drop = frames.map((_, k) => {
      let d = 0;
      while (d < 0.16 && ['left', 'right'].some((side) => held[k][side].firm >= 0.5 && reach(k, side, d) > 0.99 - slack)) d += 0.004;
      return d;
    });
    const soft = smooth(drop.map((_, k) => near(drop, k)), 1.6, loop);
    frames.forEach((f, k) => (f.hips.y -= soft[k]));
    note.drop = +(Math.max(...soft) * 100).toFixed(1);
  }
  if (name === 'idle') clip.stand = { spin: null, hips: frames[0].hips.clone(), held: held[0] };
  const near = (k) => Math.max(plan.from ? 1 - sm(k / plan.from) : 0, plan.to ? sm((k - (n - plan.to)) / plan.to) : 0);
  if (plan.from || plan.to) frames.forEach((f, k) => {
    // Out of the stance and back into it, and the feet with him.
    const w = near(k), { spin, hips, held: feetThen } = clip.stand;
    if (w <= 0) return;
    for (const j of PARTS) f.spin[j].slerp(spin[j], w);
    f.hips.lerp(hips, w);
    if (held) for (const [s, key] of [['left', 'L'], ['right', 'R']]) {
      const now = held[k][s], then = feetThen[s];
      // He sets it down there, and does not pull it over the ground.
      const a = now['foot_' + key], b = then['foot_' + key], far = Math.hypot(a[0] - b[0], a[1] - b[1]), go = sm((w - 0.15) / 0.7);
      now['foot_' + key] = a.map((v, i) => v + (b[i] - v) * (i < 2 || i === 3 ? go : w));
      if (far > 0.012) now['foot_' + key][2] += Math.sin(Math.PI * w) * Math.min(0.055, 0.02 + far * 0.3);
      now['knee_' + key] += (((then['knee_' + key] - now['knee_' + key] + 540) % 360) - 180) * w;
      now.knee_rise += (then.knee_rise - now.knee_rise) * w;
    }
  });
  // He steps out into it, one foot after the other.
  for (const [side, [a, b]] of Object.entries(plan.steps ?? {})) held.forEach((h, k) => {
    const key = side === 'left' ? 'foot_L' : 'foot_R', w = 1 - sm((k - a) / (b - a)), then = clip.stand.held[side][key];
    if (w <= 0) return;
    const now = h[side][key], far = Math.hypot(now[0] - then[0], now[1] - then[1]);
    h[side][key] = now.map((v, i) => v + (then[i] - v) * w);
    h[side][key][2] += Math.sin(Math.PI * w) * Math.min(0.055, 0.02 + far * 0.3);
  });
  // On this foot he stays all the while.
  for (const side of plan.hold ?? []) held.forEach((h) => { const { knee_rise, ...rest } = clip.stand.held[side]; const key = side === 'left' ? 'L' : 'R'; Object.assign(h[side], { ['foot_' + key]: [...rest['foot_' + key]] }); });
  if (plan.rests) {
    // As long as he is on his feet they stay where they are, and he comes down a little for it.
    const drop = frames.map(({ spin, hips }, k) => {
      let d = 0;
      for (; d < 0.12; d += 0.004) { const f = new Figure(); f.spin = { hips: spin.hips }; f.place = { hips: hips.clone().setY(hips.y - d) }; if (['left', 'right'].every((side) => (f.leg(side, held[k][side]), f.legs[side] < 0.98))) break; }
      return d * (1 - sm((k - plan.rests[0] + 8) / 8));
    });
    smooth(drop, 1.6, false).forEach((d, k) => (frames[k].hips.y -= d * (1 - near(k))));
  }
  if (!plan.lies && !plan.goes && !plan.stands) for (const key of ['foot_L', 'foot_R']) {
    // Whatever still goes somewhere is not on the ground yet.
    const side = key === 'foot_L' ? 'left' : 'right', goes = held.map((h, k) => { const a = held[Math.max(0, k - 1)][side][key], b = held[Math.min(held.length - 1, k + 1)][side][key]; return Math.hypot(b[0] - a[0], b[1] - a[1]) + (plan.down ? (Math.abs(b[3] - a[3]) + Math.abs(b[4] - a[4])) * RAD * 0.1 : 0); });
    held.forEach((h, k) => (h[side][key][2] = Math.max(h[side][key][2], (plan.down ? 0.05 : 0.03) * sm((goes[k] - 0.003) / (plan.down ? 0.012 : 0.006)))));
  }
  if (plan.lies) for (const [side, key] of [['left', 'foot_L'], ['right', 'foot_R']]) {
    // A foot he falls away from comes along, over the ground and not along it.
    const pulled = frames.map(({ spin, hips }, k) => {
      const now = held[k][side], f = new Figure(), foot = [...now[key]]; let far = 0;
      f.spin = { hips: spin.hips }; f.place = { hips };
      const way = new V(hips.x - foot[0], 0, hips.z + foot[1]).normalize();
      for (; far < 0.5; far += 0.01) { f.leg(side, { ...now, [key]: foot }); if (f.legs[side] < 0.985) break; foot[0] += way.x * 0.01; foot[1] -= way.z * 0.01; }
      return { far, way };
    });
    const soft = smooth(pulled.map((p) => p.far), 1.5, false);
    pulled.forEach(({ way }, k) => { const foot = held[k][side][key]; foot[0] += way.x * soft[k]; foot[1] -= way.z * soft[k]; const goes = Math.abs((soft[k + 1] ?? soft[k]) - (soft[k - 1] ?? soft[k])); foot[2] += Math.min(0.03, goes * 3); if (plan.rests) foot[2] += 0.032 * sm((k - plan.rests[0]) / (plan.rests[1] - plan.rests[0])); });
  }
  const sunk = plan.ik ? Object.fromEntries(['left', 'right'].map((side) => [side, smooth(smooth(frames.map((f) => (footOf(f.spin, placed(f.spin, f.hips), side).low < 0.004 ? 1 : 0)), 1, false).map((v) => Math.min(1, v * 2)), 0.8, false)])) : null;
  // He gets up from exactly where he lies.
  if (sunk && name !== 'death') for (const list of Object.values(sunk)) list.forEach((v, k) => (list[k] = v * (name === 'fall' ? 1 - sm((k - 22) / 6) : sm((k - 2) / 6))));
  for (let k = 0; k < count; k++) {
    const { spin, hips } = frames[k];
    figure.spin = {}; figure.place = { hips };
    for (const j of NAMES) {
      if (!PARENT[j]) figure.spin[j] = spin[j];
      else if (/Leg$|Foot$|Toes$/.test(j)) continue;
      else figure.put(j, spin[j] ?? new Q());
    }
    if (!plan.lies) {
      const f = new V(0, 0, 1).applyQuaternion(figure.spin.head), down = Math.asin(Math.max(-1, Math.min(1, -f.y))) / RAD, most = plan.strikes || name === 'stagger' ? 42 : name === 'title' ? 24 : 16;
      if (down > most) {
        const side = new V(1, 0, 0).applyAxisAngle(Y, Math.atan2(f.x, f.z)), back = (down - most) * 0.85;
        figure.put('neck', new Q().setFromAxisAngle(side, -back * 0.45 * RAD).multiply(figure.spin.neck));
        figure.put('head', new Q().setFromAxisAngle(side, -back * RAD).multiply(figure.spin.head));
      }
    }
    if (plan.strikes) floor(figure, k, plan.strikes);
    for (const [side, a, b, c, d, ...goal] of blow?.fists ?? []) { const w = much(k, [a, b, c, d], goal[2] === undefined); if (w > 0.001) strike(figure, side, w, goal, blow.palms && goal[2] === undefined ? 0.965 : 0.992); }
    for (const [side, a, b, c, d, x, y, z] of blow?.spread ?? []) {
      const w = much(k, [a, b, c, d]), long = JOINTS.leftHand.distanceTo(JOINTS.leftUpperArm);
      if (w <= 0.001) continue;
      const goal = new V(side === 'left' ? x : -x, y, z).multiplyScalar(long).applyQuaternion(figure.spin.upperChest).add(figure.place[side + 'UpperArm']);
      strike(figure, side, w, goal.toArray(), 0.97);
    }
    hands(figure, was.poses[k], name);
    const free = plan.ik ? plan.ik(k) : 1;
    for (const side of ['left', 'right']) {
      // Nor does a leg that nobody holds go into the ground.
      const own = Math.max(free, sunk ? sunk[side][k] : 0);
      tread(figure, side, held[k][side]);
      if (own < 1) for (const part of ['UpperLeg', 'LowerLeg', 'Foot', 'Toes']) figure.put(side + part, spin[side + part].clone().slerp(figure.spin[side + part], own));
    }
    poses.push({ spin: Object.fromEntries(NAMES.map((j) => [j, figure.spin[j].clone()])), place: Object.fromEntries(NAMES.map((j) => [j, figure.place[j].clone()])), legs: { ...figure.legs } });
  }
  if (name === 'idle') clip.stand.spin = poses[0].spin;
  if (loop) poses.push(poses[0]);
  return { poses, seconds: was.seconds, loop };
}

/** The right fist goes down to the ground, with the shoulder behind it. */
function floor(figure, k, [from, at, until, gone]) {
  const w = k < at ? sm((k - from) / (at - from)) : 1 - sm((k - until) / (gone - until));
  if (w <= 0) return;
  const down = 0.085, { spin, place } = figure, chain = ['spine', 'chest', 'upperChest'];
  const again = () => { for (const j of NAMES) if (PARENT[j] && !/Leg$|Foot$|Toes$/.test(j)) figure.put(j, spin[j]); };
  // He leans on it until the arm is long enough, bending in the back.
  const a = JOINTS.rightLowerArm.distanceTo(JOINTS.rightUpperArm), b = JOINTS.rightHand.distanceTo(JOINTS.rightLowerArm);
  const goal = place.rightHand.clone(); goal.y += (down - goal.y) * w;
  const heads = { neck: spin.neck.clone(), head: spin.head.clone() }, axis = new V(1, 0, 0).applyAxisAngle(Y, Math.atan2(goal.x - place.hips.x, goal.z - place.hips.z));
  for (let i = 0; i < 40 && goal.distanceTo(place.rightUpperArm) > (a + b) * 0.97; i++) {
    const t = new Q().setFromAxisAngle(axis, 1 * RAD);
    chain.forEach((c, n) => { const part = new Q().slerp(t, (n + 1) / 3); spin[c].premultiply(part); });
    for (const j of NAMES) if (/^(left|right)(Shoulder|UpperArm|LowerArm|Hand|Thumb|Index|Middle|Ring|Little)/.test(j)) spin[j].premultiply(t);
    Object.assign(spin, { neck: heads.neck.clone(), head: heads.head.clone() });
    again();
  }
  const s = place.rightUpperArm, gap = goal.clone().sub(s), d = Math.min(gap.length(), (a + b) * 0.995), along = gap.normalize();
  const elbow = place.rightLowerArm.clone().sub(s), out = elbow.addScaledVector(along, -elbow.dot(along));
  if (out.length() < 0.02) out.set(-1, 0, -0.4).addScaledVector(along, -out.dot(along));
  out.normalize();
  const bend = Math.acos(Math.min(1, (a * a + d * d - b * b) / (2 * a * d))), upper = along.clone().multiplyScalar(Math.cos(bend)).addScaledVector(out, Math.sin(bend));
  const joint = s.clone().addScaledVector(upper, a), lower = s.clone().addScaledVector(along, d).sub(joint).normalize(), rest = new V(-1, 0, 0);
  const aim = (j, dir) => new Q().setFromUnitVectors(rest.clone().applyQuaternion(spin[j]), dir).multiply(spin[j]);
  spin.rightUpperArm = aim('rightUpperArm', upper); spin.rightLowerArm = aim('rightLowerArm', lower);
  spin.rightHand = new Q().copy(spin.rightHand).slerp(spin.rightLowerArm, w);
  again();
}

/** Fingers as in the old clip. Where that opens the hand, the palm also faces where it did. */
const LIMIT = 62 * RAD;
function hands(figure, was, name) {
  for (const side of ['left', 'right']) {
    const hand = side + 'Hand', fore = side + 'LowerArm', open = 1 - sm((was.stance.curl - 0.15) / 0.5);
    if (open > 0.01 && !/^(fall|get_up|death|dash)$/.test(name)) {
      const wish = figure.spin[hand].clone().slerp(was.spin[hand], open), rel = figure.spin[fore].clone().invert().multiply(wish);
      // Its turn about the arm goes half into the arm, and it bends no further than a wrist can.
      let twist = 2 * Math.atan2(rel.x, rel.w);
      twist = ((((twist + Math.PI) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)) - Math.PI;
      figure.spin[fore].multiply(new Q().setFromAxisAngle(X, twist * 0.5 * open));
      const bend = figure.spin[fore].clone().invert().multiply(wish), angle = 2 * Math.acos(Math.min(1, Math.abs(bend.w)));
      figure.spin[hand] = figure.spin[fore].clone().multiply(angle > LIMIT ? new Q().slerp(bend.w < 0 ? new Q(-bend.x, -bend.y, -bend.z, -bend.w) : bend, LIMIT / angle) : bend);
      figure.put(hand, figure.spin[hand]);
    }
    for (const j of NAMES) if (j.startsWith(side) && /Thumb|Index|Middle|Ring|Little/.test(j)) figure.put(j, figure.spin[PARENT[j]].clone().multiply(was.spin[PARENT[j]].clone().invert().multiply(was.spin[j])));
  }
}

/**
 * A knee looks over its toes. The straighter a leg, the less a video says where its knee points: there the reader had it turned
 * out by 50 degrees more than the foot under it, where a bent one is seen 10 to 25 off. `most` is as far as it goes, softly.
 */
const over = (knee, toes, most) => { if (!most) return knee; const off = ((((knee - toes + 180) % 360) + 360) % 360) - 180; return toes + most * Math.tanh(off / most); };
/** How high a pitched foot has to be for the tips of its toes to be at `high`, in metres: in the air they hang down with it (Figure.leg, where they bend by 40 degrees). */
const above = (high, pitch) => {
  const flat = Math.max(0, pitch - 40), dips = (lift) => (SOLE.tip - SOLE.ball) * Math.max(0, Math.sin((flat + (pitch * 0.8 - flat) * sm((lift - 0.01) / 0.06)) * RAD) - Math.sin(flat * RAD));
  return !high || pitch <= 0 ? high : high + dips(high + dips(high));
};
/** Feet as the figure of the game takes them. One that stands does not slide, turn over or hover. */
function planted(feet, plan, loop, note) {
  const n = feet.length, out = Array.from({ length: n }, () => ({})), wrap = (i) => (loop ? ((i % n) + n) % n : Math.min(n - 1, Math.max(0, i)));
  const speeds = [];
  for (const side of ['left', 'right']) {
    const f = feet.map((x) => x[side]), lows = f.map((p) => p.low).sort((a, b) => a - b), base = lows[Math.floor(lows.length * 0.12)];
    if (base < 0.1 && !plan.lies) f.forEach((p) => (p.low -= base));
  }
  const per = {};
  for (const side of ['left', 'right']) {
    const f = feet.map((x) => x[side]), get = (fn, s) => smooth(f.map(fn), s, loop);
    const x = get((p) => p.ball.x, 0.8), z = get((p) => p.ball.z, 0.8), low = get((p) => Math.max(0, p.low), 0.8), yaw = smooth(unwound(f.map((p) => p.yaw)), 1.2, false), pitch = get((p) => p.pitch, 1);
    const vx = x.map((_, i) => ((x[wrap(i + 1)] - x[wrap(i - 1)]) * FPS) / 2), vz = z.map((_, i) => ((z[wrap(i + 1)] - z[wrap(i - 1)]) * FPS) / 2);
    let down = low.map((h, i) => (plan.stands ? true : plan.goes ? h < 0.022 && vz[i] < -0.15 : h < 0.03 && Math.hypot(vx[i], vz[i]) < 1.1));
    if (plan.down?.[side]) down = down.map((_, i) => i >= plan.down[side][0] && i <= plan.down[side][1]);
    // A gap of a frame or two is none, and neither is a touch while the foot swings by.
    const bridge = (want, most) => {
      const from = loop ? down.indexOf(!want) : 0;
      if (from < 0) return;
      for (let k = 0, run = []; k <= n; k++) {
        const i = wrap(from + k);
        if (k < n && down[i] === want) run.push(i);
        else { if (run.length && run.length <= most && (loop || (run[0] > 0 && run.at(-1) < n - 1))) run.forEach((j) => (down[j] = !want)); run = []; }
      }
    };
    bridge(false, 3); bridge(true, plan.goes ? 5 : 2);
    if (plan.goes) down.forEach((d, i) => d && speeds.push(-vz[i]));
    // A foot that pushes off is on the ground for as long as it goes back with it, though the video has it a little above. The pace is told without it.
    if (plan.stays) for (let k = 0; k < 2 * n; k++) { const i = wrap(k); if (!down[i] && down[wrap(k - 1)] && low[i] < plan.stays && vz[i] < -0.15) down[i] = true; }
    // And one that comes down is there as soon as it goes back about as fast as the ground.
    if (plan.meets) for (let k = 2 * n; k > 0; k--) { const i = wrap(k); if (!down[i] && down[wrap(k + 1)] && low[i] < plan.meets && vz[i] < -1) down[i] = true; }
    // Feet go where he goes. The reader turns the right one out by 30 degrees on the ground and by near 60 behind him, over a left one that goes straight.
    if (plan.toes) yaw.forEach((v, i) => (yaw[i] = over(v, 0, plan.toes)));
    per[side] = { x, z, low, yaw, pitch, down, f };
  }
  // A gait that has to go faster than in the video: longer steps, and less time on the ground for each.
  if (plan.duty) for (const side of ['left', 'right']) {
    const o = per[side], from = o.down.findIndex((d, i) => d && !o.down[wrap(i - 1)]);
    let long = 0;
    while (o.down[wrap(from + long)] && long < n) long++;
    const c = from + (long - 1) / 2, d = long, e = plan.duty * n, mean = o.z.reduce((a, b) => a + b) / n;
    const when = (k) => { let u = (((k - c + n / 2) % n) + n) % n - n / 2; const a = Math.abs(u); return c + Math.sign(u) * (a < e / 2 ? (a * d) / e : d / 2 + ((a - e / 2) * (n - d)) / (n - e)); };
    const seen = (list) => Array.from({ length: n }, (_, k) => { const t = when(k), i = Math.floor(t), w = t - i; return list[wrap(i)] * (1 - w) + list[wrap(i + 1)] * w; });
    const steps = Array.from({ length: n }, (_, k) => o.f[wrap(Math.round(when(k)))]);
    Object.assign(o, { x: seen(o.x), z: seen(o.z).map((z) => mean + (z - mean) * plan.wide), low: seen(o.low), yaw: seen(o.yaw), pitch: seen(o.pitch), f: steps, down: Array.from({ length: n }, (_, k) => { const u = (((k - c + n / 2) % n) + n) % n - n / 2; return Math.abs(u) <= e / 2; }) });
    // Whoever runs straight on sets both feet down alike: in the middle of the time on the ground the one is as far before or behind his hips as the other.
    if (plan.mid !== undefined) { const there = o.z.filter((_, k) => o.down[k]), off = plan.mid - there.reduce((a, b) => a + b, 0) / there.length; o.z = o.z.map((z) => z + off); }
  }
  if (plan.duty) { speeds.length = 0; for (const side of ['left', 'right']) { const { z, down } = per[side]; down.forEach((d, i) => d && down[wrap(i + 1)] && speeds.push((z[i] - z[wrap(i + 1)]) * FPS)); } }
  speeds.sort((a, b) => a - b);
  const pace = speeds.length ? speeds[speeds.length >> 1] : 0;
  note.pace = +pace.toFixed(2);
  for (const side of ['left', 'right']) {
    const { x, z, low, yaw, pitch, down, f } = per[side], key = side === 'left' ? 'L' : 'R';
    // Stretches on the ground, three frames at least.
    const runs = [], start = loop ? down.indexOf(false) : 0;
    let run = null;
    for (let k = 0; k < n; k++) {
      const i = wrap(Math.max(0, start) + k);
      if (down[i]) (run ??= []).push(i);
      if (!down[i] || k === n - 1) { if (run && run.length >= 3) runs.push(run); run = null; }
    }
    const w = Array(n).fill(0), ax = [...x], az = [...z], ay = [...yaw], ap = [...pitch], firm = plan.lies || plan.down || plan.firm;
    for (const r of runs) {
      const inner = r.slice(Math.floor(r.length * 0.2), Math.ceil(r.length * 0.8) || 1), mid = (r.length - 1) / 2;
      const mx = inner.reduce((s, i) => s + x[i], 0) / inner.length, mz = inner.reduce((s, i, k) => s + z[i] + (pace * (r.indexOf(i) - mid)) / FPS, 0) / inner.length;
      const my = inner.reduce((s, i) => s + yaw[i], 0) / inner.length, mp = inner.reduce((s, i) => s + pitch[i], 0) / inner.length;
      const put = (i, k, share) => { if (share <= w[i]) return; w[i] = share; if (firm || plan.stays) ay[i] = my; if (firm) { if (plan.down) ap[i] = Math.min(38, mp); } ax[i] = mx; az[i] = mz - (pace * (k - mid)) / FPS; };
      r.forEach((i, k) => put(i, k, 1));
      const EASE = 5;
      for (let e = 1; e < EASE; e++) {
        const a = r[0] - e, b = r.at(-1) + e;
        if (loop || a >= 0) put(wrap(a), -e, sm(1 - e / EASE));
        if (loop || b < n) put(wrap(b), r.length - 1 + e, sm(1 - e / EASE));
      }
    }
    // The game takes a sole less than two centimetres up for one that stands, and holds it there. So a foot in the air is well above that until it is where it comes down.
    const air = Array(n).fill(0);
    if (plan.clear && runs.length) for (let i = 0; i < n; i++) {
      const far = (way) => { let d = 0; while (d < n && !runs.some((r) => r.includes(wrap(i + way * d)))) d++; return d; };
      air[i] = plan.clear * Math.min(sm(far(-1) / 2), sm(far(1) / 3));
    }
    (note.feet ??= {})[key] = runs.map((r) => `${r[0]}-${r.at(-1)}`).join(' ');
    let last = null;
    // The knee points where it pointed a moment ago, and turns from there.
    const knees = f.map((p) => (last = p.out ?? last ?? new V(0, 0, 1)));
    const soft = ['x', 'y', 'z'].map((c) => smooth(knees.map((v) => v[c]), 1.8, loop));
    for (let i = 0; i < n; i++) {
      const k = w[i], bx = x[i] + (ax[i] - x[i]) * k, bz = z[i] + (az[i] - z[i]) * k;
      // A sole that lies almost flat lies flat. A foot that stays to the end is off the ground before it goes forward.
      const turn = yaw[i] + (ay[i] - yaw[i]) * k, tilt = pitch[i] + (ap[i] - pitch[i]) * k, p = tilt * (1 - k * (1 - sm((Math.abs(tilt) - (firm ? 16 : 6)) / 14)));
      const o = new V(soft[0][i], soft[1][i], soft[2][i]).normalize();
      Object.assign((out[i][side] = out[i][side] ?? {}), {
        [`foot_${key}`]: [bx, -bz, Math.max(above(air[i], p), low[i] * (1 - (plan.stays ? k ** (plan.lifts ?? 3) : k))), turn, p],
        [`knee_${key}`]: over(Math.atan2(o.x, o.z) / RAD, turn, plan.knees), firm: k, knee_rise: Math.asin(Math.max(-1, Math.min(1, o.y))) / RAD,
      });
    }
  }
  return out;
}
export { FPS };
export function placedTake(id, i) {
  const { q, h } = take(id)[i], spin = Object.fromEntries(PARTS.map((j) => [j, LEG[j] ? q[j].clone().multiply(LEG[j]) : q[j].clone()]));
  return placed(spin, h.clone().sub(REST.hips.clone().setX(0).setZ(0)).multiplyScalar(TALL).add(new V(0, JOINTS.hips.y, JOINTS.hips.z)));
}
