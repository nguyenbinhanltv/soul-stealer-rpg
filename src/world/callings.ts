import { SLASH } from '../game/config';
import type { Family, Hero, Preset } from './build';
import { bodyOf, isBody } from './bodies';
import { enabled } from './journey';
import type { Art, Loadout } from './arts';
import { behind, ward } from './crafts/fist';
import type { Bench } from './workshop';
import { frameData, isDown, second, secondsOf, type Move } from './moves';
import { requireRule } from './rules';
import { say, type Saying } from './say';
import { distance, toward, type Point } from './shore';

/** What a fighter chose to be. The server and the page read the same table, or a step drawn ahead of the server would
 * jump back. A fighter without a calling is a swordsman, which is how everybody fought before there was a choice. */
export const callings = ['sword', 'fist', 'seal'] as const;
export type Calling = (typeof callings)[number];
/** The way of the body or of the breath. */
export type Way = 'martial' | 'inner';
/** `name` is what the server calls a class. A page has it from the glossary. */
export const craftsmen = {
  sword: { name: 'Kiếm Sĩ', way: 'inner', health: 120, poise: 30 },
  fist: { name: 'Võ phu', way: 'martial', health: 140, poise: 40 },
  seal: { name: 'Trận sư', way: 'inner', health: 105, poise: 24 },
} as const satisfies Record<Calling, { name: string; way: Way; health: number; poise: number }>;
const rests = (c: Calling) => secondsOf(second[c].cooldown);
const blade = {
  /** Metres of a normal blow, of a third one thrust or swept wider, and from where on it starts by itself. */
  reach: 3,
  thrust: 4,
  wide: 3.24,
  start: SLASH.triggerRange + 0.5,
  /** How hard the blows of the chain are. */
  force: 1,
  /** Metres to the nearest enemy for the second button, and seconds until it is ready again. How long the blows take and when
   * they land is in moves.ts. */
  cast: 17,
  rest: rests('sword'),
  /** Automatic hunting steps up to `hold` metres and uses the second button within `far`. */
  hold: 2.05,
  far: 13,
};
export const moves: Record<Calling, typeof blade> = {
  sword: blade,
  fist: { ...blade, reach: 2.4, thrust: 3.2, wide: 2.6, start: 2.2, cast: 6.3, rest: rests('fist'), hold: 1.7, far: 6 },
  // One enemy at a time and a little less each, from where few of them reach him.
  seal: { ...blade, reach: 7, thrust: 8.5, wide: 7, start: 6.8, force: 0.8, cast: 10, rest: rests('seal'), hold: 5.5, far: 9 },
};
/** Song Kình: up to 5 m to an enemy in `travel` seconds, then one blow of each system. */
export const rush = { length: 5, gap: 1.3, travel: secondsOf(frameData.fist.rush.startup) } as const;
/** Where a rush goes and how fast, the same on both sides. It stops in front of the enemy, `body` metres thick. */
export const lunge = (from: Point, to: Point, body = 0) => ({
  face: toward(from, to),
  speed: Math.min(rush.length, Math.max(0, distance(from, to) - rush.gap - body)) / rush.travel,
});
/** The whole of it with nobody there. Only whoever has all his skills may set off like that. */
export const leap = (face: number) => ({ face, speed: rush.length / rush.travel });
/** What the engraving for a broad edge does to a sweep: everybody it meets takes more of it once there are `many` of them, and
 * less with fewer. In a match it has numbers of its own. */
export const edge = { many: 3, more: 1.03, less: 0.95 } as const;
/** Nét phù: the third stroke runs along a line, `half` metres to either side, or bursts around whom it meets. */
export const stroke = { half: 0.8, burst: 2.4, broad: 2.6 } as const;
/** Bày Trận: a circle on the ground that goes off once and then burns whoever stands in it every second. An enemy coming
 * for him gets it `before` metres in front of him, where it will end up. `opening` and `whole` are what the first beat and
 * all of them do, against one use of a sword's second button. Next to a mark there are more beats for the same sum. */
export const array = {
  radius: 3,
  before: 3.4,
  ahead: 5,
  first: secondsOf(frameData.seal.inscribe.startup),
  opening: 1.15,
  whole: 2.8,
  beats: 8,
  warded: 12,
  /** Every so many beats it cracks a locked gate. */
  cracks: 4,
} as const;
/** What the first `n` of so many beats do together, against one use of a sword's second button. */
export const burnt = (n: number, beats: number) => (n ? array.opening + ((array.whole - array.opening) * (n - 1)) / (beats - 1) : 0);
const rooted: ReadonlySet<string> = new Set(
  Object.values(frameData).flatMap((moves) => Object.entries<Move>(moves).flatMap(([anim, move]) => (move.rooted ? [anim] : []))),
);
/** How fast somebody walks while striking, and that he does not while he is down. */
export function stride(anim: string) {
  if (isDown(anim) || rooted.has(anim)) return 0;
  if (behind(anim) || anim === 'ward_hold') return ward.walks;
  return anim.startsWith('slash') || anim === 'rush' || anim === 'inscribe' ? 0.65 : 1;
}

/** Those a player may take. */
export const opened: readonly Calling[] = callings;

/** With the switch off everybody fights as a swordsman, and the choice waits for it to come back. */
export const callingOf = (h: Hero): Calling => (enabled(h, 'classes') ? (h.calling ?? 'sword') : 'sword');
/** The same for whoever only tells of it. Nothing while there is no choice and nobody has made one. */
export const chosen = (h: Hero): Calling | undefined => h.calling ?? (enabled(h, 'classes') ? 'sword' : undefined);
export const craftOf = (h: Hero) => craftsmen[callingOf(h)];
export const callingSaid = (calling: Calling): Saying => say(`glossary.${calling}`);
const owners: Record<Art, Calling> = { body: 'fist', breath: 'sword', ward: 'seal' };
/** Whose specialty this is, if the fighter has to change for it. Free to all while its calling cannot be taken. */
export function foreign(h: Hero, a: Art) {
  const owner = owners[a];
  return enabled(h, 'classes') && opened.includes(owner) && callingOf(h) !== owner ? owner : undefined;
}

/** What a calling keeps for itself while another one is in use. Everything earned or forged is shared. */
export type Shelf = {
  presets: Preset[];
  active: number;
  mastery: Record<Family, number>;
  refs?: Bench['refs'];
  past?: Bench['past'];
  kits?: Loadout[];
};
function shelve(h: Hero): Shelf {
  const { bench, arts } = h.journey ?? {};
  return { presets: h.presets, active: h.active, mastery: h.mastery, refs: bench?.refs, past: bench?.past, kits: arts?.kits };
}
/** A calling taken up for the first time starts with the gear and the root in use, but has to learn its own systems. */
function fresh(from: Shelf): Shelf {
  const { presets, active, refs } = structuredClone(from);
  return {
    presets: presets.map((p) => ({ ...p, spread: false })),
    active,
    refs,
    mastery: { slash: 0, pierce: 0, crush: 0 },
    kits: from.kits?.map(() => ({ art: 'none', alternate: false })),
  };
}
/** A legacy save has only one trial. Keep that slot until another calling
 * needs it, then swap by the art's owner, not the number of the set. */
export function prepareTrial(h: Hero, replacing = false) {
  const book = h.journey?.arts;
  if (!book) return;
  const now = callingOf(h), waiting = book.pausedTrials?.[now];
  const classes = enabled(h, 'classes');
  if (book.trial && (replacing || waiting || !classes)) {
    const owner = classes || h.worn && h.worn !== 'sword' ? owners[book.trial.art] : now;
    if (owner !== now) {
      (book.pausedTrials ??= {})[owner] = book.trial;
      delete book.trial;
    }
  }
  if (waiting && book.pausedTrials) {
    book.trial ??= waiting;
    delete book.pausedTrials[now];
    if (!Object.keys(book.pausedTrials).length) delete book.pausedTrials;
  }
}
/** Brings out the sets of the calling in use and puts the others away. Running it again changes nothing. */
export function wear(h: Hero) {
  const now = callingOf(h),
    worn = h.worn ?? 'sword';
  prepareTrial(h);
  if (now === worn) return;
  const old = shelve(h),
    { [now]: next = fresh(old), ...rest } = h.shelves ?? {};
  h.shelves = { ...rest, [worn]: old };
  h.worn = now;
  h.presets = next.presets;
  h.active = next.active;
  h.mastery = next.mastery;
  const { bench, arts } = h.journey ?? {};
  if (bench) {
    bench.refs = next.refs ?? [{}, {}, {}];
    if (next.past) bench.past = next.past;
    else delete bench.past;
  }
  if (arts) arts.kits = next.kits ?? arts.kits.map(() => ({ art: 'none', alternate: false }));
}

export const freeUntil = 480;
export const restDays = 30;
const day = 24 * 60 * 60 * 1000;
/** Days left before the next change, 0 when it is open. Whoever never chose, because there was nothing to choose, has
 * one change that does not count. */
export function changeWait(h: Hero, now: number) {
  if (h.xp < freeUntil || !h.calling || h.turned === undefined) return 0;
  return Math.max(0, Math.ceil((h.turned + restDays * day - now) / day));
}
/** What a swordsman was called at first, and is in every receipt from before the codes. Whoever shows one says it in
 * today's words (`voice.ts`). */
export const FORMER_NAME = 'Kiếm tu';
/** It is only seen, so it costs nothing and rests for no time. Whoever has never chosen keeps what his calling was before. */
export function changeBody(h: Hero, to: string): Saying {
  requireRule(isBody(to), 'refusals.unknown');
  const said = say(`glossary.${to}`);
  requireRule(to !== bodyOf(callingOf(h), h.body), say('refusals.bodySame', { body: said }));
  h.body = to;
  return say('receipts.bodyChanged', { body: said });
}
export function changeCalling(h: Hero, to: string, now: number, choices = opened): Saying {
  requireRule(enabled(h, 'classes') && choices.includes(to as Calling), 'refusals.classClosed');
  requireRule(to !== callingOf(h), say('refusals.classSame', { calling: callingSaid(callingOf(h)) }));
  const wait = changeWait(h, now);
  requireRule(!wait, say('refusals.classWait', { n: wait }));
  if (h.xp >= freeUntil && h.calling) h.turned = now;
  h.calling = to as Calling;
  wear(h);
  return say('receipts.classChanged', { calling: callingSaid(h.calling) });
}
