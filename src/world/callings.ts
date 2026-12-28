import type { Family, Hero, Preset } from './build';
import { enabled } from './journey';
import type { Loadout } from './arts';
import type { Bench } from './workshop';
import { requireRule } from './rules';

/** What a fighter chose to be. The server and the page read the same table, or a step drawn ahead of the server would
 * jump back. A fighter without a calling is a swordsman, which is how everybody fought before there was a choice. */
export const callings = ['sword', 'fist', 'seal'] as const;
export type Calling = (typeof callings)[number];
export const craftsmen = {
  sword: { name: 'Kiếm tu', way: 'Luyện khí', health: 120, poise: 30 },
  fist: { name: 'Võ phu', way: 'Võ đạo', health: 140, poise: 40 },
  seal: { name: 'Trận sư', way: 'Luyện khí', health: 105, poise: 24 },
} as const satisfies Record<Calling, { name: string; way: string; health: number; poise: number }>;
/** Those a player may take. The others are known here but have no moves yet. */
export const opened: readonly Calling[] = ['sword'];

/** With the switch off everybody fights as a swordsman, and the choice waits for it to come back. */
export const callingOf = (h: Hero): Calling => (enabled(h, 'classes') ? (h.calling ?? 'sword') : 'sword');
export const craftOf = (h: Hero) => craftsmen[callingOf(h)];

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
/** Brings out the sets of the calling in use and puts the others away. Running it again changes nothing. */
export function wear(h: Hero) {
  const now = callingOf(h),
    worn = h.worn ?? 'sword';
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
export function changeCalling(h: Hero, to: string, now: number, choices = opened) {
  requireRule(enabled(h, 'classes') && choices.includes(to as Calling), 'Lớp này chưa mở');
  requireRule(to !== callingOf(h), 'Đang là ' + craftOf(h).name);
  const wait = changeWait(h, now);
  requireRule(!wait, 'Đổi lớp được sau ' + wait + ' ngày');
  if (h.xp >= freeUntil && h.calling) h.turned = now;
  h.calling = to as Calling;
  wear(h);
  return 'Đã đổi lớp · ' + craftOf(h).name;
}
