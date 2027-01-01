import { newHeritage, echoField, wantsEcho, memoryCommand, type Heritage } from './heritage';
import { newSchool, type School } from './teaching';
import { newRecord, type RecordBook } from './versus';
import { purse, type Wallet } from './market';
import { newFriends, type Friendship } from './community';
import { newRuns, type RunBook } from './runs';
import { newLog, type HuntLog } from './expedition';
import { animals, newStable, keep, type Mount, type Stable } from './animals';
import { newArts, switches, walkArt, type Arts } from './arts';
import { checkPrices, syncBench, untested, work, type Bench } from './workshop';
import { newStory, relevant, storyField, tale, type Story } from './story';
import { freshHero, presetCount, type Hero } from './build';
import { combatMarks, confirmDoor, doors, fought, newBook, proof, type Door, type RealmBook } from './progression';
import { answerTrial } from './realmTrials';
import type { Road } from './road';
import { callingOf, changeBody, changeCalling, wear, type Calling } from './callings';
import { FORMER, VERSION } from './protocol';
import { requireRule } from './rules';
import { joined, say, thing, type Said, type Saying } from './say';
import { meritCommand, newMerits, type Merits } from './merits';
import { newHunts, type HuntBook } from './hunts';
import { openRelics, relicCommand, type RelicBook } from './relics';
import { distance, places, type Point } from './shore';
import type { Area } from './build';

export const features = [
  'realm',
  'story',
  'routes',
  'gear',
  'jobs',
  'pets',
  'arts',
  'runs',
  'guild',
  'pvp',
  'market',
  'auto',
  'teaching',
  'home',
  'echoes',
  'body_art',
  'sword_bond',
  'formations',
  'classes',
  'stature',
  'arena',
  'relics',
  'hunts',
  'skills',
  'falls',
  'skills_sword',
  'skills_fist',
  'skills_seal',
  'skills_still',
  'lords',
  'rift',
  'boards',
  'arena_skills',
  'daily_tasks',
  'tower_gate',
  'ranked',
  'arena_even',
  'ranked_even',
] as const;
export type Feature = (typeof features)[number];
/** 'arts' alone is all three of its parts, and one of the parts brings 'arts' with it. */
function withArts(on: Feature[]): Feature[] {
  const parts = Object.values(switches),
    some = parts.some((f) => on.includes(f));
  if (some === on.includes('arts')) return on;
  return [...on, ...(some ? (['arts'] as const) : parts)];
}
/** The features a list of names turns on. Whoever writes 'arts' wants all three, also beside one of them. */
export function requested(modes: string): Feature[] {
  const names = modes.split(',').map((s) => s.trim());
  const on: Feature[] = features.filter((f) => names.includes('all') || names.includes(f));
  const parts: Feature[] = names.includes('arts') ? Object.values(switches) : [];
  return withArts([...new Set([...on, ...parts])]);
}
export const enabled = (hero: Hero, flag: Feature) => !!hero.journey?.active && hero.journey.features.includes(flag);
/** Which version of the protocol his page has to know. */
export const spokenTo = (hero: Hero) => (enabled(hero, 'skills') ? VERSION : FORMER);
export type Journey = {
  schema: 1;
  features: Feature[];
  active: boolean;
  book: RealmBook;
  story: Story;
  bench?: Bench;
  arts?: Arts;
  stable?: Stable;
  hunt?: HuntLog;
  runs?: RunBook;
  friends?: Friendship;
  wallet?: Wallet;
  record?: RecordBook;
  school?: School;
  heritage?: Heritage;
  merits?: Merits;
  road?: Road;
  relics?: RelicBook;
  hunts?: HuntBook;
};
export function unlock(h: Hero, flags: Feature[], inherited: number) {
  if (!flags.length && !h.journey) return;
  const j = (h.journey ??= { schema: 1, book: newBook(inherited), story: newStory(), features: [], active: false });
  j.active = flags.includes('realm');
  // Another feature may have been opened first. The untouched book then still holds no inheritance.
  if (j.active && inherited && !j.book.inherited && !j.book.passed && doors.every((d) => !j.book.trials[d.id].steps.length))
    j.book = newBook(inherited);
  j.features = withArts(flags);
  // The sets have to be those of the calling before anything is matched to them.
  wear(h);
  j.story ??= newStory();
  if (j.active) j.merits ??= newMerits();
  syncBench(h);
  if (enabled(h, 'story')) j.heritage ??= newHeritage();
  if (['guild', 'market', 'pvp', 'arena', 'teaching'].some((f) => flags.includes(f as Feature)))
    h.journey!.friends ??= newFriends();
  if (enabled(h, 'teaching')) h.journey!.school ??= newSchool();
  if (enabled(h, 'pvp') || enabled(h, 'arena')) h.journey!.record ??= newRecord();
  if (enabled(h, 'market')) h.journey!.wallet ??= purse();
  if (enabled(h, 'runs')) h.journey!.runs ??= newRuns();
  if (enabled(h, 'auto')) h.journey!.hunt ??= newLog();
  if (enabled(h, 'pets')) h.journey!.stable ??= newStable();
  if (enabled(h, 'arts')) h.journey!.arts ??= newArts();
  if (enabled(h, 'relics')) openRelics(h);
  if (enabled(h, 'hunts')) h.journey!.hunts ??= newHunts();
}
/** Who somebody is in a match with equal numbers: a fighter who has just set out, with the name and the figure of this one and
 * the skills that are open to him. Nothing else of theirs goes in with them, so nobody has anything that the other has not. */
export function levelled(h: Hero, calling: Calling = callingOf(h)): Hero {
  const own = freshHero(h.name, calling, h.body);
  if (h.linked) own.linked = true;
  unlock(own, h.journey?.active ? h.journey.features : [], 0);
  return own;
}
/** Whether somebody chooses a class for each match with equal numbers. Nothing that they have made of themselves goes in there,
 * so it need not be the one they are of. */
export const picksClass = (h: Hero) => enabled(h, 'arena_even') && enabled(h, 'classes');
/** As whom somebody fights with equal numbers, if they have asked for that one. */
export const classFor = (h: Hero, asked?: Calling): Calling => (picksClass(h) && asked) || callingOf(h);
/** How many sets somebody has to choose from between two rounds. */
export const setsIn = (h: Hero, even?: boolean) => (even && enabled(h, 'arena_even') ? 1 : presetCount(h));
/** The owning region supplies terrain and the trial switch at command time. */
export type Site = Point & { area: Area; winter?: boolean; iceOpen?: boolean; areaPreview?: true };
export type FieldEvent = {
  id: string;
  source: string;
  place?: string;
  /** The landmark nearest to the deed, as `area/id`. */
  spot?: string;
  mount?: Mount;
  winter?: boolean;
  kind: 'guard' | 'dodge' | 'cut' | 'lure' | 'reply' | 'light' | 'temper' | 'pure' | 'visit';
};
/** The deeds that answer each form of a door, in the order of its hints. */
const answers: Record<Door, FieldEvent['kind'][][]> = {
  bamboo: [['cut', 'lure']],
  rhythm: [['reply'], ['reply']],
  return: [['lure'], ['reply'], ['light']],
};
/** The door whose next form this deed passes. */
export function fieldStep(h: Hero, e: FieldEvent) {
  const j = h.journey;
  if (!j?.active) return;
  const { passed, trials } = j.book;
  return doors.find((d, i) => i <= passed && answers[d.id][trials[d.id].steps.length]?.includes(e.kind));
}
/** The first form this deed can still mark, out of those that were passed at the dummy. */
export function fieldMark(h: Hero, e: FieldEvent) {
  const j = h.journey;
  if (!j?.active) return;
  for (const door of doors) {
    const form = answers[door.id].findIndex(
      (kinds, i) => kinds.includes(e.kind) && i < j.book.trials[door.id].steps.length && !fought(j.book, door.id, i),
    );
    if (form >= 0) return { door, form };
  }
}
function wantsTemper(h: Hero) {
  const b = h.journey?.bench;
  return !!(
    enabled(h, 'gear') &&
    b &&
    b.items.some(
      (x) =>
        x.level >= 8 &&
        (!b.proof || (x.level === 9 && !b.badges.includes(x.id))) &&
        (b.refs[h.active].weapon?.id === x.id || b.refs[h.active].charm?.id === x.id),
    )
  );
}
export function wantsField(h: Hero, e: FieldEvent) {
  if (e.kind === 'visit') {
    const b = animals(h);
    return !!(e.mount && e.place && b?.mount === e.mount && !b.visits[e.mount].includes(e.place));
  }
  if (e.kind === 'pure') return untested(h).length > 0;
  return (
    (e.kind === 'temper' && wantsTemper(h)) ||
    wantsEcho(h, e) ||
    !!(fieldStep(h, e) ?? fieldMark(h, e)) ||
    (enabled(h, 'story') && relevant(h.journey!.story, e))
  );
}
export function applyField(h: Hero, e: FieldEvent): Said {
  requireRule(h.journey && wantsField(h, e), 'refusals.formKept');
  if (e.kind === 'visit') {
    const count = h.journey.stable!.visits[e.mount!].push(e.place!);
    return say('receipts.milestone', { companion: thing(e.mount!), n: count });
  }
  if (e.kind === 'pure') {
    const won = untested(h);
    (h.journey.bench!.pure ??= []).push(...won.map((x) => x.id));
    const [gear, other] = won.map((x) => thing(x.model));
    return other ? say('receipts.pureTwo', { gear, other }) : say('receipts.pure', { gear });
  }
  const said: Saying[] = [];
  if (e.kind === 'temper' && wantsTemper(h)) {
    const b = h.journey.bench!;
    b.proof = true;
    for (const x of b.items)
      if (
        x.level === 9 &&
        !b.badges.includes(x.id) &&
        (b.refs[h.active].weapon?.id === x.id || b.refs[h.active].charm?.id === x.id)
      )
        b.badges.push(x.id);
    said.push(say('receipts.tempered'));
  }
  const { book, story } = h.journey;
  const gate = fieldStep(h, e),
    mark = gate ? undefined : fieldMark(h, e);
  if (gate) proof(book, gate.id, book.trials[gate.id].steps.length, 'field', e.spot);
  if (mark) ((book.field ??= {})[mark.door.id] ??= []).push(mark.form);
  const door = gate ?? mark?.door;
  if (door) {
    const { done, need } = combatMarks(book, door.id),
      ready = gate && book.trials[door.id].steps.length === need;
    said.push(say(ready ? 'receipts.foughtDone' : 'receipts.fought', { door: thing(door.id), done, need }));
  }
  const note = joined(said, enabled(h, 'story') && storyField(story, e), echoField(h, e));
  if (note.length) return note;
  return say(e.kind === 'light' ? 'receipts.crossed' : e.kind === 'guard' ? 'receipts.calm' : 'receipts.felled');
}
export function journeyCommand(hero: Hero, site: Site, command: string, now: number) {
  const j = hero.journey;
  requireRule(j?.active, 'refusals.pathClosed');
  const near = (point: Point, radius: number) => site.area === 'shore' && distance(site, point) <= radius;
  if (command.startsWith('merit:')) return meritCommand(hero, site, command.slice(6), now);
  if (command.startsWith('memory:')) return memoryCommand(hero, site, command.slice(7), now);
  if (enabled(hero, 'pets') && command.startsWith('pet:')) return keep(hero, site, command.slice(4));
  if (enabled(hero, 'arts') && command.startsWith('art:')) return walkArt(hero, site, command.slice(4));
  if (enabled(hero, 'gear') && command.startsWith('shop:')) return work(hero, site, checkPrices(command.slice(5)), now);
  if (enabled(hero, 'story') && command.startsWith('story:')) return tale(hero, site, command.slice(6));
  if (enabled(hero, 'relics') && command.startsWith('relic:')) return relicCommand(hero, site, command.slice(6));
  if (command.startsWith('class:')) {
    requireRule(near(places.shrine, 8), 'refusals.atTabletForClass');
    return changeCalling(hero, command.slice(6), now);
  }
  if (command.startsWith('body:')) return changeBody(hero, command.slice(5));
  if (command.startsWith('door:')) {
    requireRule(near(places.shrine, 8), 'refusals.atTabletForRealm');
    return confirmDoor(hero, command.slice(5), now);
  }
  if (command.startsWith('lesson:')) {
    requireRule(near(places.dummy, 3), 'refusals.atDockDummy');
    return answerTrial(j.book, command);
  }
  requireRule(false, 'refusals.unknown');
}
