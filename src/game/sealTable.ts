/**
 * Trận sư, the master of seals, in numbers. Lengths, frames and reaches are those that she has in the open world
 * (src/world/callings.ts and src/world/crafts/seal.ts); tests/seal.test.ts compares the two. What a blow takes, shakes and throws is
 * the Tower's own. A frame is a tick, counted from the press.
 */
import { force } from './force';

export const SEAL = {
  health: 140,
  speed: 6.4,
  strength: 30,
  crit: { chance: 0.12, harm: 2 },
  /** The three strokes: frames, metres to an edge at which she begins by herself, and how far they go. The first one in the way feels
   * them, `half` metres to either side. The third one goes on through the whole line, or bursts so many metres round that one. */
  blow: { lasts: [24, 24, 31], lands: [8, 8, 11], starts: 6.8, reach: 7, half: 0.8, narrow: 8.5, burst: 2.4, turns: 2.8 },
  /** Bày Trận: a circle that strikes as it closes and then with every beat. Whoever comes for her gets it `before` metres in front of
   * her, where he will end up, and with nobody there it lies `ahead`. */
  circle: {
    lasts: 30,
    closes: 24,
    rests: 480,
    radius: 3,
    before: 3.4,
    ahead: 5,
    looks: 10,
    beats: 8,
    every: 60,
    /** A beat takes hold of so many, lords first and then those next to the middle, and Tụ Linh draws no more than those. A floor has many
     * more foes than a camp, yet the bot (32 runs of 1100 s) never had more than eight in one circle, and six in one beat of a thousand:
     * with 6, 12 or no limit it gets just as far, with 3 a floor less. Whoever does nothing but stand in her circle ends on floor 5 at any
     * limit, and on 10 at best. */
    most: 6,
    /** A gate that is shut cracks under every fourth one. */
    cracks: 4,
    first: force('circle', 10, 0, 0.4, 8),
    each: force('circle', 5.5, 0, 0.2, 3),
  },
  /** From how far off she still has a hold on it. */
  reach: 12,
  /** Điểm Tinh: a dab of ink on somebody up to `far` metres off, or `ahead` with nobody there. Whoever has come within `radius` gets it at
   * her own feet, and is thrown back. It lies there for `stays` frames, and a circle within `joins` metres strikes along the line to it as
   * well, `half` metres to either side. */
  star: {
    lasts: 30,
    falls: 18,
    rests: 360,
    far: 9,
    ahead: 5,
    radius: 1.8,
    stays: 480,
    joins: 12,
    half: 0.6,
    blow: force('star', 3, 1.6, 0.3, 5),
    /** What throws them back from her feet. */
    drives: { push: 8, stagger: 0.5 },
  },
  /** Đại Trận: it costs a full charge. The four beats of the drum, and then the wide circle strikes. However late it comes, `least` beats
   * are still to come, and they are worth `beats` times the others. */
  grand: { lasts: 60, drums: [12, 17, 21, 24], strikes: 32, frees: 46, radius: 5, least: 2, beats: 1.25, blow: force('grand', 23, 2, 0.9, 24) },
  /** Khai Trận: what is left of the circle at once, and so many times that. `poise` is for each beat. */
  unseal: { lasts: 34, gathers: 6, bursts: 14, frees: 22, strokes: 8, power: 1.3, poise: 3, blow: force('unseal', 0, 4, 0.6, 6) },
  /** What the first one that a beat meets is worth of the hundred that Đại Trận takes, and each of the others. `bow`: of the general, for
   * whoever stood still before him. */
  full: 100,
  gains: { beat: 5, more: 0.35, bow: 40 },
  /** Pháp Lực: by this share every full gauge of souls makes her stronger than she was, and so much health it adds. */
  // Regular Tower after the first pond. A second stream of floor-wide attacks makes long casts riskier.
  force: { gains: 0.05, health: 9, towerHealth: 18 },
} as const;

/** How far a skill has come, as an `act` tells it. The numbers are those of the open world. */
export const STAGES = {
  /** It falls, a line strikes that joins it with her circle, and it goes out. */
  star: { begins: 0, falls: 1, beats: 2, fades: 3 },
  /** It closes, beats, and goes out. */
  inscribe: { begins: 0, closes: 1, beats: 2, gone: 3 },
  /** Four beats of the drum. On the last one the band between the two rings opens, and then it strikes. */
  grand: { begins: 0, first: 1, second: 2, third: 3, opens: 4, strikes: 5 },
  /** The rim falls into the middle, and bursts. */
  unseal: { begins: 0, gathers: 1, bursts: 2 },
} as const;
