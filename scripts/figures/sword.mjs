/**
 * The clips of the new swordsman and swordswoman: those of ronin.glb, and in their place what is put right for thicker
 * clothes. The keys in scripts/ronin/ stay as they are, for that file is pinned by its hash (tests/ue5-assets.test.mjs).
 */
import { clipOf, GET_UP, roninBearing } from '../ronin/bearing.mjs';
import { allClips } from '../ronin/clips.mjs';

/** What is put right for the new figures, by clip. */
const OWN = () => ({
  // Between lying and squatting his hand goes over the raised knee, not through it.
  get_up: clipOf(40, { ...GET_UP, sword: [...GET_UP.sword.filter(([f]) => f < 10), [11, [-84, -10, 0.92]], [14, [-60, 6, 0.9]], [17, [-30, 0, 0.92]], [20, [-4, -24, 0.92]], ...GET_UP.sword.filter(([f]) => f >= 22)] }),
});

export const swordClips = () => ({ ...allClips(), ...roninBearing(), ...OWN() });
