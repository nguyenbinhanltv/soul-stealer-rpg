/**
 * Võ phu, the fist fighter, in numbers. Lengths, frames and reaches are those that he has in the open world (src/world/crafts/fist.ts);
 * tests/fist.test.ts compares the two. What a blow takes, shakes and throws is the Tower's own. A frame is a tick, counted from the press.
 */
import { PARRY } from './config';
import { force } from './force';
import type { AttackId } from './types';

export const FIST = {
  health: 130,
  speed: 6.4,
  strength: 10,
  crit: { chance: 0.12, harm: 2 },
  /** What he feels of a blow in the middle of a skill, which he cannot leave for a dash. */
  bears: 0.5,
  /** The three blows: frames, metres to an edge at which he begins by himself, and how far they go. `narrow` and `wide` are for the third one. */
  blow: { lasts: [22, 22, 30], lands: [7, 7, 10], starts: 2.2, reach: 2.4, narrow: 3.2, wide: 2.6 },
  /** Thốn Lôi: a blow that goes through everybody in a line of `reach` metres, `half` to either side. So many frames after it, thunder comes
   * down on the first of them, wherever that one is by then, or where the line ends. */
  thunder: {
    lasts: 24,
    strikes: 12,
    echo: 30,
    rests: 210,
    reach: 4,
    half: 0.65,
    radius: 1.35,
    blow: force('rumble', 6, 2.4, 0.3, 8, { family: 'pierce' }),
    after: force('rumble', 9.5, 9, 0.7, 14, { family: 'crush' }),
  },
  /** Hộ Thể: it stands from `stands` on, for `keeps` frames and `more` with every blow it takes, up to `longest`. Of what the third blow leaves he lets go by himself. */
  ward: { stands: 8, rests: 600, keeps: 120, more: 42, longest: 240, most: 3, looks: 6, cover: 14, gains: 34 },
  /** Letting go of it, after no blow, one, two or three. What it and `gains` are worth goes to whoever raises his arms in time. */
  out: {
    lasts: 24,
    lands: 8,
    frees: 12,
    reach: [2.4, 2.7, 3, 3.3],
    half: [0.5, 0.65, 0.85, 1.05],
    blows: [force('burst', 4, 5, 0.4, 8, { family: 'crush' }), force('burst', 20, 7, 0.6, 16, { family: 'crush' }), force('burst', 34, 9, 0.8, 26, { family: 'crush' }), force('burst', 50, 11, 1, 40, { family: 'crush' })],
  },
  /** Địa Chấn: it costs a full wind. The ground beats like a drum so many frames after it broke, and then it answers. */
  quake: {
    lasts: 54,
    lands: 24,
    frees: 40,
    beats: [32, 58, 76, 85],
    answers: 90,
    reach: 2.7,
    again: 3.7,
    first: force('quake', 18, 3, 0.9, 22, { family: 'crush', lifts: true }),
    after: force('quake', 14, 3, 0.9, 14, { family: 'crush', lifts: true }),
  },
  /** Liên Hoàn: for so many frames after a hit with another skill it can follow. Two low blows, and one that ends it. */
  chain: {
    lasts: 40,
    hits: [10, 18, 26],
    frees: 30,
    window: 240,
    /** So many metres from the edge of a lord on his knees he comes to a stand. */
    gap: 0.85,
    low: { arc: { range: 2.6, halfAngle: 0.9, halfWidth: 0 }, blow: force('chain', 2.4, 1.6, 0.25, 3) },
    ends: {
      chain_thrust: { arc: { range: 4, halfAngle: 0, halfWidth: 0.6 }, blow: force('chain', 8, 6, 0.5, 12, { family: 'pierce', last: true }) },
      chain_push: { arc: { range: 3.3, halfAngle: 1.15, halfWidth: 0 }, blow: force('chain', 6.2, 11, 0.7, 14, { family: 'crush', last: true }) },
      chain_whirl: { arc: { range: 2.7, halfAngle: 3.15, halfWidth: 0 }, blow: force('chain', 6.2, 6.5, 0.6, 12, { family: 'slash', last: true }) },
    },
  },
  /** What a hit is worth of the hundred that Địa Chấn takes, and what each one after the first is, of a blow that meets several. A run has
   * many more foes than a road, and also less time. `bow`: of the general, for whoever stood still before him. */
  full: 100,
  gains: { cut: 5, last: 8, skill: 10, more: 0.35, bow: 40 },
  /** Nội Lực: by this share every full gauge of souls makes his blows and his skills stronger than they were, and so much health it adds.
   * He grows by health more than by strength: whoever stands among them all the way up is hit more often than the two others. */
  force: { gains: 0.162, health: 37, towerHealth: 40 },
  /** Beyond this, in radians, nobody draws him off the way he steers. The one he has picked himself is worth so many metres. */
  cone: 0.7,
  picked: 3,
} as const;

/** The third blow of Liên Hoàn. */
export const LAST_BLOW = 3;
/** How far a skill has come, as an `act` tells it. The numbers are those of the open world. */
export const STAGES = {
  /** He winds up, strikes, and it thunders. `gone`: whoever struck it has fallen before. */
  thunder: { begins: 0, strikes: 1, answers: 2, gone: 3 },
  /** It stands, has taken one, two or three blows, and is gone without a blow of its own. */
  ward: { begins: 0, stands: 1, first: 2, second: 3, third: 4, gone: 5 },
  ward_out: { begins: 0, opens: 1 },
  /** The ground breaks, beats four times and answers. `gone`: whoever struck it has fallen. */
  quake: { begins: 0, strikes: 1, first: 2, answers: 6, gone: 7 },
  chain: { begins: 0, left: 1, right: 2, ends: LAST_BLOW },
} as const;

/** What a lord loses when his blow meets the ward: as much as it takes from him when a sword turns it. */
export const ANSWERED: Readonly<Partial<Record<AttackId, number>>> = { ...PARRY.poise, slam: 24, leap: 30, palm: 34, clap: 40, lash: 26, coil: 30 };
