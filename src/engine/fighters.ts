/**
 * What the page is told of the skills of whoever fights in the Tower, in the words of the open world, so that both show them with the
 * same signs, rings and reasons (src/ui/crafts). Each calling has an entry of its own. The swordsman has none: his bars are older.
 */
import { kneelingLord } from '../game/blows';
// Before fist.ts: the two know each other, and only this way round is each there when the other needs it.
import '../game/callings';
import { thunderRests, wardRests } from '../game/fist';
import { FIST } from '../game/fistTable';
import { drawRests, lackOf as lacksIn, starRests, strokesOf } from '../game/seal';
import { SEAL } from '../game/sealTable';
import type { CallingId, SimState } from '../game/types';
import { flags } from '../flags';
import type { Slot } from '../slots';
import { lackOf, type Reason, type Seen } from '../world/crafts/craft';
import { felt, stages } from '../world/crafts/fist';
import * as seal from '../world/crafts/seal';
import * as sword from '../world/crafts/sword';
import type { Marks } from '../world/frames';
import { skillIn } from '../world/skills';
import { HANDS } from './commands';
import { along, type Act, type Feel } from './feel';

/** Seconds that are left, and the whole rest. */
type Rest = readonly [left: number, whole: number];
interface Fighter {
  craft(state: Readonly<SimState>): Seen | null;
  rests: Partial<Record<Slot, (state: Readonly<SimState>) => Rest>>;
  /** What a skill lacks, where the ground and the foes of the pond have a say in it. Without this it is what the craft says. */
  lacks?(state: Readonly<SimState>, id: string): Reason | null;
  /** A lord on his knees is within reach of the skill that ends him. */
  ends(state: Readonly<SimState>): boolean;
  /** What one of his skills does to the camera and the clock. */
  feels(act: Act): Feel | null;
}

/**
 * The skills of the fist fighter: how far they push the view is told by the open world, and here a blow that meets somebody is felt
 * in the hand as well. The low blows of Liên Hoàn are only knocks. What thunders does so far from his hands, so it shakes the ground.
 */
function driven({ skill, stage, count, facing, x, z, toX, toZ }: Act): Feel | null {
  // A blow that his arms have stopped drives him back a little.
  if (skill === 'ward') return stage >= stages.ward.first && stage <= stages.ward.third ? { shake: 0.2, kick: along(facing, -0.12), stop: 0.05 } : null;
  const shake: Marks['shake'] = felt(skill, stage, Math.hypot(toX - x, toZ - z));
  if (!shake) return count ? { kick: along(facing, 0.05), shake: 0.06 } : null;
  if (skill === 'quake') return { shake: 0.44, ...(count && { stop: 0.07 }) };
  if (skill === 'thunder' && stage === stages.thunder.answers) return { shake: count ? 0.34 : 0.16, ...(count && { stop: 0.05 }) };
  const { push = 0.1 } = shake;
  return { kick: along(facing, count ? push : push / 2), ...(count && { shake: 0.2, stop: 0.05 }) };
}

/**
 * Of the skills of the master of seals only two shake the ground: the wide circle, from which the view steps back, and the one that
 * bursts, by as much as was left of it. A circle that beats is felt by those in it.
 */
function written({ skill, stage, count, circle }: Act): Feel | null {
  const shake: Marks['shake'] | undefined = seal.isWork(skill) ? seal.felt(skill, stage) : undefined;
  if (!shake) return null;
  const { back, seconds } = shake;
  const left = (circle?.left ?? seal.unseal.strokes) / seal.unseal.strokes;
  return { shake: back ? 0.4 : 0.14 + 0.2 * left, ...(back && { back: [back, seconds] }), ...(count && { stop: 0.06 }) };
}

/** Huyền Nguyệt: a cut that he draws far from himself, and two horns that meet. */
function hung({ stage, count, facing }: Act): Feel | null {
  const { opens, shuts } = sword.stages.moon;
  if (stage === opens) return { kick: along(facing, 0.1), ...(count && { shake: 0.1, stop: 0.03 }) };
  return stage === shuts ? { shake: count ? 0.34 : 0.14, ...(count && { stop: 0.06 }) } : null;
}

const FIGHTERS: Partial<Record<CallingId, Fighter>> = {
  fist: {
    craft(state) {
      const { fist } = state;
      if (!fist) return null;
      const { blows, ward, link } = fist;
      // A lord on his knees asks for Liên Hoàn as well, and he waits.
      // Out there Thốn Lôi opens it by the name of the skill that it has taken the place of.
      const way = link ? ([link.by === 'thunder' ? 'rush' : link.by, link.left, 'pierce'] as const) : kneelingLord({ state }) ? (['rush', FIST.chain.window, 'pierce'] as const) : undefined;
      return { still: true, blows, ...(ward && { ward: [ward.age, ward.notches] as const }), ...(way && { link: way }) };
    },
    rests: {
      q: (state) => [state.fist?.thunderLeft ?? 0, thunderRests({ state })],
      // What else the slot rests for is nothing to wait for: a ward that stands can always be let go.
      e: (state) => [state.fist?.ward ? 0 : (state.fist?.wardLeft ?? 0), wardRests({ state })],
    },
    ends: (state) => !!kneelingLord({ state }),
    feels: driven,
  },
  seal: {
    craft({ seal }) {
      if (!seal) return null;
      const { charge, circle, star } = seal;
      return { still: true, charge, ...(star && { star: { x: star.x, z: star.z, left: SEAL.star.stays - star.age } }), circles: circle ? [{ id: circle.id, x: circle.x, z: circle.z, radius: circle.radius, left: strokesOf(circle), of: [circle.family] }] : [] };
    },
    rests: {
      q: (state) => [state.seal?.starLeft ?? 0, starRests({ state })],
      e: (state) => [state.seal?.drawLeft ?? 0, drawRests({ state })],
    },
    lacks: (state, id) => (id === 'grand' || id === 'unseal' ? lacksIn({ state }, id) : null),
    ends: (state) => !!kneelingLord({ state }),
    feels: written,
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

export const feelOf = (calling: CallingId, act: Act): Feel | null => (calling === 'sword' ? hung(act) : (FIGHTERS[calling]?.feels(act) ?? null));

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

/**
 * What the skills of the swordsman lack. The rules let a press of his that comes to nothing pass without a word, so this reads it from where they
 * stand (src/game/volley.ts). His Q is left out. While the blades are out a press brings them home, or waits for them.
 */
function swordLacks({ volley, wheel, school }: Readonly<SimState>, slot: Slot): Reason | null {
  if (!flags.refusals || school || (slot !== 'e' && slot !== 'r') || volley.phase === 'wheel') return null;
  if (slot === 'r') return wheel.ready ? null : 'heat';
  return volley.phase === 'cooldown' && volley.cooldownLeft > PATIENT ? 'rest' : null;
}

/** Why a press of this slot does nothing yet. What else the skills of the other callings lack, the rules say: see the event `refused`. */
export function refusalOf(state: Readonly<SimState>, slot: Slot): Reason | null {
  if (state.calling === 'sword') return swordLacks(state, slot);
  return (FIGHTERS[state.calling]?.rests[slot]?.(state)[0] ?? 0) > PATIENT ? 'rest' : null;
}
/** So many seconds before its rest is over a press still counts. */
const PATIENT = 0.3;

/** Whoever has no blade ends a lord with one of his skills, and it can be done from here. */
export const canEnd = (state: Readonly<SimState>): boolean => !!FIGHTERS[state.calling]?.ends(state);
