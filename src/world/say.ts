/** What the rules and the server have to say. They never write a sentence: they name a line of the dictionary and what
 * goes into it, and whoever reads it chooses the language. The sentence that is sent and kept beside it is for pages,
 * servers and books from before the codes. Loaded by the daily look at the books as well, hence the names with `.ts`. */
import type { Calling } from './callings.ts';
import { tell, written, type Names, type Phrase } from '../i18n/phrase.ts';
import craft from '../i18n/vi/craft.ts';
import dealings from '../i18n/vi/dealings.ts';
import dungeons from '../i18n/vi/dungeons.ts';
import gate from '../i18n/vi/gate.ts';
import glossary from '../i18n/vi/glossary.ts';
import hunts from '../i18n/vi/hunts.ts';
import lessons from '../i18n/vi/lessons.ts';
import lords from '../i18n/vi/lords.ts';
import receipts from '../i18n/vi/receipts.ts';
import refusals from '../i18n/vi/refusals.ts';
import relics from '../i18n/vi/relics.ts';
import rift from '../i18n/vi/rift.ts';
import story from '../i18n/vi/story.ts';
import tasks from '../i18n/vi/tasks.ts';
import things from '../i18n/vi/things.ts';
import tidings from '../i18n/vi/tidings.ts';
import towerGate from '../i18n/vi/towerGate.ts';

const book = { craft, dealings, dungeons, gate, glossary, hunts, lessons, lords, receipts, refusals, relics, rift, story, tasks, things, tidings, towerGate };
/** What plans and tables say to the page alone goes by codes as well. The server never sends one of them, so their words
 * are not loaded here: whoever reads them has the dictionary. */
type Pages = {
  arena: typeof import('../i18n/vi/arena.ts').default;
  bench: typeof import('../i18n/vi/bench.ts').default;
  chronicle: typeof import('../i18n/vi/chronicle.ts').default;
  depths: typeof import('../i18n/vi/depths.ts').default;
  field: typeof import('../i18n/vi/field.ts').default;
  guild: typeof import('../i18n/vi/guild.ts').default;
  loadout: typeof import('../i18n/vi/loadout.ts').default;
  merits: typeof import('../i18n/vi/merits.ts').default;
  plan: typeof import('../i18n/vi/plan.ts').default;
  ring: typeof import('../i18n/vi/ring.ts').default;
  study: typeof import('../i18n/vi/study.ts').default;
  trade: typeof import('../i18n/vi/trade.ts').default;
  trips: typeof import('../i18n/vi/trips.ts').default;
  wares: typeof import('../i18n/vi/wares.ts').default;
  way: typeof import('../i18n/vi/way.ts').default;
};
type Book = typeof book & Pages;
type Line = { [A in keyof Book]: `${A}.${keyof Book[A] & string}` }[keyof Book];
/** `area.line`. The words of one class (`sun_fist`) are found by whoever reads, so nobody names them here. */
export type Code = Exclude<Line, `${string}_${'sword' | 'fist' | 'seal'}`>;
type PhraseOf<K extends Code> = K extends `${infer A extends keyof Book}.${infer L}` ? (L extends keyof Book[A] ? Book[A][L] : never) : never;

/** Somebody, by the number that stays and the name of that day. The name is his own and is never put into other words. */
export type Person = { id: string; name: string };
export type Param = string | number | Person | Saying;
/** Goods by their id, and `ash`, `coins`, `seals`. */
export type Goods = Record<string, number>;
export type Saying = {
  code: Code;
  params?: Readonly<Record<string, Param>>;
  /** What the line itself brought and took. Only for the books: it is kept with the receipt and not sent. */
  came?: Goods;
  went?: Goods;
};
export type Said = Saying | readonly Saying[];
/** What is not in the dictionary yet is still said as a sentence. */
export type Word = Said | string;
type Needs<K extends Code> = [Names<PhraseOf<K>>] extends [never]
  ? []
  : [params: { readonly [N in Names<PhraseOf<K>>]: N extends 'n' ? number : Param }];
/** A line that needs nothing filled in, and so can stand for itself. */
export type PlainCode = { [K in Code]: [Names<PhraseOf<K>>] extends [never] ? K : never }[Code];

export const say = <K extends Code>(code: K, ...[params]: Needs<K>): Saying => ({ code, ...(params && { params }) });
/** What the tables call by an id. */
export type Thing = PlainCode extends infer K ? (K extends `things.${infer L}` ? L : never) : never;
export const thing = (id: Thing): Saying => ({ code: `things.${id}` });
/** A place, by the name that `marks` has for it. */
export const spot = (area: string, mark: string): Saying => thing(`${area}-${mark}` as Thing);
/** The name of a place or a thing where it stands alone on a map: without an article, and without what a name means. */
export const sign = (id: string): Saying => thing(`sign-${id}` as Thing);
/** The same for what is numbered, such as the ranks of the way. */
export const numbered = (kind: Series, n: number): Saying => thing(`${kind}${n}` as Thing);
type Series =
  | ('dare' | 'dye' | 'finery' | 'form' | 'hue' | 'lord' | 'memory' | 'motif' | 'notice' | 'parcel' | 'pattern' | 'period')
  | ('project' | 'quality' | 'rank' | 'realm' | 'refund' | 'stroke' | 'trade' | 'verse');
export const brings = (said: Saying, came: Goods): Saying => ({ ...said, came });
export const takes = (said: Saying, went: Goods): Saying => ({ ...said, went });
export const listed = (said: Said): readonly Saying[] => ('code' in said ? [said] : said);
/** One note out of several. What is not there is left out. */
export const joined = (...said: (Said | false | undefined)[]): Saying[] => said.flatMap((s) => (s ? listed(s) : []));

const phraseOf = (code: string): Phrase | undefined => {
  const [area, line] = code.split('.') as [keyof typeof book, string];
  const lines: Record<string, Phrase> | undefined = Object.hasOwn(book, area) ? book[area] : undefined;
  return lines && Object.hasOwn(lines, line) ? lines[line] : undefined;
};
/** By what a line says for nobody in particular: what a class says in its place. */
export function ownLines(): Map<string, Partial<Record<Calling, string>>> {
  const found = new Map<string, Partial<Record<Calling, string>>>();
  for (const lines of Object.values(book) as Record<string, Phrase>[])
    for (const [key, own] of Object.entries(lines)) {
      const [, line, calling] = /^(.+)_(sword|fist|seal)$/.exec(key) ?? [];
      const plain = line && lines[line];
      if (typeof plain === 'string' && typeof own === 'string') found.set(plain, { ...found.get(plain), [calling]: own });
    }
  return found;
}
/** The same for what is filled in, as it stands in a receipt from before the codes: a line that a class says in its own
 * words, and what stands around a piece of gear, whose name differs. */
export function filledLines(): Map<string, Partial<Record<Calling, string>>> {
  const found = new Map([...ownLines()].filter(([line]) => line.includes('{')));
  for (const [key, line] of Object.entries(receipts as Record<string, Phrase>))
    if (typeof line === 'string' && !/_(sword|fist|seal)$/.test(key) && !found.has(line))
      for (const part of line.split(' · '))
        if (/\{(gear|what)\}/.test(part) && !/^\{\w+\}$/.test(part)) found.set(part, { sword: part, fist: part, seal: part });
  return found;
}
/** Sums have always been written plainly, except for cultivation. */
const plainly = (name: string, value: Param): string =>
  typeof value === 'number'
    ? name === 'xp' || !Number.isInteger(value) ? written('vi', value) : String(value)
    : typeof value === 'string'
      ? value
      : 'code' in value
        ? textOf(value)
        : value.name;
/** The sentence as it was before the codes, in Vietnamese and for nobody's class in particular. */
export const textOf = (said: Said): string =>
  listed(said)
    .map(({ code, params = {} }) => {
      const filling = Object.fromEntries(Object.entries(params).map(([name, value]) => [name, plainly(name, value)]));
      return tell('vi', phraseOf(code) ?? '', filling);
    })
    .join(' · ');

export const wordsOf = (said: Word): string => (typeof said === 'string' ? said : textOf(said));

/** What a receipt keeps beside its sentence: what was said, what came and went by it, and whom else it is about. `paired`
 * is only there for a match that counts for the tasks of the day (`credited`): the rounds that this one and the other one
 * have won. */
export type Detail = { said: Saying[]; came?: Goods; went?: Goods; whom?: string[]; paired?: [number, number] };
export function detailOf(note: Said): Detail {
  const said = listed(note);
  const total = (which: 'came' | 'went') => {
    const sum: Goods = {};
    for (const line of said) for (const [good, n] of Object.entries(line[which] ?? {})) sum[good] = (sum[good] ?? 0) + n;
    return Object.keys(sum).length ? sum : undefined;
  };
  const came = total('came'),
    went = total('went'),
    whom = [...new Set(said.flatMap(people))];
  return { said: said.map(bare), ...(came && { came }), ...(went && { went }), ...(whom.length && { whom }) };
}
/** What is said on its way to a page. For one version the sentence goes with it, for a page from before the codes. */
export const spoken = (said: Said) => ({ message: textOf(said), said: listed(said).map(bare) });
export const bare = ({ code, params }: Saying): Saying => ({ code, ...(params && { params }) });
const people = ({ params = {} }: Saying): string[] =>
  Object.values(params).flatMap((p) => (typeof p !== 'object' ? [] : 'code' in p ? people(p) : [p.id]));

/** Reads what another program kept or sent, which may be older, newer or neither. Nothing that is not a code of today
 * comes through, so whoever reads it can go back to the sentence. */
export function readSaid(value: unknown): Saying[] | undefined {
  if (!Array.isArray(value) || !value.length || value.length > 40) return;
  return value.every(isSaying) ? value : undefined;
}
const isObject = (value: unknown): value is Record<string, unknown> => !!value && typeof value === 'object' && !Array.isArray(value);
function isSaying(value: unknown): value is Saying {
  if (!isObject(value) || typeof value.code !== 'string') return false;
  const phrase = phraseOf(value.code);
  if (phrase === undefined || (value.params !== undefined && !isObject(value.params))) return false;
  const params = (value.params ?? {}) as Record<string, unknown>;
  const asked = [...(typeof phrase === 'string' ? phrase : phrase.other).matchAll(/\{(\w+)\}/g)];
  return asked.every(([, name]) => Object.hasOwn(params, name)) && Object.values(params).every(isParam);
}
const isParam = (value: unknown): boolean =>
  typeof value === 'string' ||
  typeof value === 'number' ||
  (isObject(value) && (typeof value.code === 'string' ? isSaying(value) : typeof value.id === 'string' && typeof value.name === 'string'));
