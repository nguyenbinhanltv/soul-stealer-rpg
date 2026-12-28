/**
 * What an array master does with her brush, as keys for the stances of the ronin (see GUARD in
 * ronin/stance.mjs). `sword` is the hand that holds the brush and `blade` where its tip points; the
 * left hand makes the sign that commands what she writes. Strokes land at 0.34 of a clip, the
 * circle is closed at 0.8.
 */
import { GUARD, perform, tracksOf } from '../ronin/stance.mjs';

const TAU = Math.PI * 2;
const still = (value) => [[0, value]];
function wave(center, swell, phase = 0, beats = 1, steps = 8) {
  return Array.from({ length: steps * beats }, (_, k) => [k / (steps * beats), center.map((c, i) => c + swell[i] * Math.sin(TAU * (k / steps - phase)))]);
}

/** She stands tall and a little aside, the brush up before her shoulder, two fingers of the left hand before her heart. */
const POISED = {
  hips: [0.004, 0.012, -0.05],
  hips_turn: [2, 0, -22],
  spine: [2, 0, -3],
  chest: [2, 0, -8],
  look: [4, 0, -1],
  shoulder_L: [0, 0, 0.002],
  shoulder_R: [0, 0, 0.002],
  sword: [-36, -26, 0.6],
  blade: [6, 50],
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
  blade: Array.from({ length: 16 }, (_, k) => [k / 16, [6 + 5 * Math.sin((TAU * k) / 16), 50 + 3 * Math.sin((TAU * k) / 8)]]),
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
  blade: [[0, AFTER_2.blade], [0.09, [-96, 40]], [0.16, [-170, 50]], [0.22, [-250, 56]], [0.28, [-340, 40]], [0.35, [-360, -42]], [0.6, [-360, -46]], [0.82, [-356, 10]], [1, [-354, 50]]],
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

const FIRST = { slash_1: [22 / 60, STROKE_1], slash_2: [22 / 60, STROKE_2] };
/** Clips of one group are one movement, cut where the next may begin. */
const GROUPS = [{ ...FIRST, slash_3: [0.5, STROKE_3] }, { ...FIRST, thrust: [0.5, LINE] }, { ...FIRST, whirl: [0.5, BURST] }];

function joined(clips) {
  const out = {};
  for (const channel of new Set(clips.flatMap(([, keys]) => Object.keys(keys)))) {
    let from = 0;
    out[channel] = [];
    for (const [seconds, keys] of clips) {
      const rest = POISED[channel] ?? GUARD[channel];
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

/** Her clips by name: poses frame by frame, see perform(). */
export function sealClips() {
  const out = {
    idle: perform(tracksOf(timed(IDLE, 2.6), 2.6), { seconds: 2.6, loop: true }),
    inscribe: perform(tracksOf(timed(INSCRIBE, 0.5)), { seconds: 0.5 }),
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
