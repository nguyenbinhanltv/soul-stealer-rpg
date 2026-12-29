/** The skills of a fist fighter, as far as the region and his page have to agree on them. What the region does with those that are
 * still `planned` goes into fistRules.ts, and how it looks is in render/worldFists.ts. */
import { always, jolt, patient, phases, secondsOf, type Heard, type Move } from '../frames';
import type { Slot } from '../../slots';
import type { Needs, Reason } from './craft';

export const skills = {
  /** Song Kình. He is on his way until the first of its two blows lands. */
  rush: {
    button: 'q',
    ...phases(12, 10, 8),
    cancelFrom: always,
    buffer: patient,
    cooldown: 210,
    clip: 'rush',
    marks: {
      hits: [12, 22],
      trail: [0, 21],
      sparks: [0, 12, 22],
      sound: [{ at: 0, name: 'dash' }, { at: 12, name: 'fist' }, { at: 22, name: 'stomp' }],
    },
  },
  /** Hộ Thể. He may walk behind it, let go at any time with a second press, and lets go by himself after three blows. Each of
   * them adds 42 frames to the 120 it lasts alone. In a match it always lasts 90. When he falls or staggers it is gone, with all
   * it has taken. Sound still to be made: a breath at 0. */
  ward: {
    button: 'e',
    ...phases(8, 0, 16),
    cancelFrom: 12,
    buffer: patient,
    cooldown: 600,
    holds: [0, 240],
    lasts: 120,
    clip: 'ward',
    marks: { hits: [], trail: [0, 4], sparks: [8], sound: [{ at: 8, name: 'stomp', rate: 1.35 }] },
    planned: true,
  },
  /** Letting go of it, which is the blow. The plan gives its first frame only, the others are those of `ward` for now. The push
   * is for one blow taken, up to 0.2 for three. */
  ward_out: {
    button: 'e',
    ...phases(8, 0, 16),
    cancelFrom: 12,
    buffer: patient,
    cooldown: 0,
    needs: 'ward',
    clip: 'ward_out',
    marks: { hits: [8], sparks: [8], sound: [{ at: 8, name: 'stomp', rate: 0.85 }], shake: { ...jolt, at: 8, push: 0.1 } },
    planned: true,
  },
  /** Địa Chấn. The ground answers once more when he is long gone, or lies there himself, after four beats of a far drum that
   * come closer and closer. Sound still to be made: a low pull inwards from 0 to 8. */
  quake: {
    button: 'r',
    ...phases(24, 4, 26),
    cancelFrom: 40,
    buffer: patient,
    cooldown: 0,
    needs: 'blows',
    fells: 'all',
    echo: 90,
    after: [
      ...[56, 82, 100, 109].map((at): Heard => ({ at, name: 'taiko', rate: 0.8 })),
      { at: 114, name: 'boom', rate: 0.75 },
    ],
    clip: 'quake',
    marks: { hits: [24], trail: [21, 24], sparks: [24], sound: [{ at: 24, name: 'boom' }], shake: { at: 24, seconds: secondsOf(8) } },
    planned: true,
  },
  /** Liên Hoàn. What he has just hit with decides on the last beat, so there are two more clips like this one. */
  chain: {
    button: 'f',
    ...phases(10, 16, 14),
    cancelFrom: 30,
    buffer: patient,
    cooldown: 0,
    needs: 'hit',
    clip: 'chain_thrust',
    marks: { hits: [10, 18, 26], sparks: [10, 18, 26], sound: [10, 18, 26].map((at): Heard => ({ at, name: 'fist' })) },
    planned: true,
  },
} satisfies Record<string, Move>;

/** What somebody has of his own in this calling, and what his page is told of it. */
export const fresh = () => ({});
export type Seen = object;
/** Which skill it is where two of them share a slot, and what a skill lacks besides its rest. */
export const turn = (_slot: Slot, _craft: object): string | undefined => undefined;
export const lacks = (_id: string, _has: Needs): Reason | undefined => undefined;
/** What is heard when a skill gets to one of its stages, which an event of the kind `act` tells. */
export const heard = (_skill: string, _stage = 0): Heard | undefined => undefined;
/** The stages of a skill that his own page shows without waiting for the region, and in which frame. */
export const led = (_skill: string): readonly (readonly [stage: number, frame: number])[] | undefined => undefined;
/** What there is to see of him while he has nothing else to do, and until when. */
export const handOf = (_seen: Seen, _tick: number): { anim: string; until: number } | undefined => undefined;
