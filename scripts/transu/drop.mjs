/** A brush that slips from her hand: a stiff shaft with a weight at either end, which falls and comes to rest on the ground. */
import { Quaternion, Vector3 } from 'three';
import { FPS } from '../ronin/stance.mjs';
import { GRIP } from '../ronin/skeleton.mjs';
import { AHEAD } from './brushes.mjs';

/** What touches the ground when it lies: the end of the shaft and the thickest part of the hair. Metres from the fist, and how thick. */
const ENDS = [
  { far: -0.45, thick: 0.018 },
  { far: 0.42, thick: 0.043 },
];
const LENGTH = ENDS[1].far - ENDS[0].far;
/** Steps to a frame. */
const FINE = 16;
const FALL = 9.81 / (FPS * FINE) ** 2;
/** What the ground gives back of a fall, and what it leaves of a slide in one step. */
const BOUNCE = 0.28;
const SLIDES = 0.97;

/** For every pose where the brush is, seen from the right hand. Up to the frame `from` it is held, and to the end if there is no such frame. */
export function dropped(poses, from) {
  const held = () => ({ turn: new Quaternion(), at: new Vector3() });
  if (from >= poses.length) return poses.map(held);
  const hands = poses.map(({ spin, place }) => ({ turn: spin.rightHand, at: place.rightHand }));
  const endOf = ({ turn, at }, far) => GRIP.clone().addScaledVector(AHEAD, far).applyQuaternion(turn).add(at);
  const now = ENDS.map(({ far }) => endOf(hands[from], far));
  const before = ENDS.map(({ far }, i) => now[i].clone().lerp(endOf(hands[from - 1], far), 1 / FINE));
  const along = () => now[1].clone().sub(now[0]);
  const step = () => {
    now.forEach((p, i) => {
      const last = p.clone();
      p.add(p.clone().sub(before[i]));
      p.y -= FALL;
      before[i].copy(last);
    });
    const gap = along();
    const off = gap.multiplyScalar((gap.length() - LENGTH) / gap.length() / 2);
    now[0].add(off);
    now[1].sub(off);
    now.forEach((p, i) => {
      const under = ENDS[i].thick - p.y;
      if (under <= 0) return;
      const speed = p.clone().sub(before[i]).multiplyScalar(SLIDES);
      p.y = ENDS[i].thick;
      before[i].copy(p).sub(speed.setY(Math.abs(speed.y) < 4 * FALL ? 0 : -speed.y * BOUNCE));
    });
  };

  const turn = hands[from].turn.clone();
  let points = along().normalize();
  return hands.map((hand, i) => {
    if (i <= from) return held();
    for (let k = 0; k < FINE; k++) step();
    const next = along().normalize();
    turn.premultiply(new Quaternion().setFromUnitVectors(points, next)).normalize();
    points = next;
    // Where the wrist of a hand would be that still held it.
    const wrist = now[0].clone().sub(GRIP.clone().addScaledVector(AHEAD, ENDS[0].far).applyQuaternion(turn));
    const back = hand.turn.clone().invert();
    return { turn: back.clone().multiply(turn), at: wrist.sub(hand.at).applyQuaternion(back) };
  });
}
