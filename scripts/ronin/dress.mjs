/**
 * What the clips move besides the body: the hat, which nods after the head and falls
 * when he does, and the scabbard in his sash. Everything softer follows in the game.
 */
import { Euler, Quaternion, Vector3 } from 'three';
import { lag, smooth } from './curves.mjs';
import { HAT, JOINTS, MOUTH, SCABBARD, SCABBARD_EDGE, SCABBARD_END } from './skeleton.mjs';
import { carry, FPS } from './stance.mjs';

const RAD = Math.PI / 180;
/** How the hat comes to rest once he has fallen: on its brim, this far beside and ahead of the joint of his head, and turned by so many degrees. */
const FALLEN = { x: 0.02, z: 0.21, turn: [62, 0, 8] };
/** The way the scabbard points on the ground beside him: out to his left, clear of the bent knee. */
const LAID = new Vector3(0.95, 0, -0.3).normalize();
/** Half the thickness of the scabbard. */
const THICK = 0.022;
const UP = new Vector3(0, 1, 0);

const limit = (value, most) => most * Math.tanh(value / most);
const angle = ([x, y, z]) => new Quaternion().setFromEuler(new Euler(x * RAD, y * RAD, z * RAD, 'YXZ'));

/** Change per second of a value sampled once per frame. Clips that do not loop start and end at rest. */
function rates(values, loop) {
  const n = values.length;
  const out = values.map((_, i) => ((values[(i + 1) % n] - values[(i - 1 + n) % n]) * FPS) / 2);
  return loop ? out : [0, ...out.slice(1, -1), 0];
}

/** Turn about one axis from frame to frame, added up, in degrees: free of the jumps that angles make at half a turn. */
function turned(spins, axis, loop) {
  const step = new Quaternion();
  let sum = 0;
  return spins.map((spin, i) => {
    if (i > 0 || loop) {
      step.copy(spin).multiply(spins[(i - 1 + spins.length) % spins.length].clone().invert());
      if (step.w < 0) step.set(-step.x, -step.y, -step.z, -step.w);
      if (i > 0) sum += (2 * step[axis]) / RAD;
    }
    return sum;
  });
}

/** Height of the middle of the hat's brim when it stands on the ground with that turn. */
const onBrim = (turn) => HAT.radius * Math.sqrt(1 - UP.clone().applyQuaternion(turn).y ** 2);

/** The same direction, but no steeper than the ground under the end of the scabbard allows. */
function aboveGround(way, mouth) {
  const least = (THICK - mouth.y) / SCABBARD_END.length();
  if (way.y >= least) return way;
  const flat = Math.hypot(way.x, way.z);
  const level = Math.sqrt(1 - least * least);
  return new Vector3((way.x / flat) * level, least, (way.z / flat) * level);
}

/** Rotation and place of `socket_hat` and `socket_sheath` against their bones, frame by frame. */
export function dress({ poses, loop }, hat = HAT) {
  // A loop's last pose is its first one again.
  const own = loop ? poses.slice(0, -1) : poses;
  const rate = (values) => rates(values, loop);
  const yaw = rate(turned(own.map(({ spin }) => spin.hips), 'y', loop));
  const nodding = rate(turned(own.map(({ spin }) => spin.head), 'x', loop));
  const bounce = rate(own.map(({ place }) => place.hips.y));
  // The scabbard is held by the sash at its mouth: its long end stays behind a turn and dips after a landing.
  const tail = lag(yaw.map((w) => -0.028 * w), loop, 380, 16, FPS);
  const dip = lag(bounce.map((v) => 14 * v), loop, 420, 17, FPS);
  const nod = lag(nodding.map((w) => -0.012 * w), loop, 700, 26, FPS);
  const tilt = lag(yaw.map((w) => 0.01 * w), loop, 600, 24, FPS);

  const out = own.map(({ spin, place, stance, blade }, i) => {
    const head = spin.head;
    const worn = place.head.clone().add(hat.joint.clone().applyQuaternion(head));
    const resting = angle(FALLEN.turn).multiply(angle(stance.hat_rock));
    const lying = new Vector3(place.head.x + FALLEN.x, onBrim(resting), place.head.z + FALLEN.z);
    const down = smooth(stance.down);
    // It rolls off in a small arc rather than through his face.
    const at = worn.lerp(lying, down).add(new Vector3(0, 0.05 * Math.sin(Math.PI * down), 0));
    const swing = angle([limit(nod[i], 4), 0, limit(tilt[i], 4)]);
    const turn = head.clone().multiply(swing).slerp(resting, down);
    const back = head.clone().invert();

    const mouth = place.hips.clone().add(MOUTH.clone().sub(JOINTS.hips).applyQuaternion(spin.hips));
    const hung = spin.hips.clone().multiply(angle([limit(dip[i], 9), limit(tail[i], 13), 0]));
    const way = SCABBARD_END.clone().normalize().applyQuaternion(hung);
    // Once he lies there, his sash no longer holds it up.
    const pointed = aboveGround(way.clone().lerp(LAID.clone().setY(-1), stance.laid).normalize(), mouth);
    hung.premultiply(new Quaternion().setFromUnitVectors(way, pointed));
    // A blade in it takes it along.
    if (stance.home > 0) hung.slerp(carry(SCABBARD, SCABBARD_EDGE, blade.ahead, blade.edge), Math.min(1, stance.home));
    return {
      hat: { turn: back.clone().multiply(turn), at: at.sub(place.head).applyQuaternion(back) },
      sheath: { turn: spin.hips.clone().invert().multiply(hung) },
    };
  });
  return loop ? [...out, out[0]] : out;
}
