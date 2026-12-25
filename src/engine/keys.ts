/**
 * Which key does what in a fight. Every action has a key of its own, which the player can choose, and most have a
 * second one that stays where it is until he needs that key for something else. Keys go by where they are on the
 * keyboard, so whoever writes on another layout finds them in the same place.
 */

/** In the order in which they are offered. */
export const ACTIONS = ['up', 'left', 'down', 'right', 'dash', 'volley', 'wheel', 'myriad', 'formation', 'slash', 'cycleTarget', 'toggleAuto'] as const;
export type Action = (typeof ACTIONS)[number];

/** Those he has chosen himself. */
export type KeyChoice = Readonly<Partial<Record<Action, string>>>;

const USUAL: Readonly<Record<Action, readonly [own: string, ...second: string[]]>> = {
  up: ['KeyW', 'ArrowUp'],
  left: ['KeyA', 'ArrowLeft'],
  down: ['KeyS', 'ArrowDown'],
  right: ['KeyD', 'ArrowRight'],
  dash: ['Space', 'ShiftLeft', 'ShiftRight'],
  volley: ['KeyE', 'KeyK'],
  wheel: ['KeyR', 'KeyL'],
  myriad: ['KeyX', 'KeyO'],
  formation: ['KeyC', 'KeyI'],
  slash: ['KeyJ'],
  cycleTarget: ['KeyQ'],
  toggleAuto: ['KeyF'],
};

const FREE = /^(Key[A-Z]|Digit\d|Numpad(\d|Add|Subtract|Multiply|Divide|Decimal)|Arrow(Up|Down|Left|Right)|Space|Shift(Left|Right)|Bracket(Left|Right)|Semicolon|Quote|Comma|Period|Slash|Backslash|IntlBackslash|Minus|Equal)$/;
/** They do the same everywhere: pause, sound, picture, the four seasons. */
const TAKEN = new Set(['KeyP', 'KeyM', 'KeyV', 'Digit1', 'Digit2', 'Digit3', 'Digit4']);

export const canBind = (code: string): boolean => FREE.test(code) && !TAKEN.has(code);

export const ownKey = (choice: KeyChoice, action: Action): string => choice[action] ?? USUAL[action][0];

/** All keys of an action, his own first. */
export function keysOf(choice: KeyChoice, action: Action): string[] {
  const own = ownKey(choice, action);
  const others = new Set(ACTIONS.map((each) => ownKey(choice, each)));
  return [own, ...USUAL[action].slice(1).filter((code) => !others.has(code))];
}

/** Only what differs from the usual keys is kept, so that these may still change. */
const lean = (choice: KeyChoice): KeyChoice => Object.fromEntries(Object.entries(choice).filter(([action, code]) => code !== USUAL[action as Action][0]));

/** Gives an action another key. Whatever had that key gets the old one, so nothing is ever left without. */
export function rebind(choice: KeyChoice, action: Action, code: string): { choice: KeyChoice; swapped: Action | null } | null {
  if (!canBind(code)) return null;
  const swapped = ACTIONS.find((each) => each !== action && ownKey(choice, each) === code) ?? null;
  return { choice: lean({ ...choice, ...(swapped && { [swapped]: ownKey(choice, action) }), [action]: code }), swapped };
}

/** What was kept may hold anything. Two actions on one key would leave one of them without, so then none of it counts. */
export function readKeys(kept: unknown): KeyChoice {
  if (kept === null || typeof kept !== 'object') return {};
  const choice = lean(Object.fromEntries(Object.entries(kept).filter(([action, code]) => (ACTIONS as readonly string[]).includes(action) && typeof code === 'string' && canBind(code))));
  return new Set(ACTIONS.map((action) => ownKey(choice, action))).size === ACTIONS.length ? choice : {};
}

const NAMES: Record<string, string> = {
  ShiftLeft: 'Shift', ShiftRight: 'Shift', ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→',
  BracketLeft: '[', BracketRight: ']', Semicolon: ';', Quote: "'", Comma: ',', Period: '.', Slash: '/', Backslash: '\\', IntlBackslash: '<', Minus: '-', Equal: '=',
  NumpadAdd: 'Num +', NumpadSubtract: 'Num -', NumpadMultiply: 'Num *', NumpadDivide: 'Num /', NumpadDecimal: 'Num .',
};

/** What is written on the keys of this keyboard, where the browser says so. */
let layout: ReadonlyMap<string, string> | null = null;

export async function readLayout(): Promise<void> {
  try {
    const { keyboard } = navigator as { keyboard?: { getLayoutMap?(): Promise<ReadonlyMap<string, string>> } };
    layout = (await keyboard?.getLayoutMap?.()) ?? null;
  } catch {
    // Then they are called what they are called on most.
  }
}

/** What to call a key. */
export function nameOfKey(code: string): string {
  const written = layout?.get(code)?.trim();
  if (written) return written.toUpperCase();
  return NAMES[code] ?? code.replace(/^(Key|Digit)/, '').replace(/^Numpad/, 'Num ');
}
