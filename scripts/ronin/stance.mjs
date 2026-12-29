/**
 * From a stance to bones. A stance says where things are, not how joints bend:
 * the sword by direction and reach, a foot by where its ball rests. All
 * angles are in degrees. Offsets are [left, back, up] in metres, turns are
 * [lean ahead, lean left, turn left], directions are [heading, rise]: heading 0
 * is straight ahead and grows to his left, a rise beyond 90 comes down behind him.
 */
import { Matrix4, Quaternion, Vector3 } from 'three';
import { curve, soften, softenSamples, smooth } from './curves.mjs';
import { FINGERS, GRIP, HAT, JOINTS, MOUTH, PARENT, PHALANGES, SCABBARD, SCABBARD_EDGE, SIDES, SOLE, SWORD, THUMB } from './skeleton.mjs';

export const FPS = 60;
const RAD = Math.PI / 180;
const X = new Vector3(1, 0, 0);
const Y = new Vector3(0, 1, 0);
const BACK = new Vector3(0, 0, -1);
const DOWN = new Vector3(0, -1, 0);

const at = ([left, back, up]) => new Vector3(left, up, -back);
const about = (axis, degrees) => new Quaternion().setFromAxisAngle(axis, degrees * RAD);
const turn = ([ahead, left, round]) => about(Y, round).multiply(about(BACK, left)).multiply(about(X, ahead));
const heading = (azimuth, rise) => new Vector3(Math.cos(rise * RAD) * Math.sin(azimuth * RAD), Math.sin(rise * RAD), Math.cos(rise * RAD) * Math.cos(azimuth * RAD));
/** The part of v at right angles to a unit axis, made unit length. */
const across = (v, axis) => v.clone().addScaledVector(axis, -v.dot(axis)).normalize();
/** The rotation that takes the unit axes a and b, at right angles, to c and d. */
export const carry = (a, b, c, d) => {
  const to = new Matrix4().makeBasis(c, d, c.clone().cross(d));
  return new Quaternion().setFromRotationMatrix(to.multiply(new Matrix4().makeBasis(a, b, a.clone().cross(b)).transpose()));
};
/** A turn by a vector of degrees. */
const spun = ([x, y, z]) => {
  const v = new Vector3(x, y, z).multiplyScalar(RAD);
  const angle = v.length();
  return angle < 1e-9 ? new Quaternion() : new Quaternion().setFromAxisAngle(v.divideScalar(angle), angle);
};
const beyond = (value, low, high) => Math.max(0, low - value, value - high);
const inside = (q, v) => v.clone().applyQuaternion(q.clone().invert());

/** Hands and sword are placed around this point of the chest. */
const HEART = new Vector3(0, 1.253, -0.03);
const UPPER = JOINTS.leftLowerArm.distanceTo(JOINTS.leftUpperArm);
const FORE = JOINTS.leftHand.distanceTo(JOINTS.leftLowerArm);
const ARM = UPPER + FORE + Math.abs(GRIP.x);
const THIGH = JOINTS.leftLowerLeg.distanceTo(JOINTS.leftUpperLeg);
const SHIN = JOINTS.leftFoot.distanceTo(JOINTS.leftLowerLeg);
/** Share of a turned wrist that the forearm takes, and of a raised arm that the collar bone takes. */
const FOREARM = 0.55;
const COLLAR = 0.24;
/** How far the sleeve stands above the arm in it. */
const SLEEVE = 0.075;
/** Degrees at which the toes stop bending and leave the ground with the heel. */
const TOE_BEND = 40;
/** The grip lies aslant in the fist, from the first finger to the heel of the hand. */
export const SLANT = 26;
const BLADE = heading(0, 0).applyQuaternion(about(Y, -SLANT));
const EDGE = new Vector3(-1, 0, 0).applyQuaternion(about(Y, -SLANT));

/** What a clip does not mention stays like this: a low guard. */
export const GUARD = {
  whirl: 0, // how far all of him, sword and feet included, has turned to his left about the middle
  hips: [0, 0.015, -0.085],
  hips_turn: [4, 0, -16],
  spine: [3, 0, -4],
  chest: [4, 0, -8],
  look: [4, 0, -2],
  shoulder_L: [0, 0, 0],
  shoulder_R: [0, 0, 0],
  sword: [-70, -52, 0.87], // direction from the heart, and how straight the arm is
  blade: [-18, -12],
  hand: [46, -36, 0.76],
  fingers: [8, -10, 10], // where the left hand points; roll 0 has the thumb up, 90 the palm down
  elbow_L: 0, // how far the elbow is lifted aside from where it would hang
  elbow_R: 0,
  on_sheath: 0,
  on_hilt: 0,
  home: 0, // 1 while the blade is in the scabbard: the hand follows from there, and the scabbard follows the blade
  out: 0, // metres of the blade that still look out of it
  cut: 0, // 1 while the edge has to lead the way
  aim: 0, // 1 while the point has to be where the keys want it, whatever the wrist says
  curl: 0.45, // the left fingers: 0 flat, 1 a fist
  seal: 0, // first two fingers straight, the others folded: the sign that commands the blades
  foot_L: [0.13, -0.29, 0, 3, 0], // place of the ball, lift, turn, and pitch (heel up is positive)
  foot_R: [-0.253, 0.101, 0, -43, 0],
  knee_L: 6,
  knee_R: -30,
  knee_rise: 0,
  down: 0, // 1 when he lies on the ground
  hat_rock: [0, 0, 0],
  laid: 0, // 1 when the scabbard has sunk to the ground beside him
  grip: 1, // how firmly the right hand is closed: at 0 it is as loose as the left one
  bareheaded: 0, // 1 for whoever wears no straw: the hands may come up to the face
};
/** Seconds over which the corners of a channel are rounded. Heavy parts turn slowly, a blade does not. */
const ROUND = { hips: 0.014, hips_turn: 0.014, spine: 0.013, chest: 0.012, look: 0.014, foot_L: 0.006, foot_R: 0.006, blade: 0.007, sword: 0.009 };

/** The left hand aimed along a direction. */
function pointing([azimuth, rise, roll]) {
  const ahead = heading(azimuth, rise);
  const down = across(DOWN, ahead);
  const little = down.clone().multiplyScalar(Math.cos(roll * RAD)).addScaledVector(ahead.clone().cross(down), Math.sin(roll * RAD));
  return carry(X, BACK, ahead, little);
}

/** Turns keys into one line per channel. Times are in seconds. */
export function tracksOf(channels, period = 0) {
  const unknown = Object.keys(channels).filter((name) => !(name in GUARD));
  if (unknown.length) throw new Error(`Unknown channels: ${unknown.join(', ')}`);
  const tracks = {};
  for (const [name, value] of Object.entries(GUARD)) {
    let keys = channels[name] ?? [[0, value]];
    if (name === 'fingers') {
      let last = null;
      keys = keys.map(([t, aim]) => {
        const q = pointing(aim).toArray();
        if (last && q.reduce((sum, v, i) => sum + v * last[i], 0) < 0) q.forEach((v, i) => (q[i] = -v));
        last = q;
        return [t, q];
      });
    }
    const line = soften(curve(keys, period), ROUND[name] ?? 0.012);
    tracks[name] = name === 'fingers' ? (t) => new Quaternion(...line(t)).normalize() : Array.isArray(value) ? line : (t) => line(t)[0];
  }
  return (t) => Object.fromEntries(Object.entries(tracks).map(([name, track]) => [name, track(t)]));
}

/** Two bones that reach from one point to another, bending towards a pole. */
function reachWith(a, b, start, end, pole) {
  const gap = end.clone().sub(start);
  const d = Math.min(gap.length(), (a + b) * 0.9995);
  const along = gap.normalize();
  const side = across(pole, along);
  const bend = Math.acos(Math.min(1, Math.max(-1, (a * a + d * d - b * b) / (2 * a * d))));
  const first = along.clone().multiplyScalar(Math.cos(bend)).addScaledVector(side, Math.sin(bend));
  const middle = start.clone().addScaledVector(first, a);
  const second = start.clone().addScaledVector(along, d).sub(middle).normalize();
  return { first, second, middle, hinge: side.cross(along).normalize() };
}

/** Walks downhill from a start until no smaller step helps. */
function descend(cost, start) {
  const best = [...start];
  let low = cost(best);
  for (const step of [16, 8, 4, 2, 1, 0.5]) {
    for (let moving = true; moving; ) {
      moving = false;
      for (let axis = 0; axis < best.length; axis++) {
        for (const way of [step, -step]) {
          best[axis] += way;
          const c = cost(best);
          if (c < low - 1e-6) {
            low = c;
            moving = true;
          } else best[axis] -= way;
        }
      }
    }
  }
  return best;
}

export class Figure {
  constructor() {
    /** Rotation of every joint in the world, and its place. */
    this.spin = {};
    this.place = {};
    this.twist = { left: 0, right: 0 };
    /** How far each leg has to reach, by its length: over 1 the foot does not get where it should. */
    this.legs = { left: 0, right: 0 };
    /** From where each foot is to where it should be. */
    this.misses = {};
  }

  put(name, spin) {
    const parent = PARENT[name];
    this.place[name] = JOINTS[name].clone().sub(JOINTS[parent]).applyQuaternion(this.spin[parent]).add(this.place[parent]);
    this.spin[name] = spin;
    return this.place[name];
  }

  /** Everything from the hips to the head. The shoulders wait for the arms. */
  stand(s) {
    const { spin, place } = this;
    spin.hips = turn(s.hips_turn);
    place.hips = JOINTS.hips.clone().add(at(s.hips));
    this.put('spine', spin.hips.clone().multiply(turn(s.spine)));
    const upper = spin.spine.clone().multiply(turn(s.chest));
    this.put('chest', spin.spine.clone().slerp(upper, 0.5));
    this.put('upperChest', upper);
    const look = turn(s.look);
    this.put('neck', upper.clone().slerp(look, 0.45));
    this.put('head', look);
    for (const [side] of SIDES) this.shrug(side, s, null);
  }

  /** The collar bone goes where the stance shifts the shoulder, and part of the way with the arm. */
  shrug(side, s, arm) {
    const m = side === 'left' ? 1 : -1;
    const chest = this.spin.upperChest;
    const rest = JOINTS[`${side}UpperArm`].clone().sub(JOINTS[`${side}Shoulder`]);
    const wish = rest.clone().add(at(s[m > 0 ? 'shoulder_L' : 'shoulder_R']));
    if (arm) {
      const way = inside(chest, arm);
      wish.addScaledVector(new Vector3(m * Math.max(0.15, Math.abs(way.x)), Math.max(-0.2, way.y), way.z).normalize().sub(new Vector3(m, 0, 0)), COLLAR * rest.length());
    }
    this.put(`${side}Shoulder`, chest.clone().multiply(new Quaternion().setFromUnitVectors(rest.normalize(), wish.normalize())));
    this.put(`${side}UpperArm`, this.spin[`${side}Shoulder`]);
  }

  /** The point in a direction from the heart where the arm is this straight; 1 is locked. */
  reach(side, [azimuth, rise, straight]) {
    const heart = HEART.clone().sub(JOINTS.upperChest).applyQuaternion(this.spin.upperChest).add(this.place.upperChest);
    const ray = heading(azimuth, rise);
    const gap = this.shoulder[side].clone().sub(heart);
    const along = gap.dot(ray);
    return heart.addScaledVector(ray, along + Math.sqrt(Math.max(0, (straight * ARM) ** 2 - gap.lengthSq() + along * along)));
  }

  /** The same the other way round: which direction and how straight an arm put the palm on this point. */
  aimAt(side, point) {
    const heart = HEART.clone().sub(JOINTS.upperChest).applyQuaternion(this.spin.upperChest).add(this.place.upperChest);
    const ray = point.clone().sub(heart);
    return [Math.atan2(ray.x, ray.z) / RAD, Math.asin(ray.y / ray.length()) / RAD, point.distanceTo(this.shoulder[side]) / ARM];
  }

  /** Where the scabbard opens. */
  mouth() {
    return MOUTH.clone().sub(JOINTS.hips).applyQuaternion(this.spin.hips).add(this.place.hips);
  }

  wrist(side, palm, hand) {
    const grip = side === 'right' ? GRIP.clone() : new Vector3(-GRIP.x, GRIP.y, GRIP.z);
    return palm.clone().sub(grip.applyQuaternion(hand));
  }

  /** A fist round the hilt, by where the blade points and its edge looks. */
  fist(side, ahead, edge) {
    if (side === 'right') return carry(BLADE, EDGE, ahead, edge);
    return carry(new Vector3(-BLADE.x, 0, BLADE.z), new Vector3(-EDGE.x, 0, EDGE.z), ahead, edge);
  }

  /** The left hand: held free, round the scabbard, or behind the right one on the hilt; `turns` is how it gives way. */
  freeHand(s, swordPalm, ahead, edge, turns) {
    let hand = s.fingers;
    const palm = this.reach('left', s.hand);
    const mix = (toPalm, toHand, share) => {
      palm.lerp(toPalm, share);
      hand = hand.clone().slerp(toHand, share);
    };
    if (s.on_sheath > 0) {
      const hips = this.spin.hips;
      const line = SCABBARD.clone().applyQuaternion(hips).lerp(ahead, s.home).normalize();
      const held = carry(X, BACK, across(new Vector3(0, -1, 0.35).applyQuaternion(hips), line), line);
      mix(this.mouth().addScaledVector(line, 0.07), held, s.on_sheath);
    }
    if (s.on_hilt > 0) mix(swordPalm.clone().addScaledVector(ahead, SWORD.second), this.fist('left', ahead, edge), s.on_hilt);
    return { palm, hand: turns ? hand.clone().multiply(spun(turns)) : hand };
  }

  /** Bends one arm; `swing` turns the elbow about the line from shoulder to wrist. */
  bend(side, wrist, hand, swing, s) {
    const m = side === 'left' ? 1 : -1;
    const shoulder = this.shoulder[side];
    const along = wrist.clone().sub(shoulder).normalize();
    // The elbow of a hanging arm points back and a little out. It keeps that place on the arm wherever the arm is swung.
    const pole = new Vector3(m * 0.5, 0, -1).applyQuaternion(new Quaternion().setFromUnitVectors(DOWN, inside(this.spin.upperChest, along)));
    pole.applyQuaternion(this.spin.upperChest).applyAxisAngle(along, (swing + s[m > 0 ? 'elbow_L' : 'elbow_R']) * m * RAD);
    const { first, second, middle, hinge } = reachWith(UPPER, FORE, shoulder, wrist, pole);
    const fore = carry(new Vector3(m, 0, 0), new Vector3(0, -m, 0), second, hinge);
    const q = fore.clone().invert().multiply(hand);
    let twist = 2 * Math.atan2(q.x, q.w);
    twist = ((((twist + Math.PI) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)) - Math.PI;
    return { first, second, middle, hinge, fore, twist };
  }

  /** How far a point lies inside the straw of the hat, in metres. */
  underHat(p, s) {
    if (s.bareheaded) return 0;
    const v = inside(this.spin.head, p.clone().sub(this.place.head)).sub(HAT.at).applyAxisAngle(X, -HAT.lean * RAD);
    const r = Math.hypot(v.x, v.z);
    if (r > HAT.radius || v.y < 0) return 0;
    return Math.min(HAT.radius - r, v.y);
  }

  /** How much an arm would rather be elsewhere: bent wrist, wrung forearm, elbow in the ribs, the hat or the ground. */
  strain(side, wrist, hand, swing, s) {
    const m = side === 'left' ? 1 : -1;
    const { second, middle, twist } = this.bend(side, wrist, hand, swing, s);
    const f = inside(hand, second);
    const palmwards = Math.atan2(f.y, m * f.x) / RAD;
    const outwards = Math.atan2(f.z, m * f.x) / RAD;
    const wrung = twist / RAD;
    let cost = beyond(palmwards, -38, 38) ** 2 + 0.06 * palmwards ** 2 + 1.5 * beyond(outwards, -10, 26) ** 2 + 0.06 * outwards ** 2;
    cost += beyond(wrung, -72, 72) ** 2 + 0.012 * wrung ** 2 + 0.03 * swing ** 2;
    for (const p of [middle, middle.clone().lerp(wrist, 0.5), wrist]) {
      const q = inside(this.spin.upperChest, p.clone().sub(this.place.upperChest));
      if (q.y > -0.34 && q.y < 0.14) cost += (100 * Math.max(0, 1 - Math.hypot(q.x / 0.215, (q.z + 0.02) / 0.17))) ** 2;
      cost += (400 * this.underHat(p, s)) ** 2;
    }
    // The sleeve is wide, and stands up from the arm.
    for (const p of [middle, middle.clone().lerp(this.shoulder[side], 0.45)]) cost += (500 * this.underHat(p.clone().addScaledVector(Y, SLEEVE), s)) ** 2;
    return cost + (400 * Math.max(0, 0.075 - middle.y)) ** 2;
  }

  /** Puts up the trunk and works out what the arms have to reach. */
  prepare(s) {
    this.stand(s);
    this.shoulder = { left: this.place.leftUpperArm.clone(), right: this.place.rightUpperArm.clone() };
    this.palm = this.reach('right', s.sword);
    this.ahead = heading(...s.blade);
    return this;
  }

  /** Where the right palm goes for a blade that points this way: with the blade in the scabbard, onto the line through its mouth. */
  palmFor(s, ahead) {
    return s.home > 0 ? this.palm.clone().lerp(this.mouth().addScaledVector(ahead, -SWORD.guard - s.out), s.home) : this.palm;
  }

  /** How little the sword arm likes a way to hold the blade and a swing of the elbow. */
  swordArm(s, { ahead, edge }, swing) {
    const hand = this.fist('right', ahead, edge);
    return this.strain('right', this.wrist('right', this.palmFor(s, ahead), hand), hand, swing, s);
  }

  /** The left arm with its hand turned away from the wish; the palm stays where it is. */
  freeArm(s, { ahead, edge }, [swing, ...turns]) {
    const { palm, hand } = this.freeHand(s, this.palmFor(s, ahead), ahead, edge, turns);
    return this.strain('left', this.wrist('left', palm, hand), hand, swing, s);
  }

  arm(side, wrist, hand, swing, s) {
    const m = side === 'left' ? 1 : -1;
    const { first, hinge } = this.bend(side, wrist, hand, swing, s);
    this.shrug(side, s, first);
    this.shoulder[side].copy(this.place[`${side}UpperArm`]);
    const bent = this.bend(side, wrist, hand, swing, s);
    // The turn of the wrist runs on without a jump, however often it goes round.
    const twist = bent.twist + 2 * Math.PI * Math.round((this.twist[side] - bent.twist) / (2 * Math.PI));
    this.twist[side] = twist;
    this.spin[`${side}UpperArm`] = carry(new Vector3(m, 0, 0), new Vector3(0, -m, 0), bent.first, bent.hinge);
    this.put(`${side}LowerArm`, bent.fore.clone().multiply(new Quaternion().setFromAxisAngle(X, twist * FOREARM)));
    this.put(`${side}Hand`, hand);
    return hinge;
  }

  fingers(side, s) {
    const m = side === 'left' ? 1 : -1;
    const hold = side === 'right' ? s.grip : Math.max(s.on_hilt, s.on_sheath);
    const curl = s.curl;
    FINGERS.forEach((finger, i) => {
      const loose = [0.1 + curl * (0.55 + 0.16 * i), 0.12 + curl * (0.8 + 0.16 * i), 0.08 + curl * (0.5 + 0.1 * i)];
      const sign = i < 2 ? [0.04 + 0.04 * i, 0.06, 0.04] : [1.35, 1.55, 0.9];
      const grip = [1.22, 1.5, 0.9];
      let spin = this.spin[`${side}Hand`];
      PHALANGES.forEach((part, k) => {
        const free = loose[k] + (sign[k] - loose[k]) * s.seal;
        spin = spin.clone().multiply(new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), -m * (free + (grip[k] - free) * hold)));
        this.put(`${side}${finger}${part}`, spin);
      });
    });
    let spin = this.spin[`${side}Hand`];
    THUMB.forEach((part, k) => {
      const loose = [0.1, 0.15 + 0.25 * curl, 0.15 + 0.3 * curl][k];
      const free = loose + ([0.4, 0.55, 0.6][k] - loose) * s.seal;
      spin = spin.clone().multiply(new Quaternion().setFromAxisAngle(Y, m * (free + ([0.35, 0.45, 0.55][k] - free) * hold)));
      this.put(`${side}Thumb${part}`, spin);
    });
  }

  /** The foot rolls over heel, ball and toes; the toes lie flat on the ground until the heel is high. */
  leg(side, s) {
    const m = side === 'left' ? 1 : -1;
    const key = m > 0 ? 'L' : 'R';
    const [x, back, lift, yaw, pitch] = s[`foot_${key}`];
    const round = about(Y, yaw);
    const spin = round.clone().multiply(about(X, pitch));
    // The ball on the ground, the ankle over it, and what the foot turns about.
    const ball = new Vector3(x, lift, -back);
    const ankle = new Vector3(0, JOINTS.leftFoot.y, -SOLE.ball);
    const toes = Math.max(0, pitch - TOE_BEND);
    if (pitch > 0) {
      // Where the toes bend, seen from the ball under it. Toes that lie flat must not slide while the heel rises.
      const joint = new Vector3(0, JOINTS.leftToes.y, 0);
      const tip = new Vector3(0, 0, SOLE.tip - SOLE.ball);
      ball.add(tip.clone().applyQuaternion(round)).add(joint.clone().sub(tip).applyQuaternion(round.clone().multiply(about(X, toes))));
      ankle.sub(joint).applyQuaternion(spin).add(ball);
    } else {
      const heel = new Vector3(0, 0, SOLE.heel - SOLE.ball);
      ankle.sub(heel).applyQuaternion(spin).add(heel.applyQuaternion(round)).add(ball);
    }
    const hip = this.put(`${side}UpperLeg`, this.spin.hips);
    const { first, second, hinge } = reachWith(THIGH, SHIN, hip, ankle, heading(s[`knee_${key}`], s.knee_rise));
    this.legs[side] = ankle.distanceTo(hip) / (THIGH + SHIN);
    this.spin[`${side}UpperLeg`] = carry(DOWN, X, first, hinge);
    this.put(`${side}LowerLeg`, carry(DOWN, X, second, hinge));
    this.put(`${side}Foot`, spin);
    // The shin is not quite straight, so a leg that is turned about itself misses its ankle by up to two centimetres.
    this.misses[side] = ankle.sub(this.place[`${side}Foot`]);
    const air = smooth(lift, 0.01, 0.07);
    this.put(`${side}Toes`, round.clone().multiply(about(X, pitch > 0 ? toes + (pitch * 0.8 - toes) * air : pitch * (0.35 + 0.65 * air))));
  }

  /** Every joint of one stance, with the arms as settle() wants them. */
  solve(s, { hold, swing, free: [freeSwing, ...turns] }) {
    this.prepare(s);
    const { ahead, edge } = hold;
    const hand = this.fist('right', ahead, edge);
    const palm = this.palmFor(s, ahead);
    const free = this.freeHand(s, palm, ahead, edge, turns);
    this.arm('right', this.wrist('right', palm, hand), hand, swing, s);
    this.arm('left', this.wrist('left', free.palm, free.hand), free.hand, freeSwing, s);
    for (const [side] of SIDES) {
      this.fingers(side, s);
      this.leg(side, s);
    }
    const round = about(Y, s.whirl);
    const spin = Object.fromEntries(Object.entries(this.spin).map(([name, q]) => [name, q.clone().premultiply(round)]));
    const place = Object.fromEntries(Object.entries(this.place).map(([name, p]) => [name, p.clone().applyQuaternion(round)]));
    return { spin, place, legs: { ...this.legs }, stance: s, blade: { ahead: ahead.clone().applyQuaternion(round), edge: edge.clone().applyQuaternion(round) } };
  }
}

/** What a change of a hold from one frame to the next costs, by degrees squared. */
const HURRY = 0.05;
/** What it costs to hold the blade, or the left hand, away from the keys. */
const GIVE_BLADE = 0.5;
const GIVE_POINT = 12;
const GIVE_HAND = 0.35;
/** Degrees the edge may lie off its way through the air, and what more costs. */
const OFF_EDGE = 14;
/** Degrees the scabbard rolls in the sash without effort. */
const ROLLS = 30;

/**
 * Lets both arms find the easiest way to do what the stances ask. Each frame alone
 * would jump from one easy hold to another, so all frames settle together.
 * Returns the hold of the blade, how the elbows swing and how the left hand gives, frame by frame.
 */
function settle(stances, rushes, loop) {
  const n = stances.length;
  const figures = stances.map((s) => new Figure().prepare(s));
  // The edge is told by its turn away from a direction that is carried along the blade's path without turning itself.
  const refs = [];
  figures.forEach(({ ahead, palm, shoulder }, i) => refs.push(across(i ? refs[i - 1] : palm.clone().sub(shoulder.right), ahead)));
  const angle = (from, to, axis) => Math.atan2(from.clone().cross(to).dot(axis), from.dot(to)) / RAD;
  const slip = loop ? angle(refs[0], across(refs[n - 1], figures[0].ahead), figures[0].ahead) : 0;
  /** The blade turned about itself, then tilted along its edge's reference and across it. */
  const holdOf = (i, [roll, along, over]) => {
    const wish = figures[i].ahead;
    const tilt = Math.hypot(along, over) * RAD;
    const edge = refs[i].clone().applyAxisAngle(wish, roll * RAD);
    if (tilt < 1e-9) return { ahead: wish, edge };
    const axis = wish.clone().cross(refs[i]).multiplyScalar(along).addScaledVector(refs[i], over).normalize();
    return { ahead: wish.clone().applyAxisAngle(axis, tilt), edge: edge.applyAxisAngle(axis, tilt) };
  };
  const ways = rushes.map((rush, i) => (stances[i].cut > 0 && rush.lengthSq() > 1 ? across(rush, figures[i].ahead) : null));
  /** All frames in turn, there and back, each looking for its best between its neighbours. */
  const relax = (cost, size, rounds, wrap = []) => {
    const list = Array.from({ length: n }, () => Array(size).fill(0));
    for (let round = 0; round <= rounds; round++) {
      for (let k = 0; k < n; k++) {
        const i = round % 2 ? n - 1 - k : k;
        const first = round === 0;
        const before = i > 0 ? i - 1 : loop && !first ? n - 1 : -1;
        const after = first ? -1 : i < n - 1 ? i + 1 : loop ? 0 : -1;
        const near = (value) => {
          let sum = 0;
          value.forEach((v, axis) => {
            const turn = wrap[axis] ?? 0;
            if (before >= 0) sum += (v - list[before][axis] + (before > i ? turn : 0)) ** 2;
            if (after >= 0) sum += (v - list[after][axis] - (after < i ? turn : 0)) ** 2;
          });
          return HURRY * sum;
        };
        list[i] = descend((value) => cost(i, value) + near(value), first && before >= 0 ? list[before] : list[i]);
      }
    }
    return list;
  };
  const right = relax(
    (i, [roll, swing, along, over]) => {
      const s = stances[i];
      const hold = holdOf(i, [roll, along, over]);
      const off = ways[i] ? s.cut * 0.6 * beyond(hold.edge.angleTo(ways[i]) / RAD, 0, OFF_EDGE) ** 2 : 0;
      const askew = s.home > 0 ? s.home * 0.2 * beyond(hold.edge.angleTo(SCABBARD_EDGE.clone().applyQuaternion(figures[i].spin.hips)) / RAD, 0, ROLLS) ** 2 : 0;
      return figures[i].swordArm(s, hold, swing) + off + askew + (GIVE_BLADE + (GIVE_POINT - GIVE_BLADE) * s.aim) * (along ** 2 + over ** 2);
    },
    4,
    5,
    [slip],
  );
  const holds = softenSamples(right, 1.4, loop && Math.abs(slip) < 1).map(([roll, swing, along, over], i) => ({ hold: holdOf(i, [roll, along, over]), swing }));
  const left = relax((i, value) => figures[i].freeArm(stances[i], holds[i].hold, value) + GIVE_HAND * (value[1] ** 2 + value[2] ** 2 + value[3] ** 2), 4, 4);
  return softenSamples(left, 1.8, loop).map((free, i) => ({ ...holds[i], free }));
}

/** Plays stances from `from` to `to` seconds, one frame after the other. */
export function perform(stanceAt, { from = 0, seconds, loop = false }) {
  // The clip takes whole frames; its keys are spread over them.
  const frames = Math.round(seconds * FPS);
  const time = (i) => from + (i / frames) * seconds;
  const stances = Array.from({ length: loop ? frames : frames + 1 }, (_, i) => stanceAt(time(i)));
  // The way of the blade through the air, seen from him.
  const bladeAt = (i, { whirl }) => {
    const { blade, whirl: own } = stanceAt(time(i));
    return heading(blade[0] + own - whirl, blade[1]);
  };
  const rushes = stances.map((s, i) => bladeAt(i + 0.5, s).sub(bladeAt(i - 0.5, s)).multiplyScalar(FPS));
  const eases = settle(stances, rushes, loop);
  const figure = new Figure();
  const show = (i) => figure.solve(stances[i], eases[i]);
  if (loop) stances.forEach((_, i) => show(i));
  const poses = stances.map((_, i) => show(i));
  if (loop) poses.push(show(0));
  return { poses, seconds: frames / FPS, loop, stretch: Math.max(...poses.flatMap(({ legs }) => Object.values(legs))) };
}

/** Clips that are one movement, as keys over all of it in seconds. `stand` is where whoever makes it stands. */
export function joined(clips, stand) {
  const out = {};
  for (const channel of new Set(clips.flatMap(([, keys]) => Object.keys(keys)))) {
    let from = 0;
    out[channel] = [];
    for (const [seconds, keys] of clips) {
      const rest = stand[channel] ?? GUARD[channel];
      for (const [t, value] of keys[channel] ?? [[0, rest], [1, rest]]) {
        const time = from + t * seconds;
        const last = out[channel].at(-1);
        if (!last || time > last[0] + 1e-6) out[channel].push([time, value]);
      }
      from += seconds;
    }
  }
  return out;
}
/** Keys in shares of a clip, as keys in seconds. */
export const timed = (keys, seconds) => Object.fromEntries(Object.entries(keys).map(([channel, list]) => [channel, list.map(([t, v]) => [t * seconds, v])]));
