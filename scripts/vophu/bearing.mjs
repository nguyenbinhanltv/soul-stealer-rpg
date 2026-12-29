/**
 * How Võ phu bears himself between his blows: low and wide, with his weight in his hips and his hands closed. The same
 * eight clips as in ronin/bearing.mjs, by the keys of clips.mjs. His right fist is `sword` and his left one `hand`.
 */
import { step, swap, twice } from '../ronin/clips.mjs';
import { DART, held, legs, PACES, performed, resting, standing, stays, still, TURN, turning, wave } from '../ronin/bearing.mjs';
import { BARE as KEYED } from './clips.mjs';

const TAU = Math.PI * 2;
const BARE = standing(KEYED);
const bare = (keys) => ({ ...held(BARE), bareheaded: still(1), ...keys });

/** As wide as the yard allows: the left fist at the height of his shoulder, the right one by his ribs. */
const READY = {
  hips: [0, 0.012, -0.215],
  hips_turn: [4, 0, -36],
  spine: [5, 0, -4],
  chest: [8, 0, -6],
  look: [6, 0, 0],
  shoulder_L: [-0.01, -0.03, 0.006],
  shoulder_R: [0.002, 0.012, 0],
  sword: [-46, -34, 0.5],
  blade: [30, 62],
  hand: [6, 5, 0.8],
  fingers: [0, 22, 40],
  curl: 1,
  foot_L: [0.17, -0.42, 0, 4, 0],
  foot_R: [-0.28, 0.27, 0, -58, 0],
  knee_L: 12,
  knee_R: -46,
};
const STANCE = {
  ...held(READY),
  bareheaded: still(1),
  hips: wave(READY.hips, [0.008, 0.007, 0.015], 0, 2),
  hips_turn: wave(READY.hips_turn, [0.8, 0.5, 1.2], 0.06),
  spine: wave(READY.spine, [-1.1, 0, 0.6], 0.1),
  chest: wave(READY.chest, [-2.1, 0, 1.4], 0.16),
  look: wave(READY.look, [0.9, 0.4, -0.7], 0.22),
  shoulder_L: wave(READY.shoulder_L, [0.001, 0, 0.007], 0.2),
  shoulder_R: wave(READY.shoulder_R, [-0.001, 0, 0.007], 0.24),
  sword: wave(READY.sword, [1.8, 2.4, 0.014], 0.26, 2),
  blade: wave(READY.blade, [2, 2.4], 0.32),
  hand: wave(READY.hand, [2.2, 2.6, 0.018], 0.3, 2),
  fingers: wave(READY.fingers, [1.4, 3, 2], 0.36),
};

/** He rolls along: a shoulder with every step, and both hands hanging low beside him. */
const WALK = bare({
  ...legs(PACES, 0.12, 12),
  hips: twice([0, 0, -0.088], [0, 0, -0.055]).map(([t, [, back, up]]) => [t, [-0.032 * Math.cos(TAU * (t - 0.27)), back, up]]),
  hips_turn: swap([5, 0, 0], [0, 4, 9], 0.78),
  spine: swap([4, 0, 0], [0, -4, -9], 0.8),
  chest: swap([6, 0, 0], [0, -6, -12], 0.83),
  look: swap([7, 0, 0], [0, 0, 1.5], 0.8),
  shoulder_L: swap([-0.004, 0, -0.006], [0, 0.022, 0.012], 0.82),
  shoulder_R: swap([0.004, 0, -0.006], [0, -0.022, -0.012], 0.82),
  sword: swap([-84, -64, 0.86], [36, 5, -0.02], 0.84),
  blade: swap([10, -6], [6, 18], 0.9),
  hand: swap([84, -64, 0.86], [36, -5, 0.02], 0.84),
  fingers: swap([26, -64, 8], [8, -12, 0], 0.9),
});

/** Head low and fists hard back and forth, like somebody who means to go through a wall. */
const SPRINT = bare({
  ...legs(DART, 0.09, 7),
  hips: twice([0, -0.04, -0.185], [0, -0.04, -0.1]),
  hips_turn: swap([20, 0, 0], [0, -5, -14]),
  spine: swap([12, 0, 0], [0, 2, 11], 0.02),
  chest: swap([13, 0, 0], [0, 3, 17], 0.05),
  look: swap([20, 0, 0], [0, 0, -2], 0.06),
  shoulder_L: swap([0, -0.006, 0.008], [0, 0.046, 0]),
  shoulder_R: swap([0, -0.006, 0.008], [0, -0.046, 0]),
  hand: [[0.02, [84, -40, 0.56]], [0.25, [148, -22, 0.72]], [0.52, [66, -42, 0.54]], [0.75, [4, 2, 0.62]]],
  fingers: [[0.05, [26, -6, 8]], [0.28, [40, -52, 10]], [0.55, [14, 0, 8]], [0.78, [-20, 58, 8]]],
  sword: [[0.52, [-84, -40, 0.56]], [0.75, [-148, -22, 0.72]], [0.02, [-66, -42, 0.54]], [0.25, [-4, 2, 0.62]]],
  blade: [[0.55, [10, 70]], [0.78, [30, 40]], [0.05, [20, 74]], [0.28, [58, 36]]],
});

/** One knee and one fist on the ground, the other arm across his thigh. He shakes his head and pushes himself up. */
const FIST = [-0.15, -0.37, 0.075];
const STAGGER = resting(
  bare({
    hips: [[0, BARE.hips], [3, [-0.01, 0.07, -0.18]], [9, [-0.01, 0.03, -0.44]], [13, [-0.01, 0.02, -0.436]], [22, [-0.01, 0.015, -0.44]], [28, [0, 0, -0.31]], [36, BARE.hips]],
    hips_turn: [[0, BARE.hips_turn], [3, [-5, 0, -16]], [9, [38, 0, 8]], [13, [35, 0, 8]], [22, [37, 0, 8]], [28, [22, 0, -10]], [36, BARE.hips_turn]],
    spine: [[0, BARE.spine], [3, [-8, 0, 4]], [10, [19, 0, 4]], [15, [16, 0, 4]], [22, [18, 0, 4]], [29, [9, 0, 0]], [36, BARE.spine]],
    chest: [[0, BARE.chest], [3, [-16, 3, 14]], [10, [18, 0, 8]], [15, [14, 0, 8]], [22, [17, 0, 8]], [29, [9, 0, -2]], [36, BARE.chest]],
    look: [[0, BARE.look], [3, [14, 0, -2]], [5, [-4, 4, 6]], [11, [58, 0, 0]], [15, [50, 0, -14]], [18, [52, 0, 12]], [21, [46, 0, -4]], [26, [20, 0, 0]], [36, BARE.look]],
    shoulder_L: [[0, BARE.shoulder_L], [4, [0.004, 0.02, 0.034]], [11, [0, -0.02, 0.026]], [24, [0, -0.02, 0.022]], [36, BARE.shoulder_L]],
    shoulder_R: [[0, BARE.shoulder_R], [4, [-0.004, 0.02, 0.034]], [11, [0.004, -0.03, 0.02]], [24, [0.004, -0.03, 0.024]], [36, BARE.shoulder_R]],
    sword: [[0, BARE.sword], [3, [-66, -20, 0.72]], [29, [-24, -34, 0.62]], [36, BARE.sword]],
    blade: [[0, BARE.blade], [3, [20, 50]], [9, [60, 8]], [24, [60, 8]], [30, [60, 40]], [36, BARE.blade]],
    hand: [[0, BARE.hand], [3, [62, -4, 0.74]], [10, [18, -34, 0.62]], [22, [18, -34, 0.62]], [29, [18, -14, 0.6]], [36, BARE.hand]],
    fingers: [[0, BARE.fingers], [3, [24, 50, 14]], [10, [-52, -8, 40]], [22, [-52, -8, 40]], [29, [-6, 22, 26]], [36, BARE.fingers]],
    foot_L: [[0, BARE.foot_L], ...step(7, 11, BARE.foot_L, [0.17, -0.32, 0, 6, 0], 0.035), [26, [0.17, -0.32, 0, 6, 0]], ...step(31, 35.5, [0.17, -0.32, 0, 6, 0], BARE.foot_L, 0.035)],
    foot_R: [[0, BARE.foot_R], ...step(1, 7, BARE.foot_R, [-0.2, 0.42, 0, -20, 40], 0.05), [9, [-0.2, 0.42, 0, -18, 60]], [22, [-0.2, 0.42, 0, -18, 61]], ...step(25, 31, [-0.2, 0.42, 0, -20, 50], BARE.foot_R, 0.08)],
    knee_L: [[0, 4], [9, 16], [24, 16], [36, 4]],
    knee_R: [[0, -32], [8, -16], [24, -16], [34, -32]],
  }),
  'sword',
  stays(9, 24, FIST),
);

/** On his back, but not flat: both elbows caught him, his knees are bent, and he is looking at whoever did it. */
const LIES = {
  hips: [0, 0.36, -0.81],
  hips_turn: [-60, 0, 3],
  spine: [9, 0, 0],
  chest: [9, 0, 0],
  look: [-14, 0, 4],
  sword: [-150, -52, 0.76],
  blade: [10, 62],
  hand: [150, -52, 0.76],
  fingers: [30, 0, 10],
  foot_L: [0.16, -0.24, 0, 12, 0],
  foot_R: [-0.22, -0.09, 0, -22, 0],
};
/** Where his fists lie while he leans on his elbows. */
const ELBOWS = { left: [0.24, 0.55, 0.055], right: [-0.24, 0.55, 0.055] };
const leaning = (keys, from, to) => resting(resting(bare(keys), 'hand', stays(from, to, ELBOWS.left)), 'sword', stays(from, to, ELBOWS.right));
const FALL = leaning({
  hips: [[0, BARE.hips], [4, [-0.01, 0.08, -0.13]], [10, [0, 0.21, -0.22]], [14, [0, 0.3, -0.5]], [18, [0, 0.35, -0.818]], [22, [0, 0.35, -0.785]], [27, [0, 0.36, -0.815]], [32, LIES.hips]],
  hips_turn: [[0, BARE.hips_turn], [4, [-14, 0, -14]], [10, [-24, 0, -6]], [14, [-46, 0, 0]], [18, [-61, 0, 3]], [22, [-57, 0, 3]], [27, [-62, 0, 3]], [32, LIES.hips_turn]],
  spine: [[0, BARE.spine], [4, [-11, 0, 6]], [11, [14, 0, 0]], [18, [6, 0, 0]], [22, [10, 0, 0]], [32, LIES.spine]],
  chest: [[0, BARE.chest], [4, [-22, 4, 16]], [11, [16, 0, 0]], [18, [6, 0, 0]], [22, [13, 0, 0]], [32, LIES.chest]],
  look: [[0, BARE.look], [2, [14, 0, -2]], [6, [-18, 4, 8]], [12, [6, 0, 0]], [18, [-34, 0, 0]], [22, [-4, 0, 2]], [27, [-16, 0, 4]], [32, LIES.look]],
  shoulder_L: [[0, BARE.shoulder_L], [4, [0.004, 0.02, 0.034]], [18, [0, 0.02, 0.03]], [32, [0, 0.03, 0.03]]],
  shoulder_R: [[0, BARE.shoulder_R], [4, [-0.004, 0.02, 0.034]], [18, [0, 0.02, 0.03]], [32, [0, 0.03, 0.03]]],
  sword: [[0, BARE.sword], [4, [-72, -10, 0.74]], [10, [-70, 14, 0.8]], [14, [-108, -14, 0.8]], [18, LIES.sword], [32, LIES.sword]],
  blade: [[0, BARE.blade], [4, [20, 52]], [10, [20, 74]], [18, LIES.blade], [32, LIES.blade]],
  hand: [[0, BARE.hand], [4, [66, 0, 0.76]], [10, [66, 18, 0.8]], [14, [108, -14, 0.8]], [18, LIES.hand], [32, LIES.hand]],
  fingers: [[0, BARE.fingers], [4, [24, 50, 14]], [10, [50, 50, 20]], [18, LIES.fingers], [32, LIES.fingers]],
  curl: [[0, 1], [5, 0.3], [12, 0.2], [18, 0.6], [32, 0.8]],
  foot_L: [[0, BARE.foot_L], [8, [0.13, -0.3, 0, -2, -10]], [13, [0.14, -0.32, 0.1, 2, -20]], [18, [0.15, -0.35, 0.2, 8, -18]], [23, [0.16, -0.28, 0.07, 11, -10]], [27, LIES.foot_L], [32, LIES.foot_L]],
  foot_R: [[0, BARE.foot_R], ...step(1, 7, BARE.foot_R, [-0.23, 0.3, 0, -44, 0], 0.05), [9, [-0.23, 0.3, 0, -42, 14]], [13, [-0.22, 0.06, 0.07, -30, 4]], [17, [-0.22, -0.13, 0.15, -22, -10]], [20, [-0.22, -0.12, 0.08, -22, -8]], [24, LIES.foot_R], [32, LIES.foot_R]],
  knee_L: [[0, 4], [18, 12], [32, 16]],
  knee_R: [[0, -32], [18, -18], [32, -20]],
  knee_rise: [[3, 0], [12, 58], [32, 60]],
}, 18, 32);

/** He rolls forward over his heels, puts both fists down before his feet, and is up with one push. */
const PRESS = { right: [-0.17, -0.38, 0.075], left: [0.17, -0.4, 0.075] };
const GET_UP = resting(
  resting(
    leaning({
      hips: [[0, LIES.hips], [5, [0, 0.36, -0.78]], [11, [0, 0.27, -0.605]], [17, [0, 0.08, -0.54]], [22, [0, 0.03, -0.545]], [24, [0, 0.02, -0.53]], [29, [0, -0.01, -0.12]], [33, [0.002, 0, -0.15]], [40, BARE.hips]],
      hips_turn: [[0, LIES.hips_turn], [5, [-50, 0, 2]], [11, [-14, 0, -2]], [17, [38, 0, -8]], [22, [48, 0, -12]], [24, [46, 0, -12]], [29, [12, 0, -22]], [40, BARE.hips_turn]],
      spine: [[0, LIES.spine], [6, [14, 0, 0]], [17, [18, 0, 0]], [23, [20, 0, 0]], [30, [4, 0, -4]], [40, BARE.spine]],
      chest: [[0, LIES.chest], [6, [16, 0, 0]], [17, [18, 0, 2]], [23, [20, 0, 2]], [30, [5, 0, -6]], [40, BARE.chest]],
      look: [[0, LIES.look], [8, [4, 0, 0]], [17, [36, 0, 0]], [23, [34, 0, 0]], [29, [6, 0, 0]], [40, BARE.look]],
      shoulder_L: [[0, [0, 0.03, 0.03]], [10, [0, 0, 0.01]], [18, [0, -0.03, 0.016]], [24, [0, -0.03, 0.01]], [40, BARE.shoulder_L]],
      shoulder_R: [[0, [0, 0.03, 0.03]], [10, [0, 0, 0.01]], [18, [0, -0.03, 0.016]], [24, [0, -0.03, 0.01]], [40, BARE.shoulder_R]],
      sword: [[0, LIES.sword], [6, [-140, -46, 0.78]], [10, [-70, -42, 0.72]], [28, [-34, -44, 0.66]], [33, [-34, -20, 0.52]], [40, BARE.sword]],
      blade: [[0, LIES.blade], [10, [50, 40]], [15, [60, 8]], [24, [60, 8]], [31, [58, 40]], [40, BARE.blade]],
      hand: [[0, LIES.hand], [6, [140, -46, 0.78]], [11, [60, -40, 0.7]], [28, [36, -40, 0.68]], [33, [20, -8, 0.6]], [40, BARE.hand]],
      fingers: [[0, LIES.fingers], [10, [-10, -40, 20]], [15, [0, -72, 10]], [24, [0, -72, 10]], [31, [4, 10, 24]], [40, BARE.fingers]],
      curl: [[0, 0.8], [8, 1]],
      foot_L: [[0, LIES.foot_L], ...step(5, 12, LIES.foot_L, [0.16, -0.14, 0, 12, 10], 0.03), [18, [0.16, -0.14, 0, 12, 24]], [23, [0.16, -0.14, 0, 10, 30]], ...step(24, 32, [0.16, -0.14, 0, 6, 30], BARE.foot_L, 0.04)],
      foot_R: [[0, LIES.foot_R], ...step(8, 15, LIES.foot_R, [-0.2, 0.1, 0, -28, 20], 0.04), [18, [-0.2, 0.1, 0, -28, 34]], [23, [-0.2, 0.1, 0, -28, 40]], ...step(24.5, 33, [-0.2, 0.1, 0, -36, 36], BARE.foot_R, 0.05)],
      knee_L: [[0, 16], [16, 22], [24, 20], [34, 4]],
      knee_R: [[0, -20], [16, -34], [40, -32]],
      knee_rise: [[0, 60], [11, 40], [17, 0]],
    }, 0, 4),
    'sword',
    stays(15, 24, PRESS.right),
  ),
  'hand',
  stays(15, 24, PRESS.left),
);

export const vophuBearing = (only) =>
  performed(
    {
      stance: [96, STANCE, true],
      walk: [60, WALK, true],
      sprint: [30, SPRINT, true],
      // The foot he stands on grinds the ground.
      turn_l: [TURN.frames, bare(turning(1, BARE, { dip: 0.05, trails: 0.25, grinds: 0.7 }))],
      turn_r: [TURN.frames, bare(turning(-1, BARE, { dip: 0.05, trails: 0.25, grinds: 0.7 }))],
      stagger: [36, STAGGER],
      fall: [32, FALL],
      get_up: [40, GET_UP],
    },
    only,
  );
