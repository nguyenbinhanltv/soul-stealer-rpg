/** The skills of a master of seals, as far as the region and his page have to agree on them. What the region does with those that
 * are still `planned` goes into sealRules.ts, and how it looks is in render/worldSeals.ts. */
import { HZ } from '../protocol';
import { always, patient, phases, type Heard, type Marks, type Move } from '../frames';
import type { Slot } from '../../slots';
import type { Needs, Reason } from './craft';

export const skills = {
  /** Bày Trận. */
  inscribe: {
    button: 'e',
    ...phases(24, 0, 6),
    cancelFrom: always,
    buffer: patient,
    cooldown: 480,
    echo: HZ,
    clip: 'inscribe',
    marks: {
      hits: [24],
      trail: [0, 16],
      sparks: [24],
      // And slower where it draws a whole circle.
      sound: [{ at: 0, name: 'slash', rate: 0.72 }, { at: 24, name: 'cleave' }],
    },
  },
  /** Di Trận: she and her circle change places. */
  shift: {
    button: 'q',
    ...phases(8, 8, 12),
    cancelFrom: 18,
    buffer: patient,
    cooldown: 360,
    needs: 'circle',
    clip: 'shift',
    marks: {
      hits: [],
      trail: [8, 16],
      sparks: [16],
      sound: [{ at: 0, name: 'slash', rate: 1.45 }, { at: 8, name: 'dash' }, { at: 16, name: 'volley' }],
    },
    planned: true,
  },
  /** Đại Trận: a second ring around the first, which the beats of the first one charge. The drum goes on until 24, faster and
   * faster, and on 32 the view steps back by 8 percent. */
  grand: {
    button: 'r',
    ...phases(32, 6, 22),
    cancelFrom: 46,
    buffer: patient,
    cooldown: 0,
    needs: 'circle',
    clip: 'grand',
    marks: {
      hits: [32],
      trail: [0, 24],
      sparks: [32],
      sound: [{ at: 0, name: 'slash', rate: 0.72 }, { at: 12, name: 'taiko', rate: 1.6 }, { at: 32, name: 'gong' }],
    },
    planned: true,
  },
  /** Khai Trận: whatever beats are left, all at once, each system with its own sound as in `inscribe`. Sound still to be
   * made: a pull inwards from 6 to 10. */
  unseal: {
    button: 'f',
    ...phases(14, 4, 16),
    cancelFrom: 22,
    buffer: patient,
    cooldown: 0,
    needs: 'circle',
    clip: 'unseal',
    marks: { hits: [14], sparks: [14, 18], sound: [{ at: 14, name: 'cleave', rate: 0.8 }] },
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
/** How the view of whoever does it answers to a stage. */
export const felt = (_skill: string, _stage: number): Marks['shake'] => undefined;
/** The stages of a skill that his own page shows without waiting for the region, and in which frame. */
export const led = (_skill: string): readonly (readonly [stage: number, frame: number])[] | undefined => undefined;
/** What there is to see of him while he has nothing else to do, and until when. */
export const handOf = (_seen: Seen, _tick: number): { anim: string; until: number } | undefined => undefined;
/** How fast he walks because of what he keeps up meanwhile. */
export const gait = (_craft: object) => 1;
