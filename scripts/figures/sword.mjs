/**
 * The clips of the new swordsman and swordswoman: those of ronin.glb, and in their place what is put right for thicker
 * clothes. The keys in scripts/ronin/ stay as they are, for that file is pinned by its hash (tests/ue5-assets.test.mjs).
 */
import { BEARING, clipOf, GET_UP, roninBearing } from '../ronin/bearing.mjs';
import { allClips, RUN, steps, twice } from '../ronin/clips.mjs';

/** How high the hips are at a walk, by share of the cycle: lowest while both feet are down, highest over the leg he stands on, which is then all but straight. */
const UPRIGHT = [[0.04, -0.056], [0.33, -0.014], [0.54, -0.056], [0.83, -0.014]];

/** Keys of a loop that swing about a value, every axis as far as its `reach` and to its own time. */
const swung = (center, reach, peaks) => Array.from({ length: 8 }, (_, k) => [k / 8, center.map((c, i) => c + reach[i] * Math.cos(2 * Math.PI * (k / 8 - peaks[i])))]);

/**
 * The way of a foot at a run, as in clips.mjs. The heel does not reach his seat. The foot is held up in front of him, and
 * by the time it comes down it goes back as fast as the ground does, so that it need not slide. The knee stays a little
 * bent, or the leg would snap when it is at its end.
 */
const STRIDE = [
  [0, -0.44, 0, 1], [0.05, -0.27, 0, 0], [0.1, -0.1, 0, 7], [0.15, 0.07, 0, 27], [0.2, 0.24, 0, 54], [0.245, 0.375, 0.052, 70], [0.31, 0.445, 0.2, 90],
  [0.4, 0.25, 0.285, 82], [0.5, -0.06, 0.295, 60], [0.6, -0.37, 0.285, 28], [0.71, -0.555, 0.26, 0], [0.81, -0.633, 0.19, -5], [0.88, -0.636, 0.125, -5],
  [0.94, -0.586, 0.06, -3.5], [0.975, -0.5165, 0.024, -1.5],
];

/** And at a sprint. He pushes off until his toes leave the ground, which takes them back as fast as the ground goes. */
const DASH = [
  [0, -0.5, 0, 1], [0.06, -0.308, 0, 0], [0.12, -0.116, 0, 12], [0.18, 0.076, 0, 32], [0.235, 0.252, 0, 56], [0.28, 0.375, 0.065, 68], [0.35, 0.455, 0.185, 86],
  [0.44, 0.3, 0.285, 80], [0.54, -0.02, 0.268, 57], [0.64, -0.38, 0.25, 23], [0.75, -0.587, 0.215, -1], [0.8, -0.63, 0.178, -4], [0.87, -0.658, 0.116, -5],
  [0.93, -0.636, 0.069, -4], [0.97, -0.58, 0.031, -1.5],
];

/**
 * How he carries the drawn sword in one hand. An arm that hangs has its thumb in front, so the blade leaves the fist
 * forward, with its edge down; to trail it behind him he would have to wring the whole arm. At a walk the point hangs
 * about 45 degrees down, as when a swordsman has shaken his blade clean. At a run the elbow bends and the point comes up.
 * The arm swings against the leg beside it: the shoulder first, then the elbow, then the blade.
 */
const CARRY = {
  walk: { sword: swung([-108, -53, 0.98], [-18, 7, 0], [0.04, 0.04, 0.04]), blade: swung([-10, -42], [0, -7], [0.07, 0.07]) },
  run: { sword: swung([-118, -42, 0.865], [-25, 7, 0.014], [0.87, 0.87, 0.95]), blade: swung([-16, -18], [0, -4], [0.03, 0.03]) },
  sprint: { sword: swung([-116, -43, 0.88], [-26, 8, 0.005], [0.85, 0.85, 1]), blade: swung([-16, -14], [-5, -7], [0.91, 0.91]) },
};

/** What is put right for the new figures, by clip. */
const OWN = () => ({
  // Both feet slid when they came down, and never quite reached the ground.
  run: clipOf(38, { ...RUN, ...CARRY.run, foot_R: steps(STRIDE, -0.075, -5, 0), foot_L: steps(STRIDE, 0.075, 5, 0.5) }, true),
  // He bounced faster than anything falls, and his feet slid.
  sprint: clipOf(
    BEARING.sprint[0],
    {
      ...BEARING.sprint[1],
      ...CARRY.sprint,
      hips: twice([0, -0.02, -0.15], [0, -0.02, -0.1]),
      foot_R: steps(DASH, -0.075, -5, 0),
      foot_L: steps(DASH, 0.075, 5, 0.5),
    },
    true,
  ),
  // With his hips low he went on bent knees, and no foot pushed him off.
  walk: clipOf(
    BEARING.walk[0],
    { ...BEARING.walk[1], ...CARRY.walk, hips: UPRIGHT.map(([t, up]) => [t, [-0.018 * Math.cos(2 * Math.PI * (t - 0.27)), 0, up]]) },
    true,
  ),
  // Between lying and squatting his hand goes over the raised knee, not through it.
  get_up: clipOf(40, { ...GET_UP, sword: [...GET_UP.sword.filter(([f]) => f < 10), [11, [-84, -10, 0.92]], [14, [-60, 6, 0.9]], [17, [-30, 0, 0.92]], [20, [-4, -24, 0.92]], ...GET_UP.sword.filter(([f]) => f >= 22)] }),
});

export const swordClips = () => ({ ...allClips(), ...roninBearing(), ...OWN() });
