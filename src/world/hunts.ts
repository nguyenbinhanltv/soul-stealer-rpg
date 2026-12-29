/** Hunts in a room of their own, for one to four fighters: three places, a turn on the way to the last of them and a lord
 * at the end. Everything about one comes from its number, which the server draws, so the page can tell it from the number
 * as well. The hunt that goes on by itself is another thing and lives in expedition.ts. */
import { animals } from './animals';
import { ashSaid, type Area, type Hero } from './build';
import { doors, profile, realms } from './progression';
import type { Ground, Rune } from './runs';
import { brings, joined, numbered, say, thing, type Saying } from './say';
import { camps, constrain, lakePlaces, places, winterCamps, type Point } from './shore';
import { add, type Material } from './workshop';

/** `rank` counts the realms from nought. */
export const grades = [
  { name: 'Thường', rank: 0 },
  { name: 'Hiểm', rank: 3 },
  { name: 'Cực', rank: 6 },
] as const;
export type Grade = 0 | 1 | 2;
export type Foe = 'husk' | 'wisp' | 'brute' | 'warden';
export const turns = ['ambush', 'lamp', 'seals'] as const;
export type Turn = (typeof turns)[number];
export const lords = { stone: 'Thạch tướng', bell: 'Tướng giữ chuông', twins: 'Đôi quỷ canh', lantern: 'Chủ đèn ma' };
export type Lord = keyof typeof lords;
/** Two places, the turn, the third place and the lord. */
export const stages = 5;
export const lordStage = stages - 1;
/** How long a party has for all of it. */
export const minutes = 12;
const turnStage = 2;

/** What the enemies of a grade do. Each grade also has the rules of the one below. */
export const manners = [
  /** `rest`: ticks between two blows of the same enemy. `early`: so many may still stand when the next pack comes.
   * `leader`: one of each pack covers the others. `embers`: whoever falls leaves fire. `calls`: the shares of health at
   * which a lord calls for help. */
  { rest: 100, early: 0, leader: false, embers: false, calls: [0.5] },
  { rest: 65, early: 1, leader: true, embers: false, calls: [2 / 3, 1 / 3] },
  { rest: 45, early: 2, leader: true, embers: true, calls: [0.75, 0.5, 0.25] },
] as const;

const shore = (i: number) => camps[i];
const spots: Record<string, Point> = {
  ...Object.fromEntries(camps.map((_, i) => ['camp' + i, shore(i)])),
  ...Object.fromEntries(winterCamps.map((p, i) => ['snow' + i, p])),
  shrine: places.shrine,
  grove: places.grove,
  bridge: places.bridge,
  contest: lakePlaces.contest,
};
export const spot = (id: string): Point => ({ x: spots[id].x, z: spots[id].z });
/** Four places that follow each other within a short walk. Each is walked in both directions. On the lake the pass never
 * lies between the second and the third, where the turn waits. */
const ways: Record<Area, string[]> = {
  shore: [
    'camp0 shrine camp1 camp2',
    'shrine camp1 grove camp3',
    'camp1 camp2 camp3 camp4',
    'camp1 grove camp3 camp4',
    'grove camp3 camp4 camp5',
    'camp2 camp3 camp4 camp5',
    'camp3 camp4 bridge camp8',
    'camp4 bridge camp8 camp7',
    'camp6 camp7 camp8 bridge',
    'camp0 camp6 camp7 camp8',
    'shrine camp0 camp6 camp7',
    'camp1 shrine camp0 camp6',
  ],
  lake: ['contest snow1 snow0 snow2', 'snow2 snow0 snow1 snow3'],
};
export const routes = (area: Area) => ways[area].flatMap((way) => [way.split(' '), way.split(' ').reverse()]);

/** The packs of a place by the kind there is most of, and the kind that is missing in them. */
const mixes: Record<'husk' | 'wisp' | 'brute', { packs: Foe[][]; third: Foe }> = {
  husk: {
    packs: [
      ['husk', 'husk', 'husk', 'wisp'],
      ['husk', 'husk', 'wisp', 'wisp'],
      ['husk', 'husk', 'husk', 'husk', 'wisp'],
    ],
    third: 'brute',
  },
  wisp: {
    packs: [
      ['wisp', 'wisp', 'brute'],
      ['wisp', 'wisp', 'wisp', 'brute'],
      ['wisp', 'wisp', 'brute', 'brute'],
    ],
    third: 'husk',
  },
  brute: {
    packs: [
      ['brute', 'husk', 'husk'],
      ['brute', 'brute', 'husk'],
      ['brute', 'brute', 'husk', 'husk'],
    ],
    third: 'wisp',
  },
};
export type Mix = keyof typeof mixes;
/** Two kinds at a time at first, then three, and in the highest grade a warden leads the last pack besides. */
export function packsOf(mix: Mix, grade: Grade): Foe[][] {
  const { packs, third } = mixes[mix];
  return packs.map((pack, i) => [...(grade === 2 && i === packs.length - 1 ? (['warden'] as const) : []), ...pack, ...(grade ? [third] : [])]);
}

export type Plan = { area: Area; places: string[]; mixes: Mix[]; turn: Turn; lord: Lord };
export const numbers = 100000;
function dice(seed: number) {
  let a = seed;
  return (n: number) => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) % n;
  };
}
/** Băng Hồ belongs to the higher grades. */
export function planOf(number: number, grade: Grade): Plan {
  const roll = dice(number),
    area: Area = grade && !roll(3) ? 'lake' : 'shore',
    all = routes(area),
    left = Object.keys(mixes) as Mix[];
  return {
    area,
    places: all[roll(all.length)],
    mixes: [3, 2, 1].map((n) => left.splice(roll(n), 1)[0]),
    turn: turns[roll(turns.length)],
    lord: (Object.keys(lords) as Lord[])[roll(Object.keys(lords).length)],
  };
}
/** Where each stage is held. The turn waits halfway between the second place and the third. */
export function stops({ area, places: ids }: Plan): Point[] {
  const [a, b, c, d] = ids.map(spot),
    middle = { x: (b.x + c.x) / 2, z: (b.z + c.z) / 2 };
  constrain(middle, area, true);
  return [a, b, middle, c, d];
}

export type Trace = { id: string; grade: Grade; number: number; cleared: number };
/** `marks` add up to a rare material. The last hunt stands here from the moment its door closes, with what was cleared:
 * however it ends, by leaving, falling, a lost connection or a server that stops, this and the pay for it are what
 * stays. */
export type HuntBook = { v: 1; last?: Trace; won: [number, number, number]; marks: number };
export const newHunts = (): HuntBook => ({ v: 1, won: [0, 0, 0], marks: 0 });

/** How much two hunts have in common, out of four. */
export function alike(a: Plan, b: Plan) {
  return (
    Number(a.places.join() === b.places.join()) +
    Number(a.mixes.join() === b.mixes.join()) +
    Number(a.turn === b.turn) +
    Number(a.lord === b.lord)
  );
}
/** The number from which on a hunt has nothing in common with the last one of anybody who goes. Four who come from four
 * different hunts get the one that has least. */
export function fresh(from: number, grade: Grade, last: (Pick<Trace, 'grade' | 'number'> | undefined)[]) {
  const before = last.flatMap((t) => (t ? [planOf(t.number, t.grade)] : []));
  let best = from,
    least = Infinity;
  for (let i = 0; i < 200 && least; i++) {
    const number = (from + i) % numbers,
      plan = planOf(number, grade),
      common = before.reduce((sum, p) => sum + alike(plan, p), 0);
    if (common < least) [best, least] = [number, common];
  }
  return best;
}

/** Why the door of a grade is closed: the tu vi that is still missing, and the first realm door that is still shut on the
 * way there. */
export type Barrier = { rank: number; lack: number; door?: (typeof doors)[number] };
export function barrier(h: Hero, grade: Grade): Barrier | undefined {
  const { rank } = grades[grade],
    now = profile(h);
  if (!now || now.rank >= rank) return;
  const xp = realms[rank][1];
  return { rank, lack: Math.max(0, xp - h.xp), door: doors.find((d, i) => i >= h.journey!.book.passed && d.xp <= xp) };
}
const gradeSaid = (grade: Grade) => say(`hunts.grade${grade}`);
export function refusal(h: Hero, grade: Grade): Saying | undefined {
  if (!h.journey?.active || !h.journey.features.includes('hunts') || !h.journey.hunts) return say('refusals.huntsClosed');
  const b = barrier(h, grade);
  if (!b) return;
  const where = { grade: gradeSaid(grade), realm: numbered('realm', b.rank + 1) };
  if (!b.door) return say('refusals.huntNeedsXp', { ...where, xp: b.lack });
  const door = thing(b.door.id);
  return b.lack ? say('refusals.huntNeedsBoth', { ...where, xp: b.lack, door }) : say('refusals.huntNeedsDoor', { ...where, door });
}

/** Tu vi and ash of each stage. The first ones pay less than their time, so nobody gains by leaving early. Set with
 * scripts/verify/world-hunts.mjs. */
const pay: { xp: number[]; ash: number[] }[] = [
  { xp: [4, 5, 4, 5, 17], ash: [1, 1, 1, 1, 4] },
  { xp: [5, 6, 4, 6, 21], ash: [1, 1, 1, 1, 5] },
  { xp: [6, 7, 5, 6, 24], ash: [1, 1, 1, 2, 5] },
];
export const spoils = (grade: Grade, stage: number) => ({ xp: pay[grade].xp[stage], ash: pay[grade].ash[stage] });
export const whole = (grade: Grade) => ({
  xp: pay[grade].xp.reduce((a, b) => a + b),
  ash: pay[grade].ash.reduce((a, b) => a + b),
});
/** Marks for a whole hunt, and how many of them each rare material takes. The same ones come in every grade. */
export const marks = [1, 2, 4] as const;
export const rare: Partial<Record<Material, number>> = { blank: 8, inscription: 32 };
const raw: Material[] = ['reed', 'ore'];
/** What the lord leaves in the chest. All of it is bound. */
function gather(h: Hero, book: HuntBook, grade: Grade): Material[] {
  const bench = h.journey!.features.includes('gear') ? h.journey!.bench : undefined;
  // Without a bench there is nothing that marks could be paid in, so none are counted that would never be.
  if (!bench) return [];
  const before = book.marks;
  book.marks += marks[grade];
  const won = book.won.reduce((a, b) => a + b),
    found = [raw[won % 2]];
  for (const [id, need] of Object.entries(rare) as [Material, number][])
    if (Math.floor(book.marks / need) > Math.floor(before / need)) found.push(id);
  for (const id of found) add(bench, id, 1, true);
  return found;
}

/** The door closing behind a party, or with `stage` a stage it has cleared. */
export type HuntPart = Omit<Trace, 'cleared'> & { members: string[]; stage?: number; earned?: string[] };
export function hunted(h: Hero, e: HuntPart): Saying[] {
  const book = h.journey?.hunts;
  if (!book) return [];
  const grade = gradeSaid(e.grade);
  if (e.stage === undefined) {
    book.last = { id: e.id, grade: e.grade, number: e.number, cleared: 0 };
    return [say('receipts.huntLeaves', { grade })];
  }
  // A stage may be written after the door of the next hunt has closed.
  if (book.last?.id === e.id) book.last.cleared = Math.max(book.last.cleared, e.stage + 1);
  const { xp, ash } = spoils(e.grade, e.stage),
    said = [say('receipts.huntStage', { grade, step: e.stage + 1, all: stages }), say('receipts.gain', { xp }), ashSaid(ash)];
  h.xp += xp;
  h.ash += ash;
  if (e.stage < lordStage) return said;
  const found = gather(h, book, e.grade),
    barn = animals(h);
  book.won[e.grade]++;
  if (barn?.pet) {
    barn.trips[barn.pet]++;
    said.push(say('receipts.trips', { pet: thing(barn.pet) }));
  }
  return joined(
    said,
    found.map((good) => brings(say('receipts.boundGood', { good: thing(good) }), { [good]: 1 })),
    say('receipts.huntLord', { lord: say(`hunts.${planOf(e.number, e.grade).lord}`) }),
  );
}

export type HuntView = {
  kind: 'hunt';
  grade: Grade;
  number: number;
  step: number;
  /** On the way there, in the middle of it, or over with the lord. */
  phase: 'walk' | 'fight' | 'won';
  goal: Point;
  /** Enemies that still have to fall here. At the lamp the seconds that somebody still has to stand by it. */
  left: number;
  seconds: number;
  marks: Rune[];
  ground?: Ground[];
  alive: number;
  /** Asked for by the guardians of the dungeons alone. */
  role?: undefined;
  choice?: undefined;
};
/** So close to the lamp it is held, in metres. */
export const lampReach = 3.5;
export const isTurn = (stage: number) => stage === turnStage;
/** The packs of a place, whose order is that of the places without the turn. */
export const placeOf = (stage: number) => (stage > turnStage ? stage - 1 : stage);
/** How many hunts one process carries at once, unless WORLD_HUNT_LIMIT says otherwise. A fifth of what
 * scripts/verify/world-hunt-load.mjs got into one, because the server is slower and the shore has to go on beside them. */
export const huntLimit = 12;
export const crowded = say('refusals.huntsFull');
export const huntPrompt = (grade: Grade) => say('tidings.huntReady', { grade: gradeSaid(grade) });
