import type { Area, Hero, Reward } from './build';
import type { FieldEvent, Site } from './journey';
import { distance, marks } from './shore';
import { requireRule } from './rules';
import { joined, say, spot, type PlainCode, type Said, type Saying } from './say';

/** The order of chapters, side jobs and repeat jobs. Choices, side jobs and records are kept by their place in it, so
 * whoever moves or inserts one raises this number and rewrites what older saves hold. */
export const storyVersion = 1;
export type Story = {
  /** Missing in saves from before the first change, which all follow version 1. */
  v?: number;
  choices: number[];
  side: number[];
  oath?: 'boat' | 'bell' | 'later';
  trees: number;
  reeds: number;
  guards: number;
  places: string[];
  crossings: number;
  marks: number;
  answered: number[];
  pinned: string;
  hunting: number;
  records: [number, number, number, number];
  lamp: number;
  /** Blows read after the choice of chapter II. Missing for whoever finished that chapter before it asked for any. */
  read?: number;
};
export const newStory = (): Story => ({
  v: storyVersion,
  choices: [],
  side: [],
  trees: 0,
  reeds: 0,
  guards: 0,
  places: [],
  crossings: 0,
  marks: 0,
  answered: [],
  pinned: '',
  hunting: 0,
  records: [0, 0, 0, 0],
  lamp: 0,
});
/** Somewhere to go, and what to do there. */
export type PointOfInterest = { area: Area; id: string; said: Said };
export const shore = (id: string, said: Said): PointOfInterest => ({ area: 'shore', id, said });
const lake = (id: string, said: Said): PointOfInterest => ({ area: 'lake', id, said });
/** Where the six chapters and their side jobs end. What is told there stands in the dictionary by the number of the chapter. */
export const journal = [
  {
    stop: shore('dock', say('plan.stop0')),
    side: shore('camp1', say('plan.side0')),
  },
  {
    stop: shore('forge', say('plan.stop1')),
    side: shore('dummy', say('plan.side1')),
  },
  {
    stop: shore('ferry', say('plan.stop2')),
    side: shore('camp7', say('plan.side2')),
  },
  {
    stop: lake('shrine', say('plan.stop3')),
    side: lake('dock', say('plan.side3')),
  },
  {
    stop: shore('boss', say('plan.stop4')),
    side: shore('grove', say('plan.side4')),
  },
  {
    stop: shore('dock', say('plan.stop5')),
    side: shore('forge', say('plan.side5')),
  },
];
/** Bamboo for Mrs Tầm, a calm mind for smith Lâm, the lake for the keeper of the shrine and trying the arms for smith Lâm. */
export const repeats = 4;
/** The marks of a job open its fourteen carvings at these counts, never more than five visits apart. Read from `records`
 * alone, so an old save already has the ones it earned and a carving can never be given twice. New ones go before the
 * last and may only lower a count, or somebody would lose a line. */
export const carveAt = [1, 3, 6, 10, 14, 18, 22, 26, 30, 35, 40, 45, 50, 55];
export const carved = (s: Story, i: number) => carveAt.filter((n) => s.records[i] >= n).length;
export function nextCarving(s: Story, i: number) {
  const n = carved(s, i);
  if (n < carveAt.length) return { n, left: carveAt[n] - s.records[i] };
}
/** The job a visit brings closest to something new. The least practised one goes first among equals. */
export function nextWork(h: Hero) {
  const s = h.journey!.story;
  return Array.from({ length: repeats }, (_, i) => i)
    .map((i) => ({ i, left: nextCarving(s, i)?.left ?? Infinity }))
    .filter((w) => w.left < Infinity && (w.i !== 2 || h.quests.includes('lake')))
    .sort((a, b) => a.left - b.left || s.records[a.i] - s.records[b.i])[0]?.i;
}
const repeatStop = [0, 1, 3, 1];
/** Everything the job asked for is done and only the visit is left. */
export const workReady = (h: Hero, i: number) => repeatGoal(h, i) === journal[repeatStop[i]].stop;
/** Mrs Tầm waits on the side of the dock that the road comes to, nearly five metres before its middle. */
export const tam = { x: -1.3, z: 73.45 };
/** Metres to a stop. Within three of Mrs Tầm he is as good as at the dock. */
export function toStop({ area, id }: PointOfInterest, point: Site) {
  const far = distance(point, marks(area)[id]);
  return area === 'shore' && id === 'dock' ? Math.min(far, distance(point, tam) + 3) : far;
}
export const meet = (target: PointOfInterest, point: Site) =>
  point.area === target.area && toStop(target, point) <= (target.id === 'dummy' ? 3 : 6);

const blows = 2;
/** The bridge keeper has chosen what to teach and still has to show it. Nothing on the road waits for this. */
export const reading = (s: Story) => s.choices.length === 2 && (s.read ?? blows) < blows;
/** The chapter in hand. The second one is over only once its two blows have been read. */
export const chapterOf = (s: Story) => (reading(s) ? 1 : s.choices.length);
/** The dungeon that the chapter in hand waits behind while dungeons are closed to everybody. The story rests there. */
export function barred(h: Hero) {
  const n = h.journey!.story.choices.length,
    door = n === 4 && h.quests.includes('warden') ? 'kiln' : n === 5 ? 'palace' : undefined;
  return door && !h.quests.includes(door) && !h.journey!.features.includes('runs') ? door : undefined;
}
export function storyGoal(h: Hero): PointOfInterest | undefined {
  if (barred(h)) return;
  const s = h.journey!.story;
  const has = (q: string) => h.quests.includes(q);
  const n = s.choices.length;
  if (reading(s)) return shore('camp0', say('plan.readBlow', { done: s.read!, all: blows }));
  const part = journal[n];
  if (!part) return;
  if (n === 0 && !has('bamboo')) {
    if (!has('shrine')) return shore('shrine', say('plan.lightTablet'));
    if (!s.trees) return shore('camp5', [spot('shore', 'camp5'), say('plan.fellBamboo')]);
    if (s.reeds < 3) return shore('camp5', say('plan.wicks', { n: s.reeds }));
  }
  if (n === 1) {
    if (!h.rootKnown) return h.xp < 40 ? shore('camp0', say('plan.first40')) : shore('forge', say('craft.chooseRoot'));
    if (!h.owned.includes('link'))
      return h.xp < 180 || h.ash < 36 ? shore('camp0', say('plan.first180')) : shore('forge', say('plan.openSlot'));
    if (!has('bridge')) return shore('bridge', say('plan.lowerBridge'));
    if (!has('bamboo')) return shore('grove', say('plan.takeLamp'));
  }
  if (n === 2) {
    if (!has('gate')) return shore('gate', say('plan.gateOrBells'));
    if (!has('ferry')) return shore('ferry', say('plan.cutLamp'));
  }
  if (n === 3) {
    if (!has('lake')) return lake('shrine', [say('plan.overLake'), say('plan.ringBell')]);
    if (!s.oath) return lake('shrine', joined(journal[3].stop.said, say('plan.promise')));
  }
  if (n === 4) {
    if (!has('warden')) return shore('boss', say('plan.callWarden'));
    if (!has('kiln')) return shore('forge', say('plan.passKiln'));
  }
  if (n === 5 && !has('palace')) return shore('dock', say('plan.passPalace'));
  return part.stop;
}
export function repeatGoal(h: Hero, i: number): PointOfInterest {
  const s = h.journey!.story;
  if (i === 0)
    return s.trees < 2 || s.reeds < 3
      ? shore('camp5', say('plan.burntBamboo', { trees: s.trees, joints: s.reeds }))
      : journal[0].stop;
  if (i === 1)
    return s.guards < 5 || s.places.length < 2
      ? shore(s.places[0] === 'camp0' ? 'camp1' : 'camp0', say('plan.calmMind', { done: s.guards, camps: s.places.length }))
      : journal[1].stop;
  if (i === 2) return s.crossings < 1 ? lake('shrine', say('plan.walkLake')) : journal[3].stop;
  return s.hunting < 30 ? shore('camp0', joined(say('craft.useBlades'), say('plan.of30', { done: s.hunting }))) : journal[1].stop;
}
export function storyPin(h: Hero) {
  const s = h.journey!.story,
    key = s.pinned;
  if (key === 'story') return storyGoal(h);
  if (/^side[0-5]$/.test(key)) return journal[Number(key.slice(4))].side;
  if (/^work[0-3]$/.test(key)) return repeatGoal(h, Number(key.slice(4)));
}
export function storyLoot(h: Hero, r: Reward) {
  const s = h.journey!.story;
  if (r.kind === 'mob' && r.camp === 5) s.reeds = Math.min(3, s.reeds + 1);
  if (r.family && r.kind !== 'late' && r.kind !== 'lesson') s.hunting = Math.min(30, s.hunting + 1);
}
// A guard at the dummy is told apart from one in a fight, but it reads the same warning.
const parries: FieldEvent['kind'][] = ['guard', 'dodge', 'temper'];
export function relevant(s: Story, e: FieldEvent) {
  if (reading(s) && parries.includes(e.kind)) return true;
  if (e.kind === 'lure' || e.kind === 'cut') return s.trees < 2;
  if (e.kind === 'guard' && e.place) return s.guards < 5 || (s.places.length < 2 && !s.places.includes(e.place));
  return e.kind === 'light' && !s.crossings;
}
/** Returns what to say about it, when that is not plain from the job. */
export function storyField(s: Story, e: FieldEvent): Saying | undefined {
  if (e.kind === 'cut' || e.kind === 'lure') s.trees = Math.min(2, s.trees + 1);
  if (e.kind === 'guard' && e.place) {
    s.guards = Math.min(5, s.guards + 1);
    if (s.places.length < 2 && !s.places.includes(e.place)) s.places.push(e.place);
  }
  if (e.kind === 'light') s.crossings = 1;
  if (!reading(s) || !parries.includes(e.kind)) return;
  s.read!++;
  return reading(s) ? say('receipts.blowRead', { n: s.read!, all: blows }) : say('receipts.blowsRead');
}
/** What became of it all. */
export function ending(s: Story): Saying[] {
  if (!s.choices.length) return [];
  if (s.choices.length < 6) return [told(`echo0x${s.choices[0]}`)];
  const kept = s.oath === 'later' ? 'Later' : s.oath === (s.choices[5] === 0 ? 'boat' : 'bell') ? 'Kept' : 'Other';
  return [told('oath' + kept), told(`ending${s.choices[0]}x${s.choices[5]}`)];
}
const told = (line: string) => say(`story.${line}` as PlainCode);
export function tale(h: Hero, p: Site, arg: string): Said {
  const s = h.journey!.story;
  const pin = /^pin:(story|work[0-3]|side[0-5]|off)$/.exec(arg);
  if (pin) {
    const key = pin[1];
    requireRule(!key.startsWith('side') || s.choices.length > Number(key.slice(4)), 'refusals.noGiver');
    s.pinned = key === 'off' ? '' : key;
    return say(s.pinned ? 'receipts.jobPinned' : 'receipts.jobUnpinned');
  }
  const target = storyGoal(h),
    n = s.choices.length;
  const part = journal[n];
  const vow = /^oath:(boat|bell|later)$/.exec(arg);
  if (vow) {
    requireRule(n === 3 && !s.oath && h.quests.includes('lake') && meet(part.stop, p), 'refusals.bellFirst');
    s.oath = vow[1] as Story['oath'];
    return say('receipts.oathKept');
  }
  const resolve = /^choose:([0-5]):([01])$/.exec(arg);
  if (resolve) {
    requireRule(n === Number(resolve[1]) && target === part.stop && meet(target, p), 'refusals.workLeft');
    const choice = Number(resolve[2]);
    s.choices.push(choice);
    if (n === 1) s.read = 0;
    if (n === 5) {
      if (s.pinned === 'story') s.pinned = '';
      s.lamp = s.choices[0] * 2 + choice + 1;
    }
    return told(`echo${n}x${choice}`);
  }
  const side = /^side:([0-5])$/.exec(arg);
  if (side) {
    const i = +side[1];
    requireRule(i < n && meet(journal[i].side, p) && !s.side.includes(i), 'refusals.sideNotYet');
    s.side.push(i);
    if (s.pinned === 'side' + i) s.pinned = '';
    s.marks++;
    return told('extra' + i);
  }
  const work = /^work:([0-3]):(\d+)$/.exec(arg);
  requireRule(work, 'refusals.noJob');
  const i = +work[1],
    turn = s.records[i];
  const npc = repeatGoal(h, i);
  requireRule(
    +work[2] === turn && workReady(h, i) && meet(npc, p),
    'refusals.jobNotYet',
  );
  if (i === 0) {
    s.trees = 0;
    s.reeds = 0;
  }
  if (i === 1) {
    s.guards = 0;
    s.places = [];
  }
  if (i === 2) s.crossings = 0;
  if (i === 3) s.hunting = 0;
  s.records[i]++;
  s.marks++;
  const at = carveAt.indexOf(s.records[i]);
  const carving = `carving${i}x${at}`;
  return joined(
    say('receipts.workDone', { work: told('job' + i), n: s.records[i] }),
    at >= 0 && say('receipts.carvingWon', { carving: told(carving), tale: told(carving + 'Tale') }),
  );
}
