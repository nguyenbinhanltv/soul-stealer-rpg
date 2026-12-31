/** The four slots in the open world: which skill of a calling stands in each, and what keeps it from being used. */
import { SLOTS, type Slot } from '../slots';
import type { Calling } from './callings';
import { lackOf, turnOf, type Needs, type Own, type Reason, type Seen } from './crafts/craft';
import { flash, wheel } from './crafts/sword';
import { frameData, second, warning, type Live, type Move } from './moves';
import { key, slotKeys, type Frame, type Input, type Pose } from './protocol';

export type { Reason } from './crafts/craft';
export type Skill = { id: string; slot: Slot; move: Live };
/** What he has of his calling's own, on the server or on his page. Without it he has only the one skill that everybody starts with. */
type Craft = Own | Seen;

/** Those that carry him, whose place the ones take that keep his feet where they are. */
const carries = { sword: 'thrust', fist: 'rush', seal: 'shift' } as const satisfies Record<Calling, string>;
function listed(calling: Calling, still = false): readonly Skill[] {
  const moves = Object.entries<Move>(frameData[calling]).filter(([id, { stays }]) => (still ? id !== carries[calling] : !stays));
  return SLOTS.flatMap((slot) =>
    moves.filter(([, { button, planned }]) => button === slot && !planned).map(([id, move]) => ({ id, slot, move: move as Live })),
  );
}
const whole: Record<Calling, readonly Skill[]> = { sword: listed('sword'), fist: listed('fist'), seal: listed('seal') };
const still: Record<Calling, readonly Skill[]> = { sword: listed('sword', true), fist: listed('fist', true), seal: listed('seal', true) };
const first = (calling: Calling) => whole[calling].filter(({ move }) => move === second[calling]);
const alone: Record<Calling, readonly Skill[]> = { sword: first('sword'), fist: first('fist'), seal: first('seal') };
/** Those that he has, in the order of their keys. */
export const skillsOf = (calling: Calling = 'sword', craft?: Craft) => (!craft ? alone : craft.still ? still : whole)[calling];
/** The one that a press of this slot would use now. */
export function skillIn(calling: Calling = 'sword', slot: Slot, craft?: Craft) {
  const here = skillsOf(calling, craft).filter((skill) => skill.slot === slot),
    turn = here.length > 1 && craft ? turnOf(calling, slot, craft) : undefined;
  return here.find(({ id }) => id === turn) ?? here[0];
}

const filled = (skills: readonly Skill[]): readonly Slot[] => [...new Set(skills.map(({ slot }) => slot))];
const slots = {
  whole: { sword: filled(whole.sword), fist: filled(whole.fist), seal: filled(whole.seal) },
  alone: { sword: filled(alone.sword), fist: filled(alone.fist), seal: filled(alone.seal) },
};
/** The slots that are not empty. */
export const slotsOf = (calling: Calling = 'sword', craft?: Craft) => (craft ? slots.whole : slots.alone)[calling];

/** Where the skill stands that every calling has had from the start. Whoever knows only one button means this one. */
export const homeOf = (calling: Calling = 'sword') => second[calling].button!;
/** In a match a skill that hurts is held for so many ticks before it does, so that it is seen coming. The others begin at once. */
export const heldFor = ({ id, move }: Pick<Skill, 'id' | 'move'>) => (id === 'issen' ? flash.notice : warning(move));
/** A second press for something that is there already, which has no rest of its own. */
export const letsGo = (id?: string) => id === 'ward_out' || id === 'moon_shut';
/** The frame in which it first does something to somebody. */
export const strikesAt = ({ id, move }: Pick<Skill, 'id' | 'move'>) => (id === 'wheel' ? wheel.beat : move.startup);

/** The slot that these keys ask for, unless it is empty. Of two at once the first one counts. */
export const pressed = (keys: number, calling?: Calling, craft?: Craft) =>
  slotsOf(calling, craft).find((slot) => keys & slotKeys[slot]) ?? (keys & key.cast ? homeOf(calling) : undefined);
/** The same input for a server that knows of one skill only. */
export const single = ({ x, z, keys }: Input): Input => {
  const old = key.slash | key.dash | key.cast | key.auto;
  return { x, z, keys: (keys & old) | (keys & ~old ? key.cast : 0) };
};

/** Ticks until the skill in this slot is ready again. */
export const restOf = (f: Pick<Frame, 'cast' | 'rests'>, { calling }: Pick<Pose, 'calling'>, slot: Slot) =>
  f.rests ? (f.rests[slot] ?? 0) : slot === homeOf(calling) ? f.cast : 0;

/** Those that go to an enemy and cannot leave without one. With all his skills a fist fighter rushes on without. */
const aimed = (id: string, craft?: Craft) => id === 'cast' || (id === 'rush' && !craft);
/**
 * Why a skill does nothing when it is asked for now, the same on both sides. While its rest is almost over the press waits, and
 * right after its use another one is only the same finger once more.
 */
export function refusal(
  { id, move }: { id: string; move: Pick<Move, 'needs' | 'buffer' | 'cooldown'> },
  has: { rest: number; foe: boolean; circle: boolean } & Needs,
  calling: Calling = 'sword',
): Reason | undefined {
  if (has.rest > 0) return has.rest > move.buffer && has.rest < move.cooldown - move.buffer ? 'rest' : undefined;
  if (move.needs === 'circle' && !has.circle) return 'circle';
  const lacks = lackOf(calling, id, has);
  if (lacks) return lacks;
  return aimed(id, has.craft) && !has.foe ? 'far' : undefined;
}
/** How long the page says so, in ticks. */
export const refusedFor = 72;
