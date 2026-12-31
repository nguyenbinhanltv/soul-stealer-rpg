/**
 * What sways on a figure, and what it stays out of, for sway.ts. A leg is an obstacle broader than it is: one lies under
 * each fold on the side where it hangs and goes with the thigh or the shin, so that no leg comes through between two folds,
 * and the cloth falls off behind the knee.
 */
import { Vector3 } from 'three';

/** Metres. A ball of the first is all but a plane, the other two lie along a thigh and a shin. */
const LARGE = 3;
const BROAD = { thigh: 0.34, shin: 0.24, narrow: 0.15 };
/** How thick a leg is under a robe, thigh and shin, and how much air is left to the cloth. */
const LEG = { thigh: 0.088, shin: 0.062, air: 0.008 };
const TRUNK = 0.105;

/** By the first word of a chain. Pull back into the pose, pull of the ground, and share of the speed lost, each per step of a sixtieth of a second. */
const FEEL = {
  hem: { stiffness: 1.5, gravity: 0.18, drag: 0.42, radius: 0.012 },
  // The lower half of a long robe hangs from the knee: it falls straight down however the thigh is turned.
  knee: { stiffness: 0.55, gravity: 0.65, drag: 0.42, radius: 0.012 },
  sleeve: { stiffness: 0.35, gravity: 0.6, drag: 0.42, radius: 0.012 },
  hair: { stiffness: 0.55, gravity: 0.4, drag: 0.36, radius: 0.012 },
  lock: { stiffness: 1.3, gravity: 0.08, drag: 0.45, radius: 0.004 },
  fringe: { stiffness: 1.6, gravity: 0.05, drag: 0.45, radius: 0.004 },
  scarf: { stiffness: 0.7, gravity: 0.3, drag: 0.4, radius: 0.012 },
  sash: { stiffness: 0.7, gravity: 0.3, drag: 0.4, radius: 0.014 },
};
/** A flap or a panel that hangs free over trousers. */
const FLAP = { stiffness: 0.6, gravity: 0.5, drag: 0.42, radius: 0.012 };
/** Plates of armour that only give a little. */
const STIFF = { stiffness: 3, gravity: 0.05, drag: 0.5, radius: 0.012 };

const round = (v) => v.toArray().map((x) => Math.round(x * 1e4) / 1e4);

export function swayOf({ at, bones, name }, chains) {
  const colliders = [];
  const known = new Map();
  const collider = (bone, from, radius, to) => {
    const spec = { bone, at: round(from.clone().sub(at[bone])), ...(to && { to: round(to.clone().sub(at[bone])) }), radius };
    const key = JSON.stringify(spec);
    if (!known.has(key)) known.set(key, colliders.push(spec) - 1);
    return known.get(key);
  };
  const ground = () => collider('root', new Vector3(0, -50, 0), 50);
  /** A plane under all of `points`: it faces along `n` and lies `out` metres from the middle of the limb, or as far as they leave room. */
  const plane = (bone, middle, n, out, points, radius) => {
    const room = Math.min(...points.map((p) => p.clone().sub(middle).dot(n))) - radius - 0.004;
    const height = points.reduce((sum, p) => sum + p.y, 0) / points.length;
    const across = new Vector3(n.z, 0, -n.x);
    const aside = points.reduce((sum, p) => sum + p.clone().sub(middle).dot(across), 0) / points.length;
    const on = middle.clone().setY(height).addScaledVector(across, aside).addScaledVector(n, Math.min(out, room));
    return collider(bone, on.addScaledVector(n, -LARGE), LARGE);
  };
  const leg = (s, part) => at[`${part}_${s}`].clone();
  const BELOW = { thigh: 'shin', shin: 'foot' };
  /** A thigh or a shin under folds that hang on its side `n`. */
  const limb = (part, s, n, points, radius, broad = BROAD[part]) => {
    const [from, to] = [leg(s, part), leg(s, BELOW[part])];
    const r = broad;
    const over = points.filter((p) => p.y > to.y - 0.12);
    const middle = from.clone().add(to).multiplyScalar(0.5);
    const room = Math.min(...over.map((p) => p.clone().sub(middle).dot(n))) - radius - 0.004;
    const back = r - Math.min(LEG[part] + LEG.air, room);
    return collider(`${part}_${s}`, from.addScaledVector(n, -back), r, to.addScaledVector(n, -back));
  };

  const out = [];
  for (const [chain, { bones: list, end }] of Object.entries(chains)) {
    const kind = /^[a-z]+/.exec(chain)[0];
    const joints = list.map((bone) => at[bone]);
    const parent = bones[list[0]].getParentNode().getName();
    // The end went along with its last bone.
    const moved = joints.at(-1).clone().sub(new Vector3(...lastOf(chains[chain])));
    const tip = new Vector3(...end).add(moved);
    const free = kind === 'sash' || (kind === 'hem' && tip.y > 0.35);
    const feel = chain.startsWith('hem_p') ? STIFF : kind === 'hem' && free ? FLAP : FEEL[kind];
    const points = [...joints.slice(1), tip];
    const side = joints[0].x > 0 ? 'L' : 'R';
    const both = Math.abs(points.reduce((sum, p) => sum + p.x, 0) / points.length) < 0.055;
    const clear = [];
    if (kind === 'hem' || kind === 'sash' || (kind === 'scarf' && tip.y < 0.95)) {
      const middle = new Vector3(0, 0, at.hips.z);
      const n = points.at(-1).clone().sub(middle).setY(0);
      if (kind !== 'hem' || Math.abs(n.x) < 0.1) n.setX(0);
      n.normalize();
      if (!chain.startsWith('hem_p')) {
        for (const s of both ? ['L', 'R'] : [side]) {
          clear.push(limb('thigh', s, n, points, feel.radius, free ? BROAD.narrow : undefined));
          if (tip.y < 0.32) clear.push(limb('shin', s, n, points, feel.radius));
        }
        // What hangs before the belly is not blown through it.
        if (Math.abs(n.z) > 0.9) clear.push(plane('hips', new Vector3(0, 0, 0), new Vector3(0, 0, Math.sign(n.z)), free ? 0.06 : 0.1, [joints[0].clone().setY(1)], feel.radius));
      }
      clear.push(ground());
    }
    if (kind === 'knee') {
      const s = parent.at(-1);
      const n = tip.clone().sub(leg(s, 'shin')).setY(0).normalize();
      clear.push(limb('shin', s, n, points, feel.radius), ground());
    }
    if (kind === 'sleeve') {
      clear.push(collider('chest', new Vector3(0, 1.3, -0.02), TRUNK + 0.03, new Vector3(0, 1.08, -0.01)), collider('hips', new Vector3(0, 1.0, 0), TRUNK + 0.03, new Vector3(0, 0.86, 0)), collider(`thigh_${side}`, leg(side, 'thigh'), 0.1, leg(side, 'shin')));
    }
    if (kind === 'hair' || kind === 'scarf') {
      const n = new Vector3(0, 0, kind === 'hair' ? -1 : 1);
      // Hair lies on the back, but where the back ends it falls: once somebody bows, a plane would hold it up in the air.
      if (kind === 'hair') {
        const back = Math.min(0.13, ...points.filter((p) => p.y > 0.95).map((p) => -p.z - feel.radius - 0.004));
        const r = 0.3;
        clear.push(collider('chest', new Vector3(0, 1.36, r - back), r, new Vector3(0, 1.1, r - back)));
        if (tip.y < 1) clear.push(collider('hips', new Vector3(0, 1.0, r - back), r, new Vector3(0, 0.88, r - back)));
        clear.push(ground());
      }
      const high = points.filter((p) => p.y > 1.05);
      const low = points.filter((p) => p.y <= 1.05);
      if (kind === 'scarf' && high.length) clear.push(plane('chest', new Vector3(0, 0, -0.02), n, 0.13, high, feel.radius));
      if (kind === 'scarf' && low.length) clear.push(plane('hips', new Vector3(0, 0, 0), n, 0.13, low, feel.radius));
    }
    if (kind === 'lock') clear.push(collider('head', new Vector3(0, 1.57, -0.005), 0.05), collider('neck', new Vector3(0, 1.44, -0.015), 0.036));
    out.push({ bones: list, tip: round(tip.clone().sub(joints.at(-1))), ...feel, clear });
  }
  bones.root.setExtras({ sway: { chains: out, colliders } });
  return { name, chains: out.length, colliders: colliders.length };
}
const lastOf = ({ last }) => last;
