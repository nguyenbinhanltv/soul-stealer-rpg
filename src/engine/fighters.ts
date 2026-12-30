/**
 * What the page is told of the skills of whoever fights in the Tower, in the words of the open world, so that both show them with the
 * same signs, rings and reasons (src/ui/crafts). Each calling has an entry of its own. The swordsman has none: his bars are older.
 */
import { kneelingLord } from '../game/blows';
import { rushRests, wardRests } from '../game/fist';
import { FIST } from '../game/fistTable';
import { drawRests, lackOf as lacksIn, shiftRests, strokesOf } from '../game/seal';
import type { CallingId, SimState } from '../game/types';
import type { Slot } from '../slots';
import { lackOf, type Reason, type Seen } from '../world/crafts/craft';
import { skillIn } from '../world/skills';
import { HANDS } from './commands';

/** Seconds that are left, and the whole rest. */
type Rest = readonly [left: number, whole: number];
interface Fighter {
  craft(state: Readonly<SimState>): Seen | null;
  rests: Partial<Record<Slot, (state: Readonly<SimState>) => Rest>>;
  /** What a skill lacks, where the ground and the foes of the pond have a say in it. Without this it is what the craft says. */
  lacks?(state: Readonly<SimState>, id: string): Reason | null;
  /** A lord on his knees is within reach of the skill that ends him. */
  ends(state: Readonly<SimState>): boolean;
}

const FIGHTERS: Partial<Record<CallingId, Fighter>> = {
  fist: {
    craft(state) {
      const { fist } = state;
      if (!fist) return null;
      const { blows, ward, link } = fist;
      // A lord on his knees asks for Liên Hoàn as well, and he waits.
      const way = link ? ([link.by, link.left, 'pierce'] as const) : kneelingLord({ state }) ? (['rush', FIST.chain.window, 'pierce'] as const) : undefined;
      return { blows, ...(ward && { ward: [ward.age, ward.notches] as const }), ...(way && { link: way }) };
    },
    rests: {
      q: (state) => [state.fist?.rushLeft ?? 0, rushRests({ state })],
      // What else the slot rests for is nothing to wait for: a ward that stands can always be let go.
      e: (state) => [state.fist?.ward ? 0 : (state.fist?.wardLeft ?? 0), wardRests({ state })],
    },
    ends: (state) => !!kneelingLord({ state }),
  },
  seal: {
    craft({ seal }) {
      if (!seal) return null;
      const { charge, circle } = seal;
      return { charge, circles: circle ? [{ id: circle.id, x: circle.x, z: circle.z, radius: circle.radius, left: strokesOf(circle), of: [circle.family] }] : [] };
    },
    rests: {
      q: (state) => [state.seal?.shiftLeft ?? 0, shiftRests({ state })],
      e: (state) => [state.seal?.drawLeft ?? 0, drawRests({ state })],
    },
    lacks: (state, id) => (id === 'inscribe' ? null : lacksIn({ state }, id as 'shift' | 'grand' | 'unseal')),
    ends: (state) => !!kneelingLord({ state }),
  },
};

/** A skill as its button shows it: how many seconds it still rests, how far that has come, and what else it lacks. */
export interface HudSkill {
  slot: Slot;
  id: string;
  rest: number;
  ready: number;
  lacks?: Reason;
}

export const craftIn = (state: Readonly<SimState>): Seen | null => FIGHTERS[state.calling]?.craft(state) ?? null;

export function skillsIn(state: Readonly<SimState>, craft: Seen | null): readonly HudSkill[] {
  const { calling } = state;
  const fighter = FIGHTERS[calling];
  if (!fighter || !craft) return [];
  return HANDS[calling].slots.map((slot) => {
    const { id } = skillIn(calling, slot, craft)!;
    const [rest, whole] = fighter.rests[slot]?.(state) ?? [0, 1];
    const lacks = fighter.lacks ? (fighter.lacks(state, id) ?? undefined) : lackOf(calling, id, { craft });
    return { slot, id, rest, ready: lacks ? 0 : 1 - Math.min(1, rest / whole), lacks };
  });
}

/** Why a press of this slot does nothing yet. The rules say the rest: see the event `refused`. */
export const isResting = (state: Readonly<SimState>, slot: Slot): boolean => (FIGHTERS[state.calling]?.rests[slot]?.(state)[0] ?? 0) > PATIENT;
/** So many seconds before its rest is over a press still counts. */
const PATIENT = 0.3;

/** Whoever has no blade ends a lord with one of his skills, and it can be done from here. */
export const canEnd = (state: Readonly<SimState>): boolean => !!FIGHTERS[state.calling]?.ends(state);
