/**
 * Looks for what is wrong with the clips of a fighter and says where.
 *
 *   node scripts/figures/measure.mjs fist-m [clip,clip] [--all]
 *
 * arms    how deep a hand or forearm goes into the body, cm, and in which frame
 * wrist   how far a hand is bent on its forearm, degrees
 * weapon  how deep the brush or the sword goes into its bearer, and under the ground
 * soles   lowest and highest point of the lower foot, cm
 * jerk    the largest change of speed of a hand from one frame to the next, m/s, against what is usual in the clip
 */
import { pathToFileURL } from 'node:url';
import { Vector3 } from 'three';
import { GRIP, JOINTS, SWORD } from '../ronin/skeleton.mjs';
import { AHEAD } from '../transu/brushes.mjs';
import { clipsOf } from './clips.mjs';
import { grounded } from './ground.mjs';
import { eased } from './eased.mjs';
import { heldBy, relieved } from './relief.mjs';
import { depth, shapeOf, skinned } from './shape.mjs';

const RAD = Math.PI / 180;
const cm = (x) => +(x * 100).toFixed(1);
const p = new Vector3();

export function measure(shape, { poses, loop }) {
  const out = { arms: {}, wrist: { left: { most: 0, frame: 0 }, right: { most: 0, frame: 0 } }, weapon: { most: 0 }, through: 0, under: { most: 0 }, soles: [Infinity, -Infinity], jerk: {} };
  const paths = { left: [], right: [] };
  poses.forEach((pose, frame) => {
    for (const side of ['left', 'right']) {
      const hand = pose.place[side + 'Hand'];
      paths[side].push(hand.clone());
      const fore = hand.clone().sub(pose.place[side + 'LowerArm']).normalize();
      const palm = p.set(side === 'left' ? 1 : -1, 0, 0).applyQuaternion(pose.spin[side + 'Hand']);
      const bend = palm.angleTo(fore) / RAD;
      if (bend > out.wrist[side].most) out.wrist[side] = { most: bend, frame };
      for (const { by } of shape.arms[side]) {
        const { most, where } = depth(shape, pose, skinned(by, pose, p));
        if (most > (out.arms[side]?.most ?? 0)) out.arms[side] = { most, where, frame };
      }
    }
    const grip = GRIP.clone().applyQuaternion(pose.spin.rightHand).add(pose.place.rightHand);
    const way = AHEAD.clone().applyQuaternion(pose.spin.rightHand);
    const { figure } = shape;
    const held = figure.calling === 'seal' ? [-reach(shape.rear.back), reach(shape.rear.front), 0.02] : figure.calling === 'sword' ? [SWORD.pommel, SWORD.tip, 0.012] : null;
    if (held && !(pose.stance?.home > 0.02)) {
      let now = 0;
      for (let t = held[0]; t <= held[1]; t += 0.03) {
        if (Math.abs(t) < 0.12) continue;
        p.copy(grip).addScaledVector(way, t);
        const { most, where } = depth(shape, pose, p, true);
        if (most + held[2] > out.weapon.most && most > 0) out.weapon = { most: most + held[2], where, frame, at: +t.toFixed(2) };
        now = Math.max(now, most);
        if (held[2] - p.y > out.under.most) out.under = { most: held[2] - p.y, frame, at: +t.toFixed(2) };
      }
      if (now > 0.03) out.through++;
    }
    let low = Infinity;
    for (const by of shape.soles) low = Math.min(low, skinned(by, pose, p).y);
    out.soles = [Math.min(out.soles[0], low), Math.max(out.soles[1], low)];
  });
  for (const [side, path] of Object.entries(paths)) {
    const n = loop ? path.length - 1 : path.length;
    const at = (i) => path[loop ? (i + n) % n : Math.min(n - 1, Math.max(0, i))];
    const change = Array.from({ length: n }, (_, i) => at(i + 1).clone().addScaledVector(at(i), -2).add(at(i - 1)).length() * 60);
    const frame = change.indexOf(Math.max(...change));
    out.jerk[side] = { most: change[frame], frame };
  }
  return out;
}
const reach = (end) => end.clone().sub(GRIP).length();

export function line(name, m) {
  const arm = (s) => (m.arms[s] && m.arms[s].most > 0.004 ? `${cm(m.arms[s].most)} ${m.arms[s].where.replace('Upper', '').replace('upper', '')}@${m.arms[s].frame}` : '-');
  const at = (x) => (x.most > 0.002 ? `${cm(x.most)} ${x.where ?? ''}@${x.frame}(${x.at})` : '-');
  return [name.padEnd(13), arm('left').padEnd(19), arm('right').padEnd(19), `${m.wrist.left.most.toFixed(0)}@${m.wrist.left.frame}`.padEnd(8), `${m.wrist.right.most.toFixed(0)}@${m.wrist.right.frame}`.padEnd(8), `${at(m.weapon)}${m.through ? ` x${m.through}` : ''}`.padEnd(30), at(m.under).padEnd(18), `${cm(m.soles[0])}..${cm(m.soles[1])}`.padEnd(12), `${m.jerk.left.most.toFixed(1)}@${m.jerk.left.frame}`.padEnd(8), `${m.jerk.right.most.toFixed(1)}@${m.jerk.right.frame}`].join(' ');
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [name, only, mended] = process.argv.slice(2);
  const shape = await shapeOf(name);
  console.log([name.padEnd(13), 'left arm in'.padEnd(19), 'right arm in'.padEnd(19), 'wristL'.padEnd(8), 'wristR'.padEnd(8), 'weapon in, frames > 3'.padEnd(30), 'under ground'.padEnd(18), 'soles'.padEnd(12), 'jerkL'.padEnd(8), 'jerkR'].join(' '));
  let deep = 0;
  let time = 0;
  // PART=2/3 takes the second of three heaps, so that several can be measured at once.
  const [part, of] = (process.env.PART ?? '1/1').split('/').map(Number);
  for (const [clip, content] of Object.entries(clipsOf(name)).filter((_, i) => i % of === part - 1)) {
    if (only && only !== 'all' && !only.split(',').includes(clip)) continue;
    const from = performance.now();
    const now = mended ? relieved(shape, grounded(shape, eased(content)), heldBy(shape)) : content;
    time += performance.now() - from;
    const m = measure(shape, now);
    if (Object.values(m.arms).some(({ most }) => most > 0.01)) deep++;
    console.log(line(clip, m));
  }
  console.log(`${deep} clips with an arm more than 1 cm inside${mended ? `, mended in ${(time / 1000).toFixed(0)} s` : ''}`);
}
