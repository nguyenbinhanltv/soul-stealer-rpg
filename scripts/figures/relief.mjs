/**
 * Clips are made for a slim body in a plain coat. Whoever wears armour, wide shoulders or a robe needs more room: here the
 * arms of a clip are led round the body that a figure really has, and the brush round its robe, with as little change as
 * will do. Hands keep their turn unless something long is held in them; what is changed comes and goes softly.
 */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Quaternion, Vector3 } from 'three';
import { softenSamples } from '../ronin/curves.mjs';
import { GRIP, HAT, JOINTS, NAMES, SWORD } from '../ronin/skeleton.mjs';
import { carry } from '../ronin/stance.mjs';
import { AHEAD } from '../transu/brushes.mjs';

const RAD = Math.PI / 180;
const UP = new Vector3(0, 1, 0);
const UPPER = JOINTS.leftLowerArm.distanceTo(JOINTS.leftUpperArm);
const FORE = JOINTS.leftHand.distanceTo(JOINTS.leftLowerArm);
/** Where to look for a way out: turns in degrees, and centimetres to the left and ahead. */
const WIDE = [-75, -50, -25, 0, 25, 50, 75];
const ASIDE = [[0, 0], [-12, 0], [-8, 10], [0, 14]];
/** Metres that stay between an arm and the body, and between the brush and the body. */
const AIR = 0.008;
/** What it costs, squared: a centimetre in the body, a centimetre off the way, a degree of the elbow, a degree of the hand, a degree too much at the wrist. */
const COST = { in: 120, off: 1.2, elbow: 0.012, hand: 0.05, held: 0.1, wrist: 0.6 };
/** What a change from one frame to the next costs against the same change of the thing itself. */
const HURRY = 5;
/** The same for the turn of the brush, which swings about anyway. */
const SWINGS = 1.6;

const HANDS = Object.fromEntries(['left', 'right'].map((side) => [side, NAMES.filter((joint) => joint.startsWith(side) && /Hand|Thumb|Index|Middle|Ring|Little/.test(joint))]));

/** The body as something a point can quickly be asked against, for one pose. */
export function standing(shape, { spin, place }, only) {
  const list = Object.entries(shape.room).filter(([joint]) => !only || only(joint)).map(([part, room]) => {
    const joint = room.joint ?? part;
    const q = spin[joint];
    const turned = (axis) => axis.clone().applyQuaternion(q);
    return { part, room, o: place[joint].clone().add(room.off.clone().applyQuaternion(q)), a: turned(room.axis), s: turned(room.side), f: turned(room.front) };
  });
  return (x, y, z, give = 0) => {
    let most = 0;
    for (const { room, o, a, s, f } of list) {
      const [dx, dy, dz] = [x - o.x, y - o.y, z - o.z];
      const t = dx * a.x + dy * a.y + dz * a.z;
      if (t < room.from || t >= room.long) continue;
      const u = dx * s.x + dy * s.y + dz * s.z;
      const v = dx * f.x + dy * f.y + dz * f.z;
      const far = u * u + v * v;
      if (far > room.widest * room.widest) continue;
      const row = room.reach[Math.min(room.reach.length - 1, Math.floor((t - room.from) / room.high))];
      const n = row.length;
      const turn = ((Math.atan2(v, u) / Math.PI + 1) / 2) * n - 0.5;
      const k = Math.floor(turn);
      const r = row[(k + n) % n] * (1 - turn + k) + row[(k + 1) % n] * (turn - k);
      const deep = r - Math.sqrt(far) - (room.soft ? give : 0);
      if (deep > most) most = deep;
    }
    return most;
  };
}

/** One arm of one pose that can be led elsewhere. */
function armOf(shape, pose, side, { held, hat }) {
  const m = side === 'left' ? 1 : -1;
  const { spin, place } = pose;
  const shoulder = place[side + 'UpperArm'];
  const elbow = place[side + 'LowerArm'];
  const wrist = place[side + 'Hand'];
  const hinge = (a, b) => a.clone().sub(shoulder).cross(b.clone().sub(a)).normalize();
  const was = { first: elbow.clone().sub(shoulder).normalize(), second: wrist.clone().sub(elbow).normalize() };
  was.hinge = was.first.angleTo(was.second) < 0.02 ? new Vector3(0, -m, 0).applyQuaternion(spin[side + 'LowerArm']) : hinge(elbow, wrist);
  const grip = GRIP.clone().setX(-m * GRIP.x).applyQuaternion(spin[side + 'Hand']);
  const points = shape.arms[side].map(({ by }) => {
    const at = new Vector3();
    let hand = 0;
    for (const [joint, w, off] of by) {
      at.addScaledVector(off.clone().applyQuaternion(spin[joint]).add(place[joint]), w);
      if (!/LowerArm/.test(joint)) hand += w;
    }
    return { hand: hand > 0.5, at: at.sub(hand > 0.5 ? wrist : elbow) };
  });
  const inside = standing(shape, pose);
  const palm = new Vector3(m, 0, 0).applyQuaternion(spin[side + 'Hand']);
  const bentBy = palm.angleTo(was.second) / RAD;
  const headTurn = spin.head.clone().invert();
  const tilt = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), -HAT.lean * RAD);
  const straw = (p) => {
    const v = p.clone().sub(place.head).applyQuaternion(headTurn).sub(HAT.at).applyQuaternion(tilt);
    const r = Math.hypot(v.x, v.z);
    if (r > HAT.radius || v.y < -0.02) return 0;
    // Only the straw itself is in the way: a cone of this height and no thicker than a hand.
    const over = v.y - HAT.height * (1 - r / HAT.radius);
    return over > 0.03 ? 0 : Math.min(HAT.radius - r + 0.03, v.y + 0.02, 0.09);
  };
  const line = held ? held.map(({ t, r }) => ({ t, r })) : [];
  const way = AHEAD.clone().applyQuaternion(spin[side + 'Hand']);

  const placed = ([dx, dy, dz, swing, rx = 0, ry = 0, rz = 0]) => {
    const angle = Math.hypot(rx, ry, rz) * RAD;
    const round = angle ? new Quaternion().setFromAxisAngle(new Vector3(rx, ry, rz).normalize(), angle) : null;
    // The fist stays where it is while what it holds is turned in it.
    const to = wrist.clone().add(new Vector3(dx, dy, dz).multiplyScalar(0.01));
    if (round) to.add(grip).sub(grip.clone().applyQuaternion(round));
    const gap = to.clone().sub(shoulder);
    const d = Math.min(gap.length(), (UPPER + FORE) * 0.9995);
    const along = gap.normalize();
    // The elbow keeps its place about the line from shoulder to wrist.
    const from = wrist.clone().sub(shoulder).normalize();
    const pole = was.hinge.clone().applyQuaternion(new Quaternion().setFromUnitVectors(from, along)).applyAxisAngle(along, swing * m * RAD);
    pole.addScaledVector(along, -pole.dot(along)).normalize();
    const out = along.clone().cross(pole);
    const bend = Math.acos(Math.min(1, Math.max(-1, (UPPER * UPPER + d * d - FORE * FORE) / (2 * UPPER * d))));
    const first = along.clone().multiplyScalar(Math.cos(bend)).addScaledVector(out, Math.sin(bend));
    // Of the two sides an elbow can be on, the one it was on.
    if (from.clone().multiplyScalar(-from.dot(was.first)).add(was.first).applyQuaternion(new Quaternion().setFromUnitVectors(from, along)).applyAxisAngle(along, swing * m * RAD).dot(out) < 0) first.addScaledVector(out, -2 * Math.sin(bend));
    const middle = shoulder.clone().addScaledVector(first, UPPER);
    const end = shoulder.clone().addScaledVector(along, d);
    const second = end.clone().sub(middle).normalize();
    return { first, second, middle, end, pole, round };
  };
  const p = new Vector3();
  const cost = (value) => {
    const { second, middle, end, round, pole } = placed(value);
    const [dx, dy, dz, swing, rx = 0, ry = 0, rz = 0] = value;
    const fore = carry(was.second, was.hinge, second, across(pole, second));
    let deep = 0;
    let sum = 0;
    for (const { hand, at } of points) {
      p.copy(at);
      if (hand) { if (round) p.applyQuaternion(round); p.add(end); } else p.applyQuaternion(fore).add(middle);
      const most = inside(p.x, p.y, p.z, 0.05) + AIR;
      if (most > AIR) { sum += most * most; if (most > deep) deep = most; }
      if (hat) { const s = straw(p); if (s > 0) { sum += s * s; if (s > deep) deep = s; } }
    }
    let total = COST.in * 1e4 * (deep * deep + (4 * sum) / points.length);
    total += COST.off * (dx * dx + dy * dy + dz * dz) + COST.elbow * swing * swing + (held ? COST.held : COST.hand) * (rx * rx + ry * ry + rz * rz);
    const palmNow = round ? palm.clone().applyQuaternion(round) : palm;
    total += COST.wrist * Math.max(0, palmNow.angleTo(second) / RAD - Math.max(40, bentBy)) ** 2;
    if (held) {
      const to = round ? way.clone().applyQuaternion(round) : way;
      const g = (round ? grip.clone().applyQuaternion(round) : grip).clone().add(end);
      let worst = 0;
      let all = 0;
      for (const { t, r } of line) {
        p.copy(g).addScaledVector(to, t);
        let most = inside(p.x, p.y, p.z);
        if (most > 0) most += r;
        most = Math.max(most, r - p.y);
        if (most > 0) { all += most * most; if (most > worst) worst = most; }
      }
      total += COST.in * 1e4 * (0.5 * worst * worst + all / line.length);
    }
    return total;
  };
  const show = (value) => {
    const { first, second, middle, end, pole, round } = placed(value);
    const upper = carry(was.first, was.hinge, first, across(pole, first));
    const fore = carry(was.second, was.hinge, second, across(pole, second));
    spin[side + 'UpperArm'] = upper.multiply(spin[side + 'UpperArm']);
    spin[side + 'LowerArm'] = fore.multiply(spin[side + 'LowerArm']);
    place[side + 'LowerArm'] = middle;
    const old = wrist.clone();
    for (const joint of HANDS[side]) {
      place[joint] = place[joint].clone().sub(old);
      if (round) { spin[joint] = round.clone().multiply(spin[joint]); place[joint].applyQuaternion(round); }
      place[joint].add(end);
    }
  };
  return { cost, show };
}
const across = (v, axis) => v.clone().addScaledVector(axis, -v.dot(axis)).normalize();

function descend(cost, start, steps) {
  const best = [...start];
  let low = cost(best);
  for (const step of steps) {
    for (let moving = true, round = 0; moving && round < 12; round++) {
      moving = false;
      for (let axis = 0; axis < best.length; axis++) for (const way of [step, -step]) {
        const by = axis === 3 ? 3 * way : way;
        best[axis] += by;
        const c = cost(best);
        if (c < low - 1e-3) { low = c; moving = true; } else best[axis] -= by;
      }
    }
  }
  return best;
}

/** What there is to lead round the body besides the arms: the brush or the blade, and the straw of the hat that the arms have to miss. */
export function heldBy({ figure, rear }) {
  if (figure.calling === 'sword') {
    const blade = [];
    for (let t = 0.16; t <= SWORD.tip; t += 0.05) blade.push({ t, r: 0.012 });
    return { hat: true, held: [{ t: SWORD.pommel, r: 0.02 }, ...blade, { t: SWORD.tip, r: 0.012 }] };
  }
  if (figure.calling !== 'seal') return {};
  const [back, front] = [rear.back, rear.front].map((end) => end.clone().sub(GRIP).length());
  const held = [];
  for (let t = -back; t <= front; t += 0.06) if (Math.abs(t) > 0.12) held.push({ t, r: t > 0 ? 0.06 : 0.025 });
  return { held };
}

/** Leads both arms of a clip round the body. What is rounded off in a quick move is made up for the second time. */
export function relieved(shape, clip, what) {
  // It takes a while and comes out the same every time: what was found once is kept beside the other files that may be thrown away.
  const plain = (pose) => [...Object.values(pose.spin), ...Object.values(pose.place)].flatMap((v) => v.toArray());
  const key = createHash('sha256').update(OWN).update(JSON.stringify([shape.room, shape.arms, what, clip.loop, clip.poses.map((pose) => [plain(pose), pose.stance?.home, pose.stance?.down, pose.stance?.bareheaded])])).digest('hex');
  const file = join(tmpdir(), 'hon-kiem-relief', `${key}.json`);
  if (existsSync(file)) {
    const kept = JSON.parse(readFileSync(file, 'utf8'));
    const again = (into, from, make) => Object.fromEntries(Object.keys(into).map((joint, i) => [joint, new make(...from[i])]));
    const poses = clip.poses.slice(0, kept.length).map((pose, i) => ({ ...pose, spin: again(pose.spin, kept[i][0], Quaternion), place: again(pose.place, kept[i][1], Vector3) }));
    if (clip.loop) poses[poses.length - 1] = poses[0];
    return { ...clip, poses };
  }
  const done = led(shape, led(shape, clip, what), what);
  mkdirSync(join(tmpdir(), 'hon-kiem-relief'), { recursive: true });
  const order = (list, like) => Object.keys(like).map((joint) => list[joint].toArray());
  writeFileSync(file, JSON.stringify(done.poses.map((pose, i) => [order(pose.spin, clip.poses[i].spin), order(pose.place, clip.poses[i].place)])));
  return done;
}
const OWN = readFileSync(fileURLToPath(import.meta.url));

/** `held` is what the right hand holds, as places along it with their thickness; `hat` is there when the arms have to miss it. */
function led(shape, clip, { held, hat } = {}) {
  const { poses, loop } = clip;
  const own = (loop ? poses.slice(0, -1) : poses).map((pose) => ({ ...pose, spin: { ...pose.spin }, place: { ...pose.place } }));
  const n = own.length;
  for (const side of ['right', 'left']) {
    const holds = side === 'right' && held ? held : null;
    const size = holds ? 7 : 4;
    const weights = [COST.off, COST.off, COST.off, COST.elbow].map((w) => w * HURRY).concat(holds ? Array(3).fill(COST.held * SWINGS) : []);
    const arms = own.map((pose) => armOf(shape, pose, side, { held: holds && !(pose.stance?.home > 0.02) ? holds : null, hat: hat && !pose.stance?.bareheaded && !(pose.stance?.down > 0.05) }));
    const zero = Array(size).fill(0);
    const bad = arms.map(({ cost }) => cost(zero) > 1);
    if (!bad.some(Boolean)) continue;
    let list = own.map(() => zero);
    for (let round = 0; round < 5; round++) {
      for (let k = 0; k < n; k++) {
        const i = round % 2 ? n - 1 - k : k;
        const near = [i > 0 ? i - 1 : loop ? n - 1 : -1, i < n - 1 ? i + 1 : loop ? 0 : -1].filter((j) => j >= 0 && (round > 0 || j < i));
        const still = near.every((j) => list[j] === zero);
        if (!bad[i] && still && list[i] === zero) continue;
        const cost = (value) => {
          let sum = arms[i].cost(value);
          for (const j of near) for (let a = 0; a < size; a++) sum += weights[a] * (value[a] - list[j][a]) ** 2;
          return sum;
        };
        // From where a neighbour has already found a way, or from the start.
        const starts = round ? [list[i]] : [zero, ...(still ? [] : [list[near[0]]])];
        // Something long does not find its way out of a body by small steps.
        if (holds && round < 2 && bad[i]) for (const [x, z] of ASIDE) for (const rx of WIDE) for (const ry of WIDE) starts.push([x, 0, z, 0, rx, ry, 0]);
        const from = starts.reduce((a, b) => (cost(b) < cost(a) ? b : a));
        const next = descend(cost, from, (round === 0 && still) || (holds && round < 2 && bad[i]) ? [16, 8, 4, 2, 1, 0.5] : round < 3 ? [4, 2, 1, 0.5] : [1, 0.5, 0.25]);
        list[i] = next.some((v) => Math.abs(v) > 0.05) ? next : zero;
      }
    }
    // A change that was rounded off no longer goes quite as far as it has to: it is asked for a little earlier and longer.
    list = softenSamples(list, 1.1, loop);
    arms.forEach(({ show }, i) => show(list[i]));
  }
  if (loop) own.push(own[0]);
  return { ...clip, poses: own };
}
