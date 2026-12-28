/**
 * What Võ phu does with bare hands, as keys for the same stances the ronin has (see GUARD in
 * ronin/stance.mjs). `sword` is his right fist and `hand` his left one: a direction from the heart
 * and how straight the arm is. `blade` is where the thumb of the right fist points, `fingers` where
 * the left knuckles point. Blows land at 0.34 of a clip, those of the rush at 0.4 and 0.72.
 */
import { RUN } from '../ronin/clips.mjs';
import { GUARD, perform, tracksOf } from '../ronin/stance.mjs';

const TAU = Math.PI * 2;
const still = (value) => [[0, value]];
function wave(center, swell, phase = 0, beats = 1, steps = 8) {
  return Array.from({ length: steps * beats }, (_, k) => [k / (steps * beats), center.map((c, i) => c + swell[i] * Math.sin(TAU * (k / steps - phase)))]);
}

/** Left foot ahead, weight low between both, fists before the chin and the ribs. */
const BARE = {
  hips: [0.004, 0.004, -0.115],
  hips_turn: [3, 0, -26],
  spine: [5, 0, -5],
  chest: [8, 0, -8],
  look: [6, 0, -2],
  shoulder_L: [-0.004, -0.02, 0.006],
  shoulder_R: [0.004, -0.006, 0.004],
  sword: [-26, -14, 0.5],
  blade: [58, 48],
  hand: [16, 2, 0.66],
  fingers: [4, 34, 24],
  curl: 1,
  foot_L: [0.13, -0.3, 0, -4, 0],
  foot_R: [-0.235, 0.17, 0, -48, 10],
  knee_L: 4,
  knee_R: -32,
};
const base = (keys) => ({ ...Object.fromEntries(Object.entries(BARE).map(([name, value]) => [name, still(value)])), ...keys });

const IDLE = base({
  hips: wave(BARE.hips, [0.006, 0.005, 0.012], 0, 2),
  hips_turn: wave(BARE.hips_turn, [0.6, 0.4, 1], 0.06),
  spine: wave(BARE.spine, [-0.9, 0, 0.5], 0.1),
  chest: wave(BARE.chest, [-1.8, 0, 1.2], 0.16),
  look: wave(BARE.look, [0.8, 0.4, -0.7], 0.22),
  shoulder_L: wave(BARE.shoulder_L, [0.001, 0, 0.006], 0.2),
  shoulder_R: wave(BARE.shoulder_R, [-0.001, 0, 0.006], 0.24),
  sword: wave(BARE.sword, [1.6, 2.4, 0.014], 0.26, 2),
  blade: wave(BARE.blade, [2, 2.4], 0.32),
  hand: wave(BARE.hand, [2, 2.8, 0.018], 0.3, 2),
  fingers: wave(BARE.fingers, [1.4, 3, 2], 0.36),
});

/** The left fist, straight from the shoulder. The back foot pushes, the right fist stays home. */
const JAB_END = {
  hips: [0.012, -0.07, -0.13],
  hips_turn: [5, 0, -44],
  spine: [6, 0, -10],
  chest: [8, 0, -18],
  look: [6, 0, 0],
};
const PUNCH_1 = base({
  hips: [[0, BARE.hips], [0.12, [-0.02, 0.035, -0.135]], [0.32, [0.016, -0.095, -0.14]], [0.52, JAB_END.hips], [1, [0.008, -0.03, -0.12]]],
  hips_turn: [[0, BARE.hips_turn], [0.12, [2, 0, -12]], [0.32, [6, 0, -50]], [0.55, JAB_END.hips_turn], [1, [4, 0, -34]]],
  spine: [[0, BARE.spine], [0.13, [3, 0, 2]], [0.33, [7, 0, -13]], [0.56, JAB_END.spine], [1, [5, 0, -7]]],
  chest: [[0, BARE.chest], [0.14, [5, 0, 6]], [0.34, [9, 0, -26]], [0.58, JAB_END.chest], [1, [8, 0, -12]]],
  look: [[0, BARE.look], [0.34, [7, 0, 1]], [1, BARE.look]],
  shoulder_L: [[0, BARE.shoulder_L], [0.13, [0, 0.03, 0.004]], [0.33, [-0.024, -0.066, 0.012]], [0.6, [-0.014, -0.04, 0.008]], [1, BARE.shoulder_L]],
  hand: [[0, BARE.hand], [0.13, [24, -12, 0.5]], [0.24, [8, 0, 0.78]], [0.33, [0, 4, 0.985]], [0.44, [0, 4, 0.97]], [0.66, [10, 0, 0.76]], [1, [18, -2, 0.62]]],
  fingers: [[0, BARE.fingers], [0.13, [6, 20, 10]], [0.32, [0, 0, 84]], [0.46, [0, 2, 84]], [0.7, [4, 18, 44]], [1, BARE.fingers]],
  sword: [[0, BARE.sword], [0.33, [-34, -20, 0.44]], [1, [-34, -22, 0.46]]],
  foot_L: [[0, BARE.foot_L], [0.1, [0.13, -0.32, 0.03, -4, -8]], [0.28, [0.13, -0.42, 0, -4, 0]], [1, [0.13, -0.42, 0, -4, 0]]],
  foot_R: [[0, BARE.foot_R], [0.32, [-0.235, 0.17, 0, -34, 34]], [0.6, [-0.235, 0.14, 0, -40, 24]], [1, [-0.235, 0.1, 0, -44, 14]]],
});

/** The right fist, thrown from the back foot through hips and shoulder. The left one comes home to the ribs. */
const PUNCH_2 = base({
  hips: [[0, [0.008, -0.03, -0.12]], [0.12, [-0.03, 0.01, -0.15]], [0.33, [0.035, -0.15, -0.16]], [0.55, [0.035, -0.14, -0.152]], [1, [0.02, -0.08, -0.13]]],
  hips_turn: [[0, [4, 0, -34]], [0.12, [3, 0, -46]], [0.34, [9, 0, 20]], [0.56, [9, 0, 22]], [1, [5, 0, 2]]],
  spine: [[0, [5, 0, -7]], [0.13, [3, 0, -13]], [0.34, [9, 0, 11]], [0.58, [9, 0, 12]], [1, [6, 0, 4]]],
  chest: [[0, [8, 0, -12]], [0.14, [5, 0, -24]], [0.35, [11, 0, 24]], [0.6, [11, 0, 25]], [1, [8, 0, 10]]],
  look: [[0, BARE.look], [0.34, [8, 0, 2]], [0.6, [8, 0, 2]], [1, BARE.look]],
  shoulder_R: [[0, BARE.shoulder_R], [0.13, [0.004, 0.04, 0.002]], [0.34, [0.022, -0.07, 0.01]], [0.6, [0.018, -0.054, 0.006]], [1, BARE.shoulder_R]],
  sword: [[0, [-34, -22, 0.46]], [0.13, [-54, -26, 0.46]], [0.24, [-20, -8, 0.74]], [0.33, [0, 2, 0.985]], [0.46, [2, 1, 0.97]], [0.68, [-10, -6, 0.76]], [1, [-22, -16, 0.56]]],
  blade: [[0, BARE.blade], [0.13, [40, 60]], [0.32, [66, 4]], [0.5, [66, 4]], [0.72, [62, 26]], [1, BARE.blade]],
  hand: [[0, [18, -2, 0.62]], [0.2, [34, -10, 0.52]], [0.36, [58, -24, 0.42]], [0.62, [54, -22, 0.43]], [1, [30, -8, 0.52]]],
  fingers: [[0, BARE.fingers], [0.36, [14, 40, 6]], [1, [6, 36, 18]]],
  foot_L: [[0, [0.13, -0.42, 0, -4, 0]], [1, [0.13, -0.42, 0, -4, 0]]],
  foot_R: [[0, [-0.235, 0.1, 0, -44, 14]], [0.12, [-0.235, 0.1, 0, -44, 6]], [0.34, [-0.225, 0.1, 0, 4, 46]], [0.6, [-0.225, 0.1, 0, 2, 44]], [1, [-0.23, 0.1, 0, -14, 30]]],
  knee_R: [[0, -32], [0.34, 4], [0.6, 4], [1, -10]],
  knee_L: [[0, 4], [0.34, 10], [1, 6]],
});

/** From where the second blow ends: he sinks, and both palms go out together from the hips. */
const PUNCH_3 = base({
  hips: [[0, [0.02, -0.08, -0.13]], [0.16, [0, 0.04, -0.2]], [0.34, [0.01, -0.21, -0.2]], [0.52, [0.01, -0.2, -0.205]], [0.78, [0.006, -0.08, -0.15]], [1, BARE.hips]],
  hips_turn: [[0, [5, 0, 2]], [0.16, [9, 0, -10]], [0.34, [9, 0, 0]], [0.55, [9, 0, 0]], [1, BARE.hips_turn]],
  spine: [[0, [6, 0, 4]], [0.17, [12, 0, -4]], [0.35, [7, 0, 0]], [0.56, [8, 0, 0]], [1, BARE.spine]],
  chest: [[0, [8, 0, 10]], [0.18, [13, 0, -6]], [0.35, [6, 0, 0]], [0.58, [7, 0, 0]], [1, BARE.chest]],
  look: [[0, BARE.look], [0.18, [2, 0, 0]], [0.36, [6, 0, 0]], [1, BARE.look]],
  shoulder_L: [[0, BARE.shoulder_L], [0.18, [0.006, 0.036, 0]], [0.34, [-0.022, -0.07, 0.006]], [0.6, [-0.018, -0.056, 0.004]], [1, BARE.shoulder_L]],
  shoulder_R: [[0, BARE.shoulder_R], [0.18, [-0.006, 0.036, 0]], [0.34, [0.022, -0.07, 0.006]], [0.6, [0.018, -0.056, 0.004]], [1, BARE.shoulder_R]],
  sword: [[0, [-22, -16, 0.56]], [0.17, [-42, -46, 0.46]], [0.26, [-18, -20, 0.76]], [0.34, [-7, 0, 0.97]], [0.55, [-7, 0, 0.95]], [0.78, [-18, -10, 0.68]], [1, BARE.sword]],
  blade: [[0, BARE.blade], [0.17, [24, 66]], [0.32, [28, 76]], [0.58, [28, 76]], [1, BARE.blade]],
  hand: [[0, [30, -8, 0.52]], [0.17, [42, -46, 0.46]], [0.26, [18, -20, 0.76]], [0.34, [7, 0, 0.97]], [0.55, [7, 0, 0.95]], [0.78, [16, -6, 0.7]], [1, BARE.hand]],
  fingers: [[0, [6, 36, 18]], [0.17, [4, 30, 10]], [0.32, [0, 62, 14]], [0.58, [0, 62, 14]], [1, BARE.fingers]],
  curl: [[0, 1], [0.16, 0.6], [0.3, 0.05], [0.62, 0.05], [0.9, 1]],
  foot_L: [[0, [0.13, -0.42, 0, -4, 0]], [0.12, [0.13, -0.42, 0.02, -4, -6]], [0.3, [0.13, -0.56, 0, -2, 0]], [0.66, [0.13, -0.56, 0, -2, 0]], [0.82, [0.13, -0.42, 0.03, -4, 6]], [1, BARE.foot_L]],
  foot_R: [[0, [-0.23, 0.1, 0, -14, 30]], [0.16, [-0.235, 0.1, 0, -34, 4]], [0.34, [-0.23, 0.12, 0, -20, 40]], [0.66, [-0.23, 0.12, 0, -20, 38]], [1, BARE.foot_R]],
  knee_R: [[0, -10], [0.34, -8], [1, -32]],
  knee_L: [[0, 6], [1, 4]],
});

/** The narrow third blow: a long lunge behind one fist, the whole body in a line. */
const LUNGE = base({
  hips: [[0, [0.02, -0.08, -0.13]], [0.17, [-0.03, 0.08, -0.19]], [0.34, [0.03, -0.33, -0.285]], [0.55, [0.03, -0.33, -0.29]], [0.8, [0.01, -0.12, -0.18]], [1, BARE.hips]],
  hips_turn: [[0, [5, 0, 2]], [0.17, [4, 0, -54]], [0.35, [10, 0, 30]], [0.58, [10, 0, 32]], [1, BARE.hips_turn]],
  spine: [[0, [6, 0, 4]], [0.18, [3, 0, -14]], [0.35, [10, 0, 14]], [0.6, [10, 0, 14]], [1, BARE.spine]],
  chest: [[0, [8, 0, 10]], [0.19, [4, 0, -28]], [0.36, [12, 0, 30]], [0.62, [12, 0, 30]], [1, BARE.chest]],
  look: [[0, BARE.look], [0.36, [5, 0, 0]], [1, BARE.look]],
  shoulder_R: [[0, BARE.shoulder_R], [0.18, [0.004, 0.05, 0.002]], [0.35, [0.026, -0.076, 0.01]], [0.62, [0.02, -0.06, 0.006]], [1, BARE.shoulder_R]],
  sword: [[0, [-22, -16, 0.56]], [0.18, [-86, -34, 0.5]], [0.27, [-30, -12, 0.74]], [0.35, [0, 3, 0.99]], [0.58, [0, 3, 0.98]], [0.8, [-14, -8, 0.68]], [1, BARE.sword]],
  blade: [[0, BARE.blade], [0.18, [10, 70]], [0.34, [66, 2]], [0.6, [66, 2]], [1, BARE.blade]],
  hand: [[0, [30, -8, 0.52]], [0.18, [6, 4, 0.9]], [0.36, [120, -34, 0.56]], [0.62, [118, -34, 0.56]], [1, BARE.hand]],
  fingers: [[0, [6, 36, 18]], [0.18, [0, 10, 60]], [0.36, [60, 0, 10]], [0.62, [58, 2, 10]], [1, BARE.fingers]],
  foot_L: [[0, [0.13, -0.42, 0, -4, 0]], [0.14, [0.13, -0.44, 0.04, -4, -10]], [0.31, [0.13, -0.8, 0, -2, 0]], [0.66, [0.13, -0.8, 0, -2, 0]], [0.84, [0.13, -0.5, 0.04, -4, 8]], [1, BARE.foot_L]],
  foot_R: [[0, [-0.23, 0.1, 0, -14, 30]], [0.17, [-0.235, 0.1, 0, -46, 0]], [0.35, [-0.22, 0.12, 0, -12, 40]], [0.66, [-0.22, 0.12, 0, -12, 38]], [1, BARE.foot_R]],
  knee_R: [[0, -10], [0.35, -6], [1, -32]],
});

/** The wide third blow: once around on the front foot, the back of the right fist leading. */
const SPIN = base({
  whirl: [[0, 0], [0.13, 26], [0.34, -170], [0.52, -330], [0.66, -360], [1, -360]],
  hips: [[0, [0.02, -0.08, -0.13]], [0.14, [0.01, -0.02, -0.2]], [0.4, [0, -0.04, -0.15]], [0.66, [0, -0.03, -0.17]], [1, BARE.hips]],
  hips_turn: [[0, [5, 0, 2]], [0.14, [6, 0, 14]], [0.34, [6, 0, -24]], [0.62, [5, 0, -32]], [1, BARE.hips_turn]],
  spine: [[0, [6, 0, 4]], [0.15, [8, 0, 12]], [0.36, [4, 0, -12]], [0.64, [5, 0, -10]], [1, BARE.spine]],
  chest: [[0, [8, 0, 10]], [0.16, [9, 0, 22]], [0.36, [3, 0, -26]], [0.66, [5, 0, -18]], [1, BARE.chest]],
  shoulder_R: [[0, BARE.shoulder_R], [0.15, [0.03, -0.05, 0.004]], [0.36, [-0.01, 0.03, 0.012]], [0.66, [-0.004, 0.012, 0.008]], [1, BARE.shoulder_R]],
  sword: [[0, [-22, -16, 0.56]], [0.15, [52, -8, 0.6]], [0.26, [-30, 2, 0.86]], [0.36, [-88, 6, 0.985]], [0.54, [-94, 4, 0.96]], [0.72, [-62, -10, 0.64]], [1, BARE.sword]],
  blade: [[0, BARE.blade], [0.15, [40, 70]], [0.32, [0, 84]], [0.56, [0, 84]], [1, BARE.blade]],
  hand: [[0, [30, -8, 0.52]], [0.2, [34, -6, 0.5]], [0.38, [92, -4, 0.86]], [0.56, [88, -8, 0.8]], [1, BARE.hand]],
  fingers: [[0, [6, 36, 18]], [0.38, [92, 0, 20]], [0.58, [84, 4, 20]], [1, BARE.fingers]],
  foot_L: [[0, [0.13, -0.42, 0, -4, 0]], [0.2, [0.06, -0.16, 0, -4, 20]], [0.6, [0.08, -0.16, 0, -4, 20]], [1, BARE.foot_L]],
  foot_R: [[0, [-0.23, 0.1, 0, -14, 30]], [0.16, [-0.2, 0.12, 0.03, -20, 30]], [0.4, [-0.24, 0.22, 0.09, -30, 30]], [0.62, [-0.24, 0.2, 0.01, -44, 14]], [1, BARE.foot_R]],
});

/** Song Kình: low over the ground, then the left palm and the right fist, one for each system. */
const RUSH = base({
  hips: [[0, BARE.hips], [0.1, [0, -0.02, -0.24]], [0.3, [0, -0.08, -0.25]], [0.4, [0.02, -0.17, -0.19]], [0.56, [-0.02, -0.12, -0.2]], [0.72, [0.03, -0.24, -0.21]], [0.86, [0.03, -0.22, -0.2]], [1, [0.02, -0.12, -0.15]]],
  hips_turn: [[0, BARE.hips_turn], [0.12, [28, 0, -10]], [0.28, [24, 0, 4]], [0.4, [9, 0, -48]], [0.56, [7, 0, -52]], [0.72, [10, 0, 28]], [0.88, [10, 0, 28]], [1, [6, 0, 6]]],
  spine: [[0, BARE.spine], [0.14, [12, 0, 0]], [0.28, [9, 0, 8]], [0.41, [7, 0, -12]], [0.56, [5, 0, -14]], [0.73, [10, 0, 13]], [0.88, [10, 0, 13]], [1, [6, 0, 5]]],
  chest: [[0, BARE.chest], [0.15, [12, 0, 4]], [0.28, [8, 0, 18]], [0.41, [8, 0, -26]], [0.57, [5, 0, -30]], [0.73, [12, 0, 28]], [0.88, [12, 0, 28]], [1, [8, 0, 12]]],
  look: [[0, BARE.look], [0.14, [16, 0, 0]], [0.4, [6, 0, 0]], [1, BARE.look]],
  shoulder_L: [[0, BARE.shoulder_L], [0.26, [0.004, 0.04, 0.004]], [0.4, [-0.024, -0.07, 0.01]], [0.6, [-0.008, -0.02, 0.006]], [1, BARE.shoulder_L]],
  shoulder_R: [[0, BARE.shoulder_R], [0.56, [0.004, 0.046, 0.002]], [0.72, [0.024, -0.072, 0.01]], [0.9, [0.018, -0.05, 0.006]], [1, BARE.shoulder_R]],
  hand: [[0, BARE.hand], [0.12, [70, -34, 0.66]], [0.26, [46, -24, 0.5]], [0.34, [14, -4, 0.8]], [0.4, [2, 2, 0.985]], [0.5, [2, 2, 0.96]], [0.7, [56, -24, 0.44]], [0.9, [54, -22, 0.44]], [1, [34, -10, 0.52]]],
  fingers: [[0, BARE.fingers], [0.14, [40, 0, 10]], [0.28, [10, 40, 10]], [0.39, [0, 62, 20]], [0.52, [0, 62, 20]], [0.72, [14, 40, 6]], [1, [6, 36, 18]]],
  curl: [[0, 1], [0.24, 0.5], [0.36, 0.05], [0.52, 0.05], [0.68, 1]],
  sword: [[0, BARE.sword], [0.12, [-104, -34, 0.68]], [0.3, [-70, -30, 0.5]], [0.54, [-70, -30, 0.46]], [0.65, [-20, -8, 0.78]], [0.72, [0, 2, 0.985]], [0.86, [1, 1, 0.97]], [1, [-16, -10, 0.64]]],
  blade: [[0, BARE.blade], [0.14, [-20, 40]], [0.4, [30, 64]], [0.56, [30, 64]], [0.71, [66, 3]], [0.88, [66, 3]], [1, [60, 36]]],
  foot_L: [[0, BARE.foot_L], [0.1, [0.11, -0.4, 0.05, 0, -8]], [0.3, [0.11, -0.5, 0.05, 0, -10]], [0.39, [0.13, -0.5, 0, -4, 0]], [0.6, [0.13, -0.5, 0, -4, 0]], [1, [0.13, -0.5, 0, -4, 0]]],
  foot_R: [[0, BARE.foot_R], [0.1, [-0.13, 0.36, 0.02, -12, 60]], [0.3, [-0.13, 0.4, 0.05, -14, 66]], [0.4, [-0.23, 0.2, 0, -36, 36]], [0.56, [-0.235, 0.14, 0, -44, 12]], [0.72, [-0.225, 0.14, 0, 2, 46]], [0.88, [-0.225, 0.14, 0, 2, 44]], [1, [-0.23, 0.14, 0, -12, 30]]],
  knee_R: [[0, -32], [0.2, -10], [0.5, -32], [0.72, 2], [1, -10]],
});

/** The ronin's sprint without a sword to drag: the right arm swings as the left one does, half a cycle later. */
const SPRINT = {
  ...RUN,
  curl: still(1),
  shoulder_R: RUN.shoulder_L.map(([t, [x, back, up]]) => [t, [-x, -back, up]]),
  sword: RUN.hand.map(([t, [heading, rise, reach]]) => [(t + 0.5) % 1, [-heading, rise, reach]]),
  blade: [[0.27, [-20, 58]], [0.52, [8, 66]], [0.77, [34, 74]], [0.02, [8, 66]]],
};

const COMBO = { slash_1: [0.36, PUNCH_1], slash_2: [0.36, PUNCH_2] };
/** Clips of one group are one movement, cut where the next may begin. */
const GROUPS = [{ ...COMBO, slash_3: [0.5, PUNCH_3] }, { ...COMBO, thrust: [0.5, LUNGE] }, { ...COMBO, whirl: [0.5, SPIN] }];

function joined(clips) {
  const out = {};
  for (const channel of new Set(clips.flatMap(([, keys]) => Object.keys(keys)))) {
    let from = 0;
    out[channel] = [];
    for (const [seconds, keys] of clips) {
      const rest = BARE[channel] ?? GUARD[channel];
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
const timed = (keys, seconds) => Object.fromEntries(Object.entries(keys).map(([channel, list]) => [channel, list.map(([t, v]) => [t * seconds, v])]));

/** His clips by name: poses frame by frame, see perform(). */
export function fistClips() {
  const out = {
    idle: perform(tracksOf(timed(IDLE, 2.2), 2.2), { seconds: 2.2, loop: true }),
    run: perform(tracksOf(timed(SPRINT, 0.64), 0.64), { seconds: 0.64, loop: true }),
    rush: perform(tracksOf(timed(RUSH, 0.5)), { seconds: 0.5 }),
  };
  for (const group of GROUPS) {
    const stanceAt = tracksOf(joined(Object.values(group)));
    let from = 0;
    for (const [name, [seconds]] of Object.entries(group)) {
      out[name] ??= perform(stanceAt, { from, seconds });
      from += seconds;
    }
  }
  return out;
}
