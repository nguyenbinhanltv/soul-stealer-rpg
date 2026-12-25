/** The score: four seasons of sparse strings and bells over a drone, and drums when there is a fight. */
import type { BiomeId, SimState } from '../game/types';
import { pitchOf, type Cue } from './cues';

export type Mood = 'calm' | 'fight' | 'boss';

/** Two bars of eight. A number is a step of the season's scale; null is silence. */
type Phrase = readonly (number | null)[];

const _ = null;

interface Season {
  /** Seconds per step. */
  pace: number;
  /** The upper voice: a plucked string or a bell. */
  voice: 'string' | 'bell';
  /** Added to every step: the bell already sounds an octave above the string. */
  octave: number;
  phrases: readonly Phrase[];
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
  },
};

/** A low figure that keeps returning while a boss stands. */
export const BOSS_BASS: Phrase = [0, _, 0, 0, _, 0, 3, _, 0, _, 0, 0, _, 1, 0, _];
const BOSS_PACE = 0.23;

type Stroke = 0 | 1 | 2;
/** 2 is a stroke on the skin, 1 on the rim. */
export const DRUMS: Record<Mood, readonly Stroke[]> = {
  calm: [],
  fight: [2, 0, 0, 0, 0, 0, 1, 0, 2, 0, 0, 2, 0, 0, 1, 0],
  boss: [2, 0, 1, 1, 2, 0, 1, 0, 2, 2, 0, 1, 2, 0, 1, 1],
};

export function moodOf({ phase, wave }: Readonly<SimState>): Mood {
  if (phase !== 'playing') return 'calm';
  return wave.phase === 'boss' ? 'boss' : wave.phase === 'fighting' ? 'fight' : 'calm';
}

export interface Note extends Cue {
  /** Seconds after the step. */
  delay: number;
  /** Seconds until the note is damped; left out, it rings on. */
  held?: number;
}

/** Writes the music step by step. It knows nothing of audio, so it can be tested. */
export class Composer {
  private step = 0;
  private phrase: Phrase | null = null;
  private mood: Mood = 'calm';
  private last = -1;

  constructor(private readonly random: () => number = Math.random) {}

  /** The notes of the next step, and the seconds until the one after it. */
  next(biome: BiomeId, mood: Mood): { notes: Note[]; length: number } {
    const season = SEASONS[biome];
    if (mood !== this.mood) {
      // A fight does not wait for the bar to end.
      this.mood = mood;
      this.step = 0;
    }
    const { step } = this;
    if (step === 0) this.phrase = this.choose(season);
    this.step = (step + 1) % 16;

    const notes: Note[] = [];
    const human = () => this.random() * 0.018;
    const stroke = DRUMS[mood][step];
    if (stroke === 2) notes.push({ sound: 'taiko', gain: (step === 0 ? 1 : 0.7) * (mood === 'boss' ? 1 : 0.6), delay: human() });
    if (stroke === 1) notes.push({ sound: 'rim', gain: 0.6 + this.random() * 0.4, delay: human() });

    const bass = mood === 'boss' ? BOSS_BASS[step] : step === 0 ? 0 : step === 8 ? 3 : null;
    // The fifth below the root carries the second bar.
    if (bass !== null) notes.push({ sound: 'bassString', rate: pitchOf(biome, mood !== 'boss' && bass ? bass - 5 : bass), gain: mood === 'boss' ? 0.9 : 0.7, delay: human(), held: mood === 'boss' ? BOSS_PACE * 1.5 : undefined });

    const degree = this.phrase?.[step] ?? null;
    if (degree !== null) notes.push({ sound: season.voice, rate: pitchOf(biome, degree + season.octave), gain: 0.7 + this.random() * 0.3, delay: human() });
    return { notes, length: mood === 'boss' ? BOSS_PACE : season.pace };
  }

  /** Never the same phrase twice in a row, and now and then none at all. */
  private choose({ phrases }: Season): Phrase | null {
    if (this.mood === 'boss' || (this.last >= 0 && this.random() < 0.3)) {
      this.last = -1;
      return null;
    }
    let pick = Math.floor(this.random() * phrases.length);
    if (pick === this.last) pick = (pick + 1) % phrases.length;
    this.last = pick;
    return phrases[pick];
  }
}
