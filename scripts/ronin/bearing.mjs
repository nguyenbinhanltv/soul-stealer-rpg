/**
 * How the ronin bears himself when he is not in the middle of a blow: ready for a fight, at a walk and at a sprint,
 * turning on the spot, struck to one knee, thrown on his back and up again. Võ phu and Trận sư have the same eight in
 * their own bearing.mjs, and take from here what the legs of all three have in common. Loops have their keys in shares of
 * the clip, everything else in frames.
 */
import { Vector3 } from 'three';
import { step, steps, swap, twice } from './clips.mjs';
import { smooth } from './curves.mjs';
import { Figure, FPS, GUARD as GUARDED, perform, timed, tracksOf } from './stance.mjs';

const TAU = Math.PI * 2;
const RAD = Math.PI / 180;
export const still = (value) => [[0, value]];
/** Loop keys that breathe around a value: `swell` is the way and distance it moves, `phase` delays it. */
export function wave(center, swell, phase = 0, beats = 1, count = 8) {
  return Array.from({ length: count * beats }, (_, k) => [k / (count * beats), center.map((c, i) => c + swell[i] * Math.sin(TAU * (k / count - phase)))]);
}
/** A stance as channels that say nothing else. */
export const held = (stance) => Object.fromEntries(Object.entries(stance).map(([name, value]) => [name, still(value)]));

/** From heel to toe: share of the cycle after contact, place of the ball, lift, pitch. One foot is always on the ground. */
export const PACES = [
  [0, -0.42, 0, -16], [0.06, -0.342, 0, -4], [0.1, -0.29, 0, 0], [0.25, -0.095, 0, 0], [0.4, 0.1, 0, 5], [0.5, 0.23, 0, 22], [0.58, 0.334, 0, 42], [0.635, 0.385, 0.022, 54],
  [0.72, 0.25, 0.075, 42], [0.82, -0.09, 0.075, 10], [0.92, -0.4, 0.045, -12], [0.97, -0.455, 0.013, -17],
];
/** As long as his legs are: hardly a quarter of the cycle on the ground, the heel up to his seat, the knee high in front. */
export const DART = [
  [0, -0.5, 0, -4], [0.06, -0.308, 0, 0], [0.12, -0.116, 0, 8], [0.18, 0.076, 0, 28], [0.235, 0.252, 0, 54], [0.28, 0.36, 0.07, 72], [0.35, 0.44, 0.22, 84],
  [0.44, 0.3, 0.33, 82], [0.54, -0.02, 0.34, 56], [0.64, -0.38, 0.29, 22], [0.75, -0.64, 0.24, -4], [0.86, -0.7, 0.15, -12], [0.94, -0.62, 0.05, -9],
];
/** Shorter steps of the same kind. */
export const shorter = (path, share) => path.map(([t, back, lift, pitch]) => [t, back * share, lift * share, pitch * (0.4 + 0.6 * share)]);
/** Both legs on the same way, half a cycle apart. */
export const legs = (path, x, yaw) => ({ foot_R: steps(path, -x, -yaw, 0), foot_L: steps(path, x, yaw, 0.5), knee_R: still(-yaw), knee_L: still(yaw) });

/** Seconds of `keys` in frames. */
const inFrames = (keys) => timed(keys, 1 / FPS);
/** The same stances with both feet where the keys have them, whichever way the knees point: each leg aims past its ankle by what it would miss. */
function planted(stanceAt) {
  const figure = new Figure();
  return (t) => {
    const stance = stanceAt(t);
    figure.prepare(stance);
    for (const [side, name] of [['left', 'foot_L'], ['right', 'foot_R']]) {
      const [x, back, up, ...turns] = stance[name];
      for (let k = 0; k < 4; k++) {
        figure.leg(side, stance);
        const past = figure.misses[side];
        stance[name] = [x + past.x, back - past.z, up + past.y, ...turns];
      }
    }
    return stance;
  };
}
/** A stance with its feet where the clips that everybody has put them, which is not quite where its keys do. */
export function standing(stance) {
  const all = { ...GUARDED, ...stance };
  const figure = new Figure().prepare(all);
  const at = (side, [x, back, ...rest]) => {
    figure.leg(side, all);
    return [x - figure.misses[side].x, back + figure.misses[side].z, ...rest];
  };
  return { ...stance, foot_L: at('left', all.foot_L), foot_R: at('right', all.foot_R) };
}
const GUARD = standing(GUARDED);
/** One clip from its keys. */
export const clipOf = (frames, keys, loop = false) =>
  perform(planted(tracksOf(loop ? timed(keys, frames / FPS) : inFrames(keys), loop ? frames / FPS : 0)), { seconds: frames / FPS, loop });

/** Keeps a palm on one spot of the world between two frames, whatever his trunk does meanwhile. `ground` maps frames to spots. */
export function resting(keys, channel, spots) {
  const side = channel === 'sword' ? 'right' : 'left';
  const stanceAt = tracksOf(inFrames(keys));
  const on = spots.map(([frame, [left, back, up]]) => [frame, new Figure().prepare(stanceAt(frame / FPS)).aimAt(side, new Vector3(left, up, -back))]);
  const [first, last] = [spots[0][0], spots.at(-1)[0]];
  return { ...keys, [channel]: [...keys[channel].filter(([frame]) => frame < first || frame > last), ...on].sort((a, b) => a[0] - b[0]) };
}
/** Every second frame between two, on the same spot. */
export const stays = (from, to, spot) => Array.from({ length: Math.floor((to - from) / 2) + 1 }, (_, i) => [from + 2 * i, spot]);

/** How far he has turned by a frame, as a share of the way. The game turns the whole of him like this (see bearing.ts). */
export const TURN = { frames: 20, hips: [3, 13] };
const turnedBy = (frame, from, to) => smooth(frame, from, to);
/** The angle the feet are set for. For another one they are put right in the game. */
const QUARTER = 90;
/**
 * Round on the spot: the head first, the hips three frames later, then whatever hangs on the arms, and the feet last. The
 * outer foot steps round, the standing one grinds the ground meanwhile and follows. `way` is 1 for his left. `trails` is
 * how much the right hand stays behind.
 */
export function turning(way, stance, { dip = 0.02, trails = 0.5, lift = 0.05, grinds = 0.45 } = {}) {
  const all = { ...GUARD, ...stance };
  const every = Array.from({ length: TURN.frames + 1 }, (_, f) => f);
  const behind = (from, to) => (f) => way * QUARTER * (turnedBy(f, from, to) - turnedBy(f, ...TURN.hips));
  const head = behind(0, 9);
  const chest = behind(1.5, 11);
  const arm = behind(5, 17);
  const plus = (name, axis, by) => every.map((f) => [f, all[name].map((v, i) => v + (i === axis ? by(f) : 0))]);
  const around = ([x, back, up, yaw, pitch], degrees) => {
    const [sin, cos] = [Math.sin(degrees * RAD), Math.cos(degrees * RAD)];
    // His left is +x and ahead is -back; to his left goes from ahead to the left.
    return [x * cos - back * sin, back * cos + x * sin, up, yaw + degrees, pitch];
  };
  const footed = (name, [start, end], grind) => {
    const from = all[name];
    const to = around(from, way * QUARTER);
    const ground = ([x, back, up, yaw, pitch], share) => [x, back, up, yaw + way * QUARTER * share, pitch];
    const set = ground(from, grind);
    const path = tracksOf({ foot_L: [[0, from], ...(grind ? [[start - 4, ground(from, grind * 0.5)]] : []), ...step(start, end, set, to, lift), [TURN.frames, to]].map(([f, v]) => [f / FPS, v]) });
    return every.map((f) => [f, around(path(f / FPS).foot_L, -way * QUARTER * turnedBy(f, ...TURN.hips))]);
  };
  const [outer, inner] = way > 0 ? ['foot_R', 'foot_L'] : ['foot_L', 'foot_R'];
  const kneeOf = (name) => (name === 'foot_L' ? 'knee_L' : 'knee_R');
  const out = {
    ...held(stance),
    hips: [[0, all.hips], [8, [all.hips[0] * 0.4, all.hips[1], all.hips[2] - dip]], [TURN.frames, all.hips]],
    look: plus('look', 2, (f) => 0.7 * head(f)),
    spine: plus('spine', 2, (f) => 0.4 * chest(f)),
    chest: plus('chest', 2, (f) => 0.6 * chest(f)),
    sword: plus('sword', 0, (f) => trails * arm(f)),
    blade: plus('blade', 0, (f) => 1.5 * trails * arm(f)),
    [outer]: footed(outer, [2, 10], 0),
    [inner]: footed(inner, [10, 18], grinds),
  };
  for (const name of [outer, inner]) out[kneeOf(name)] = out[name].map(([f, foot]) => [f, all[kneeOf(name)] + foot[3] - all[name][3]]);
  return out;
}

/** Six centimetres lower than at rest: the point waits level with the foe's chest, two fingers of the left hand before his own. */
const READY = {
  hips: [0.004, 0.006, -0.15],
  hips_turn: [5, 0, -26],
  spine: [4, 0, -4],
  chest: [6, 0, -8],
  look: [6, 0, -2],
  shoulder_L: [0, -0.01, 0.004],
  shoulder_R: [0.004, -0.012, 0.004],
  sword: [-34, -20, 0.74],
  blade: [10, 12],
  hand: [8, -8, 0.54],
  fingers: [-26, 58, 22],
  seal: 1,
  curl: 0.2,
  foot_L: [0.14, -0.345, 0, 2, 0],
  foot_R: [-0.27, 0.165, 0, -48, 6],
  knee_L: 8,
  knee_R: -34,
};
const STANCE = {
  ...held(READY),
  hips: wave(READY.hips, [0.004, 0.005, 0.01], 0, 2),
  hips_turn: wave(READY.hips_turn, [0.6, 0.4, 0.8], 0.06),
  spine: wave(READY.spine, [-0.9, 0, 0.4], 0.1),
  chest: wave(READY.chest, [-1.8, 0, 0.9], 0.16),
  look: wave(READY.look, [0.8, 0.3, -0.6], 0.22),
  shoulder_L: wave(READY.shoulder_L, [0.001, 0, 0.005], 0.2),
  shoulder_R: wave(READY.shoulder_R, [-0.001, 0, 0.005], 0.2),
  sword: wave(READY.sword, [0.8, 1, 0.008], 0.26),
  blade: wave(READY.blade, [1.2, 1.4], 0.34),
  hand: wave(READY.hand, [1, 1.6, 0.012], 0.28),
  fingers: wave(READY.fingers, [1, 2.4, 2], 0.36),
};

/** At a walk: the left hand rests on the scabbard, and the point follows him just above the ground. */
const WALK = {
  ...legs(PACES, 0.085, 7),
  hips: twice([0, 0, -0.068], [0, 0, -0.04]).map(([t, [, back, up]]) => [t, [-0.018 * Math.cos(TAU * (t - 0.27)), back, up]]),
  hips_turn: swap([4, 0, 0], [0, 3, 8], 0.78),
  spine: swap([3, 0, 0], [0, -2, -7], 0.8),
  chest: swap([3, 0, -2], [0, -1, -7], 0.82),
  look: swap([5, 0, 0], [0, 0, 1], 0.8),
  shoulder_R: swap([0, 0.02, 0.002], [0, 0.012, 0], 0.8),
  shoulder_L: swap([0, 0.004, 0.002], [0, -0.01, 0], 0.8),
  sword: swap([-126, -54, 0.93], [-5, 3, 0.005], 0.82),
  blade: swap([-158, -30], [-4, 3], 0.88),
  on_sheath: still(1),
  curl: still(0.6),
};

/** At a sprint: laid far forward, one shoulder low, and the sword straight out behind. */
const SPRINT = {
  ...legs(DART, 0.075, 5),
  hips: twice([0, -0.02, -0.17], [0, -0.02, -0.1]),
  hips_turn: swap([21, 0, 0], [0, -4, -13]),
  spine: swap([11, 0, -4], [0, 1, 8], 0.02),
  chest: swap([8, 0, -12], [0, 2, 10], 0.05),
  look: swap([10, 0, 0], [0, 0, -1.5], 0.06),
  shoulder_R: still([-0.004, 0.045, -0.006]),
  shoulder_L: swap([0, -0.006, 0.004], [0, 0.024, 0]),
  sword: swap([-161, 0, 0.955], [2, 2, 0.005], 0.08),
  blade: swap([-176, -4], [2.5, 3], 0.16),
  hand: [[0.02, [84, -26, 0.62]], [0.27, [132, -30, 0.7]], [0.52, [70, -30, 0.6]], [0.77, [12, -4, 0.62]]],
  fingers: [[0.05, [30, -10, 8]], [0.3, [66, -40, 10]], [0.55, [16, 0, 8]], [0.8, [-24, 44, 6]]],
};

/** Down on the right knee, the point in the ground and the left hand on top of the hilt; he hangs there, and pulls himself up by it. */
const PROP = { fist: [-0.09, -0.46, 0.715], tip: [-0.13, -0.66, -0.07], palm: [-0.075, -0.43, 0.87] };
const propped = [Math.atan2(PROP.tip[0] - PROP.fist[0], PROP.fist[1] - PROP.tip[1]) / RAD, -Math.asin((PROP.fist[2] - PROP.tip[2]) / Math.hypot(...PROP.fist.map((v, i) => v - PROP.tip[i]))) / RAD];
const STAGGER = resting(
  resting(
    {
      hips: [[0, GUARD.hips], [3, [-0.01, 0.07, -0.15]], [10, [0, 0.03, -0.44]], [13, [0, 0.03, -0.432]], [22, [0, 0.02, -0.436]], [28, [0, 0, -0.3]], [36, GUARD.hips]],
      hips_turn: [[0, GUARD.hips_turn], [3, [-6, 2, -8]], [10, [20, 0, -4]], [14, [17, 0, -4]], [22, [19, 0, -5]], [28, [16, 0, -10]], [36, GUARD.hips_turn]],
      spine: [[0, GUARD.spine], [3, [-8, 0, 4]], [11, [13, 0, 0]], [16, [9, 0, 0]], [22, [11, 0, 0]], [29, [8, 0, -2]], [36, GUARD.spine]],
      chest: [[0, GUARD.chest], [3, [-10, 3, 8]], [11, [14, 0, 0]], [16, [9, 0, 0]], [22, [12, 0, 0]], [29, [8, 0, -4]], [36, GUARD.chest]],
      look: [[0, GUARD.look], [3, [12, 0, -4]], [5, [-4, 4, 6]], [12, [36, 0, 0]], [16, [28, 3, 3]], [20, [33, -3, -3]], [24, [26, 0, 0]], [30, [8, 0, 0]], [36, GUARD.look]],
      shoulder_L: [[0, [0, 0, 0]], [10, [-0.004, -0.03, 0.03]], [24, [-0.004, -0.03, 0.026]], [36, [0, 0, 0]]],
      shoulder_R: [[0, [0, 0, 0]], [10, [0.004, -0.03, 0.03]], [24, [0.004, -0.03, 0.026]], [36, [0, 0, 0]]],
      sword: [[0, GUARD.sword], [3, [-70, -20, 0.8]], [31, [-46, -34, 0.8]], [36, GUARD.sword]],
      blade: [[0, GUARD.blade], [3, [-30, -10]], [8, propped], [25, propped], [31, [-24, -40]], [36, GUARD.blade]],
      aim: [[4, 0], [8, 1], [25, 1], [30, 0]],
      hand: [[0, GUARD.hand], [3, [50, 0, 0.8]], [7, [24, 4, 0.74]], [29, [34, -20, 0.7]], [36, GUARD.hand]],
      fingers: [[0, GUARD.fingers], [3, [30, 30, 10]], [9, [-46, -8, 84]], [24, [-46, -8, 84]], [31, [4, -10, 30]], [36, GUARD.fingers]],
      curl: [[0, 0.45], [3, 0.1], [8, 0.8], [26, 0.8], [36, 0.45]],
      foot_L: [[0, GUARD.foot_L]],
      foot_R: [[0, GUARD.foot_R], ...step(1, 7, GUARD.foot_R, [-0.19, 0.4, 0, -16, 34], 0.04), [10, [-0.19, 0.4, 0, -15, 76]], [22, [-0.19, 0.4, 0, -15, 78]], ...step(25, 33, [-0.19, 0.4, 0, -16, 50], GUARD.foot_R, 0.04)],
      knee_R: [[0, -30], [7, -14], [24, -14], [34, -30]],
    },
    'hand',
    stays(10, 24, PROP.palm),
  ),
  'sword',
  stays(8, 24, PROP.fist),
);

/** Off his feet and on his back. The scabbard slaps the stones, the hat stays on because his chin is on his chest, and he does not let go of the sword. */
const LIES = {
  hips: [0, 0.41, -0.795],
  hips_turn: [-74, 0, 4],
  spine: [6, 0, 0],
  chest: [9, 0, 0],
  look: [-36, 0, 2],
  sword: [-104, -12, 0.9],
  blade: [-62, -2],
  hand: [108, -14, 0.88],
  fingers: [92, -4, 86],
  foot_L: [0.15, -0.36, 0, 10, 0],
  foot_R: [-0.2, -0.16, 0, -16, 0],
};
/** Where his hands lie, and later where the left one pushes. */
const SPREAD = { left: [0.52, 0.76, 0.035], right: [-0.54, 0.74, 0.055] };
const PUSH = [0.36, 0.6, 0.035];
const laidDown = (keys, from, to) => resting(resting(keys, 'hand', stays(from, to, SPREAD.left)), 'sword', stays(from, to, SPREAD.right));
const FALL = laidDown(
  {
    hips: [[0, GUARD.hips], [4, [-0.01, 0.09, -0.1]], [10, [0, 0.24, -0.2]], [14, [0, 0.34, -0.46]], [18, [0, 0.4, -0.805]], [22, [0, 0.4, -0.77]], [27, [0, 0.41, -0.8]], [32, LIES.hips]],
    hips_turn: [[0, GUARD.hips_turn], [4, [-12, 2, -8]], [10, [-26, 0, -2]], [14, [-50, 0, 2]], [18, [-78, 0, 4]], [22, [-72, 0, 4]], [27, [-75, 0, 4]], [32, LIES.hips_turn]],
    spine: [[0, GUARD.spine], [4, [-10, 0, 6]], [11, [10, 0, 0]], [18, [2, 0, 0]], [22, [7, 0, 0]], [32, LIES.spine]],
    chest: [[0, GUARD.chest], [4, [-14, 3, 12]], [11, [14, 0, 0]], [18, [4, 0, 0]], [22, [12, 0, 0]], [32, LIES.chest]],
    look: [[0, GUARD.look], [3, [16, 0, -4]], [7, [-14, 4, 6]], [12, [0, 0, 0]], [18, [-46, 0, 0]], [22, [-28, 0, 2]], [27, [-40, 0, 2]], [32, LIES.look]],
    shoulder_L: [[0, [0, 0, 0]], [10, [0, -0.02, 0.03]], [32, [0, 0, 0.01]]],
    shoulder_R: [[0, [0, 0, 0]], [10, [0, -0.02, 0.03]], [32, [0, 0, 0.01]]],
    sword: [[0, GUARD.sword], [4, [-84, -20, 0.84]], [10, [-76, 26, 0.88]], [14, [-90, 18, 0.92]], [18, [-104, -10, 0.92]], [22, [-104, -6, 0.9]], [27, LIES.sword], [32, LIES.sword]],
    blade: [[0, GUARD.blade], [4, [-50, 10]], [10, [-60, 58]], [14, [-70, 42]], [18, [-74, 4]], [22, [-74, 9]], [27, LIES.blade], [32, LIES.blade]],
    hand: [[0, GUARD.hand], [4, [40, -4, 0.76]], [10, [54, 24, 0.86]], [14, [84, 6, 0.9]], [18, LIES.hand], [32, LIES.hand]],
    fingers: [[0, GUARD.fingers], [4, [20, 30, 10]], [10, [40, 50, 40]], [15, [84, 10, 80]], [18, LIES.fingers], [32, LIES.fingers]],
    curl: [[0, 0.45], [5, 0.1], [18, 0.05], [32, 0.25]],
    foot_L: [[0, GUARD.foot_L], [8, [0.13, -0.29, 0, 3, -10]], [13, [0.13, -0.34, 0.08, 4, -22]], [18, [0.14, -0.44, 0.17, 6, -20]], [22, [0.15, -0.4, 0.08, 8, -14]], [26, [0.15, -0.36, 0, 10, -4]], [28, LIES.foot_L], [32, LIES.foot_L]],
    foot_R: [[0, GUARD.foot_R], ...step(1, 7, GUARD.foot_R, [-0.22, 0.26, 0, -30, 0], 0.05), [9, [-0.22, 0.26, 0, -28, 14]], [13, [-0.21, 0.02, 0.06, -22, 4]], [17, [-0.2, -0.2, 0.15, -16, -10]], [20, [-0.2, -0.2, 0.09, -16, -8]], [24, LIES.foot_R], [32, LIES.foot_R]],
    knee_L: [[0, 6], [18, 10], [32, 14]],
    knee_R: [[0, -30], [18, -14], [32, -16]],
    knee_rise: [[3, 0], [12, 58], [32, 60]],
    laid: [[11, 0], [18, 1]],
  },
  18,
  32,
);

/** The left hand pushes him off the stones, the blade goes round low to keep them away, and he is behind it again. */
export const GET_UP = resting(
  laidDown(
    {
      hips: [[0, LIES.hips], [5, [0, 0.42, -0.79]], [11, [0.01, 0.37, -0.7]], [18, [0.02, 0.17, -0.5]], [24, [0, 0.03, -0.32]], [31, [0, 0, -0.19]], [40, GUARD.hips]],
      hips_turn: [[0, LIES.hips_turn], [5, [-60, 0, 6]], [11, [-20, 0, 14]], [17, [18, 0, 12]], [24, [26, 0, -10]], [31, [16, 0, -22]], [40, GUARD.hips_turn]],
      spine: [[0, LIES.spine], [6, [12, 0, 2]], [12, [12, 0, 4]], [18, [10, 0, 6]], [24, [12, 0, -6]], [40, GUARD.spine]],
      chest: [[0, LIES.chest], [6, [16, 0, 0]], [12, [14, 0, 8]], [18, [10, 0, 14]], [24, [12, 0, -14]], [31, [9, 0, -14]], [40, GUARD.chest]],
      look: [[0, LIES.look], [6, [-10, 0, 0]], [12, [6, 0, 0]], [24, [14, 0, 0]], [40, GUARD.look]],
      shoulder_L: [[0, [0, 0, 0.01]], [8, [0, 0.02, 0.03]], [18, [0, 0.01, 0.02]], [28, [0, 0, 0]]],
      shoulder_R: [[0, [0, 0, 0.01]], [20, [0.02, -0.03, 0]], [40, [0, 0, 0]]],
      sword: [[0, LIES.sword], [6, [-100, -24, 0.9]], [13, [-70, -40, 0.92]], [18, [-10, -46, 0.92]], [22, [30, -46, 0.86]], [26, [10, -46, 0.86]], [32, [-50, -48, 0.88]], [40, GUARD.sword]],
      blade: [[0, LIES.blade], [6, [-80, -4]], [12, [-60, -14]], [17, [0, -16]], [22, [58, -10]], [27, [30, -14]], [33, [-10, -14]], [40, GUARD.blade]],
      hand: [[0, LIES.hand], [21, [74, -44, 0.9]], [29, [52, -36, 0.8]], [40, GUARD.hand]],
      fingers: [[0, LIES.fingers], [5, [130, -4, 84]], [16, [120, -6, 84]], [22, [60, -30, 30]], [30, [14, -10, 10]], [40, GUARD.fingers]],
      curl: [[0, 0.25], [6, 0.05], [18, 0.1], [40, 0.45]],
      foot_L: [[0, LIES.foot_L], ...step(3, 11, LIES.foot_L, GUARD.foot_L, 0.03), [40, GUARD.foot_L]],
      foot_R: [[0, LIES.foot_R], ...step(4, 13, LIES.foot_R, [-0.253, 0.101, 0, -43, 18], 0.04), [24, [-0.253, 0.101, 0, -43, 26]], [40, GUARD.foot_R]],
      knee_L: [[0, 14], [24, 10], [40, 6]],
      knee_R: [[0, -16], [13, -30], [40, -30]],
      knee_rise: [[0, 60], [12, 40], [22, 0]],
      laid: [[0, 1], [6, 1], [17, 0]],
    },
    0,
    2,
  ),
  'hand',
  [...stays(0, 2, SPREAD.left), ...stays(6, 16, PUSH)],
);

/** name: frames, keys, and whether it goes round. */
export const BEARING = {
  stance: [96, STANCE, true],
  walk: [60, WALK, true],
  sprint: [30, SPRINT, true],
  turn_l: [TURN.frames, turning(1, GUARD, { trails: 0.7 })],
  turn_r: [TURN.frames, turning(-1, GUARD, { trails: 0.7 })],
  stagger: [36, STAGGER],
  fall: [32, FALL],
  get_up: [40, GET_UP],
};
/** All eight, or those that are asked for. */
export const performed = (table, only) =>
  Object.fromEntries(Object.entries(table).filter(([name]) => !only?.length || only.includes(name)).map(([name, [frames, keys, loop]]) => [name, clipOf(frames, keys, loop)]));
export const roninBearing = (only) => performed(BEARING, only);
