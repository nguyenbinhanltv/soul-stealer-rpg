/**
 * What somebody has reached in the Tower, as their account keeps it, and how two of these become one. The world server
 * and the page share this file, so that a preview shows exactly what the server is going to write.
 *
 * Joining takes the better or the more of everything. It never takes anything away, the order does not matter, and doing
 * it twice changes nothing: tests/tower-profile.test.ts holds it to that. So a device that has been away for a month, a
 * reply that got lost and two devices at once all come to the same end.
 *
 * None of it counts outside the Tower. What the open world gets out of a run comes with a receipt (server/receipt.ts).
 */
import { BLADES, BONDS, CALLING_ORDER, ENEMIES, FORMATIONS, MAX_TIER } from '../game/config';
import { SKILLS, starter, validBuild, type Build, type Skill } from '../game/schoolBuild';
import type { BladeArchetype, BondId, CallingId, EnemyKind, FormationId } from '../game/types';

/** How far a run came. */
export interface Reach {
  wave: number;
  points: number;
  /** Seconds. */
  time: number;
}
/** One that the board has played again. `at` in milliseconds. */
export interface Proven extends Reach {
  season: number;
  at: number;
}
/** Everybody but the swordsman, who was alone before there was a choice. */
export type Other = Exclude<CallingId, 'sword'>;
/** How far he came as one of them. */
export type Climb = Pick<TowerProfile, 'record' | 'proven'>;
/** A build that he has named. When two that differ have the same name, one of them gets a number, and `called` is what it
 * was called before. */
export interface NamedBuild {
  name: string;
  called?: string;
  blade: BladeArchetype | 'standard';
  formation: FormationId;
  bond?: BondId;
  attempts: number;
  best: number;
  parries: number;
}
/** A build of the sword school and the place it had. One that was never touched is not kept. */
export interface Preset {
  slot: number;
  build: Build;
}
type Best = { time: number; flawless: boolean };
type Duel = { time: number; unscathed: boolean };

export interface TowerProfile {
  /** The farthest run of the swordsman, as his devices tell it. It goes on no board. */
  record: Reach | null;
  /** The farthest one that was proven. Only the server writes it, whatever a page may send. */
  proven: Proven | null;
  /** The same of whoever else he has played as. A server from before there was a choice leaves it out. */
  callings: Partial<Record<Other, Climb>>;
  rushes: Partial<Record<RushMode, Best>>;
  foes: Partial<Record<EnemyKind, number>>;
  blades: Record<BladeArchetype, number>;
  duels: Partial<Record<EnemyKind, Duel>>;
  /** `xp` belongs to the sword school of the Tower. It is never turned into anything of the open world. */
  school: { xp: number; bestWave: number; presets: Preset[] };
  builds: NamedBuild[];
  /** The four paths of the manual. */
  manual: number[];
  /** The days he has played and the weeks whose goal he has reached, counted from 1970. */
  days: number[];
  medals: number[];
}

const RUSHES = ['expedition', 'classic', 'attrition', 'glass'] as const;
export type RushMode = (typeof RUSHES)[number];
/** How far each path of the manual goes. */
const PATHS = [12, 8, 15, 1];
const DAYS = 366;
const MEDALS = 52;
const SLOTS = 3;
const MOST_XP = 10_000_000;
/** What a device has room for. An account keeps more until the player has said which ones to keep. */
export const ROOM = { builds: 12, presets: SLOTS } as const;
/** And an account no more than this, unless two of them have become one (`fitting`). */
export const KEPT = { builds: 48, presets: 12 } as const;
const LONGEST_NAME = 28;

export const OTHERS = CALLING_ORDER.filter((id): id is Other => id !== 'sword');
const FOES = Object.keys(ENEMIES).sort() as EnemyKind[];
const FAMILIES = Object.keys(BLADES).sort() as BladeArchetype[];
/** He sets out with one of each of these. */
const FIRST: Partial<Record<BladeArchetype, number>> = { slash: 1, pierce: 1 };

type Bag = Record<string, unknown>;
const bag = (value: unknown): Bag => (value !== null && typeof value === 'object' && !Array.isArray(value) ? (value as Bag) : {});
const list = (value: unknown): unknown[] => (Array.isArray(value) ? value : []);
const whole = (value: unknown, most = 1e9): value is number => Number.isSafeInteger(value) && (value as number) >= 0 && (value as number) <= most;
const seconds = (value: unknown): value is number => typeof value === 'number' && value > 0 && value <= 1e7;
const byText = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

/** One entry for each name for which there is something. The names stay in order, so equal profiles read the same. */
function each<K extends string, V>(names: readonly K[], of: (name: K) => V | undefined): Partial<Record<K, V>> {
  const found: Partial<Record<K, V>> = {};
  for (const name of names) {
    const value = of(name);
    if (value !== undefined) found[name] = value;
  }
  return found;
}

// --- Reading ---------------------------------------------------------------------

function reach(value: unknown): Reach | null {
  const { wave, points, time } = bag(value);
  return whole(wave, 10_000) && wave > 0 && whole(points) && typeof time === 'number' && time >= 0 && time <= 1e7 ? { wave, points, time } : null;
}
function proven(value: unknown): Proven | null {
  const run = reach(value);
  const { season, at } = bag(value);
  return run && whole(season, 10_000) && whole(at, 1e14) ? { ...run, season, at } : null;
}
/** Nothing is kept of whoever has not played as them. */
const climbed = (record: Reach | null, proven: Proven | null): Climb | undefined => (record || proven ? { record, proven } : undefined);
/** The skills in the order of the catalogue, so that the same build always looks the same. */
function build(value: unknown, xp: number): Build | null {
  const given = value as Build;
  if (!validBuild(given, xp)) return null;
  const { skills, augment, weapon, charm } = given;
  return { skills: (Object.keys(SKILLS) as Skill[]).filter((skill) => skills.includes(skill)), augment, weapon, charm };
}
const isName = (value: unknown): value is string => typeof value === 'string' && value.length <= LONGEST_NAME && value.trim() !== '';
/** Asks for a string first. An array of one would pass for what is in it otherwise, and then be kept as an array. */
const oneOf = <K extends string>(table: Record<K, unknown>, value: unknown): value is K => typeof value === 'string' && Object.hasOwn(table, value);
function named(value: unknown): NamedBuild[] {
  const { name, called, blade, formation, bond, attempts, best, parries } = bag(value);
  if (!isName(name) || !(called === undefined || isName(called))) return [];
  if (!(blade === 'standard' || oneOf(BLADES, blade)) || !oneOf(FORMATIONS, formation)) return [];
  if (!(bond === undefined || bond === null || oneOf(BONDS, bond))) return [];
  if (!whole(attempts) || !whole(best) || !whole(parries)) return [];
  return [{ name, ...(called !== undefined && called !== name && { called }), blade, formation, ...(bond && { bond }), attempts, best, parries }];
}
const numbers = (value: unknown, most: number) => [...new Set(list(value).filter((n) => whole(n, 1e6)))].sort((a, b) => a - b).slice(-most);

/** What a browser or the table holds, down to what the Tower knows. A kind of foe that only a newer version knows is left
 * out here, but the server joins, and so it is not forgotten. What a page sends is for `readSent`. */
export function readProfile(value: unknown): TowerProfile {
  const raw = bag(value);
  const [foes, blades, duels, rushes, school, callings] = [raw.foes, raw.blades, raw.duels, raw.rushes, raw.school, raw.callings].map(bag);
  const xp = whole(school.xp, MOST_XP) ? school.xp : 0;
  const manual = list(raw.manual);
  return {
    record: reach(raw.record),
    proven: proven(raw.proven),
    callings: each(OTHERS, (id) => {
      const own = bag(callings[id]);
      return climbed(reach(own.record), proven(own.proven));
    }),
    rushes: each(RUSHES, (mode) => {
      const { time, flawless } = bag(rushes[mode]);
      return seconds(time) ? { time, flawless: flawless === true } : undefined;
    }),
    foes: each(FOES, (kind) => (whole(foes[kind]) ? (foes[kind] as number) : undefined)),
    blades: Object.fromEntries(
      FAMILIES.map((family) => [family, Math.max(FIRST[family] ?? 0, whole(blades[family]) ? Math.min(MAX_TIER, blades[family] as number) : 0)]),
    ) as TowerProfile['blades'],
    duels: each(FOES, (kind) => {
      const { time, unscathed } = bag(duels[kind]);
      return seconds(time) ? { time, unscathed: unscathed === true } : undefined;
    }),
    school: {
      xp,
      bestWave: whole(school.bestWave, 10_000) ? school.bestWave : 0,
      presets: together(
        list(school.presets).flatMap((entry) => {
          const { slot, build: given } = bag(entry);
          const fits = whole(slot, SLOTS - 1) && build(given, xp);
          return fits ? [{ slot: slot as number, build: fits }] : [];
        }),
      ),
    },
    builds: numbered(list(raw.builds).flatMap(named)),
    manual: PATHS.map((most, i) => (whole(manual[i]) ? Math.min(most, manual[i] as number) : 0)),
    days: numbers(raw.days, DAYS),
    medals: numbers(raw.medals, MEDALS),
  };
}
export const blankProfile = (): TowerProfile => readProfile({});

/** What a page says about itself. That a run was proven is nothing it can say. */
export type Sent = TowerProfile & { proven: null };
/** The same profile without a word about that. */
const unproven = (profile: TowerProfile): Sent => ({ ...profile, proven: null, callings: each(OTHERS, (id) => climbed(profile.callings[id]?.record ?? null, null)) });
/** The longest lists that are looked at. No page sends more days or weeks than it reads, and an account with more builds
 * than this has come out of five. */
const LONGEST = { builds: 4 * KEPT.builds, presets: 4 * KEPT.presets, days: DAYS, medals: MEDALS } as const;
const within = (value: unknown, most: number) => Array.isArray(value) && value.length <= most;
/** What a page sends, without `proven`, or null if it cannot be a profile. The builds that it leaves out are gone from the
 * account, so it has to have said something about them. */
export function readSent(value: unknown): Sent | null {
  const { builds, school, days = [], medals = [], ...more } = bag(value);
  const { presets } = bag(school);
  if (!within(builds, LONGEST.builds) || !within(presets, LONGEST.presets) || !within(days, LONGEST.days) || !within(medals, LONGEST.medals)) return null;
  return unproven(readProfile({ ...more, builds, school, days, medals }));
}

// --- Joining ---------------------------------------------------------------------

/** The wave counts first, then points, then who was quicker. */
export const farther = (a: Reach, b: Reach): boolean => a.wave - b.wave > 0 || (a.wave === b.wave && (a.points > b.points || (a.points === b.points && a.time < b.time)));
const best = <R extends Reach>(a: R | null, b: R | null): R | null => (!a || (b && farther(b, a)) ? b : a);
/** The farthest run of all, and as whom he made it. A server from before there was a choice leaves that out, and means the swordsman. */
export type Farthest = Reach & { calling?: CallingId };
export const farthestOf = (runs: Partial<Record<CallingId, Reach | null>>): Farthest | null =>
  CALLING_ORDER.reduce<Farthest | null>((far, calling) => {
    const run = runs[calling];
    return run ? best(far, { ...run, calling }) : far;
  }, null);
/** Of two that came equally far the one that was there first. */
const first = (a: Proven | null, b: Proven | null) => {
  const [one, other] = [best(a, b), best(b, a)];
  return one && other && (one.at < other.at || (one.at === other.at && one.season <= other.season)) ? one : other;
};

/** The same whatever order the skills were learned in. */
const keyOf = ({ skills, augment, weapon, charm }: Build) => [[...skills].sort().join('+'), augment, weapon, charm].join('/');
const untouched = keyOf(starter());
/** Every build once, at the first of the places it had. */
function together(presets: Preset[]): Preset[] {
  const found = new Map<string, Preset>();
  for (const preset of presets) {
    const key = keyOf(preset.build);
    const known = found.get(key);
    if (key !== untouched && (!known || preset.slot < known.slot)) found.set(key, preset);
  }
  return [...found].sort(([a, p], [b, q]) => p.slot - q.slot || byText(a, b)).map(([, preset]) => preset);
}

/** What a build is known by, whatever number it has got since. */
export const markOf = ({ name, called = name, blade, formation, bond }: NamedBuild) => JSON.stringify([called, blade, formation, bond ?? null]);
function cut(text: string, most: number): string {
  let short = '';
  for (const letter of text) {
    if (short.length + letter.length > most) break;
    short += letter;
  }
  return short.trimEnd();
}
/** The better of what was reached with one build. */
const better = (a: NamedBuild, b: NamedBuild): NamedBuild => ({ ...a, attempts: Math.max(a.attempts, b.attempts), best: Math.max(a.best, b.best), parries: Math.max(a.parries, b.parries) });
/** Every build once, with the better of what was reached with it. Of those that share a name all but one get a number. */
function numbered(builds: NamedBuild[]): NamedBuild[] {
  const found = new Map<string, NamedBuild>();
  for (const it of builds) {
    const mark = markOf(it),
      known = found.get(mark);
    found.set(mark, known ? better(known, it) : it);
  }
  const all = [...found].sort(([a], [b]) => byText(a, b)).map(([, it]) => it);
  const names = new Set(all.map(({ name, called = name }) => called)),
    given = new Set<string>();
  return all.map(({ name, called = name, ...it }) => {
    if (!given.has(called)) {
      given.add(called);
      return { name: called, ...it };
    }
    for (let n = 2; ; n++) {
      const next = cut(called, LONGEST_NAME - ` (${n})`.length) + ` (${n})`;
      if (names.has(next)) continue;
      names.add(next);
      return { name: next, called, ...it };
    }
  });
}

const more = <K extends string, V>(names: readonly K[], a: Partial<Record<K, V>>, b: Partial<Record<K, V>>, both: (a: V, b: V) => V) =>
  each(names, (name) => (a[name] === undefined ? b[name] : b[name] === undefined ? a[name] : both(a[name] as V, b[name] as V)));

const higher = (a: Climb, b: Climb): Climb => ({ record: best(a.record, b.record), proven: first(a.proven, b.proven) });
/** What only ever grows. Of the builds, the first keeps its own. */
export function grow(a: TowerProfile, b: TowerProfile): TowerProfile {
  return {
    ...higher(a, b),
    callings: more(OTHERS, a.callings, b.callings, higher),
    rushes: more(RUSHES, a.rushes, b.rushes, (x, y) => ({ time: Math.min(x.time, y.time), flawless: x.flawless || y.flawless })),
    foes: more(FOES, a.foes, b.foes, Math.max),
    blades: Object.fromEntries(FAMILIES.map((family) => [family, Math.max(a.blades[family], b.blades[family])])) as TowerProfile['blades'],
    duels: more(FOES, a.duels, b.duels, (x, y) => ({ time: Math.min(x.time, y.time), unscathed: x.unscathed || y.unscathed })),
    school: { xp: Math.max(a.school.xp, b.school.xp), bestWave: Math.max(a.school.bestWave, b.school.bestWave), presets: a.school.presets },
    builds: a.builds,
    manual: a.manual.map((n, i) => Math.max(n, b.manual[i])),
    days: numbers([...a.days, ...b.days], DAYS),
    medals: numbers([...a.medals, ...b.medals], MEDALS),
  };
}
/** The two of them as one. */
export function join(a: TowerProfile, b: TowerProfile): TowerProfile {
  const grown = grow(a, b);
  return { ...grown, school: { ...grown.school, presets: together([...a.school.presets, ...b.school.presets]) }, builds: numbered([...a.builds, ...b.builds]) };
}

/** What a player puts together himself, and may take away again. */
export interface Lists {
  builds: NamedBuild[];
  presets: Preset[];
}
export const listsOf = ({ builds, school }: TowerProfile): Lists => ({ builds, presets: school.presets });
export const withLists = (profile: TowerProfile, { builds, presets }: Lists): TowerProfile => ({ ...profile, builds: numbered(builds), school: { ...profile.school, presets: together(presets) } });

/** What a build of the school is known by, whatever place it has. */
export const presetKey = ({ build: it }: Preset) => keyOf(it);
/** What of `some` is in `all`, or is not. */
const sift = <T>(some: T[], all: T[], key: (it: T) => string, there: boolean) => {
  const known = new Set(all.map(key));
  return some.filter((it) => known.has(key(it)) === there);
};
/** The builds of one that the other knows as well, at whatever place, and those that it does not. */
export const shared = (some: Lists, all: Lists): Lists => ({ builds: sift(some.builds, all.builds, markOf, true), presets: sift(some.presets, all.presets, presetKey, true) });
export const alone = (some: Lists, all: Lists): Lists => ({ builds: sift(some.builds, all.builds, markOf, false), presets: sift(some.presets, all.presets, presetKey, false) });
export const isEmpty = ({ builds, presets }: Lists): boolean => !builds.length && !presets.length;
/** Everything that an account and a device have put together, if either of them has not got all of it. Null if both have. */
export function crowded(there: Lists, here: Lists): Lists | null {
  if (isEmpty(alone(there, here)) && isEmpty(alone(here, there))) return null;
  return { builds: numbered([...there.builds, ...here.builds]), presets: together([...there.presets, ...here.presets]) };
}

/**
 * As much of `all` as goes into an account that holds `was`: whatever only grows, the builds that are in it already, and
 * new ones while there is room. So no order of a page leaves more than KEPT in an account. More than that are there only
 * after two accounts have become one (joinTowers in server/world/tower.ts), and from then on they can only get fewer.
 *
 * The 49th build is not lost: it stays on the device that has it, which goes on offering it and tells the player that he
 * has to choose (`waiting` in src/net/tower.ts).
 */
export function fitting(all: TowerProfile, was: TowerProfile): TowerProfile {
  const [lists, old] = [listsOf(all), listsOf(was)];
  const [known, fresh] = [shared(lists, old), alone(lists, old)];
  const room = (kind: 'builds' | 'presets') => Math.max(0, KEPT[kind] - known[kind].length);
  if (fresh.builds.length <= room('builds') && fresh.presets.length <= room('presets')) return all;
  return withLists(all, {
    builds: [...known.builds, ...fresh.builds.slice(0, room('builds'))],
    presets: [...known.presets, ...fresh.presets.slice(0, room('presets'))],
  });
}

/** `all` after the same has been taken away, changed and added there as between `had` and `now`. `both` says what comes of
 * one that was changed here, while the others may have changed it as well. */
function edited<T>(all: T[], had: T[], now: T[], keyOf: (it: T) => string, both: (theirs: T, old: T, own: T) => T): T[] {
  const [before, after] = [had, now].map((list) => new Map(list.map((it) => [keyOf(it), it])));
  const next = (it: T) => {
    const key = keyOf(it);
    const [old, own] = [before.get(key), after.get(key)];
    if (!old) return [it];
    return own ? [JSON.stringify(old) === JSON.stringify(own) ? it : both(it, old, own)] : [];
  };
  return [...all.flatMap(next), ...now.filter((it) => !before.has(keyOf(it)))];
}
/** Several devices train the same build, and the better counts. Only whoever saves it anew begins again from nothing, and
 * then a number goes down. */
const trained = (theirs: NamedBuild, old: NamedBuild, own: NamedBuild) =>
  own.attempts < old.attempts || own.best < old.best || own.parries < old.parries ? own : better(theirs, own);
/**
 * What the account should hold after a device has told what was done there since it last heard from the account. Then it
 * held `seen`, and of the lists the device had `had`, which is less where it had no room. `mine` is what is there now, and
 * `theirs` what the account holds by now.
 *
 * Two devices that know each other can also take something away. A build deleted on one of them is gone, and an import
 * that was taken back does not return with the next device that has only slept meanwhile.
 */
export function catchUp(theirs: TowerProfile, { seen, had }: { seen: TowerProfile; had: Lists }, mine: TowerProfile): TowerProfile {
  const grown = sameProfile(grow(seen, mine), seen) ? theirs : grow(theirs, mine);
  return withLists(grown, {
    builds: edited(theirs.builds, had.builds, mine.builds, markOf, trained),
    presets: edited(theirs.school.presets, had.presets, mine.school.presets, presetKey, (_theirs, _old, own) => own),
  });
}

export const sameProfile = (a: TowerProfile, b: TowerProfile): boolean => JSON.stringify(a) === JSON.stringify(b);
export const isBlank = (profile: TowerProfile): boolean => sameProfile(profile, blankProfile());
/** How many more it holds than a device has room for. The player says which ones stay. */
export const over = ({ builds, school }: TowerProfile) => ({
  builds: Math.max(0, builds.length - ROOM.builds),
  presets: Math.max(0, school.presets.length - ROOM.presets),
});
/** What a device keeps of its own while it takes in what the account holds. */
export interface Stay {
  /** What the account knew of the builds on this device. If one of these is no longer there it was deleted elsewhere. One
   * that is in neither waits here, because there was no room for it. Without this nothing waits. */
  had?: Lists;
  /** Whether a build stays in a second place too. Whoever puts it there is about to change one of the two, and the account,
   * which keeps every build once, knows nothing of that. */
  copies?: boolean;
}
/**
 * Where the builds of the school go on a device that has `own` in its places. What is there stays where it is. A new one
 * goes to its own place, or else to the first that is free, and is left out as long as none is.
 */
export function placed(presets: readonly Preset[], own: readonly Build[] = [], { had, copies = false }: Stay = {}): Build[] {
  const [held, knew] = [presets, had?.presets ?? []].map((list) => new Set(list.map(presetKey)));
  const seen = new Set<string>();
  const places = Array.from({ length: SLOTS }, (_, slot): Build | undefined => {
    const it = own[slot];
    const key = it && keyOf(it);
    if (!key || key === untouched) return;
    const again = seen.has(key);
    seen.add(key);
    if (again) return copies ? it : undefined;
    return held.has(key) || (had && !knew.has(key)) ? it : undefined;
  });
  const here = new Set(places.flatMap((it) => (it ? [keyOf(it)] : [])));
  const later: Build[] = [];
  // With more of them than there are places, nobody but the player says which ones come here.
  for (const { slot, build: it } of presets.length > SLOTS ? [] : presets) {
    if (here.has(keyOf(it))) continue;
    if (places[slot]) later.push(it);
    else places[slot] = it;
  }
  return places.map((it) => it ?? later.shift() ?? starter());
}
