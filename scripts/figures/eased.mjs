/**
 * Takes a forearm back that turns over and at once turns back again. That is read from a film where the arm is nearly straight or a hand is
 * hidden, and nobody does it. The wrist stays where it is, so nothing that a move reaches changes. How a fist turns in a blow is left alone.
 */
import { Quaternion, Vector3 } from 'three';

/** Degrees by which a frame has to stand out from those around it, frames before and after that are eased, and how far each of them is spread. */
const OUT = 80;
const AROUND = 6;
const SPREAD = 1.4;
const DEGREE = Math.PI / 180;

const soft = (x) => ((x = Math.min(1, Math.max(0, x))), x * x * (3 - 2 * x));
const middle = (list) => [...list].sort((a, b) => a - b)[list.length >> 1];
const flat = (v, axis) => v.clone().addScaledVector(axis, -v.dot(axis)).normalize();

/** How far `lines` turns round `axes`, frame by frame, without the turn that the axis itself brings along. */
function rolls(axes, lines) {
  const out = [0];
  let known = flat(lines[0], axes[0]);
  for (let i = 1; i < axes.length; i++) {
    known = flat(known.applyQuaternion(new Quaternion().setFromUnitVectors(axes[i - 1], axes[i])), axes[i]);
    const line = flat(lines[i], axes[i]);
    const angle = Math.atan2(new Vector3().crossVectors(known, line).dot(axes[i]), known.dot(line));
    out.push(out[i - 1] + Math.atan2(Math.sin(angle - out[i - 1]), Math.cos(angle - out[i - 1])));
  }
  return out;
}

const near = (list, i, by) => Array.from({ length: 2 * by + 1 }, (_, k) => list[Math.min(list.length - 1, Math.max(0, i + k - by))]);
/** The angles without what stands out of them, and the frames that do, if it is over at once. */
const evened = (angles) => angles.map((_, i) => middle(near(angles, i, 3)));
const jerksIn = (angles, whole = evened(angles)) =>
  angles.flatMap((a, i) => { const about = near(angles, i, 3); return Math.abs(a - whole[i]) > OUT * DEGREE && Math.abs(about.at(-1) - about[0]) < OUT * DEGREE ? [i] : []; });

/** What to add to each of these angles, so that nothing stands out where it did. */
function easing(angles, jerks) {
  const last = angles.length - 1;
  const whole = evened(angles);
  const by = Math.ceil(3 * SPREAD);
  const weights = Array.from({ length: 2 * by + 1 }, (_, k) => Math.exp(-((k - by) ** 2) / (2 * SPREAD ** 2)));
  const all = weights.reduce((sum, w) => sum + w, 0);
  return angles.map((a, i) => {
    const mean = near(whole, i, by).reduce((sum, v, k) => sum + v * weights[k], 0) / all;
    // Never how a clip begins or ends.
    return (mean - a) * Math.max(...jerks.map((at) => soft((AROUND - Math.abs(i - at)) / 3))) * soft(Math.min(i, last - i) / 3);
  });
}

/** `report` takes a note of what has been eased. */
export function eased(clip, report) {
  if (clip.loop || clip.poses.length < 8) return clip;
  const poses = clip.poses.map(({ spin, place, ...rest }) => ({ ...rest, spin: { ...spin }, place: { ...place } }));
  let touched = false;
  for (const side of ['left', 'right']) {
    const [lower, hand] = [side + 'LowerArm', side + 'Hand'];
    const fingers = Object.keys(poses[0].spin).filter((name) => name.startsWith(side) && /Thumb|Index|Middle|Ring|Little/.test(name));
    const along = poses.map(({ place }) => place[hand].clone().sub(place[lower]).normalize());
    // Something that stands off the forearm: at rest the arms are held out to the sides.
    const turns = [lower, hand].map((part) => [part, rolls(along, poses.map(({ spin }) => new Vector3(0, 1, 0).applyQuaternion(spin[part])))]);
    // Both together, or the wrist would be wrung.
    const jerks = turns.flatMap(([, angles]) => jerksIn(angles));
    if (!jerks.length) continue;
    touched = true;
    for (const [part, angles] of turns) {
      const by = easing(angles, jerks);
      report?.(`${part} by up to ${Math.round(Math.max(...by.map(Math.abs)) / DEGREE)} degrees round frame ${by.reduce((most, v, i) => (Math.abs(v) > Math.abs(by[most]) ? i : most), 0)}`);
      poses.forEach(({ spin, place }, i) => {
        const turn = new Quaternion().setFromAxisAngle(along[i], by[i]);
        for (const joint of part === hand ? [hand, ...fingers] : [lower]) {
          spin[joint] = turn.clone().multiply(spin[joint]);
          if (joint !== part && place[joint]) place[joint] = place[joint].clone().sub(place[hand]).applyQuaternion(turn).add(place[hand]);
        }
      });
    }
  }
  return touched ? { ...clip, poses } : clip;
}
