/** Everything Vạn Cốt can be seen doing, as poses of his bones. All places are those of his model: he stands at its origin and looks along +Z. */
import { MathUtils, Quaternion, Vector3 } from 'three';
import { GIANT } from '../../game/config';
import { aimHand, LEFT, RIGHT, signOf, type Colossus, type Hand, type Pose, type Side } from './colossus';

/** What he is about. */
export interface Aim {
  side: Side;
  /** Where on the ground a hand or his jaws go. */
  readonly at: Vector3;
  /** Heading of the strip on which his palms meet, and that of the arm that sweeps. */
  along: number;
  bearing: number;
  /** Whom he looks at. */
  readonly sight: Vector3;
  /** Runs on, for whatever is never quite still. */
  time: number;
}

const smooth = MathUtils.smoothstep;
const lerp = MathUtils.lerp;
const clamp = MathUtils.clamp;
const SIDES = [LEFT, RIGHT] as const;
const X = new Vector3(1, 0, 0);
const Y = new Vector3(0, 1, 0);
const Z = new Vector3(0, 0, 1);

/** From the wrist to the middle of a hand, and height of the wrist of one that lies flat. */
const MIDDLE = 1.25;
const FLAT = 0.34;
/** Where his hands are when there is nothing for them to do: half under water, between the lanterns. */
const RESTS = { x: 4.9, y: 0.12, z: 3.9 };
/** Seconds in which something raised comes down, and in which his palms meet. */
const FALLS = 0.2;
const SHUTS = 0.27;
/** Height at which a hand hangs over whoever it is meant for, and how steep it is there. */
const OVER = { height: 5.6, back: 1.3, steep: 0.8 };
/** Metres from the middle of the strip at which his palms wait, and the half of what is between them in the end. */
const APART = { waits: 5.9, height: 2.3, meets: 0.3, low: 1.45 };
/** From the point about which it turns to the wrist of the arm that sweeps, and how high it goes. */
const ARM = { out: 8.6, high: 3.2, low: 0.8 };
/** How deep a hand is before it breaks through the ground, seconds before the blow at which it sets out, and after it at which it is up. */
const PIT = { deep: -3.4, early: 0.09, up: 0.07 };
/** How far the skull can be turned on the neck. */
const TURNS = { aside: 1.25, up: -0.7, down: 1.15 };
/** He looks out from under his brow: his face sinks only this share of the way towards whoever stands below, or the camera would see nothing but the top of his skull. */
const LOOKS = 0.2;
/** From the middle of the skull's base to between its teeth, as it looks straight ahead. */
const MOUTH = { y: -0.55, z: 1.3 };

/** 0 until `from`, 1 at `to`, quicker and quicker. */
const falls = (left: number, seconds: number) => (1 - clamp(left / seconds, 0, 1)) ** 2.2;

export class Postures {
  private readonly fingers = new Vector3();
  private readonly palm = new Vector3();
  private readonly spot = new Vector3();
  /** Where the skull goes. */
  private readonly skull = new Vector3();
  private readonly ahead = new Vector3();
  private readonly q = new Quaternion();
  private readonly r = new Quaternion();

  constructor(private readonly body: Colossus) {}

  /** Nothing to do but wait for him to come closer. */
  idle(out: Pose, { sight, time }: Aim): Pose {
    out.lean = 0.17 + 0.025 * Math.sin(time * 1.3);
    out.twist = 0.05 * Math.sin(time * 0.6) + 0.12 * this.bearingTo(sight);
    out.roll = 0.025 * Math.sin(time * 0.47);
    out.rise = 0.07 * Math.sin(time * 1.3);
    for (const side of SIDES) this.restHand(out, side, time);
    this.look(out, sight, 0.45, 0, 0.07 * Math.sin(time * 0.8));
    // Now and then his teeth chatter.
    const cold = smooth(Math.sin(time * 0.83), 0.55, 0.85);
    out.jaw = 0.1 + 0.05 * Math.sin(time * 1.3) + 0.24 * cold * Math.max(0, Math.sin(time * 34));
    return out;
  }

  /** A hand comes down flat. `left`: seconds until it is there; `since`: those that have gone by after that. */
  palmDown(out: Pose, aim: Aim, left: number, since: number): Pose {
    const { at, side, time } = aim;
    const { ahead, body, fingers, palm, spot } = this;
    const sign = signOf(side);
    const down = since > 0 ? 1 : falls(left, FALLS);
    const heading = this.headingTo(at, sign * 1.6);
    ahead.set(Math.sin(heading), 0, Math.cos(heading));
    const steep = OVER.steep * (1 - down);
    fingers.copy(ahead).multiplyScalar(Math.cos(steep)).setY(Math.sin(steep));
    palm.copy(ahead).multiplyScalar(Math.sin(steep)).setY(-Math.cos(steep));
    const bounce = 0.32 * Math.sin(Math.PI * clamp(since / 0.24, 0, 1));
    const hover = 0.16 * Math.sin(time * 9) * (1 - down);
    spot.copy(at).addScaledVector(ahead, -OVER.back * (1 - down)).setY(lerp(OVER.height + hover, FLAT + bounce, down));
    const claws = smooth(since, 0.2, 0.9);
    this.point(out.hands[side], side, spot, 0.12 + 0.3 * claws + 0.05 * Math.sin(time * 11) * claws, 1 - 0.5 * claws);

    const twist = 0.4 * this.bearingTo(at) + sign * lerp(0.42, -0.3, down);
    const needed = body.leanFor(out.hands[side].at, side, twist, 0.12, 1.15);
    out.twist = twist;
    out.lean = down < 1 && since === 0 ? lerp(needed * 0.45, needed, down) : needed + 0.05 * smooth(since, 0.1, 0.8) + 0.02 * Math.sin(time * 3.1);
    out.roll = -sign * 0.12 * (1 - down);
    out.rise = 0.5 * (1 - down) - 0.15 * down;
    this.restHand(out, side === LEFT ? RIGHT : LEFT, time);
    this.look(out, aim.sight, 0.5, since > 0 ? 0.1 : -0.12, sign * 0.1);
    out.jaw = since > 0 ? 0.55 * (1 - smooth(since, 0, 0.5)) + 0.12 : 0.55 * (1 - down) + 0.1;
    return out;
  }

  /** The forearm goes into the pond in front of him, and the hand comes up under the ronin's feet. */
  digUp(out: Pose, aim: Aim, gone: number, left: number, since: number): Pose {
    const { at, side, time } = aim;
    const { ahead, fingers, palm, spot } = this;
    const sign = signOf(side);
    const hand = out.hands[side];
    const heading = this.headingTo(at, 0);
    ahead.set(Math.sin(heading), 0, Math.cos(heading));
    const up = since > 0 || left < PIT.early ? smooth(since > 0 ? since : -left, -PIT.early, PIT.up) : 0;
    const grips = smooth(since, 0.05, 0.17);
    const shivers = 0.05 * Math.sin(time * 27) * grips * (1 - smooth(since, 0.3, 1.2));
    // Claws out first, and then they shut.
    fingers.set(ahead.x * (0.3 * grips - 0.2) + shivers, 1, ahead.z * (0.3 * grips - 0.2));
    palm.copy(ahead);
    aimHand(hand, side, fingers, palm);
    hand.at.copy(at).addScaledVector(ahead, -0.5).setY(lerp(PIT.deep, 0.06, up));
    hand.curl = lerp(0.12, 0.86, grips) + 0.05 * Math.sin(time * 13);
    hand.spread = 1.2 - 0.8 * grips;
    // Until it has gone under it is still on its arm.
    const dives = smooth(gone, 0.05, 0.38);
    spot.set(sign * 3.1, lerp(2.4 * Math.sin(Math.PI * clamp(dives * 1.4, 0, 1)), -1.9, dives), 4.1);
    hand.stump.copy(spot);
    hand.pole.set(sign * 0.9, 0.6, -0.4);
    if (up === 0 && gone < 0.45 && since === 0) {
      hand.at.copy(spot);
      fingers.set(0, -1, 0.25);
      palm.set(0, -0.25, -1);
      aimHand(hand, side, fingers, palm);
      hand.curl = 0.1;
      hand.spread = 0.2;
    }
    out.twist = -sign * 0.34 * dives + 0.15 * this.bearingTo(at);
    out.lean = lerp(0.2, 0.62, dives) + 0.05 * Math.sin(time * 17) * (1 - up) * dives;
    out.roll = sign * 0.16 * dives;
    out.rise = -0.25 * dives;
    this.restHand(out, side === LEFT ? RIGHT : LEFT, time);
    this.look(out, aim.sight, 0.55, 0, -sign * 0.16);
    out.jaw = 0.12 + 0.35 * up * (1 - smooth(since, 0.2, 0.7));
    return out;
  }

  /** His palms come together from both ends of the strip. */
  clap(out: Pose, aim: Aim, left: number, since: number): Pose {
    const { along, at, time } = aim;
    const { body, fingers, palm, spot } = this;
    const shut = since > 0 ? 1 : falls(left, SHUTS);
    const sinks = smooth(since, 0.3, 1.4);
    const gap = since > 0 ? APART.meets + 0.34 * Math.sin(Math.PI * clamp(since / 0.26, 0, 1)) + 0.25 * sinks : lerp(APART.waits + 0.15 * Math.sin(time * 7), APART.meets, shut);
    const acrossX = Math.sin(along);
    const acrossZ = Math.cos(along);
    let lean = 0.14;
    for (const side of SIDES) {
      const sign = signOf(side);
      const hand = out.hands[side];
      // Fingers away from him and up, and he looks at the backs of his hands.
      fingers.set(-acrossZ * 0.86, lerp(0.75, 0.42, shut) - 0.3 * sinks, acrossX * 0.86);
      palm.set(-sign * acrossX, 0, -sign * acrossZ);
      spot.set(at.x + sign * acrossX * gap, lerp(APART.height, APART.low, shut) - 0.35 * sinks, at.z + sign * acrossZ * gap);
      this.point(hand, side, spot, 0.06 + 0.2 * sinks + 0.12 * (1 - shut), 0.55 * (1 - shut));
      lean = Math.max(lean, body.leanFor(hand.at, side, 0.3 * this.bearingTo(at), 0.14, 1.15));
    }
    out.twist = 0.3 * this.bearingTo(at);
    out.lean = since > 0 ? lean + 0.04 * sinks : lerp(lean * 0.6, lean, shut);
    out.roll = 0;
    out.rise = lerp(0.35, -0.1, shut);
    this.look(out, aim.sight, 0.5, since > 0 ? 0.06 : -0.1, 0.05 * Math.sin(time * 2));
    out.jaw = since > 0 ? 0.12 : 0.5 * (1 - shut) + 0.1;
    return out;
  }

  /** The skull rears up, and shoots down with its jaws wide open. */
  gnaw(out: Pose, aim: Aim, left: number, since: number): Pose {
    const { at, time } = aim;
    const { body, skull } = this;
    const down = since > 0 ? 1 : falls(left, FALLS);
    const tired = smooth(since, 0.35, 1);
    const pitch = lerp(0.86, 0.62, tired);
    // So that what is between the teeth is there.
    const [sin, cos] = [Math.sin(pitch), Math.cos(pitch)];
    const bearing = this.bearingTo(at);
    const back = MOUTH.y * sin + MOUTH.z * cos;
    skull.set(at.x - Math.sin(bearing) * back, 0.42 - (MOUTH.y * cos - MOUTH.z * sin), at.z - Math.cos(bearing) * back);
    const lean = body.leanFor(skull, null, bearing * 0.8, 0.3, 1.32);
    out.twist = bearing * 0.8 * down;
    out.lean = lerp(-0.08, lean, down) + 0.015 * Math.sin(time * 5) * tired;
    out.roll = 0;
    out.rise = lerp(0.7, 0, down);
    for (const side of SIDES) this.restHand(out, side, time, 0.5 * down);
    this.look(out, aim.sight, 0.5, -0.35, 0);
    this.gazeOf(this.q, bearing, pitch, 0.08 * Math.sin(time * 31) * (1 - smooth(since, 0, 0.5)) * down);
    out.gaze.slerp(this.q, down);
    out.head.lerp(skull, down);
    // It snaps shut a moment after it has got there, and then he chews.
    out.jaw = since > 0 ? Math.max(1 - since / 0.07, 0.18 + 0.16 * Math.max(0, Math.sin(time * 15)) * (1 - tired)) : smooth(left, 1, 0.45);
    return out;
  }

  /** An arm goes round, low over the ground. `ready`: how much of the windup is over, or 1. `rests`: the hand comes to lie so far from him, once it is over. */
  sweep(out: Pose, aim: Aim, ready: number, going: boolean, rests: number, since: number): Pose {
    const { bearing, side, time } = aim;
    const { body, fingers, palm, spot } = this;
    const sign = signOf(side);
    const low = going ? 1 : smooth(ready, 0.55, 1);
    const drawn = going ? 0 : 0.26 * Math.sin(Math.PI * clamp(ready, 0, 1));
    const heading = bearing + Math.sign(bearing) * drawn;
    const away = rests > 0 ? lerp(ARM.out, rests - MIDDLE, smooth(since, 0, 0.3)) : ARM.out;
    fingers.set(Math.sin(heading), 0.02 + 0.25 * (1 - low), Math.cos(heading));
    // The palm goes first one way, and the back of the hand the other.
    palm.set(-sign * Math.cos(heading), -0.45 - 0.8 * smooth(since, 0, 0.4), sign * Math.sin(heading));
    const lies = lerp(ARM.low, FLAT + 0.1, smooth(since, 0, 0.35));
    spot.set(Math.sin(heading) * away, lerp(ARM.high, lies, low), GIANT.sweep.z - GIANT.home.z + Math.cos(heading) * away);
    const hand = out.hands[side];
    aimHand(hand, side, fingers, palm);
    hand.at.copy(spot);
    hand.stump.copy(spot);
    hand.pole.set(sign * 0.15, 1, -0.2);
    hand.curl = 0.16 + 0.12 * smooth(since, 0.1, 0.8) + 0.03 * Math.sin(time * 12);
    hand.spread = 0.9;
    // He goes with it, from the hips.
    const twist = heading * 0.85;
    out.twist = twist;
    out.lean = Math.max(body.leanFor(spot, side, twist, 0.2, 1.2), 0.72 * low);
    out.roll = 0;
    out.rise = -0.35 * low;
    this.restHand(out, side === LEFT ? RIGHT : LEFT, time);
    this.look(out, aim.sight, 0.75, 0, 0);
    out.jaw = going ? 0.7 : 0.15 + 0.3 * ready;
    return out;
  }

  /** His mouth fills with fire, and he spits it. `ready` grows to 1 in the windup; `shot`: seconds since the last skull has left it, `more` of them to come. */
  spit(out: Pose, aim: Aim, ready: number, shot: number, more: boolean): Pose {
    this.idle(out, aim);
    const { time } = aim;
    const kick = shot < Infinity ? Math.exp(-shot * 9) : 0;
    const drawn = shot < Infinity ? (more ? 0.55 * smooth(shot, 0.08, 0.24) : 0) : smooth(ready, 0, 0.75);
    out.lean = 0.2 - 0.3 * drawn + 0.24 * kick;
    out.rise += 0.3 * drawn;
    this.look(out, aim.sight, 0.45, -0.4 * drawn + 0.22 * kick, 0.05 * Math.sin(time * 21) * drawn);
    this.ahead.set(0, 0, 1).applyQuaternion(out.gaze);
    out.head.addScaledVector(this.ahead, 0.45 * kick - 0.35 * drawn);
    out.jaw = shot < Infinity ? Math.max(kick, more ? 0.55 : 0.1) : 0.15 + 0.6 * smooth(ready, 0.3, 1);
    return out;
  }

  /** He reaches down for the bones in the ground. `left`: seconds until his hands are in it; `since`: those after that; `heave`: 1 as a cage comes up. */
  conjure(out: Pose, aim: Aim, left: number, since: number, heave: number): Pose {
    const { time } = aim;
    const { fingers, palm, spot } = this;
    const down = since > 0 ? 1 : falls(left, FALLS * 1.2);
    for (const side of SIDES) {
      const sign = signOf(side);
      const hand = out.hands[side];
      const shakes = since > 0 ? 0.07 * Math.sin(time * 23 + side * 2) : 0.12 * Math.sin(time * 8 + side);
      spot.set(sign * lerp(5.4, 3.4, down) + shakes, lerp(6.4, -1.5 + 0.5 * heave, down), lerp(3, 4.4, down));
      // Up into the sky, and then into the water with outstretched fingers.
      fingers.set(sign * 0.2 * (1 - down), lerp(1, -1, down), lerp(0.15, 0.45, down));
      palm.set(0, lerp(-0.2, -0.4, down), lerp(1, -0.9, down));
      this.point(hand, side, spot, 0.35 * (1 - down) + 0.1, 0.9);
      hand.pole.set(sign, lerp(-0.1, 0.7, down), -0.3);
    }
    out.twist = 0.04 * Math.sin(time * 5) * down;
    out.lean = lerp(0.2, 0.66 - 0.2 * heave, down) + 0.012 * Math.sin(time * 29) * down;
    out.roll = 0.03 * Math.sin(time * 3.3) * down;
    out.rise = lerp(0.1, 0.45 * heave - 0.35, down);
    this.look(out, aim.sight, 0.6, lerp(-0.32, 0, down), 0.05 * Math.sin(time * 27) * down);
    out.jaw = lerp(0.9, 0.3 + 0.6 * heave, down);
    return out;
  }

  /** Both arms wide open. `t` runs from 0 to 1. He throws his head back, or bends down to whoever stands there and screams in his face, by `down`. */
  roar(out: Pose, aim: Aim, t: number, down = 0): Pose {
    const { time } = aim;
    const { fingers, palm, spot } = this;
    const full = smooth(t, 0, 0.24) * (1 - smooth(t, 0.78, 1));
    this.idle(out, aim);
    for (const side of SIDES) {
      const sign = signOf(side);
      const hand = out.hands[side];
      spot.copy(hand.at).lerp(this.ahead.set(sign * lerp(7, 7.4, down), lerp(6.4, 4.1, down) + 0.12 * Math.sin(time * 31 + side), lerp(2.4, 3.8, down)), full);
      const { curl, spread } = hand;
      fingers.set(sign * lerp(0.5, 0.8, down) * full, full * lerp(1, 0.75, down), 1 - 0.75 * full);
      palm.set(-sign * 0.3 * full, -(1 - full) - 0.25 * down * full, full);
      aimHand(hand, side, fingers, palm);
      hand.at.copy(spot);
      hand.stump.copy(spot);
      hand.pole.set(sign, -0.6 * full + 0.4, -0.5);
      hand.curl = lerp(curl, 0.45, full);
      hand.spread = lerp(spread, 1.1, full);
    }
    out.lean += lerp(-0.36, 0.44, down) * full;
    out.rise += lerp(0.8, -0.1, down) * full;
    this.look(out, aim.sight, 0.45, lerp(-0.62, -0.3, down) * full, 0.09 * Math.sin(time * 29) * full);
    out.jaw = lerp(out.jaw, 1, full);
    return out;
  }

  /** His strength is gone: his chin lies on the rim of the stone, and only his breath goes in and out. `falls`: 0 to 1, how far he is down. */
  bow(out: Pose, aim: Aim, down: number): Pose {
    const { at, time } = aim;
    const { body, skull } = this;
    const breath = Math.sin(time * 2);
    const bearing = this.bearingTo(at);
    const bump = 0.18 * Math.sin(Math.PI * clamp((down - 0.8) / 0.2, 0, 1));
    skull.set(at.x, 1.12 + 0.05 * breath + bump, at.z - 0.55);
    this.idle(out, aim);
    const lean = body.leanFor(skull, null, bearing * 0.6, 0.4, 1.32);
    out.twist = lerp(out.twist, bearing * 0.6, down);
    out.lean = lerp(out.lean, lean, down) + 0.012 * breath;
    out.roll = 0.05 * down;
    out.rise = -0.3 * down + 0.05 * breath;
    for (const side of SIDES) this.restHand(out, side, time, down);
    this.look(out, aim.sight, 0.5, 0, 0);
    this.gazeOf(this.q, clamp(this.headingFrom(skull, aim.sight), -0.7, 0.7), 0.04, 0.16 * down);
    out.gaze.slerp(this.q, down);
    out.head.lerp(skull, down);
    out.jaw = lerp(0.6, 0.16 + 0.07 * breath, smooth(down, 0.5, 1));
    return out;
  }

  /** After the trunk of a pose has been changed: takes the head along, and has it hang by `share`. */
  settle(out: Pose, { sight }: Aim, share: number): Pose {
    const { jaw } = out;
    this.look(out, sight, 0.45 * (1 - share), 1.1 * share, 0);
    out.jaw = jaw;
    return out;
  }

  /** What has hit him goes through all of him, wherever his hands are. `t` runs from 0 to 1. */
  reel(out: Pose, { time }: Aim, side: Side, t: number): Pose {
    const sign = signOf(side);
    const hard = smooth(t, 0, 0.08) * (1 - smooth(t, 0.3, 1));
    out.roll += sign * 0.2 * hard;
    out.lean -= 0.12 * hard;
    this.carry(out, 0.35);
    this.gazeOf(this.q, sign * 0.5 * hard, -0.5 * hard, sign * 0.7 * hard + 0.1 * Math.sin(time * 19) * (1 - t));
    out.gaze.multiply(this.q);
    out.jaw = 0.25 + 0.6 * hard;
    return out;
  }

  // --- What they are made of ------------------------------------------------------------

  /** A hand that waits, or lies there slack. */
  private restHand(out: Pose, side: Side, time: number, slack = 0): void {
    const sign = signOf(side);
    const { fingers, palm, spot } = this;
    const breath = Math.sin(time * 1.3 + side * 0.7);
    fingers.set(sign * (0.22 + 0.25 * slack), -0.12, 1);
    palm.set(sign * 0.12, -1, -0.1);
    spot.set(sign * (RESTS.x - 0.5 * slack), RESTS.y + 0.05 * breath, RESTS.z + 0.9 * slack).addScaledVector(fingers, MIDDLE);
    this.point(out.hands[side], side, spot, 0.42 + 0.06 * breath - 0.15 * slack, 0.35);
  }

  /** The middle of a hand goes to a place, with its fingers and its palm the way they have been set. */
  private point(hand: Hand, side: Side, middle: Vector3, curl: number, spread: number): void {
    const { fingers, palm } = this;
    aimHand(hand, side, fingers, palm);
    hand.at.copy(middle).addScaledVector(fingers.normalize(), -MIDDLE);
    hand.stump.copy(hand.at);
    hand.pole.set(signOf(side) * 0.85, 0.75, -0.3);
    hand.curl = curl;
    hand.spread = spread;
  }

  /** The skull rides on the neck and looks at somebody, tipped back by `lifts` when that is below 0. */
  private look(out: Pose, sight: Vector3, upright: number, lifts: number, tilt: number): void {
    this.carry(out, upright);
    const { head } = out;
    const yaw = clamp(this.headingFrom(head, sight), out.twist - TURNS.aside, out.twist + TURNS.aside);
    const away = Math.hypot(sight.x - head.x, sight.z - head.z);
    const pitch = clamp(Math.atan2(head.y - 0.3 - sight.y, Math.max(1, away)) * LOOKS + lifts, TURNS.up, TURNS.down);
    this.gazeOf(out.gaze, yaw, pitch, tilt);
  }

  private carry(out: Pose, upright: number): void {
    this.body.bend(out);
    this.body.carryHead(out.twist, upright, out.head);
  }

  private gazeOf(into: Quaternion, yaw: number, pitch: number, tilt: number): void {
    const { r } = this;
    into.setFromAxisAngle(Y, yaw).multiply(r.setFromAxisAngle(X, pitch)).multiply(r.setFromAxisAngle(Z, tilt));
  }

  private headingFrom = (from: Vector3, to: Vector3) => Math.atan2(to.x - from.x, to.z - from.z);

  /** As seen from where he stands, never quite to the side. */
  private bearingTo = ({ x, z }: Vector3) => clamp(Math.atan2(x, Math.max(1, z)), -1.1, 1.1);

  /** From one shoulder. */
  private headingTo({ x, z }: Vector3, from: number): number {
    return Math.atan2(x - from, Math.max(0.5, z - 0.5));
  }
}

