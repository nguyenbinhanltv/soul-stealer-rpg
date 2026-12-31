/**
 * How Trận sư bears herself between her strokes: upright and in small steps, the brush as the end of her arm. The same
 * eight clips as in ronin/bearing.mjs, by the keys of clips.mjs. Her legs stay inside her robe, so she bows from the hips.
 */
import { step, swap, twice } from '../ronin/clips.mjs';
import { DART, held, legs, performed, resting, shorter, standing, stays, still, TURN, turning, wave } from '../ronin/bearing.mjs';
import { POISED as KEYED } from './clips.mjs';
import { dropped } from './drop.mjs';

const TAU = Math.PI * 2;
const POISED = standing(KEYED);
const upright = (keys) => ({ ...held(POISED), bareheaded: still(1), ...keys });

/** Side-on: the brush raised behind her shoulder, and the sign held out to whom she means. */
const READY = {
  hips: [0, 0.016, -0.11],
  hips_turn: [2, 0, -50],
  spine: [2, 0, -5],
  chest: [1, 0, -7],
  look: [4, 0, 0],
  shoulder_L: [-0.012, -0.034, 0.006],
  shoulder_R: [0, 0.024, 0.008],
  sword: [-116, 8, 0.6],
  blade: [-150, 58],
  hand: [6, 1, 0.84],
  fingers: [-4, 44, 34],
  curl: 0.9,
  seal: 1,
  foot_L: [0.09, -0.3, 0, 2, 0],
  foot_R: [-0.16, 0.17, 0, -58, 4],
  knee_L: 2,
  knee_R: -40,
};
const STANCE = {
  ...held(READY),
  bareheaded: still(1),
  hips: wave(READY.hips, [0.005, 0.004, 0.008], 0, 2),
  hips_turn: wave(READY.hips_turn, [0.4, 0.4, 1], 0.06),
  spine: wave(READY.spine, [-0.7, 0, 0.5], 0.1),
  chest: wave(READY.chest, [-1.6, 0, 1], 0.16),
  look: wave(READY.look, [0.7, 0.5, -0.9], 0.22),
  shoulder_L: wave(READY.shoulder_L, [0.001, 0, 0.005], 0.2),
  shoulder_R: wave(READY.shoulder_R, [-0.001, 0, 0.005], 0.24),
  sword: wave(READY.sword, [1.4, 1.6, 0.008], 0.26),
  // The tip still writes its eight, smaller and quicker.
  blade: Array.from({ length: 16 }, (_, k) => [k / 16, [READY.blade[0] + 4 * Math.sin((TAU * k) / 16), READY.blade[1] + 2.4 * Math.sin((TAU * k) / 8)]]),
  hand: wave(READY.hand, [1.6, 1.8, 0.01], 0.3),
  fingers: wave(READY.fingers, [1.5, 2.4, 2], 0.36),
};

/** How far behind her a foot of hers is while it stands at a walk: it goes back evenly, just as fast as the ground does. */
const trodden = (t) => -0.3112 + 0.9595 * t;
/**
 * PACES in her short steps, and even from the heel's touch until the toes are off, so that no foot slides under her robe. Heels are round: a raised foot must sink to touch.
 * And it is over its spot before it is 2 cm from the ground, where footing.ts takes hold of it: held short of that, it would stumble.
 */
const TREAD = [
  [0, trodden(0), -0.0065, -13], [0.06, trodden(0.06), -0.002, -3.4], [0.1, trodden(0.1), 0, 0], [0.25, trodden(0.25), 0, 0], [0.4, trodden(0.4), 0, 4.2], [0.5, trodden(0.5), 0, 18.6], [0.58, trodden(0.58), 0, 35.4],
  [0.605, trodden(0.605), 0.003, 42], [0.635, 0.293, 0.018, 45.6], [0.72, 0.195, 0.0555, 35.4], [0.82, -0.0666, 0.0555, 8.4], [0.907, -0.309, 0.0316, -5], [0.956, -0.349, 0.02, -8.5],
];
/** At a walk she carries the brush upright beside her like a staff, and the left hand rests before her belt. */
const WALK = upright({
  ...legs(TREAD, 0.062, 5),
  // As high as her legs let her: any higher, and the hind leg is drawn out straight before its heel is up.
  hips: twice([0, 0, -0.028], [0, 0, -0.011]).map(([t, [, back, up]]) => [t, [-0.016 * Math.cos(TAU * (t - 0.27)), back, up]]),
  hips_turn: swap([2, 0, 0], [0, 3, 6], 0.78),
  spine: swap([1, 0, 0], [0, -2, -5], 0.8),
  chest: swap([1, 0, -2], [0, -1, -4], 0.82),
  look: swap([4, 0, 0], [0, 0, 1.5], 0.8),
  // Beside her, not behind: standing and running she has it before her, and between the two every joint takes its shortest way, which led through her hips.
  sword: swap([-87, -12, 0.703], [-3, 2, 0.004], 0.82),
  blade: swap([107, 82], [3, 2], 0.88),
  elbow_R: still(-10),
  // Clear of the belt and the coat of both of them: from inside, relief.mjs would lead the hand out another way in every other step.
  hand: swap([14, -32, 0.57], [3, 1.6, 0.008], 0.84),
  fingers: swap([-60, 10, 12], [3, 3, 2], 0.88),
  elbow_L: still(16),
  seal: still(0),
  curl: still(0.35),
});

/** Even now her back is straight. The brush lies level beside her, its head behind, on a bent elbow: with the arm drawn back it broke the wrist and swept through the thigh at every stop. The robe flies. */
const SPRINT = upright({
  ...legs(shorter(DART, 0.88), 0.066, 4),
  hips: twice([0, -0.02, -0.13], [0, -0.02, -0.06]),
  hips_turn: swap([17, 0, -8], [0, -3, -10]),
  spine: swap([4, 0, -4], [0, 1, 6], 0.02),
  chest: swap([1, 0, -8], [0, 1, 7], 0.05),
  look: swap([7, 0, 0], [0, 0, -1], 0.06),
  shoulder_L: swap([-0.004, -0.012, 0.004], [0, 0.014, 0]),
  shoulder_R: still([0, 0.036, 0]),
  sword: swap([-80, -8, 0.685], [2, 2, 0.005], 0.08),
  blade: swap([-163, -1], [2.5, 3], 0.16),
  elbow_R: still(-47),
  // The free arm swings against the leg on its side, up to the chest before her and past the hip behind.
  hand: [[0.02, [42, -18, 0.586]], [0.27, [126, -18, 0.664]], [0.52, [70, -36, 0.57]], [0.77, [20, 14, 0.658]]],
  elbow_L: still(-9),
  fingers: [[0.05, [22, -16, 8]], [0.3, [60, -48, 10]], [0.55, [24, -22, 8]], [0.8, [-6, 34, 6]]],
  curl: still(0.8),
});

/** Bent over the brush, which stands on its hair like a staff, with the other hand on her heart. */
const STAFF = { fist: [-0.17, -0.37, 0.49], tip: [-0.2, -0.45, 0.085] };
const RAD = Math.PI / 180;
const leant = [Math.atan2(STAFF.tip[0] - STAFF.fist[0], STAFF.fist[1] - STAFF.tip[1]) / RAD, -Math.asin((STAFF.fist[2] - STAFF.tip[2]) / Math.hypot(...STAFF.fist.map((v, i) => v - STAFF.tip[i]))) / RAD];
const STAGGER = resting(
  upright({
    hips: [[0, POISED.hips], [3, [0, 0.07, -0.08]], [10, [0, 0.11, -0.29]], [14, [0, 0.105, -0.28]], [22, [0, 0.105, -0.29]], [29, [0, 0.04, -0.15]], [36, POISED.hips]],
    hips_turn: [[0, POISED.hips_turn], [3, [-6, 0, -12]], [10, [40, 0, -14]], [14, [37, 0, -14]], [22, [40, 0, -14]], [29, [16, 0, -18]], [36, POISED.hips_turn]],
    spine: [[0, POISED.spine], [3, [-7, 0, 2]], [11, [16, 0, 0]], [15, [12, 0, 0]], [22, [15, 0, 0]], [29, [7, 0, -2]], [36, POISED.spine]],
    chest: [[0, POISED.chest], [3, [-9, 2, 6]], [11, [15, 0, 4]], [15, [10, 0, 4]], [22, [14, 0, 4]], [29, [6, 0, -4]], [36, POISED.chest]],
    look: [[0, POISED.look], [3, [12, 0, -2]], [5, [-4, 4, 6]], [12, [56, 0, 4]], [16, [48, 3, 0]], [22, [54, 0, 4]], [29, [16, 0, 0]], [36, POISED.look]],
    shoulder_L: [[0, POISED.shoulder_L], [10, [-0.006, -0.03, 0.012]], [24, [-0.006, -0.03, 0.012]], [36, POISED.shoulder_L]],
    shoulder_R: [[0, POISED.shoulder_R], [10, [0.004, -0.03, 0.02]], [24, [0.004, -0.03, 0.02]], [36, POISED.shoulder_R]],
    sword: [[0, POISED.sword], [3, [-74, -20, 0.86]], [6, [-56, -26, 0.94]], [31, [-40, -30, 0.64]], [36, POISED.sword]],
    blade: [[0, POISED.blade], [3, [-60, 40]], [6, [-80, 0]], [9, leant], [26, leant], [31, [0, 10]], [36, POISED.blade]],
    aim: [[4, 0], [9, 1], [26, 1], [31, 0]],
    hand: [[0, POISED.hand], [3, [34, 8, 0.66]], [10, [-4, -14, 0.44]], [24, [-4, -14, 0.44]], [36, POISED.hand]],
    fingers: [[0, POISED.fingers], [3, [10, 60, 20]], [10, [-70, 16, 20]], [24, [-70, 16, 20]], [36, POISED.fingers]],
    seal: [[0, 1], [4, 0], [25, 0], [34, 1]],
    curl: [[0, 0.9], [4, 0.3], [25, 0.3], [36, 0.9]],
    foot_L: [[0, POISED.foot_L], [36, POISED.foot_L]],
    foot_R: [[0, POISED.foot_R], ...step(1, 8, POISED.foot_R, [-0.17, 0.27, 0, -34, 8], 0.04), [11, [-0.17, 0.27, 0, -30, 26]], [23, [-0.17, 0.27, 0, -30, 28]], ...step(25, 33, [-0.17, 0.27, 0, -34, 16], POISED.foot_R, 0.03)],
    knee_R: [[0, -30], [10, -20], [24, -20], [34, -30]],
  }),
  'sword',
  stays(9, 26, STAFF.fist),
);

/** Down on both knees. One hand catches her, the other still has the brush, which lies along the ground. */
const KNEELS = {
  hips: [0.01, -0.12, -0.47],
  hips_turn: [46, 0, -8],
  spine: [4, 0, 2],
  chest: [14, 0, 4],
  look: [44, 0, 0],
  sword: [-46, -56, 0.95],
  blade: [22, -3],
  hand: [26, -58, 0.95],
  fingers: [12, -4, 86],
  foot_L: [0.11, 0.29, 0.014, 4, 82],
  foot_R: [-0.15, 0.28, 0.014, -10, 82],
};
const PALMS = { left: [0.15, -0.44, 0.03], right: [-0.2, -0.38, 0.055] };
const knelt = (keys, from, to) => resting(resting(upright(keys), 'hand', stays(from, to, PALMS.left)), 'sword', stays(from, to, PALMS.right));
const FALL = knelt(
  {
    hips: [[0, POISED.hips], [4, [0, 0.11, -0.075]], [10, [0.01, 0.08, -0.13]], [14, [0.01, -0.03, -0.31]], [18, [0.01, -0.12, -0.475]], [22, [0.01, -0.11, -0.45]], [27, [0.01, -0.12, -0.472]], [32, KNEELS.hips]],
    hips_turn: [[0, POISED.hips_turn], [4, [-8, 0, -12]], [10, [8, 0, -12]], [14, [26, 0, -10]], [18, [44, 0, -8]], [22, [43, 0, -8]], [32, KNEELS.hips_turn]],
    spine: [[0, POISED.spine], [4, [-8, 0, 2]], [11, [10, 0, 0]], [16, [-2, 0, 0]], [22, [6, 0, 2]], [32, KNEELS.spine]],
    chest: [[0, POISED.chest], [4, [-10, 2, 6]], [11, [14, 0, 0]], [18, [18, 0, 2]], [23, [11, 0, 4]], [32, KNEELS.chest]],
    look: [[0, POISED.look], [2, [10, 0, -2]], [6, [-8, 4, 6]], [12, [20, 0, 0]], [19, [60, 0, 0]], [24, [40, 0, 0]], [32, KNEELS.look]],
    shoulder_L: [[0, POISED.shoulder_L], [10, [0, -0.01, 0.03]], [18, [-0.004, -0.03, 0.026]], [32, [-0.004, -0.03, 0.02]]],
    shoulder_R: [[0, POISED.shoulder_R], [10, [0, -0.01, 0.03]], [18, [0.004, -0.03, 0.026]], [32, [0.004, -0.03, 0.02]]],
    sword: [[0, POISED.sword], [4, [-68, -14, 0.78]], [10, [-64, 10, 0.84]], [14, [-52, -30, 0.9]], [32, KNEELS.sword]],
    blade: [[0, POISED.blade], [4, [-24, 24]], [10, [-30, 46]], [14, [-4, 14]], [18, KNEELS.blade], [32, KNEELS.blade]],
    aim: [[14, 0], [18, 1], [32, 1]],
    hand: [[0, POISED.hand], [4, [34, 4, 0.66]], [10, [30, 8, 0.78]], [14, [22, -28, 0.9]], [32, KNEELS.hand]],
    fingers: [[0, POISED.fingers], [4, [10, 60, 20]], [10, [14, 40, 50]], [15, [12, 6, 80]], [18, KNEELS.fingers], [32, KNEELS.fingers]],
    seal: [[0, 1], [5, 0]],
    curl: [[0, 0.9], [5, 0.2], [18, 0.05], [32, 0.12]],
    foot_L: [[0, POISED.foot_L], [4, [0.1, -0.24, 0, 2, -8]], [7, POISED.foot_L], ...step(8, 16, POISED.foot_L, [0.11, 0.29, 0, 4, 58], 0.05), [19, [0.11, 0.29, 0.012, 4, 80]], [32, KNEELS.foot_L]],
    foot_R: [[0, POISED.foot_R], ...step(1, 7, POISED.foot_R, [-0.15, 0.28, 0, -20, 10], 0.04), [11, [-0.15, 0.28, 0, -16, 34]], [17, [-0.15, 0.28, 0.01, -11, 76]], [32, KNEELS.foot_R]],
    knee_L: [[0, 4], [16, 6]],
    knee_R: [[0, -30], [12, -10], [18, 2]],
    knee_rise: [[8, 0], [16, -40], [32, -40]],
  },
  18,
  32,
);

/** One foot comes forward; from that knee she draws a single stroke across whoever is near, and rises after it. */
const GET_UP = knelt(
  {
    hips: [[0, KNEELS.hips], [6, [0.01, -0.06, -0.45]], [12, [0.01, 0.05, -0.43]], [20, [0.01, 0.06, -0.425]], [24, [0.01, 0.05, -0.4]], [32, [0.006, 0.02, -0.16]], [40, POISED.hips]],
    hips_turn: [[0, KNEELS.hips_turn], [6, [34, 0, -12]], [12, [14, 0, -26]], [18, [12, 0, -8]], [24, [10, 0, -6]], [32, [6, 0, -18]], [40, POISED.hips_turn]],
    spine: [[0, KNEELS.spine], [6, [6, 0, 0]], [12, [6, 0, -8]], [18, [6, 0, 4]], [24, [5, 0, 6]], [40, POISED.spine]],
    chest: [[0, KNEELS.chest], [6, [12, 0, 0]], [12, [6, 0, -20]], [18, [7, 0, 8]], [24, [5, 0, 14]], [32, [3, 0, 0]], [40, POISED.chest]],
    look: [[0, KNEELS.look], [7, [22, 0, 0]], [13, [8, 0, 0]], [40, POISED.look]],
    shoulder_L: [[0, [-0.004, -0.03, 0.02]], [10, [0, 0, 0.01]], [40, POISED.shoulder_L]],
    shoulder_R: [[0, [0.004, -0.03, 0.02]], [12, [-0.006, 0.02, 0]], [18, [0.016, -0.04, 0.004]], [30, POISED.shoulder_R]],
    sword: [[0, KNEELS.sword], [9, [-88, -40, 0.92]], [12, [-92, -26, 0.86]], [16, [-40, -22, 0.92]], [20, [16, -20, 0.92]], [24, [38, -16, 0.84]], [32, [0, -24, 0.62]], [40, POISED.sword]],
    blade: [[0, KNEELS.blade], [5, [-10, -5]], [9, [-88, -8]], [12, [-98, -8]], [16, [-34, -14]], [20, [34, -12]], [24, [66, 0]], [32, [34, 44]], [40, POISED.blade]],
    aim: [[0, 1], [10, 0]],
    hand: [[0, KNEELS.hand], [12, [20, -24, 0.56]], [18, [40, -20, 0.58]], [26, [30, -16, 0.54]], [40, POISED.hand]],
    fingers: [[0, KNEELS.fingers], [4, [12, -8, 84]], [12, [-6, 30, 40]], [26, [-12, 46, 26]], [40, POISED.fingers]],
    seal: [[4, 0], [12, 1]],
    curl: [[0, 0.12], [4, 0.1], [12, 0.6], [30, 0.9]],
    foot_L: [[0, KNEELS.foot_L], [2, [0.11, 0.29, 0, 4, 60]], ...step(3, 12, [0.11, 0.29, 0, 4, 60], POISED.foot_L, 0.06), [40, POISED.foot_L]],
    foot_R: [[0, KNEELS.foot_R], [12, [-0.15, 0.28, 0.008, -14, 76]], [23, [-0.15, 0.28, 0, -18, 62]], [28, [-0.15, 0.28, 0, -26, 36]], ...step(30, 38, [-0.15, 0.28, 0, -30, 24], POISED.foot_R, 0.03)],
    knee_L: [[0, 6], [12, 4]],
    knee_R: [[0, 2], [24, -6], [38, -30]],
    knee_rise: [[0, -40], [10, 0]],
  },
  0,
  5,
);

export function transuBearing(only) {
  const out = performed(
    {
      stance: [96, STANCE, true],
      walk: [60, WALK, true],
      sprint: [30, SPRINT, true],
      turn_l: [TURN.frames, upright(turning(1, POISED, { dip: 0.004, trails: 0.4, lift: 0.03, grinds: 0.6 }))],
      turn_r: [TURN.frames, upright(turning(-1, POISED, { dip: 0.004, trails: 0.4, lift: 0.03, grinds: 0.6 }))],
      stagger: [36, STAGGER],
      fall: [32, FALL],
      get_up: [40, GET_UP],
    },
    only,
  );
  // The brush stays in her hand, and every clip has to say so.
  for (const clip of Object.values(out)) clip.loose = { brush: dropped(clip.poses, Infinity) };
  return out;
}
