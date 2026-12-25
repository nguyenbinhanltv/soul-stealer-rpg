/**
 * What is played: phrases for every season, and a theme for each lord. All of it is written in steps of the season's scale,
 * so the same tune is bright in summer and bitter in autumn, and never clashes with souls and fanfares.
 */
import type { BiomeId, LordKind } from '../game/types';

const _ = null;

/** Two bars of eight. A number is a step of the season's scale; null is silence. */
export type Phrase = readonly (number | null)[];

/** A tune for the flute, note by note: the step at which it begins, its place in the scale, its length in steps, and where it slides in from. */
export type Air = readonly (readonly [at: number, degree: number, steps: number, from?: number])[];

/**
 * Two bars of drums in sixteen steps of two strokes each. `O` is the skin struck hard, `o` softly, `x` the rim, and a dot is
 * silence.
 */
export type Beat = string;

interface Season {
  /** Seconds per step. */
  pace: number;
  /** The upper voice: a plucked string or a bell. */
  voice: 'string' | 'bell';
  /** Added to every step: the bell already sounds an octave above the string. */
  octave: number;
  phrases: readonly Phrase[];
  airs: readonly Air[];
}

export const SEASONS: Record<BiomeId, Season> = {
  spring: {
    pace: 0.4,
    voice: 'string',
    octave: 0,
    phrases: [
      [5, _, 7, _, 6, 5, _, _, 3, _, 5, _, _, _, _, _],
      [7, _, 8, 7, _, 5, _, _, 6, _, 5, 3, _, _, _, _],
      [3, _, 5, 6, _, 7, _, _, 5, _, _, _, _, _, _, _],
      [10, _, 8, _, 7, _, 5, _, 6, _, _, 5, _, _, _, _],
    ],
    airs: [
      [[0, 7, 3], [3, 8, 1], [4, 7, 2], [6, 5, 2], [8, 6, 6, 5]],
      [[0, 10, 4, 8], [4, 8, 2], [6, 7, 2], [8, 8, 2], [10, 7, 5]],
      [[1, 5, 1], [2, 6, 2], [4, 7, 4, 6], [9, 6, 1], [10, 5, 5]],
    ],
  },
  summer: {
    pace: 0.36,
    voice: 'string',
    octave: 0,
    phrases: [
      [5, 6, 7, _, 9, _, 7, _, 8, 7, _, 5, _, _, _, _],
      [10, _, 9, 7, _, 8, _, 7, _, 5, 6, _, 5, _, _, _],
      [5, _, 7, 5, _, 8, _, _, 7, _, 9, _, 10, _, _, _],
      [7, 8, _, 7, 5, _, 3, _, 5, _, _, _, 7, _, _, _],
    ],
    airs: [
      [[0, 5, 1], [1, 7, 1], [2, 8, 2], [4, 10, 4, 8], [8, 9, 1], [9, 8, 1], [10, 7, 5]],
      [[0, 12, 3, 10], [3, 10, 1], [4, 8, 3], [7, 7, 1], [8, 8, 2], [10, 10, 5, 8]],
      [[0, 7, 2], [2, 9, 1], [3, 8, 1], [4, 7, 3], [8, 5, 2], [10, 7, 5, 6]],
    ],
  },
  autumn: {
    pace: 0.46,
    voice: 'string',
    octave: 0,
    phrases: [
      [5, _, _, 6, 5, _, 3, _, 2, _, 3, _, _, _, _, _],
      [8, _, 7, _, 6, 5, _, _, 6, _, _, _, 5, _, _, _],
      [3, _, _, 5, _, 6, _, 5, _, _, 3, _, _, _, _, _],
      [2, 3, _, 5, _, _, _, _, 6, 5, _, 3, _, _, _, _],
    ],
    airs: [
      [[0, 6, 4, 5], [4, 5, 2], [6, 3, 2], [8, 5, 7]],
      [[0, 8, 3], [3, 7, 1], [4, 6, 4, 7], [8, 5, 2], [10, 3, 5]],
      [[2, 10, 4, 8], [6, 8, 2], [8, 7, 2], [10, 6, 5, 7]],
    ],
  },
  winter: {
    pace: 0.54,
    voice: 'bell',
    octave: -5,
    phrases: [
      [10, _, _, _, 7, _, _, _, 8, _, _, _, _, _, _, _],
      [5, _, 7, _, _, _, 6, _, _, _, 5, _, _, _, _, _],
      [12, _, _, 10, _, _, _, _, 7, _, _, _, _, _, _, _],
      [7, _, _, 8, _, 7, _, _, 5, _, _, _, _, _, _, _],
    ],
    airs: [
      [[0, 5, 5], [7, 7, 6, 6]],
      [[0, 8, 4, 7], [4, 7, 3], [8, 5, 6, 6]],
      [[2, 3, 4, 2], [8, 5, 2], [10, 7, 5, 5]],
    ],
  },
};

/** In a fight the string plays the tunes of the season, and the drums and the bass say how hot it is: a few foes, a crowd, a crowd all round him. */
export const FIGHT: readonly { drums: Beat; bass: Phrase }[] = [
  { drums: 'O.......x...o...o.......x.....x.', bass: [0, _, _, _, _, _, _, _, -2, _, _, _, _, _, _, _] },
  { drums: 'O..o....x...o...O..o....x...x.o.', bass: [0, _, _, 0, _, _, -2, _, 0, _, _, 0, _, _, 1, _] },
  { drums: 'O..ox.o.O..ox.o.O..ox.o.O.o.oooo', bass: [0, _, 0, 0, _, 0, -2, _, 0, _, 0, 0, _, 1, -2, _] },
];

/** The pulse of somebody with little life left, laid over whatever else is played: two soft beats, and a long wait. */
export const PULSE = [0, 0.9] as const;

interface Theme {
  /** Seconds per step, before and after the lord has lost half his strength. */
  pace: readonly [number, number];
  drums: readonly [Beat, Beat];
  /** Pitch of the big drum. */
  skin: number;
  bass: readonly [Phrase, Phrase];
  /** What the string or the bell plays, one phrase after the other. */
  voice: 'string' | 'bell';
  octave: number;
  tune: readonly Phrase[];
  /** Steps after which a hand is laid on the string; left out, every note rings on. */
  damp?: number;
  /** The flute above it, in turn, and only in the second half if it `waits`. */
  airs: readonly Air[];
  waits: boolean;
  /**
   * The ronin's reflection answers every phrase with the same one upside down, so many steps later: first when it is over, and
   * in the second half while it still sounds.
   */
  mirror?: { axis: number; after: readonly [number, number] };
}

export const THEMES: Record<LordKind, Theme> = {
  /** Stone on stone: a march with every step struck, and a low bell for a tune. */
  warden: {
    pace: [0.26, 0.235],
    drums: ['O...x...O...x...O...x...O.o.x.x.', 'O..ox.o.O..ox.o.O..ox.o.OoOox.xx'],
    skin: 0.94,
    bass: [
      [0, _, 0, _, 0, _, 3, _, 0, _, 0, _, 1, _, -2, _],
      [0, _, 0, 0, _, 0, 3, _, 0, _, 0, 0, _, 1, -2, _],
    ],
    voice: 'bell',
    octave: -5,
    tune: [
      [5, _, _, _, 6, _, 5, _, 3, _, _, _, _, _, 2, _],
      [5, _, _, _, 7, _, 6, _, 5, _, 3, _, 5, _, _, _],
      [8, _, _, _, 7, _, _, _, 6, _, 5, _, 3, _, _, _],
      [5, _, 3, _, 2, _, _, _, 3, _, _, _, _, _, _, _],
    ],
    airs: [[[0, 10, 6, 8], [6, 8, 2], [8, 7, 7, 8]], [[0, 8, 4], [4, 7, 4], [8, 5, 7, 6]]],
    waits: true,
  },
  /** A duel: one string, and hardly a drum. */
  rival: {
    pace: [0.2, 0.18],
    drums: ['x.......o...x...x.......o.x.x...', 'O..x..x.O..x..x.O..x..x.O.xxO.xx'],
    skin: 1.12,
    bass: [
      [0, _, _, _, _, _, _, _, -2, _, _, _, _, _, _, _],
      [0, _, _, 0, _, _, 0, _, -2, _, _, -2, _, _, 1, _],
    ],
    voice: 'string',
    octave: 0,
    tune: [
      [5, _, 7, 8, _, 7, 5, _],
      [5, 6, _, 8, _, 10, _, 8],
      [10, _, 8, 7, _, 6, 5, _],
      [5, _, 3, 5, 6, _, 7, _],
    ],
    airs: [[[0, 12, 8, 10], [8, 10, 7, 12]], [[0, 7, 4, 8], [4, 8, 4], [8, 10, 7, 8]]],
    waits: true,
    mirror: { axis: 10, after: [8, 4] },
  },
  /** Three and three and two, a string that rises and falls like a swell, and the flute far above the water. */
  dragon: {
    pace: [0.2, 0.18],
    drums: ['O.....o.....O...O.....o.....x.x.', 'O.x.x.O.x.x.O.o.O.x.x.O.x.x.Oooo'],
    skin: 0.86,
    bass: [
      [0, _, _, 0, _, _, 3, _, 0, _, _, 0, _, _, 1, _],
      [0, _, _, 0, _, _, 3, 3, 0, _, _, 0, _, _, 1, -2],
    ],
    voice: 'string',
    octave: 0,
    tune: [
      [0, 3, 5, 3, 5, 8, 5, 8, 10, 8, 5, 8, 5, 3, 5, 3],
      [1, 3, 6, 3, 6, 8, 6, 8, 11, 8, 6, 8, 6, 3, 6, 3],
      [0, 2, 5, 2, 5, 7, 5, 7, 10, 7, 5, 7, 5, 2, 5, 2],
    ],
    damp: 5,
    airs: [
      [[0, 10, 6, 8], [6, 12, 6, 10], [12, 11, 3]],
      [[0, 8, 6], [6, 10, 9, 8]],
      [[0, 13, 6, 12], [6, 12, 4], [10, 10, 5, 11]],
    ],
    waits: false,
  },
  /** As slow as something so large has to be: two steps, a rattle of bones, and a cry that sinks. */
  giant: {
    pace: [0.33, 0.29],
    drums: ['O.......O.o.....O.......O.o.xxx.', 'O...xxx.O.o.xxx.O...xxx.O.ooxxxx'],
    skin: 0.7,
    bass: [
      [0, _, _, _, 0, _, _, _, 1, _, _, _, 0, _, _, _],
      [0, _, _, 0, 0, _, _, _, 1, _, _, 1, 0, _, -2, _],
    ],
    voice: 'bell',
    octave: -5,
    tune: [
      [5, _, _, _, _, _, _, _, 6, _, _, _, _, _, _, _],
      [5, _, _, _, _, _, 3, _, 1, _, _, _, _, _, _, _],
      [3, _, _, _, 5, _, _, _, 6, _, _, _, 5, _, _, _],
    ],
    airs: [
      [[1, 8, 6, 10], [8, 6, 6, 7]],
      [[2, 6, 5, 8], [9, 5, 6, 6]],
    ],
    waits: false,
  },
  /** A dance before a shrine: it skips where it should step, the bells laugh, and the flute never quite says what it means. */
  fox: {
    pace: [0.215, 0.19],
    drums: ['O..x..x...o.x...O..x..x...o.xx..', 'O..x..xxO.o.x.x.O..x..xxO.o.xxxx'],
    skin: 1.05,
    bass: [
      [0, _, _, _, _, 0, _, _, 1, _, _, _, _, -2, _, _],
      [0, _, _, 0, _, 0, _, _, 1, _, _, 1, _, -2, _, -2],
    ],
    voice: 'string',
    octave: 0,
    tune: [
      [8, _, 6, 5, _, 8, _, 6, 10, _, _, 8, _, 6, 5, _],
      [5, 6, _, 8, _, 6, _, 5, 3, _, _, 5, 6, _, _, _],
      [10, _, 11, 10, _, 8, _, 6, 8, _, _, 6, _, 5, 3, _],
      [3, _, 5, 6, _, 8, 6, _, 5, _, 3, _, 5, _, _, _],
    ],
    damp: 2,
    airs: [
      [[0, 11, 3, 10], [3, 10, 2], [5, 8, 5, 10], [11, 6, 4, 8]],
      [[2, 13, 4, 11], [6, 11, 2], [8, 10, 6, 11]],
      [[0, 6, 2], [2, 8, 2], [4, 11, 6, 8], [11, 10, 4]],
    ],
    waits: false,
  },
};

/** A lord is down, and the tune comes home. */
export const HOMECOMING: Air = [[0, 10, 3, 8], [3, 8, 1], [4, 7, 2], [6, 6, 2], [8, 5, 8, 6]];
/** So is the ronin. */
export const LAMENT: Air = [[1, 5, 3, 6], [5, 3, 3], [9, 0, 7, 1]];
