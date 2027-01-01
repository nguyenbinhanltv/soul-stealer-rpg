/**
 * The one table of what he can ask for in a fight, in every mode, and the key and the button of the gamepad for each.
 *
 * With the switch `keys` the four skills have Q, E, R and F everywhere, and the open world has names of its own for its
 * pages. Without it the keys are those of `keys.ts`, where the open world borrows the names of the tower. Either way
 * the rest of the game knows only the commands of this table.
 */
import { flags } from '../flags';
import type { CallingId } from '../game/types';
import type { ModeId } from '../modes';
import type { Calling } from '../world/callings';
import { SLOTS, type Slot } from '../slots';
import type { PadButton } from './gamepad';
import { ACTIONS, canBind, keysOf, rebind, type Action, type KeyChoice } from './keys';
import type { Settings } from './settings';

/** The arena is fought with the keys of the open world. */
export type Ground = Exclude<ModeId, 'arena'>;
export const GROUNDS = ['tower', 'world'] as const satisfies readonly Ground[];
export const groundOf = (mode: ModeId): Ground => (mode === 'tower' ? 'tower' : 'world');

type Usual = {
  keys: readonly [own: string, ...second: string[]];
  /** Left out where every mode has it. */
  only?: Ground;
};
const TABLE = {
  up: { keys: ['KeyW', 'ArrowUp'] },
  left: { keys: ['KeyA', 'ArrowLeft'] },
  down: { keys: ['KeyS', 'ArrowDown'] },
  right: { keys: ['KeyD', 'ArrowRight'] },
  dash: { keys: ['Space', 'ShiftLeft', 'ShiftRight'] },
  slash: { keys: ['KeyJ'] },
  q: { keys: ['KeyQ'] },
  e: { keys: ['KeyE', 'KeyK'] },
  r: { keys: ['KeyR', 'KeyL'] },
  f: { keys: ['KeyF'] },
  myriad: { keys: ['KeyX', 'KeyO'], only: 'tower' },
  formation: { keys: ['KeyC', 'KeyI'], only: 'tower' },
  interact: { keys: ['KeyC', 'KeyI'], only: 'world' },
  cycleTarget: { keys: ['KeyZ'], only: 'tower' },
  toggleAuto: { keys: ['KeyT'] },
  book: { keys: ['KeyB'] },
  map: { keys: ['KeyG'] },
  party: { keys: ['KeyH'], only: 'world' },
} as const satisfies Record<string, Usual>;

export type Command = keyof typeof TABLE;
/** In the order in which they are offered. */
export const COMMANDS = Object.keys(TABLE) as Command[];
const usual = (command: Command): Usual => TABLE[command];
export const commandsIn = (ground: Ground): Command[] => COMMANDS.filter((command) => (usual(command).only ?? ground) === ground);

/** Where he fights, which of the four slots have a skill there, and as what he fights and where the skill stands that he has had from
 * the start, once that is known. `none`: what else is of no use to him, though others have it there. */
export type Hand = { ground: Ground; slots: readonly Slot[]; calling?: Calling; home?: Slot; none?: readonly Command[] };
/** The tower has Huyền Nguyệt on Q, the blades on E and their wheel on R. */
export const TOWER: Hand = { ground: 'tower', slots: ['q', 'e', 'r'] };
/** Whoever may fight in the tower. All but the swordsman, who was there first, have the four slots and the names that they have in the open world. */
export const HANDS: Readonly<Record<CallingId, Hand>> = {
  sword: TOWER,
  fist: { ground: 'tower', slots: ['q', 'e', 'r', 'f'], calling: 'fist', home: 'q', none: ['myriad', 'formation'] },
  seal: { ground: 'tower', slots: ['q', 'e', 'r', 'f'], calling: 'seal', home: 'e', none: ['myriad', 'formation'] },
};
/** Before anybody has a calling. */
export const WORLD: Hand = { ground: 'world', slots: ['e'] };
/** The slot of the one skill every calling has had so far, on the second button. */
export const secondOf = ({ home, slots }: Hand): Slot => home ?? (slots.includes('e') ? 'e' : (slots[0] ?? 'e'));
/** A list that is the same for every calling can ask for the skill on the second button, wherever that stands. */
export type Asked = Command | 'second';

/** Which command does what one of the old actions did. */
export function heir(action: Action, hand: Hand): Command {
  if (action === 'volley') return secondOf(hand);
  if (hand.ground === 'tower') return action === 'wheel' ? 'r' : action;
  const pages: Partial<Record<Action, Command>> = { wheel: 'map', myriad: 'party', formation: 'interact', cycleTarget: 'book' };
  return pages[action] ?? (action as Command);
}

/** The keys that he has chosen since the switch, by command. One that holds in a single mode has its name in front: `world.map`. */
export type Binds = Readonly<Partial<Record<Command | `${Ground}.${Command}`, string>>>;
type Chosen = Pick<Settings, 'keys' | 'binds'>;
type Layout = Readonly<Partial<Record<Command, string>>>;
type Layouts = Readonly<Record<Ground, Layout>>;

const each = (step: (ground: Ground) => Layout): Layouts => ({ tower: step('tower'), world: step('world') });
const USUAL = each((ground) => Object.fromEntries(commandsIn(ground).map((command) => [command, usual(command).keys[0]])));
const isSlot = (command: Command): command is Slot => (SLOTS as readonly Command[]).includes(command);
const empty = (command: Command, { slots, none = [] }: Hand) => none.includes(command) || (isSlot(command) && !slots.includes(command));
/** Only those he has chosen for this mode. */
function own(binds: Binds, ground: Ground): Layout {
  const layout: Partial<Record<Command, string>> = {};
  for (const command of commandsIn(ground)) {
    const code = binds[`${ground}.${command}`] ?? binds[command];
    if (code) layout[command] = code;
  }
  return layout;
}

const holder = (layout: Layout, code: string) => (Object.keys(layout) as Command[]).find((command) => layout[command] === code);
/** Whatever had the key gets the old one of this command, so nothing is ever left without. */
function move(layout: Layout, command: Command, code: string): { layout: Layout; swapped?: Command } {
  const other = holder(layout, code);
  if (other === command) return { layout };
  return { layout: { ...layout, ...(other && { [other]: layout[command] }), [command]: code }, swapped: other };
}

/** What he had chosen for the old actions still does the same, and the usual keys make way for it. It depends on where the
 * skill stands that every calling has had, so it is worked out for each hand and never written down. */
const carried = (old: KeyChoice, hand: Hand): Layout =>
  ACTIONS.reduce((layout, action) => (old[action] ? move(layout, heir(action, hand), old[action]).layout : layout), USUAL[hand.ground]);
/** On top of that comes what he has chosen since. No two of those have the same key, so none of them pushes another away. */
const layoutOf = ({ keys, binds = {} }: Chosen, hand: Hand): Layout =>
  (Object.entries(own(binds, hand.ground)) as [Command, string][]).reduce((layout, [command, code]) => move(layout, command, code).layout, carried(keys, hand));

/** Where the skill that everybody has stands: on the one for some callings, on the other for the rest. */
const HOMES: readonly Command[] = ['q', 'e'];
/** The keys that a command has without a choice, one for each kind of calling. Of those two slots only the one with the skill counts. */
function without(old: KeyChoice, ground: Ground, command: Command) {
  const hands = ground === 'tower' ? (flags.tower_classes ? Object.values(HANDS) : [TOWER]) : [{ ...WORLD, slots: ['q'] as const }, WORLD];
  return hands.filter((hand) => ground === 'tower' || !HOMES.includes(command) || secondOf(hand) === command).map((hand) => carried(old, hand)[command]);
}

/** A choice is written down once if it is the same in every mode that has the command, and not at all if the key is its own anyway. */
function lean(old: KeyChoice, choices: Layouts): Binds {
  const binds: Record<string, string> = {};
  for (const command of COMMANDS) {
    const grounds = GROUNDS.filter((ground) => commandsIn(ground).includes(command));
    const same = new Set(grounds.map((ground) => choices[ground][command])).size === 1;
    for (const ground of grounds) {
      const code = choices[ground][command];
      if (code && without(old, ground, command).some((other) => other !== code)) binds[same ? command : `${ground}.${command}`] = code;
    }
  }
  return binds as Binds;
}

/** What was kept may hold anything. If he had chosen the same key twice in one mode, none of it would count. */
export function readBinds(kept: unknown): Binds | undefined {
  if (kept === null || typeof kept !== 'object' || Array.isArray(kept)) return undefined;
  const names = new Set<string>([...COMMANDS, ...GROUNDS.flatMap((ground) => commandsIn(ground).map((command) => `${ground}.${command}`))]);
  const binds = Object.fromEntries(Object.entries(kept).filter(([name, code]) => names.has(name) && typeof code === 'string' && canBind(code))) as Binds;
  return GROUNDS.map((ground) => Object.values(own(binds, ground))).every((codes) => new Set(codes).size === codes.length) ? binds : undefined;
}

type Pads = Readonly<Partial<Record<PadButton, Command>>>;
const COMMON: Pads = { west: 'slash', south: 'dash' };
const PADS: Record<Ground, Pads> = {
  tower: { ...COMMON, l1: 'q', r1: 'e', r2: 'r', north: 'f', l2: 'myriad', east: 'formation', l3: 'cycleTarget', r3: 'toggleAuto' },
  world: { ...COMMON, l1: 'q', r1: 'e', r2: 'r', north: 'f', east: 'interact', r3: 'toggleAuto' },
};
const OLD_PADS: Readonly<Partial<Record<PadButton, Action>>> = {
  ...{ west: 'slash', south: 'dash', r1: 'volley', r2: 'volley', north: 'wheel' },
  ...{ l2: 'myriad', east: 'formation', l1: 'cycleTarget', r3: 'toggleAuto' },
};

export interface Keymap {
  readonly hand: Hand;
  /** Those that can be asked for here, in the order in which they are offered. */
  readonly offered: readonly Command[];
  /** All keys of a command, his own first. */
  readonly keys: ReadonlyMap<Command, readonly string[]>;
  readonly pads: Pads;
}
/** The keys that are the same without being chosen, as long as nothing else needs them. */
function widened(layout: Layout): Map<Command, readonly string[]> {
  const own = new Set(Object.values(layout));
  return new Map((Object.entries(layout) as [Command, string][]).map(([command, code]) => [command, [code, ...usual(command).keys.slice(1).filter((other) => !own.has(other))]]));
}

function make(chosen: Chosen, hand: Hand, fresh: boolean): Keymap {
  if (!fresh) {
    const names = (action: Action) => heir(action, hand);
    return {
      hand,
      offered: ACTIONS.map(names),
      keys: new Map(ACTIONS.map((action) => [names(action), keysOf(chosen.keys, action)])),
      pads: Object.fromEntries(Object.entries(OLD_PADS).map(([button, action]) => [button, names(action)])),
    };
  }
  const offered = commandsIn(hand.ground).filter((command) => !empty(command, hand));
  return {
    hand,
    // The pages of the tower stand behind a switch of their own.
    offered: hand.ground === 'tower' && !flags.hub ? offered.filter((command) => command !== 'book' && command !== 'map') : offered,
    keys: widened(layoutOf(chosen, hand)),
    pads: PADS[hand.ground],
  };
}

/** Whoever came into the tower later has four skills there, for which the old keys have no room. */
const latest = (hand: Hand, fresh: boolean) => fresh || (hand.ground === 'tower' && hand.calling !== undefined);

const made = new WeakMap<Hand, { chosen: Chosen; fresh: boolean; map: Keymap }>();
/** The keys as he has them, where he fights now. Asked for at every hint, so the last answer is kept. */
export function keymapOf(chosen: Chosen, hand: Hand, fresh = flags.keys): Keymap {
  const last = made.get(hand);
  if (last?.chosen.keys === chosen.keys && last.chosen.binds === chosen.binds && last.fresh === fresh) return last.map;
  const map = make(chosen, hand, latest(hand, fresh));
  made.set(hand, { chosen, fresh, map });
  return map;
}
const named = (asked: Asked, { hand }: Keymap): Command => (asked === 'second' ? secondOf(hand) : asked);
export function codesOf(map: Keymap, asked: Asked): readonly string[] {
  const command = named(asked, map);
  return map.keys.get(command) ?? usual(command).keys;
}
export const ownKey = (map: Keymap, asked: Asked): string => codesOf(map, asked)[0];
export const buttonsOf = (map: Keymap, asked: Asked): PadButton[] =>
  (Object.entries(map.pads) as [PadButton, Command][]).filter(([, each]) => each === named(asked, map)).map(([button]) => button);

/** Gives a command another key, in every mode that has it. `swapped` is what it changed places with here. */
export function choose(chosen: Chosen, hand: Hand, command: Command, code: string, fresh = flags.keys): { change: Partial<Chosen>; swapped?: Command } | null {
  if (!canBind(code)) return null;
  if (!latest(hand, fresh)) {
    const bound = rebind(chosen.keys, ACTIONS.find((action) => heir(action, hand) === command)!, code)!;
    return { change: { keys: bound.choice }, swapped: bound.swapped ? heir(bound.swapped, hand) : undefined };
  }
  let swapped: Command | undefined;
  const choices = each((ground) => {
    const before = own(chosen.binds ?? {}, ground),
      here = ground === hand.ground;
    // In the other mode nobody knows yet what he will fight as.
    const there = here ? hand : ground === 'tower' ? TOWER : WORLD,
      layout = layoutOf(chosen, there);
    if (!layout[command]) return before;
    const { swapped: other } = move(layout, command, code);
    if (here) swapped = other;
    // A slot that is empty there takes no key away from what can be used, nor one of these two from the skill he has always had.
    // A note from an earlier choice goes where it only says what stands there anyway, or it would hold for the other callings.
    else if (other && (empty(command, there) || (HOMES.includes(command) && other === secondOf(there))))
      return before[command] === carried(chosen.keys, there)[command] ? { ...before, [command]: undefined } : before;
    // An empty slot makes way without a note of it. For another calling it may hold the skill whose old key he has kept.
    const silent = other && chosen.keys.volley && !before[other] && HOMES.includes(other) && other !== secondOf(there);
    return { ...before, [command]: code, ...(other && !silent && { [other]: layout[command] }) };
  });
  return { change: { binds: lean(chosen.keys, choices) }, swapped };
}

/** What he asks for with another key than before the switch, with the new one. On a gamepad with another button. */
export function changed(chosen: Chosen, hand: Hand, pad: boolean): Command[] {
  const [before, now] = [make(chosen, hand, false), make(chosen, hand, true)];
  return before.offered.filter((command) =>
    pad ? buttonsOf(before, command)[0] !== buttonsOf(now, command)[0] : before.keys.get(command)![0] !== now.keys.get(command)?.[0],
  );
}
