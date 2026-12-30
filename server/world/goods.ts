import type { Good } from '../../src/world/market';
import type { Detail } from '../../src/world/say';

/** Besides the goods: `stone` is tinh thạch spent for good, `piece` a forged copy of a weapon or charm. */
export type Kind = Good | 'stone' | 'piece';
export type Flow = { goods: Partial<Record<Kind, number>>; ash: number };
/** What an order of the market put into a chest, or took out of one to be held. `ref` names a delivery. */
export type Moved = { id: string; good: Good; n: number; ref?: string };

/* The recipes and prices of the game once more, on purpose apart from the code that uses them: a forge that takes or
 * gives a wrong amount writes it into its own receipt as well, and only a second book can tell. The test in
 * tests/world/books.test.ts holds both side by side. Whoever changes a price or adds a use of goods or ash writes it
 * down here too. */
export const recipes: Record<number, [Good, Partial<Record<Good, number>>]> = {
  1: ['reins', { reed: 3 }],
  2: ['frame', { reed: 4, reins: 1 }],
  3: ['seat', { reins: 2, frame: 1 }],
  5: ['silver', { ore: 3 }],
  6: ['gem', { silver: 1, ore: 2 }],
  7: ['chime', { silver: 1, gem: 1 }],
  8: ['blank', { ore: 2, reed: 1 }],
  9: ['spare', { blank: 1, ore: 1 }],
  10: ['inscription', { spare: 1, gem: 1 }],
  11: ['mold', { inscription: 1, frame: 1 }],
};
const raw: Good[] = ['reed', 'ore', 'blank'];
/** What the lesson of each grade of each trade takes. */
const lessons: Good[][] = [
  ['reed', 'reins', 'frame'],
  ['ore', 'silver', 'gem'],
  ['blank', 'spare', 'inscription'],
];
const stones = [2, 4, 6, 12, 20, 28, 48, 96, 144];
/** By the command, which has a name of its own for the lantern. */
const prices: Record<string, number> = {
  link: 36,
  sun: 60,
  mist: 60,
  coal: 120,
  pearl: 120,
  anchor: 240,
  form: 480,
  ink: 960,
  dye: 120,
  lantern: 300,
};
const lamps = [120, 240, 360, 480];
const names: Record<string, Good> = { Quặng: 'ore', 'Đốt trúc': 'reed' };
/** What the lord of a hunt may leave. */
const spoils: Record<string, Good> = { ...names, Phôi: 'blank', 'Bản khắc': 'inscription' };
const nothing = (): Flow => ({ goods: {}, ash: 0 });

type Carved = { id: string; lines: string[]; carved?: number[] };
export type Bench = { items?: Carved[]; supply?: Record<string, { free: number; bound: number }> };
export const count = (b: Bench | undefined, k: string) => (b?.supply?.[k]?.free ?? 0) + (b?.supply?.[k]?.bound ?? 0);

/** What only the receipt itself can tell: which of several things happened, and how much ash was found. Prices and
 * amounts that the order fixes are never taken from it. */
type Note = { raw?: Good; level: number; opened: boolean; placed: (piece: string) => boolean; found: Good[]; ash: number };
function noteIn({ said = [], came = {}, went = {} }: Partial<Detail>): Note {
  const brought = Object.keys(came) as Good[];
  return {
    raw: brought.find((k) => k === 'ore' || k === 'reed'),
    level: Number(said.find((s) => s.code === 'receipts.raised')?.params?.level),
    opened: said.some((s) => s.code === 'receipts.opened'),
    placed: (piece) => piece in went,
    found: brought.filter((k) => Object.values(spoils).includes(k)),
    ash: came.ash ?? 0,
  };
}
/** The same out of the sentence, for the receipts of the releases that kept nothing beside it. */
function noteOf(message: string): Note {
  const raw = /^\+1 (.+?) · /.exec(message) ?? /^(.+?) · \+1 khóa$/.exec(message);
  return {
    raw: names[raw?.[1] ?? ''],
    level: Number(/ \+(\d)( |$)/.exec(message)?.[1]),
    opened: message.startsWith('Đã mở '),
    placed: () => / · −1 món/.test(message),
    found: [...message.matchAll(/ · ([^·]+) \+1 khóa/g)].flatMap(([, name]) => spoils[name] ?? []),
    ash: Number(/\+([\d.]+) tro/.exec(message)?.[1].replaceAll('.', '') ?? 0),
  };
}

/** `before` is the bench as it was, which only the engraving needs: its price depends on what is there. */
function shop(arg: string, note: Note, before?: Bench): Flow {
  const [op, a, b, c, d] = arg.split(':'),
    n = Number(b);
  switch (op) {
    case 'gather':
      // What is kept for an order of the market never enters the chest.
      return { goods: note.raw ? { [note.raw]: 1 } : {}, ash: 0 };
    case 'make': {
      const [good, cost] = recipes[Number(a)] ?? [];
      if (!good) break;
      const goods: Flow['goods'] = { [good]: n };
      for (const [k, amount] of Object.entries(cost!)) goods[k as Good] = -amount * n;
      return { goods, ash: 0 };
    }
    case 'buy':
      return { goods: { [a]: n }, ash: -n * (a === 'blank' ? 15 : 5) };
    case 'raise': {
      const { level } = note,
        crystals = stones[level - 1];
      if (!crystals) break;
      return { goods: { blank: level <= 3 ? -1 : level <= 6 ? -2 : -4, stone: -crystals }, ash: -crystals * 12 };
    }
    case 'copy':
      return { goods: { blank: -3, piece: 1 }, ash: -90 };
    case 'melt':
      return { goods: { blank: 1, piece: -1 }, ash: 0 };
    case 'exchange':
      return { goods: { blank: 1, stone: -10 }, ash: 0 };
    case 'learn':
      return { goods: { [lessons[Number(a)]?.[n - 1] ?? '']: -1 }, ash: 0 };
    case 'order':
      return { goods: { [raw[Number(a)] ?? '']: -3 }, ash: 0 };
    case 'decor':
      return { goods: note.placed(a) ? { [a]: -1 } : {}, ash: 0 };
    case 'mould':
      return { goods: {}, ash: -120 };
    case 'line': {
      const it = before?.items?.find((x) => x.id === a),
        pos = Number(c);
      if (d === 'plain' || !it || (it.lines[pos] === 'plain' && !it.carved?.includes(pos))) break;
      return count(before, 'inscription') ? { goods: { inscription: -1 }, ash: 0 } : { goods: {}, ash: -30 };
    }
  }
  return nothing();
}
/** What one receipt may have changed, told only from the order behind it. Whatever nobody wrote down here counts as
 * nothing, so an order that takes or gives without being known is found as a difference. `detail` is what the receipt
 * keeps beside its sentence. With it the sentence is not read at all. */
export function flow(
  source: string,
  command: string,
  message: string,
  owner: string,
  before?: Bench,
  taming = false,
  detail?: Partial<Detail> | null,
): Flow {
  const [from, actor] = source.split('/'),
    note = detail ? noteIn(detail) : noteOf(message);
  if (from === 'cmd') {
    // Taming and picking the deer again have the same text. Only the first successful command spends a rein.
    if (command === 'path:pet:deer' && taming) return { goods: { reins: -1 }, ash: 0 };
    if (command.startsWith('path:shop:')) return shop(command.slice(10).split('@')[0], note, before);
    const lamp = /^path:memory:lamp:(\d+)$/.exec(command);
    if (lamp) return { goods: {}, ash: -240 * (Number(lamp[1]) + 1) };
    // Putting on what is owned already is free.
    if (Object.hasOwn(prices, command) && note.opened) return { goods: {}, ash: -prices[command] };
  } else if (from === 'hall') {
    if (actor !== owner) return nothing();
    // The guild does not look at what an altered client writes behind such an order.
    if (/^guild:give:blank(:|$)/.test(command)) return { goods: { blank: -1 }, ash: 0 };
    const lamp = /^guild:lamps:([0-3])(:|$)/.exec(command);
    if (lamp) return { goods: {}, ash: -lamps[Number(lamp[1])] };
  } else if (from === 'hunt') {
    return { goods: note.raw ? { [note.raw]: 1 } : {}, ash: 0 };
  } else if (from === 'drop' || from === 'room' || from === 'trail' || from === 'tower' || from === 'arena' || from === 'task') {
    const found = from === 'trail' ? note.found : [];
    return { goods: Object.fromEntries(found.map((k) => [k, 1])), ash: note.ash };
  }
  return nothing();
}
