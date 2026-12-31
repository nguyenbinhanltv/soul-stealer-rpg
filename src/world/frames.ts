import type { SoundName } from '../audio/sounds';
import type { Slot } from '../slots';
import { HZ } from './protocol';

/** What a move is made of, for the tables of all callings. moves.ts puts them together. */
/** `gain`: against how loud this sound usually is. */
export type Heard = { at: number; name: SoundName; rate?: number; gain?: number };
/**
 * Of these the game reads `hits`, and what a sound is and how fast it is played. The rest is a record: the view and the light
 * follow the events of the region with numbers of their own (worldEffects.ts, worldSword.ts, worldFists.ts, worldSeals.ts, worldView.ts), and
 * moves.test.ts compares the two wherever an effect has frames of its own. A new number here has to be written there as well.
 */
export type Marks = {
  /** A blow lands, a blade leaves the hand, a circle opens. A move without any of these does nobody harm. */
  hits: readonly number[];
  /** The first and the last frame in which a line is drawn behind the weapon or behind himself. */
  trail?: readonly [from: number, to: number];
  sparks?: readonly number[];
  sound?: readonly Heard[];
  /** The view is pushed so many metres his way, steps back by a share of how far off it is, or only trembles. It moves between
   * ticks, so its length is in seconds. */
  shake?: { at: number; seconds: number; push?: number; back?: number };
};
/**
 * What a page adds to a blow with its flag `feel`. All of it is seen and heard only: the region knows none of these numbers, and
 * nobody stands anywhere else for them.
 */
export type Feel = {
  /**
   * So many frames both he and whoever a blow meets keep their pose from the one in which it lands, one number for each of `hits`,
   * and 0 for one that does without. A light blow takes 2 or 3 of them, a medium one 4 or 5 and a heavy one 6 to 8. What he falls
   * behind by he makes good right after.
   */
  holds: readonly number[];
  /** It has left his hand when it lands, and holds only the one it meets. */
  flies?: true;
  /** The frame of the clip in which the weapon is where the blow lands, if that is not the frame of the first one. */
  meets?: number;
  /** Heard as he begins to swing. That of a cut is then no longer heard when it lands, for there whoever it meets is. */
  swing?: Heard;
  /** Heard under his own blow when it has met somebody. */
  low?: Heard;
  /** A little push of the view, for a move whose `marks` have none. */
  push?: Marks['shake'];
};
/** A stretch of a clip, in its frames, and over how many of the move he goes through it. Then he stays as he is. */
export type Part = { from: number; to: number; takes: number };
export type Move = {
  /** Where it goes once every calling has four. Cuts and dashes have buttons of their own. */
  button?: Slot;
  /** The frame of the first blow, or of the first effect of a move that does no harm. */
  startup: number;
  /** From there to the last one, 0 when there is only one. */
  active: number;
  /** What is left until he can do something else. */
  recovery: number;
  total: number;
  /** A dash ends it from this frame on. Null: never. */
  cancelFrom: number | null;
  /** A press that comes too early waits for its turn, but no longer than this. */
  buffer: number;
  /** From one press to the next, 0 when only `needs` counts. */
  cooldown: number;
  /** What it takes besides the clock. `lacks` in the file of its calling says when he has it. */
  needs?: 'heat' | 'intent' | 'opening' | 'ward' | 'blows' | 'hit' | 'circle';
  clip: string;
  /** What he shows of it, if that is not all of it from the first frame to the last over the whole move. */
  part?: Part;
  /** And what he shows when he lets go of a move that he holds. */
  close?: Part;
  /** The legs have no part in it. */
  aloft?: true;
  /** The clip goes round for as long as he is seen in it. */
  loops?: true;
  /** It keeps his feet where they are, or takes him along itself. */
  rooted?: true;
  /** Only with the switch `skills_still`, where it takes the place of the one on the same key that carries him. */
  stays?: true;
  marks: Marks;
  feel?: Feel;
  /** Frames until what it left on the ground strikes again. A circle goes on like that for as long as it lies. */
  echo?: number;
  /** What is heard after the move, up to the echo. Counted from the press like the marks, so past its end. */
  after?: readonly Heard[];
  /** The least and the most frames he can keep it up once it is there. */
  holds?: readonly [least: number, most: number];
  /** After how many of them it ends by itself, if that can be before the most. */
  lasts?: number;
  /** Nothing takes its effect from him from this frame on, `startup` if it is not given. Broken off before, it has none, and half
   * its cooldown comes back. */
  sure?: number;
  /** Which of its blows throw somebody down: all of them, the last one, or the one he lets go of it with. */
  fells?: 'all' | 'last' | 'close';
  /**
   * Settled on paper and not in the game yet. `combos`, `second` and `moveOf` never hand one out. Its frames are those of
   * docs/plan-tong.md, 5.2 to 5.6. Its buffer, and the rate of a sound the plan only calls low or light, are proposals.
   */
  planned?: true;
};
/** A move that can be used today. */
export type Live = Move & { planned?: never };
/** Tempo stretches a cut before it is rounded to frames, so its own measure is seconds. Its frames are those at a tempo of 100. */
export type Cut = Live & {
  seconds: number;
  /** The share of it at which it lands. */
  lands: number;
  /** Frames after its end in which the next cut goes on from it. */
  chain: number;
};

export const frames = (seconds: number) => Math.round(seconds * HZ);
export const secondsOf = (frames: number) => frames / HZ;
export const phases = (startup: number, active: number, recovery: number) => ({ startup, active, recovery, total: startup + active + recovery });

/** How long a cut takes at this tempo, and when it lands. */
export function paced({ seconds, lands }: Pick<Cut, 'seconds' | 'lands'>, tempo = 100) {
  const total = frames((seconds * 100) / tempo);
  return { total, lands: Math.round(total * lands) };
}

/** A dash ends it at once. For a skill with a later frame than this `outOf` in moves.ts holds the dash back. */
export const always = 0;
/** How long the press of a skill waits for its turn. */
export const patient = 30;

/** How the last blow of the chain pushes the view, for now only in the preview of the first area or with the flag `feel`. */
export const jolt = { seconds: 0.14, push: 0.085 };
/** The same for a skill of the same weight that gives the view nothing without that flag. */
export const nudge = { seconds: 0.14, push: 0.06 };
