/**
 * What an array master does with her brush, as keys for the stances of the ronin (see GUARD in
 * ronin/stance.mjs). `sword` is the hand that holds the brush and `blade` where its tip points; the
 * left hand makes the sign that commands what she writes. Strokes land at 0.34 of a clip, the
 * circle is closed at 0.8.
 */
import { RUN, step, steps, swap, twice } from '../ronin/clips.mjs';
import { FPS, joined, perform, timed, tracksOf } from '../ronin/stance.mjs';
import { dropped } from './drop.mjs';

const TAU = Math.PI * 2;
const still = (value) => [[0, value]];
function wave(center, swell, phase = 0, beats = 1, steps = 8) {
  return Array.from({ length: steps * beats }, (_, k) => [k / (steps * beats), center.map((c, i) => c + swell[i] * Math.sin(TAU * (k / steps - phase)))]);
}

/** She stands tall and a little aside, the brush up before her shoulder, two fingers of the left hand before her heart. */
export const POISED = {
  hips: [0.004, 0.012, -0.05],
  hips_turn: [2, 0, -22],
  spine: [2, 0, -3],
  chest: [2, 0, -8],
  look: [4, 0, -1],
  shoulder_L: [0, 0, 0.002],
  shoulder_R: [0, 0, 0.002],
  sword: [-46, -14, 0.86],
  blade: [14, 84],
  aim: 0.2, // a brush as long as he is may not give way to the wrist as a sword does
  hand: [10, -6, 0.52],
  fingers: [-24, 58, 24],
  curl: 0.9,
  seal: 1,
  foot_L: [0.1, -0.24, 0, 2, 0],
  foot_R: [-0.19, 0.12, 0, -50, 4],
  knee_L: 4,
  knee_R: -30,
};
const base = (keys) => ({ ...Object.fromEntries(Object.entries(POISED).map(([name, value]) => [name, still(value)])), ...keys });

const IDLE = base({
  hips: wave(POISED.hips, [0.005, 0.004, 0.007], 0),
  hips_turn: wave(POISED.hips_turn, [0.4, 0.4, 1], 0.06),
  spine: wave(POISED.spine, [-0.7, 0, 0.5], 0.1),
  chest: wave(POISED.chest, [-1.5, 0, 1], 0.16),
  look: wave(POISED.look, [0.7, 0.5, -1], 0.22),
  shoulder_L: wave(POISED.shoulder_L, [0.001, 0, 0.005], 0.2),
  shoulder_R: wave(POISED.shoulder_R, [-0.001, 0, 0.005], 0.24),
  sword: wave(POISED.sword, [1.6, 1.8, 0.01], 0.26),
  // The tip writes a small eight in the air while she waits.
  blade: Array.from({ length: 16 }, (_, k) => [k / 16, [POISED.blade[0] + 9 * Math.sin((TAU * k) / 16), POISED.blade[1] + 2.5 * Math.sin((TAU * k) / 8)]]),
  hand: wave(POISED.hand, [1.4, 2, 0.012], 0.3),
  fingers: wave(POISED.fingers, [1.5, 2.4, 2], 0.36),
});

/** The level stroke, from her right to her left. */
const AFTER_1 = { sword: [30, -8, 0.66], blade: [56, 22], chest: [4, 0, 10], hips_turn: [3, 0, -10], spine: [3, 0, 3] };
const STROKE_1 = base({
  hips: [[0, POISED.hips], [0.13, [-0.03, 0.04, -0.06]], [0.34, [0.02, -0.05, -0.08]], [0.56, [0.026, -0.05, -0.078]], [1, [0.016, -0.03, -0.062]]],
  hips_turn: [[0, POISED.hips_turn], [0.14, [1, 0, -36]], [0.34, [4, 0, -14]], [0.56, [4, 0, -4]], [1, AFTER_1.hips_turn]],
  spine: [[0, POISED.spine], [0.15, [1, 0, -10]], [0.35, [4, 0, 0]], [0.58, [4, 0, 6]], [1, AFTER_1.spine]],
  chest: [[0, POISED.chest], [0.15, [0, 0, -26]], [0.35, [5, 0, 2]], [0.58, [5, 0, 18]], [1, AFTER_1.chest]],
  shoulder_R: [[0, POISED.shoulder_R], [0.14, [-0.006, 0.03, 0.006]], [0.34, [0.014, -0.05, 0.008]], [0.6, [0.016, -0.03, 0.004]], [1, POISED.shoulder_R]],
  sword: [[0, POISED.sword], [0.14, [-84, -4, 0.7]], [0.25, [-44, 2, 0.88]], [0.34, [-6, 3, 0.96]], [0.5, [30, 1, 0.9]], [1, AFTER_1.sword]],
  blade: [[0, POISED.blade], [0.14, [-92, 26]], [0.25, [-46, 8]], [0.34, [-4, 3]], [0.5, [48, 4]], [0.7, [66, 12]], [1, AFTER_1.blade]],
  hand: [[0, POISED.hand], [0.16, [22, -4, 0.46]], [0.36, [54, -16, 0.52]], [0.6, [62, -22, 0.56]], [1, [34, -14, 0.52]]],
  fingers: [[0, POISED.fingers], [0.36, [10, 40, 14]], [1, [-6, 50, 18]]],
  foot_L: [[0, POISED.foot_L], [0.1, [0.1, -0.26, 0.03, 2, -8]], [0.28, [0.11, -0.34, 0, 2, 0]], [1, [0.11, -0.34, 0, 2, 0]]],
  foot_R: [[0, POISED.foot_R], [0.36, [-0.19, 0.12, 0, -40, 20]], [1, [-0.19, 0.12, 0, -44, 14]]],
});

/** The standing stroke: over her head and down to the ground before her. */
const AFTER_2 = { sword: [-18, -28, 0.66], blade: [-4, -12], chest: [8, 0, -4] };
const STROKE_2 = base({
  hips: [[0, [0.016, -0.03, -0.062]], [0.15, [0.006, 0.02, -0.036]], [0.34, [0.01, -0.08, -0.1]], [0.56, [0.01, -0.085, -0.116]], [1, [0.008, -0.05, -0.086]]],
  hips_turn: [[0, AFTER_1.hips_turn], [0.16, [-2, 0, -20]], [0.34, [7, 0, -14]], [0.58, [9, 0, -12]], [1, [5, 0, -16]]],
  spine: [[0, AFTER_1.spine], [0.16, [-5, 0, -4]], [0.35, [6, 0, -1]], [0.58, [9, 0, 0]], [1, [5, 0, -2]]],
  chest: [[0, AFTER_1.chest], [0.16, [-9, 0, -10]], [0.35, [9, 0, 0]], [0.6, [13, 0, 2]], [1, AFTER_2.chest]],
  look: [[0, POISED.look], [0.16, [0, 0, 0]], [0.36, [5, 0, 0]], [0.6, [8, 0, 0]], [1, POISED.look]],
  shoulder_R: [[0, POISED.shoulder_R], [0.16, [0, 0.01, 0.034]], [0.34, [0.014, -0.05, 0.006]], [1, POISED.shoulder_R]],
  sword: [[0, AFTER_1.sword], [0.16, [-12, 62, 0.74]], [0.25, [-8, 38, 0.86]], [0.34, [-3, 6, 0.96]], [0.5, [-4, -26, 0.92]], [0.66, [-6, -34, 0.86]], [1, AFTER_2.sword]],
  blade: [[0, AFTER_1.blade], [0.16, [4, 128]], [0.25, [0, 72]], [0.34, [0, 12]], [0.5, [0, -32]], [0.66, [0, -40]], [1, AFTER_2.blade]],
  hand: [[0, [34, -14, 0.52]], [0.18, [12, 2, 0.6]], [0.36, [40, -30, 0.56]], [0.6, [44, -36, 0.58]], [1, [22, -14, 0.52]]],
  fingers: [[0, [-6, 50, 18]], [0.18, [-10, 62, 20]], [0.4, [20, 24, 10]], [1, [-10, 52, 20]]],
  foot_L: [[0, [0.11, -0.34, 0, 2, 0]], [0.12, [0.11, -0.35, 0.03, 2, -8]], [0.3, [0.11, -0.42, 0, 2, 0]], [1, [0.11, -0.42, 0, 2, 0]]],
  foot_R: [[0, [-0.19, 0.12, 0, -44, 14]], [0.36, [-0.19, 0.11, 0, -36, 28]], [1, [-0.19, 0.1, 0, -40, 20]]],
});
const AT_3 = { hips: [0.008, -0.05, -0.086], hips_turn: [5, 0, -16], spine: [5, 0, -2] };

/** The last stroke: she draws the brush back to her hip and sets the point, and the sign beside it sends it off. */
const STROKE_3 = base({
  hips: [[0, AT_3.hips], [0.17, [-0.01, 0.04, -0.1]], [0.34, [0.016, -0.16, -0.12]], [0.58, [0.016, -0.16, -0.122]], [0.8, [0.008, -0.06, -0.08]], [1, POISED.hips]],
  hips_turn: [[0, AT_3.hips_turn], [0.17, [2, 0, -46]], [0.35, [7, 0, 6]], [0.6, [7, 0, 7]], [1, POISED.hips_turn]],
  spine: [[0, AT_3.spine], [0.18, [2, 0, -10]], [0.35, [6, 0, 6]], [0.6, [6, 0, 6]], [1, POISED.spine]],
  chest: [[0, AFTER_2.chest], [0.18, [2, 0, -24]], [0.36, [8, 0, 14]], [0.62, [8, 0, 14]], [1, POISED.chest]],
  shoulder_R: [[0, POISED.shoulder_R], [0.18, [0.002, 0.04, 0.002]], [0.35, [0.02, -0.066, 0.008]], [0.62, [0.018, -0.056, 0.006]], [1, POISED.shoulder_R]],
  sword: [[0, AFTER_2.sword], [0.18, [-74, -38, 0.52]], [0.27, [-30, -14, 0.76]], [0.35, [-4, 4, 0.985]], [0.58, [-4, 4, 0.97]], [0.8, [-22, -12, 0.7]], [1, POISED.sword]],
  blade: [[0, AFTER_2.blade], [0.18, [-2, 8]], [0.35, [0, 2]], [0.6, [0, 4]], [0.8, [4, 30]], [1, POISED.blade]],
  aim: [[0, 0], [0.2, 1], [0.6, 1], [0.8, 0], [1, 0]],
  hand: [[0, [22, -14, 0.52]], [0.18, [6, 6, 0.86]], [0.36, [28, -8, 0.5]], [0.62, [28, -8, 0.5]], [1, POISED.hand]],
  fingers: [[0, [-10, 52, 20]], [0.18, [2, 14, 40]], [0.37, [-14, 40, 30]], [0.62, [-14, 40, 30]], [1, POISED.fingers]],
  foot_L: [[0, [0.11, -0.42, 0, 2, 0]], [0.14, [0.11, -0.43, 0.03, 2, -8]], [0.31, [0.11, -0.56, 0, 2, 0]], [0.66, [0.11, -0.56, 0, 2, 0]], [0.82, [0.1, -0.38, 0.03, 2, 6]], [1, POISED.foot_L]],
  foot_R: [[0, [-0.19, 0.1, 0, -40, 20]], [0.17, [-0.19, 0.1, 0, -48, 2]], [0.35, [-0.19, 0.12, 0, -20, 40]], [0.66, [-0.19, 0.12, 0, -20, 38]], [1, POISED.foot_R]],
});

/** The narrow one: from far behind, low along the ground, one line as long as the yard. */
const LINE = base({
  hips: [[0, AT_3.hips], [0.17, [-0.04, 0.08, -0.15]], [0.34, [0.02, -0.25, -0.24]], [0.58, [0.02, -0.26, -0.236]], [0.82, [0.008, -0.1, -0.12]], [1, POISED.hips]],
  hips_turn: [[0, AT_3.hips_turn], [0.17, [6, 0, -58]], [0.35, [14, 0, 2]], [0.6, [11, 0, 8]], [1, POISED.hips_turn]],
  spine: [[0, AT_3.spine], [0.18, [7, 0, -14]], [0.35, [11, 0, 5]], [0.6, [7, 0, 8]], [1, POISED.spine]],
  chest: [[0, AFTER_2.chest], [0.18, [9, 0, -34]], [0.35, [15, 0, 10]], [0.62, [7, 0, 18]], [1, POISED.chest]],
  look: [[0, POISED.look], [0.18, [4, 0, 0]], [0.36, [8, 0, 0]], [1, POISED.look]],
  shoulder_R: [[0, POISED.shoulder_R], [0.18, [-0.004, 0.05, 0]], [0.35, [0.02, -0.07, 0]], [0.62, [0.02, -0.06, 0.01]], [1, POISED.shoulder_R]],
  sword: [[0, AFTER_2.sword], [0.18, [-136, -42, 0.9]], [0.27, [-72, -58, 0.92]], [0.35, [-6, -28, 0.98]], [0.56, [0, 10, 0.96]], [0.8, [-20, -6, 0.7]], [1, POISED.sword]],
  blade: [[0, AFTER_2.blade], [0.18, [-150, -14]], [0.27, [-84, -34]], [0.35, [-4, -20]], [0.56, [0, 22]], [0.8, [4, 40]], [1, POISED.blade]],
  hand: [[0, [22, -14, 0.52]], [0.18, [8, 0, 0.88]], [0.36, [76, -30, 0.78]], [0.62, [96, -26, 0.8]], [1, POISED.hand]],
  fingers: [[0, [-10, 52, 20]], [0.18, [2, 8, 50]], [0.37, [70, -10, 40]], [0.62, [90, -6, 40]], [1, POISED.fingers]],
  foot_L: [[0, [0.11, -0.42, 0, 2, 0]], [0.14, [0.11, -0.45, 0.04, 2, -10]], [0.31, [0.12, -0.72, 0, 2, 0]], [0.66, [0.12, -0.72, 0, 2, 0]], [0.84, [0.11, -0.44, 0.04, 2, 8]], [1, POISED.foot_L]],
  foot_R: [[0, [-0.19, 0.1, 0, -40, 20]], [0.17, [-0.2, 0.1, 0, -56, 0]], [0.35, [-0.2, 0.14, 0, -18, 42]], [0.66, [-0.2, 0.14, 0, -18, 40]], [1, POISED.foot_R]],
});

/** The wide one: a whole ring over her head, then the tip comes down and the sign bursts out there. */
const BURST = base({
  hips: [[0, AT_3.hips], [0.12, [0, 0, -0.04]], [0.24, [0, 0.01, -0.02]], [0.35, [0.01, -0.13, -0.17]], [0.6, [0.01, -0.13, -0.18]], [0.82, [0.006, -0.05, -0.09]], [1, POISED.hips]],
  hips_turn: [[0, AT_3.hips_turn], [0.14, [-2, 0, -30]], [0.35, [10, 0, -8]], [0.62, [11, 0, -8]], [1, POISED.hips_turn]],
  spine: [[0, AT_3.spine], [0.14, [-4, 0, -8]], [0.35, [9, 0, 2]], [0.62, [11, 0, 2]], [1, POISED.spine]],
  chest: [[0, AFTER_2.chest], [0.12, [-6, 0, -20]], [0.23, [-10, 0, 6]], [0.36, [14, 0, 6]], [0.62, [16, 0, 6]], [1, POISED.chest]],
  look: [[0, POISED.look], [0.2, [-4, 0, 0]], [0.36, [10, 0, 0]], [0.62, [10, 0, 0]], [1, POISED.look]],
  shoulder_R: [[0, POISED.shoulder_R], [0.2, [0.004, 0, 0.036]], [0.36, [0.016, -0.05, 0]], [1, POISED.shoulder_R]],
  sword: [[0, AFTER_2.sword], [0.1, [-70, 34, 0.8]], [0.17, [-40, 66, 0.86]], [0.25, [10, 60, 0.84]], [0.35, [-2, -18, 0.95]], [0.6, [-2, -24, 0.93]], [0.82, [-20, -22, 0.7]], [1, POISED.sword]],
  blade: [[0, AFTER_2.blade], [0.09, [-96, 40]], [0.16, [-170, 50]], [0.22, [-250, 56]], [0.28, [-340, 40]], [0.35, [-360, -42]], [0.6, [-360, -46]], [0.82, [-356, 10]], [1, [POISED.blade[0] - 360, POISED.blade[1]]]],
  hand: [[0, [22, -14, 0.52]], [0.2, [58, 20, 0.8]], [0.36, [54, -34, 0.7]], [0.62, [56, -36, 0.7]], [1, POISED.hand]],
  fingers: [[0, [-10, 52, 20]], [0.2, [50, 40, 20]], [0.37, [50, -24, 40]], [0.62, [50, -24, 40]], [1, POISED.fingers]],
  foot_L: [[0, [0.11, -0.42, 0, 2, 0]], [0.18, [0.11, -0.38, 0.05, 2, -6]], [0.33, [0.12, -0.5, 0, 2, 0]], [0.66, [0.12, -0.5, 0, 2, 0]], [0.84, [0.11, -0.36, 0.03, 2, 6]], [1, POISED.foot_L]],
  foot_R: [[0, [-0.19, 0.1, 0, -40, 20]], [0.2, [-0.19, 0.1, 0, -46, 26]], [0.36, [-0.2, 0.13, 0, -32, 34]], [0.66, [-0.2, 0.13, 0, -32, 34]], [1, POISED.foot_R]],
});

/** Bày Trận: low and wide, once round with the tip on the ground; then she rises and the left hand closes the circle. */
const INSCRIBE = base({
  hips: [[0, POISED.hips], [0.16, [-0.02, 0.02, -0.22]], [0.46, [0.03, -0.05, -0.25]], [0.64, [0.02, -0.05, -0.16]], [0.8, [0.006, -0.1, -0.09]], [1, [0.006, -0.05, -0.07]]],
  hips_turn: [[0, POISED.hips_turn], [0.16, [14, 0, -44]], [0.46, [15, 0, 10]], [0.66, [8, 0, -14]], [0.8, [5, 0, -44]], [1, [4, 0, -36]]],
  spine: [[0, POISED.spine], [0.17, [12, 0, -12]], [0.46, [13, 0, 9]], [0.68, [5, 0, -4]], [0.8, [3, 0, -10]], [1, [2, 0, -7]]],
  chest: [[0, POISED.chest], [0.18, [14, 0, -26]], [0.46, [16, 0, 24]], [0.68, [6, 0, -4]], [0.8, [3, 0, -26]], [1, [3, 0, -18]]],
  look: [[0, POISED.look], [0.2, [16, 0, -4]], [0.48, [14, 0, 4]], [0.8, [4, 0, 0]], [1, POISED.look]],
  shoulder_L: [[0, POISED.shoulder_L], [0.66, [0.004, 0.03, 0]], [0.8, [-0.02, -0.06, 0.008]], [1, [-0.014, -0.04, 0.006]]],
  sword: [[0, POISED.sword], [0.15, [-104, -46, 0.94]], [0.3, [-34, -52, 0.96]], [0.46, [44, -44, 0.86]], [0.62, [10, -4, 0.62]], [0.8, [-78, 14, 0.7]], [1, [-62, 4, 0.66]]],
  blade: [[0, POISED.blade], [0.15, [-104, -34]], [0.3, [-22, -40]], [0.46, [62, -34]], [0.62, [40, 44]], [0.8, [-40, 82]], [1, [-14, 64]]],
  hand: [[0, POISED.hand], [0.18, [64, -22, 0.72]], [0.46, [104, -24, 0.7]], [0.66, [24, -16, 0.46]], [0.8, [4, 4, 0.985]], [0.92, [4, 4, 0.96]], [1, [6, 0, 0.84]]],
  fingers: [[0, POISED.fingers], [0.2, [50, 10, 30]], [0.48, [90, 0, 40]], [0.68, [-16, 62, 20]], [0.8, [0, 44, 30]], [1, [-4, 48, 30]]],
  foot_L: [[0, POISED.foot_L], [0.1, [0.12, -0.3, 0.03, 6, -6]], [0.18, [0.14, -0.38, 0, 8, 0]], [1, [0.12, -0.38, 0, 6, 0]]],
  foot_R: [[0, POISED.foot_R], [0.16, [-0.22, 0.18, 0, -50, 16]], [0.46, [-0.22, 0.18, 0, -36, 38]], [0.8, [-0.2, 0.16, 0, -54, 8]], [1, [-0.2, 0.15, 0, -52, 8]]],
});

/** The long flat strides of ronin/clips.mjs under her own soles: they touch, and a foot is over its spot before it is 2 cm from the ground, where footing.ts takes hold of it. */
const FLEET = [
  [0, -0.44, 0.0088, -5], [0.05, -0.27, -0.0069, 0], [0.1, -0.1, -0.0032, 7], [0.15, 0.07, -0.0076, 27], [0.2, 0.24, 0, 54], [0.245, 0.375, 0.065, 74], [0.31, 0.42, 0.215, 88],
  [0.4, 0.25, 0.335, 86], [0.5, -0.06, 0.345, 60], [0.6, -0.37, 0.325, 26], [0.71, -0.62, 0.27, -2], [0.82, -0.65, 0.146, -7.2], [0.905, -0.6126, 0.105, -5.6], [0.985, -0.4717, 0.0281, -10.6],
];
/** She runs like the ronin, but carries the brush at her side with the tip ahead, and nothing drags behind her. */
const SPRINT = {
  ...RUN,
  foot_R: steps(FLEET, -0.075, -5, 0),
  foot_L: steps(FLEET, 0.075, 5, 0.5),
  curl: still(0.8),
  // The brush lies level beside the body, its head behind, on a bent elbow, as at a sprint: held up past the shoulder it stood between the camera and the face, and with the arm straight it swept through the thigh at every stop.
  sword: [[0.02, [-74, 3, 0.65]], [0.27, [-74, -3, 0.727]], [0.52, [-83, 1, 0.864]], [0.77, [-88, 0, 0.892]]],
  blade: [[0.02, [-174, 0]], [0.27, [-179, -7]], [0.52, [-172, -5]], [0.77, [-177, 7]]],
  elbow_R: still(-72),
  // Both hands stay a hand above the hips: in a match the legs run sideways under a body that faces the rival, and a raised thigh goes wherever they go.
  hand: [[0.02, [62, -12, 0.542]], [0.27, [127, -10, 0.715]], [0.52, [67, -20, 0.54]], [0.77, [28, 2, 0.678]]],
  elbow_L: still(7),
};

const FIRST = { slash_1: [22 / 60, STROKE_1], slash_2: [22 / 60, STROKE_2] };
/** Clips of one group are one movement, cut where the next may begin. */
const GROUPS = [{ ...FIRST, slash_3: [0.5, STROKE_3] }, { ...FIRST, thrust: [0.5, LINE] }, { ...FIRST, whirl: [0.5, BURST] }];

/** Without a hat her hand may come up to the scarf around her head. */
const upright = (keys) => base({ bareheaded: still(1), ...keys });

/** The brush goes back as far as her arm is long while the sign goes out to whom she means: one line from fingers to tip. */
const CAST = upright({
  hips: [[0, POISED.hips], [6, [-0.012, 0.035, -0.088]], [20, [-0.014, 0.04, -0.094]], [27, POISED.hips]],
  hips_turn: [[0, POISED.hips_turn], [6, [2, 0, -56]], [20, [2, 0, -58]], [27, POISED.hips_turn]],
  spine: [[0, POISED.spine], [7, [1, 0, -8]], [20, [1, 0, -8]], [27, POISED.spine]],
  chest: [[0, POISED.chest], [7, [0, 0, -16]], [20, [-1, 0, -17]], [27, POISED.chest]],
  look: [[0, POISED.look], [7, [3, 0, 0]], [20, [3, 0, 0]], [27, POISED.look]],
  shoulder_L: [[0, POISED.shoulder_L], [6, [-0.02, -0.05, 0.008]], [20, [-0.022, -0.054, 0.008]], [27, POISED.shoulder_L]],
  shoulder_R: [[0, POISED.shoulder_R], [6, [0.004, 0.04, 0.006]], [20, [0.004, 0.044, 0.006]], [27, POISED.shoulder_R]],
  sword: [[0, POISED.sword], [3, [-88, -8, 0.76]], [6, [-150, 11, 0.9]], [20, [-153, 12, 0.93]], [23.5, [-88, -8, 0.76]], [27, POISED.sword]],
  blade: [[0, POISED.blade], [3, [-60, 58]], [6, [-166, 6]], [20, [-170, 3]], [23.5, [-60, 58]], [27, POISED.blade]],
  hand: [[0, POISED.hand], [3, [6, 4, 0.74]], [6, [2, 5, 0.97]], [20, [2, 6, 0.985]], [27, POISED.hand]],
  fingers: [[0, POISED.fingers], [6, [0, 46, 34]], [20, [0, 44, 34]], [27, POISED.fingers]],
  foot_L: [...step(0, 6, POISED.foot_L, [0.1, -0.35, 0, 2, 0]), ...step(20, 26, [0.1, -0.35, 0, 2, 0], POISED.foot_L)],
  foot_R: [[0, POISED.foot_R], [6, [-0.19, 0.12, 0, -58, 2]], [20, [-0.19, 0.12, 0, -58, 2]], [27, POISED.foot_R]],
});

/** She goes sideways into her own stroke: the sign parts the air and the brush draws a short line behind her. */
const DASH = upright({
  hips: [[0, [0, 0, -0.07]], [3, [0, -0.02, -0.16]], [7, [0, -0.06, -0.19]], [11, [0, -0.05, -0.16]], [14, [0.002, -0.01, -0.08]]],
  hips_turn: [[0, [6, 0, -34]], [3, [17, 0, -56]], [7, [20, 0, -60]], [11, [17, 0, -56]], [14, [6, 0, -34]]],
  spine: [[0, [4, 0, -4]], [3, [8, 0, -5]], [11, [8, 0, -5]], [14, [4, 0, -4]]],
  chest: [[0, [3, 0, -8]], [3, [6, 0, -6]], [11, [6, 0, -6]], [14, [3, 0, -8]]],
  look: [[0, [6, 0, 0]], [3, [9, 0, 0]], [11, [8, 0, 0]], [14, [5, 0, 0]]],
  shoulder_L: [[0, POISED.shoulder_L], [3, [-0.016, -0.05, 0.004]], [11, [-0.016, -0.05, 0.004]], [14, POISED.shoulder_L]],
  shoulder_R: [[0, POISED.shoulder_R], [3, [0.004, 0.04, 0.004]], [11, [0.004, 0.04, 0.004]], [14, POISED.shoulder_R]],
  sword: [[0, [-100, -30, 0.8]], [3, [-158, -14, 0.94]], [11, [-160, -13, 0.95]], [14, [-110, -28, 0.8]]],
  blade: [[0, [-120, 10]], [3, [-172, -6]], [7, [-176, -9]], [11, [-172, -5]], [14, [-130, 12]]],
  hand: [[0, [4, -2, 0.7]], [3, [2, 0, 0.95]], [11, [2, 0, 0.94]], [14, [6, -2, 0.7]]],
  fingers: [[0, [-10, 30, 36]], [3, [0, 5, 46]], [11, [0, 6, 46]], [14, [-12, 34, 34]]],
  foot_L: [[0, [0.1, -0.26, 0, 2, 0]], [3, [0.09, -0.42, 0.04, 0, -10]], [7, [0.09, -0.5, 0.045, 0, -10]], [11, [0.09, -0.42, 0.02, 0, -6]], [14, [0.1, -0.27, 0, 2, 0]]],
  foot_R: [[0, [-0.17, 0.14, 0, -50, 24]], [3, [-0.13, 0.32, 0, -50, 52]], [7, [-0.12, 0.42, 0.04, -50, 62]], [11, [-0.13, 0.36, 0.05, -50, 54]], [14, [-0.18, 0.17, 0.015, -50, 24]]],
});

/** The shaft slants across her, and the two fingers rest on it. */
const BAR = {
  hips: [0, 0.045, -0.09],
  hips_turn: [2, 0, -20],
  spine: [1, 0, -2],
  chest: [1, 0, -4],
  look: [5, 0, 0],
  shoulder_L: [-0.004, -0.02, 0.012],
  shoulder_R: [0.004, -0.02, 0.012],
  sword: [-18, -8, 0.62],
  blade: [66, 38],
  hand: [23.7, 2.7, 0.42],
  fingers: [-24, 70, 30],
};
const GUARDS = upright({
  ...Object.fromEntries(Object.entries(BAR).map(([name, value]) => [name, [[0, POISED[name]], [3, value], [19, value]]])),
  aim: [[0, 0], [3, 1]],
  hips: [[0, POISED.hips], [3, BAR.hips], [6, [0, 0.06, -0.1]], [12, [0, 0.05, -0.094]], [19, BAR.hips]],
});
/** Keys that start behind the shaft. */
const barred = (keys) => upright(Object.fromEntries(Object.entries({ ...Object.fromEntries(Object.keys(BAR).map((name) => [name, []])), ...keys }).map(([name, list]) => [name, [[0, BAR[name] ?? POISED[name]], ...list, [24, POISED[name]]]])));
/** The fingers push the shaft and lead the blow off to her right. The tip comes round and flicks after it. */
const PARRY_1 = barred({
  hips: [[3, [-0.02, 0.075, -0.1]], [7, [-0.01, 0.04, -0.09]], [11, [0.012, -0.03, -0.08]]],
  hips_turn: [[3, [1, 0, -40]], [7, [2, 0, -38]], [11, [4, 0, -14]], [16, [3, 0, -14]]],
  spine: [[3, [0, 0, -8]], [7, [0, 0, -8]], [11, [4, 0, 0]], [16, [3, 0, 0]]],
  chest: [[3, [-1, 0, -20]], [7, [0, 0, -18]], [11, [4, 0, 2]], [16, [3, 0, 2]]],
  look: [[3, [4, 0, 2]], [12, [5, 0, 0]]],
  sword: [[3, [-52, 2, 0.66]], [6, [-62, 0, 0.7]], [11, [-24, -8, 0.88]], [15, [-22, -9, 0.86]]],
  blade: [[3, [12, 70]], [6, [-40, 62]], [9, [-14, 30]], [11, [10, 6]], [15, [16, 8]]],
  hand: [[3, [-16, 16, 0.7]], [6, [-10, 10, 0.62]], [11, [20, -4, 0.5]]],
  fingers: [[3, [-50, 60, 30]], [11, [-10, 54, 22]]],
});
/** The other end of the shaft turns it away to her left, and the tip writes on from there. */
const PARRY_2 = barred({
  hips: [[3, [0.02, 0.07, -0.11]], [7, [0.012, 0.04, -0.1]], [11, [0.012, -0.03, -0.085]]],
  hips_turn: [[3, [2, 0, 4]], [7, [2, 0, 4]], [11, [4, 0, -26]], [16, [3, 0, -26]]],
  spine: [[3, [2, 0, 6]], [7, [2, 0, 6]], [11, [3, 0, -4]], [16, [3, 0, -4]]],
  chest: [[3, [2, 0, 16]], [7, [2, 0, 15]], [11, [3, 0, -8]], [16, [3, 0, -8]]],
  look: [[3, [4, 0, -2]], [12, [5, 0, 0]]],
  sword: [[3, [20, 0, 0.7]], [6, [30, -4, 0.7]], [11, [-26, -8, 0.9]], [15, [-27, -10, 0.86]]],
  blade: [[3, [92, 30]], [6, [100, 12]], [9, [50, 8]], [11, [12, 3]], [15, [8, 8]]],
  hand: [[3, [46, 14, 0.74]], [6, [50, 8, 0.72]], [11, [34, -8, 0.5]]],
  fingers: [[3, [10, 66, 20]], [11, [-4, 50, 20]]],
});

/** All of her goes back, one hand on her scarf so that it stays where it is. */
const HURT = upright({
  hips: [[0, POISED.hips], [4, [0, 0.13, -0.075]], [10, [0, 0.09, -0.07]], [18, POISED.hips]],
  hips_turn: [[0, POISED.hips_turn], [3, [-6, 0, -12]], [10, [5, 0, -18]], [18, POISED.hips_turn]],
  spine: [[0, POISED.spine], [3, [-7, 0, 2]], [10, [7, 0, 0]], [18, POISED.spine]],
  chest: [[0, POISED.chest], [4, [-9, 2, 6]], [10, [8, 0, -2]], [18, POISED.chest]],
  look: [[0, POISED.look], [2, [10, 0, -2]], [5, [-6, 4, 6]], [10, [14, 2, 2]], [18, POISED.look]],
  shoulder_L: [[0, POISED.shoulder_L], [4, [0, 0, 0.03]], [11, [0, 0, 0.026]], [18, POISED.shoulder_L]],
  shoulder_R: [[0, POISED.shoulder_R], [4, [0, 0.01, 0.02]], [18, POISED.shoulder_R]],
  sword: [[0, POISED.sword], [4, [-64, -30, 0.78]], [10, [-52, -36, 0.7]], [18, POISED.sword]],
  blade: [[0, POISED.blade], [4, [-24, 24]], [10, [-10, 16]], [18, POISED.blade]],
  hand: [[0, POISED.hand], [3, [69, 70, 0.56]], [4, [80, 70, 0.557]], [6, [72, 69.6, 0.547]], [8, [41, 64, 0.53]], [10, [28, 59, 0.52]], [12, [27, 60, 0.526]], [18, POISED.hand]],
  fingers: [[0, POISED.fingers], [4, [-70, 50, 60]], [11, [-70, 50, 60]], [18, POISED.fingers]],
  seal: [[0, 1], [3, 0], [12, 0], [18, 1]],
  curl: [[0, 0.9], [3, 0.3], [12, 0.3], [18, 0.9]],
  foot_L: [[0, POISED.foot_L], [4, [0.1, -0.24, 0, 2, -12]], [9, [0.1, -0.24, 0, 2, 0]], [18, POISED.foot_L]],
  foot_R: [...step(0, 4, POISED.foot_R, [-0.19, 0.27, 0, -50, 0]), ...step(11, 17, [-0.19, 0.27, 0, -50, 0], POISED.foot_R)],
});

/** Upright and in small steps, the brush level at her side, the sign feeling its way before her. */
const PACE = [
  [0, -0.3, 0, -6], [0.1, -0.179, 0, 0], [0.24, -0.01, 0, 2], [0.36, 0.136, 0, 14], [0.46, 0.257, 0, 34], [0.53, 0.31, 0.035, 46], [0.64, 0.2, 0.07, 36], [0.76, -0.06, 0.07, 10],
  [0.88, -0.29, 0.04, -6], [0.95, -0.35, 0.012, -9],
];
const PROWL = upright({
  hips: twice([0, -0.01, -0.068], [0, -0.01, -0.045]),
  hips_turn: swap([3, 0, -12], [0, -2, -5]),
  spine: swap([2, 0, -4], [0, 1, 4], 0.03),
  chest: swap([1, 0, -8], [0, 1, 5], 0.06),
  look: swap([5, 0, 0], [0, 0, 3], 0.1),
  sword: swap([-52, -38, 0.68], [1.5, 1.5, 0.01], 0.08),
  blade: swap([10, 1], [2, 2], 0.12),
  hand: swap([4, 0, 0.86], [9, 2, 0.02], 0.1),
  fingers: swap([2, 40, 34], [12, 4, 4], 0.14),
  foot_R: steps(PACE, -0.085, -8, 0),
  foot_L: steps(PACE, 0.085, 8, 0.5),
  knee_R: still(-8),
  knee_L: still(8),
});

/** The frame in which the brush slips from her hand. */
const LETS_GO = 7;
/**
 * The brush leaves her hand first. She holds her heart, goes to her knees and folds over them, one arm still on its way to it.
 * She steps back only a little and bows from the hips before the back follows, or her legs would come through the robe.
 */
const DEATH = upright({
  hips: [
    [0, POISED.hips], [5, [0, 0.12, -0.08]], [14, [0.01, 0.1, -0.1]], [26, [0.01, 0.06, -0.13]], [36, [0.01, -0.1, -0.32]], [42, [0.01, -0.18, -0.435]], [49, [0.01, -0.17, -0.435]],
    [56, [0.01, -0.06, -0.45]], [66, [0.02, 0.075, -0.518]], [70, [0.02, 0.075, -0.512]], [84, [0.02, 0.075, -0.52]],
  ],
  hips_turn: [[0, POISED.hips_turn], [5, [-7, 0, -12]], [14, [6, 0, -12]], [26, [12, 2, -10]], [36, [26, 2, -8]], [45, [42, 0, -6]], [56, [54, 0, -6]], [66, [56, 0, -8]], [84, [56, 0, -8]]],
  spine: [[0, POISED.spine], [5, [-8, 0, 2]], [15, [9, 0, 0]], [27, [10, 2, 0]], [36, [0, 1, 0]], [45, [-12, 0, 0]], [57, [12, 0, 0]], [67, [42, 0, 0]], [84, [45, 0, 0]]],
  chest: [[0, POISED.chest], [5, [-10, 2, 6]], [16, [12, 0, 0]], [28, [15, 2, 2]], [46, [20, 0, 2]], [58, [22, 0, 6]], [68, [18, 0, 8]], [84, [20, 0, 8]]],
  look: [[0, POISED.look], [5, [-8, 4, 6]], [16, [26, 0, -8]], [28, [34, 2, -10]], [46, [52, 0, -4]], [58, [84, 4, 0]], [68, [112, 10, 10]], [84, [114, 12, 12]]],
  shoulder_L: [[0, POISED.shoulder_L], [5, [0, 0.01, 0.03]], [18, [-0.01, -0.03, 0.01]], [84, [0, -0.01, 0.02]]],
  shoulder_R: [[0, POISED.shoulder_R], [5, [0, 0.01, 0.03]], [18, [0.004, -0.02, -0.01]], [84, [0.006, -0.03, 0.03]]],
  sword: [[0, POISED.sword], [5, [-72, -12, 0.8]], [9, [-76, -26, 0.86]], [15, [-62, -54, 0.88]], [28, [-40, -60, 0.88]], [42, [-34, -60, 0.92]], [50, [-41, -56, 0.95]], [56, [-54, -51, 0.97]], [62, [-70.6, -38, 0.916]], [67, [-76.2, -31, 0.927]], [84, [-77.7, -29, 0.919]]],
  blade: [[0, POISED.blade], [4, [0, 20]], [9, [-4, 8]], [18, [0, -10]], [30, [10, -20]], [44, [24, -12]], [56, [26, 0]], [66, [18, 2]], [84, [16, 2]]],
  hand: [[0, POISED.hand], [5, [34, 10, 0.7]], [14, [0, -14, 0.46]], [36, [0, -16, 0.46]], [48, [30, -56, 0.86]], [56, [41, -55, 0.96]], [62, [42.3, -47, 0.889]], [67, [41, -42.6, 0.8]], [84, [41.6, -41, 0.746]]],
  fingers: [[0, POISED.fingers], [5, [10, 60, 20]], [14, [-70, 20, 20]], [36, [-70, 16, 20]], [47, [0, -40, 60]], [56, [10, -4, 86]], [84, [12, -2, 86]]],
  grip: [[0, 1], [5, 1], [11, 0]],
  seal: [[0, 1], [5, 0.4], [10, 0]],
  curl: [[0, 0.9], [6, 0.3], [30, 0.3], [50, 0.08], [84, 0.05]],
  foot_L: [[0, POISED.foot_L], [5, [0.1, -0.24, 0, 2, -10]], [12, POISED.foot_L], ...step(26, 40, POISED.foot_L, [0.11, 0.29, 0, 4, 60], 0.05), [44, [0.11, 0.29, 0.012, 4, 78]], [84, [0.11, 0.29, 0.016, 4, 86]]],
  foot_R: [...step(1, 9, POISED.foot_R, [-0.15, 0.28, 0, -18, 10]), [26, [-0.15, 0.28, 0, -18, 18]], [36, [-0.15, 0.28, 0, -14, 56]], [43, [-0.15, 0.28, 0.012, -10, 78]], [84, [-0.15, 0.28, 0.016, -8, 84]]],
  knee_L: [[0, 4], [40, 6], [84, 8]],
  knee_R: [[0, -30], [30, -14], [42, 0], [84, 6]],
  knee_rise: [[24, 0], [40, -40], [84, -40]],
});

/** At rest: her feet close together, the brush upright at her shoulder, the sign before her heart. */
const EASE = {
  hips: [0, 0.006, -0.018],
  hips_turn: [1, 0, -8],
  spine: [1, 0, -2],
  chest: [1, 0, -4],
  look: [3, 0, 2],
  sword: [-50, -22, 0.76],
  blade: [-60, 90],
  hand: [6, -10, 0.5],
  fingers: [-26, 62, 24],
  foot_L: [0.085, -0.09, 0, 8, 0],
  foot_R: [-0.095, 0.01, 0, -20, 0],
  knee_L: 6,
  knee_R: -14,
};
/** A slow nod over the sign, and up again. Two breaths to a round. */
const TITLE = upright({
  ...Object.fromEntries(['foot_L', 'foot_R', 'knee_L', 'knee_R'].map((name) => [name, still(EASE[name])])),
  hips: [[0, EASE.hips], [36, [0, 0.012, -0.026]], [72, [0, 0.012, -0.026]], [124, [0, 0.004, -0.014]], [184, [0, 0.006, -0.022]]],
  hips_turn: [[0, EASE.hips_turn], [36, [2, 0, -5]], [72, [2, 0, -5]], [124, EASE.hips_turn], [184, [1, 0, -9]]],
  spine: [[0, EASE.spine], [38, [3, 0, -1]], [72, [3, 0, -1]], [126, [0, 0, -2]], [186, [2, 0, -2]]],
  chest: [[0, EASE.chest], [38, [4, 0, -2]], [72, [4, 0, -2]], [128, [-1, 0, -4]], [188, [2.4, 0, -4]]],
  look: [[0, EASE.look], [40, [20, 0, 0]], [74, [20, 0, 0]], [122, [2, 0, 2]], [188, [4, 0, 3]]],
  shoulder_L: [[0, [0, 0, 0]], [38, [-0.004, -0.02, 0.004]], [74, [-0.004, -0.02, 0.004]], [128, [0, 0, 0.006]], [188, [0, 0, -0.002]]],
  shoulder_R: [[0, [0, 0, 0]], [128, [0, 0, 0.006]], [188, [0, 0, -0.002]]],
  sword: [[0, EASE.sword], [40, [-46, -21, 0.76]], [74, [-46, -21, 0.76]], [126, [-51, -22, 0.765]], [188, [-50, -23, 0.76]]],
  blade: [[0, EASE.blade], [40, [-60, 93]], [74, [-60, 93]], [126, [-60, 89]]],
  hand: [[0, EASE.hand], [36, [4, 2, 0.56]], [74, [4, 2, 0.56]], [122, EASE.hand], [188, [7, -11, 0.5]]],
  fingers: [[0, EASE.fingers], [36, [-22, 74, 22]], [74, [-22, 74, 22]], [122, EASE.fingers]],
});

/** Di Trận: she winds up with the brush far behind her, goes sideways through her own stroke, and lands with her hand on the ground. */
const SHIFT = upright({
  hips: [[0, POISED.hips], [5, [-0.03, 0.08, -0.16]], [8, [0.02, -0.2, -0.17]], [14, [0.02, -0.22, -0.18]], [16, [0.02, -0.12, -0.5]], [20, [0.02, -0.1, -0.5]], [28, POISED.hips]],
  hips_turn: [[0, POISED.hips_turn], [5, [8, 0, -64]], [8, [14, 0, -70]], [14, [14, 0, -70]], [16, [34, 0, -20]], [20, [33, 0, -20]], [28, POISED.hips_turn]],
  spine: [[0, POISED.spine], [5, [4, 0, -8]], [8, [8, 0, -4]], [14, [8, 0, -4]], [16, [18, 0, -8]], [20, [17, 0, -8]], [28, POISED.spine]],
  chest: [[0, POISED.chest], [5, [4, 0, -20]], [8, [8, 0, 0]], [14, [8, 0, 0]], [16, [20, 0, -14]], [20, [19, 0, -14]], [28, POISED.chest]],
  look: [[0, POISED.look], [8, [8, 0, 0]], [16, [-14, 0, 0]], [20, [-14, 0, 0]], [28, POISED.look]],
  shoulder_L: [[0, POISED.shoulder_L], [8, [-0.016, -0.05, 0.004]], [16, [-0.004, -0.04, -0.05]], [20, [-0.004, -0.04, -0.05]], [28, POISED.shoulder_L]],
  shoulder_R: [[0, POISED.shoulder_R], [5, [0.004, 0.05, 0.01]], [14, [0.004, 0.04, 0.004]], [28, POISED.shoulder_R]],
  sword: [[0, POISED.sword], [5, [-138, -36, 0.9]], [8, [-150, -20, 0.94]], [14, [-150, -20, 0.94]], [17, [-128, 4, 0.92]], [20, [-124, 6, 0.9]], [28, POISED.sword]],
  blade: [[0, POISED.blade], [5, [-150, -20]], [8, [-170, -14]], [14, [-170, -14]], [17, [-140, 24]], [20, [-132, 30]], [28, POISED.blade]],
  hand: [[0, POISED.hand], [5, [2, 6, 0.8]], [8, [0, 2, 0.98]], [14, [0, 2, 0.98]], [16, [6, -76, 1]], [20, [6, -76, 1]], [28, POISED.hand]],
  fingers: [[0, POISED.fingers], [6, [0, 4, 46]], [14, [0, 2, 46]], [16, [6, -6, 60]], [20, [6, -6, 60]], [28, POISED.fingers]],
  seal: [[0, 1], [14, 1], [17, 0], [21, 0], [26, 1]],
  curl: [[0, 0.9], [14, 0.9], [17, 0.1], [21, 0.1], [27, 0.9]],
  foot_L: [[0, POISED.foot_L], [7, [0.11, -0.5, 0.03, 0, -8]], [14, [0.11, -0.5, 0.03, 0, -8]], [16, [0.14, -0.4, 0, 4, 0]], [21, [0.14, -0.4, 0, 4, 0]], ...step(21, 28, [0.14, -0.4, 0, 4, 0], POISED.foot_L, 0.02).slice(1)],
  foot_R: [[0, POISED.foot_R], [7, [-0.17, 0.34, 0.01, -50, 50]], [14, [-0.17, 0.36, 0.02, -50, 56]], [16, [-0.19, 0.36, 0, -30, 60]], [21, [-0.19, 0.34, 0, -30, 58]], [28, POISED.foot_R]],
});

/** Đại Trận: a ring over her head, then low once round with the brush on the ground, and she stands with the sign to the sky. */
const GRAND = upright({
  aim: [[0, POISED.aim], [6, 0], [52, 0], [60, POISED.aim]],
  whirl: [[0, 0], [12, 0], [15, 10], [24, 190], [28, 350], [31, 360], [60, 360]],
  hips: [[0, POISED.hips], [6, [0, 0, -0.02]], [12, [0, 0.01, -0.01]], [16, [-0.01, 0.02, -0.28]], [24, [0.01, 0, -0.32]], [28, [0.01, -0.05, -0.14]], [32, [0.01, -0.08, -0.11]], [44, [0.01, -0.07, -0.1]], [60, POISED.hips]],
  hips_turn: [[0, POISED.hips_turn], [12, [-3, 0, -20]], [16, [18, 0, -30]], [24, [18, 0, 0]], [28, [6, 0, -34]], [32, [4, 0, -40]], [44, [4, 0, -38]], [60, POISED.hips_turn]],
  spine: [[0, POISED.spine], [12, [-5, 0, -6]], [16, [13, 0, -8]], [24, [13, 0, 8]], [28, [3, 0, -6]], [32, [2, 0, -8]], [60, POISED.spine]],
  chest: [[0, POISED.chest], [12, [-8, 0, -6]], [16, [14, 0, -18]], [24, [15, 0, 14]], [28, [-3, 0, -14]], [32, [0, 0, -18]], [44, [1, 0, -16]], [60, POISED.chest]],
  look: [[0, POISED.look], [8, [-10, 0, 0]], [18, [18, 0, 0]], [28, [-8, 0, 0]], [32, [4, 0, 0]], [60, POISED.look]],
  shoulder_L: [[0, POISED.shoulder_L], [24, [0.004, 0.03, 0]], [28, [-0.01, -0.02, 0.04]], [44, [-0.01, -0.02, 0.036]], [60, POISED.shoulder_L]],
  shoulder_R: [[0, POISED.shoulder_R], [10, [0.004, 0, 0.04]], [16, [0.004, 0.03, 0]], [32, [0.004, 0.02, 0.01]], [60, POISED.shoulder_R]],
  sword: [[0, POISED.sword], [4, [-70, 40, 0.84]], [12, [-10, 74, 0.94]], [16, [-80, -46, 0.95]], [24, [-60, -48, 0.96]], [32, [-96, 34, 0.86]], [44, [-94, 30, 0.86]], [60, POISED.sword]],
  blade: [[0, POISED.blade], [3, [-90, 44]], [6, [-180, 50]], [9, [-280, 54]], [12, [-370, 60]], [16, [-450, -34]], [24, [-440, -38]], [32, [-420, 66]], [44, [-420, 62]], [60, [POISED.blade[0] - 360, POISED.blade[1]]]],
  hand: [[0, POISED.hand], [12, [40, 30, 0.7]], [18, [70, -30, 0.7]], [24, [50, 0, 0.5]], [28, [4, 76, 0.98]], [34, [4, 76, 0.98]], [44, [4, 68, 0.94]], [60, POISED.hand]],
  fingers: [[0, POISED.fingers], [12, [10, 60, 24]], [18, [70, -10, 40]], [28, [0, 86, 30]], [44, [0, 80, 30]], [60, POISED.fingers]],
  foot_L: [[0, POISED.foot_L], [12, [0.1, -0.22, 0, 2, 20]], [16, [0.2, -0.34, 0, 10, 0]], [24, [0.18, -0.3, 0.01, 10, 10]], [32, [0.12, -0.38, 0, 2, 0]], [48, [0.12, -0.38, 0, 2, 0]], ...step(48, 60, [0.12, -0.38, 0, 2, 0], POISED.foot_L, 0.02).slice(1)],
  foot_R: [[0, POISED.foot_R], [12, [-0.17, 0.1, 0, -40, 22]], [16, [-0.24, 0.24, 0, -44, 30]], [24, [-0.22, 0.2, 0.01, -40, 34]], [32, [-0.2, 0.16, 0, -54, 6]], [60, POISED.foot_R]],
});

/** Khai Trận: the sign goes out to the circle, the hand shuts, and as it bursts opens and comes back. */
const UNSEAL = upright({
  hips: [[0, POISED.hips], [6, [0, 0.03, -0.06]], [14, [0.01, -0.07, -0.13]], [22, [0.01, -0.06, -0.12]], [34, POISED.hips]],
  hips_turn: [[0, POISED.hips_turn], [6, [1, 0, -34]], [14, [5, 0, -46]], [22, [5, 0, -44]], [34, POISED.hips_turn]],
  spine: [[0, POISED.spine], [6, [0, 0, -4]], [14, [3, 0, -9]], [22, [3, 0, -8]], [34, POISED.spine]],
  chest: [[0, POISED.chest], [6, [0, 0, -14]], [14, [4, 0, -26]], [22, [4, 0, -24]], [34, POISED.chest]],
  look: [[0, POISED.look], [6, [2, 0, 0]], [14, [4, 0, 0]], [34, POISED.look]],
  shoulder_L: [[0, POISED.shoulder_L], [6, [-0.018, -0.05, 0.008]], [12, [-0.018, -0.05, 0.008]], [15, [0, 0.02, 0.004]], [34, POISED.shoulder_L]],
  shoulder_R: [[0, POISED.shoulder_R], [8, [0.004, 0.03, 0.004]], [22, [0.004, 0.03, 0.004]], [34, POISED.shoulder_R]],
  hand: [[0, POISED.hand], [6, [6, 14, 0.96]], [11, [6, 14, 0.97]], [14, [10, -2, 0.7]], [18, [16, 2, 0.6]], [24, [14, 0, 0.62]], [34, POISED.hand]],
  fingers: [[0, POISED.fingers], [6, [0, 50, 30]], [11, [0, 50, 30]], [14, [4, 66, 20]], [18, [6, 74, 20]], [24, [4, 66, 20]], [34, POISED.fingers]],
  seal: [[0, 1], [6, 1], [9, 0], [26, 0], [32, 1]],
  curl: [[0, 0.9], [6, 0.9], [9, 1], [13, 1], [16, 0], [24, 0.1], [34, 0.9]],
  sword: [[0, POISED.sword], [8, [-120, -34, 0.84]], [14, [-124, -40, 0.88]], [22, [-122, -40, 0.88]], [34, POISED.sword]],
  blade: [[0, POISED.blade], [8, [-130, -10]], [14, [-140, -24]], [22, [-140, -24]], [34, POISED.blade]],
  foot_L: [...step(0, 6, POISED.foot_L, [0.1, -0.35, 0, 2, 0], 0.02), [22, [0.1, -0.35, 0, 2, 0]], ...step(24, 34, [0.1, -0.35, 0, 2, 0], POISED.foot_L, 0.02)],
  foot_R: [[0, POISED.foot_R], [6, [-0.19, 0.12, 0, -58, 2]], [24, [-0.19, 0.12, 0, -58, 2]], [34, POISED.foot_R]],
});

/** What she does on her own, by frames as they are drawn, and whether it goes round. */
const SOLO = {
  cast: [27, CAST],
  prowl: [34, timed(PROWL, 34), true],
  dash: [14, DASH],
  guard: [19, GUARDS],
  parry_1: [24, PARRY_1],
  parry_2: [24, PARRY_2],
  shift: [28, SHIFT],
  grand: [60, GRAND],
  unseal: [34, UNSEAL],
  hurt: [18, HURT],
  death: [84, DEATH],
  title: [240, TITLE, true],
};

/** Her clips by name: poses frame by frame, see perform(). */
export function sealClips() {
  const out = {
    idle: perform(tracksOf(timed(IDLE, 2.6), 2.6), { seconds: 2.6, loop: true }),
    run: perform(tracksOf(timed(SPRINT, 0.64), 0.64), { seconds: 0.64, loop: true }),
    inscribe: perform(tracksOf(timed(INSCRIBE, 0.5)), { seconds: 0.5 }),
  };
  for (const [name, [frames, keys, loop = false]] of Object.entries(SOLO)) {
    const seconds = frames / FPS;
    out[name] = perform(tracksOf(timed(keys, 1 / FPS), loop ? seconds : 0), { seconds, loop });
  }
  for (const group of GROUPS) {
    const stanceAt = tracksOf(joined(Object.values(group), POISED));
    let from = 0;
    for (const [name, [seconds]] of Object.entries(group)) {
      out[name] ??= perform(stanceAt, { from, seconds });
      from += seconds;
    }
  }
  // Every clip says where the brush is, so that the next one takes it up again.
  for (const [name, clip] of Object.entries(out)) clip.loose = { brush: dropped(clip.poses, name === 'death' ? LETS_GO : Infinity) };
  return out;
}
