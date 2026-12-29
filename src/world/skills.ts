/** The four slots in the open world: which skill of a calling stands in each, and what keeps it from being used. */
import { SLOTS, type Slot } from '../slots';
import type { Calling } from './callings';
import { frameData, second, type Live, type Move } from './moves';
import { key, slotKeys, type Frame, type Input, type Pose } from './protocol';

export type Skill = { id: string; slot: Slot; move: Live };

function listed(calling: Calling): readonly Skill[] {
  const moves = Object.entries<Move>(frameData[calling]);
  return SLOTS.flatMap((slot) =>
    moves.filter(([, { button, planned }]) => button === slot && !planned).map(([id, move]) => ({ id, slot, move: move as Live })),
  );
}
const skills: Record<Calling, readonly Skill[]> = { sword: listed('sword'), fist: listed('fist'), seal: listed('seal') };
/** Those that are in the game, in the order of their keys. */
export const skillsOf = (calling: Calling = 'sword') => skills[calling];
export const skillIn = (calling: Calling | undefined, slot: Slot) => skillsOf(calling).find((skill) => skill.slot === slot);

const filled = (calling: Calling): readonly Slot[] => [...new Set(skills[calling].map(({ slot }) => slot))];
const slots: Record<Calling, readonly Slot[]> = { sword: filled('sword'), fist: filled('fist'), seal: filled('seal') };
/** The slots that are not empty. */
export const slotsOf = (calling: Calling = 'sword') => slots[calling];

/** Where the skill stands that every calling has had from the start. Whoever knows only one button means this one. */
export const homeOf = (calling: Calling = 'sword') => second[calling].button!;
/** The slot that these keys ask for, unless it is empty. Of two at once the first one counts. */
export const pressed = (keys: number, calling?: Calling) =>
  slotsOf(calling).find((slot) => keys & slotKeys[slot]) ?? (keys & key.cast ? homeOf(calling) : undefined);
/** The same input for a server that knows of one skill only. */
export const single = ({ x, z, keys }: Input): Input => {
  const old = key.slash | key.dash | key.cast | key.auto;
  return { x, z, keys: (keys & old) | (keys & ~old ? key.cast : 0) };
};

/** Ticks until the skill in this slot is ready again. */
export const restOf = (f: Pick<Frame, 'cast' | 'rests'>, { calling }: Pick<Pose, 'calling'>, slot: Slot) =>
  f.rests ? (f.rests[slot] ?? 0) : slot === homeOf(calling) ? f.cast : 0;

export type Reason = 'rest' | 'far' | NonNullable<Move['needs']>;
/** Those that go to an enemy and cannot leave without one. */
const aimed: ReadonlySet<string> = new Set(['cast', 'rush']);
/**
 * Why a skill does nothing when it is asked for now, the same on both sides. While its rest is almost over the press waits, and
 * right after its use another one is only the same finger once more.
 */
export function refusal(
  { id, move }: { id: string; move: Pick<Move, 'needs' | 'buffer' | 'cooldown'> },
  has: { rest: number; foe: boolean; circle: boolean },
): Reason | undefined {
  if (has.rest > 0) return has.rest > move.buffer && has.rest < move.cooldown - move.buffer ? 'rest' : undefined;
  if (move.needs === 'circle' && !has.circle) return 'circle';
  return aimed.has(id) && !has.foe ? 'far' : undefined;
}
/** How long the page says so, in ticks. */
export const refusedFor = 72;
