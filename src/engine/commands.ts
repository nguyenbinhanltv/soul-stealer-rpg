/**
 * The one table of what he can ask for in a fight, in every mode, and the key and the button of the gamepad for each.
 *
 * With the switch `keys` the four skills have Q, E, R and F everywhere, and the open world has names of its own for its
 * pages. Without it the keys are those of `keys.ts`, where the open world borrows the names of the tower. Either way
 * the rest of the game knows only the commands of this table.
 */
import { flags } from '../flags';
import type { ModeId } from '../modes';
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

/** Where he fights, and which of the four slots have a skill there. */
export type Hand = { ground: Ground; slots: readonly Slot[] };
/** The tower has the blades on E and their wheel on R. */
export const TOWER: Hand = { ground: 'tower', slots: ['e', 'r'] };
/** Before anybody has a calling. */
export const WORLD: Hand = { ground: 'world', slots: ['e'] };
/** The slot of the one skill every calling has had so far, on the second button. */
export const secondOf = ({ slots }: Hand): Slot => (slots.includes('e') ? 'e' : (slots[0] ?? 'e'));
/** A list that is the same for every calling can ask for the skill on the second button, wherever that stands. */
export type Asked = Command | 'second';

/** Which command does what one of the old actions did. */
export function heir(action: Action, hand: Hand): Command {
  if (action === 'volley') return secondOf(hand);
  if (hand.ground === 'tower') return action === 'wheel' ? 'r' : action;
  const pages: Partial<Record<Action, Command>> = { wheel: 'map', myriad: 'party', formation: 'interact', cycleTarget: 'book' };
  return pages[action] ?? (action as Command);
}

/** The keys that he has chosen himself, by command. One that holds in a single mode has its name in front: `world.map`. */
export type Binds = Readonly<Partial<Record<Command | `${Ground}.${Command}`, string>>>;
type Layout = Readonly<Partial<Record<Command, string>>>;
type Layouts = Readonly<Record<Ground, Layout>>;

const layoutOf = (binds: Binds, ground: Ground): Layout =>
  Object.fromEntries(commandsIn(ground).map((command) => [command, binds[`${ground}.${command}`] ?? binds[command] ?? usual(command).keys[0]]));
const each = (step: (ground: Ground) => Layout): Layouts => ({ tower: step('tower'), world: step('world') });
const USUAL = each((ground) => layoutOf({}, ground));

const holder = (layout: Layout, code: string) => (Object.keys(layout) as Command[]).find((command) => layout[command] === code);
/** Whatever had the key gets the old one of this command, so nothing is ever left without. */
function move(layout: Layout, command: Command, code: string): { layout: Layout; swapped?: Command } {
  const other = holder(layout, code);
  if (other === command) return { layout };
  return { layout: { ...layout, ...(other && { [other]: layout[command] }), [command]: code }, swapped: other };
}

/** Only what differs from the usual keys is kept, once if it is the same in every mode that has the command. */
function lean(layouts: Layouts): Binds {
  const binds: Record<string, string> = {};
  for (const command of COMMANDS) {
    const grounds = GROUNDS.filter((ground) => layouts[ground][command]);
    const same = new Set(grounds.map((ground) => layouts[ground][command])).size === 1;
    for (const ground of grounds) {
      const code = layouts[ground][command]!;
      if (code !== USUAL[ground][command]) binds[same ? command : `${ground}.${command}`] = code;
    }
  }
  return binds as Binds;
}

/** What he had chosen for the old actions still does the same in each mode. The usual keys make way for it. */
export function carry(old: KeyChoice, slots: readonly Slot[] = ['e']): Binds {
  return lean(
    each((ground) => {
      const hand = ground === 'tower' ? TOWER : { ground, slots };
      return ACTIONS.reduce((layout, action) => {
        const code = old[action];
        return code ? move(layout, heir(action, hand), code).layout : layout;
      }, USUAL[ground]);
    }),
  );
}

const single = ({ tower, world }: Layouts) => [tower, world].every((layout) => new Set(Object.values(layout)).size === Object.keys(layout).length);

/** What was kept may hold anything. If two commands of one mode had the same key, none of it would count. */
export function readBinds(kept: unknown): Binds | undefined {
  if (kept === null || typeof kept !== 'object' || Array.isArray(kept)) return undefined;
  const names = new Set<string>([...COMMANDS, ...GROUNDS.flatMap((ground) => commandsIn(ground).map((command) => `${ground}.${command}`))]);
  const binds = Object.fromEntries(Object.entries(kept).filter(([name, code]) => names.has(name) && typeof code === 'string' && canBind(code))) as Binds;
  const layouts = each((ground) => layoutOf(binds, ground));
  return single(layouts) ? lean(layouts) : undefined;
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

type Chosen = Pick<Settings, 'keys' | 'binds'>;
const bindsOf = ({ keys, binds }: Chosen, hand: Hand): Binds => binds ?? carry(keys, hand.ground === 'tower' ? undefined : hand.slots);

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
  const offered = commandsIn(hand.ground).filter((command) => !(SLOTS as readonly string[]).includes(command) || hand.slots.includes(command as Slot));
  return {
    hand,
    // The pages of the tower stand behind a switch of their own.
    offered: hand.ground === 'tower' && !flags.hub ? offered.filter((command) => command !== 'book' && command !== 'map') : offered,
    keys: widened(layoutOf(bindsOf(chosen, hand), hand.ground)),
    pads: PADS[hand.ground],
  };
}

const made = new WeakMap<Hand, { chosen: Chosen; fresh: boolean; map: Keymap }>();
/** The keys as he has them, where he fights now. Asked for at every hint, so the last answer is kept. */
export function keymapOf(chosen: Chosen, hand: Hand, fresh = flags.keys): Keymap {
  const last = made.get(hand);
  if (last?.chosen.keys === chosen.keys && last.chosen.binds === chosen.binds && last.fresh === fresh) return last.map;
  const map = make(chosen, hand, fresh);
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
  if (!fresh) {
    const bound = rebind(chosen.keys, ACTIONS.find((action) => heir(action, hand) === command)!, code)!;
    return { change: { keys: bound.choice }, swapped: bound.swapped ? heir(bound.swapped, hand) : undefined };
  }
  const binds = bindsOf(chosen, hand);
  let swapped: Command | undefined;
  const layouts = each((ground) => {
    const layout = layoutOf(binds, ground);
    if (!layout[command]) return layout;
    const moved = move(layout, command, code);
    if (ground === hand.ground) swapped = moved.swapped;
    return moved.layout;
  });
  return { change: { binds: lean(layouts) }, swapped };
}

/** What he asks for with another key than before the switch, with the new one. On a gamepad with another button. */
export function changed(chosen: Chosen, hand: Hand, pad: boolean): Command[] {
  const [before, now] = [make(chosen, hand, false), make(chosen, hand, true)];
  return before.offered.filter((command) =>
    pad ? buttonsOf(before, command)[0] !== buttonsOf(now, command)[0] : before.keys.get(command)![0] !== now.keys.get(command)?.[0],
  );
}
