/** The skills of a master of seals, as far as the region and her page have to agree on them. What the region does with all this is in
 * sealRules.ts, how it looks in render/worldSeals.ts and render/worldSealSkills.ts. */
import type { Family } from '../build';
import { HZ, type Effect } from '../protocol';
import { always, nudge, patient, phases, secondsOf, type Heard, type Move } from '../frames';
import { beyond, constrain, distance, offset, toward, type Point } from '../shore';
import type { Slot } from '../../slots';
import type { Ground, Needs, Reason } from './craft';
import { spot } from './spot';

export const skills = {
  /** Bày Trận. */
  inscribe: {
    button: 'e',
    ...phases(24, 0, 6),
    cancelFrom: always,
    buffer: patient,
    cooldown: 420,
    echo: HZ,
    clip: 'inscribe',
    marks: {
      hits: [24],
      trail: [0, 16],
      sparks: [24],
      // And slower where it draws a whole circle.
      sound: [{ at: 0, name: 'slash', rate: 0.72 }, { at: 24, name: 'cleave' }],
    },
    feel: { holds: [4], push: { at: 24, ...nudge } },
  },
  /** Di Trận: she and her circle change places. */
  shift: {
    button: 'q',
    ...phases(8, 8, 12),
    cancelFrom: 18,
    buffer: patient,
    cooldown: 360,
    needs: 'circle',
    clip: 'shift',
    rooted: true,
    marks: {
      hits: [],
      trail: [8, 16],
      sparks: [16],
      sound: [{ at: 0, name: 'slash', rate: 1.45 }, { at: 8, name: 'dash', gain: 0.8 }, { at: 16, name: 'volley', rate: 1.6, gain: 0.6 }],
    },
  },
  /** Điểm Tinh: one dab of ink on the ground far from her, which stays there as a star. A line joins the circle next to it with it. */
  star: {
    button: 'q',
    ...phases(18, 0, 12),
    cancelFrom: always,
    buffer: patient,
    cooldown: 360,
    clip: 'inscribe',
    part: { from: 4, to: 30, takes: 23 },
    rooted: true,
    stays: true,
    marks: { hits: [18], trail: [0, 14], sparks: [18], sound: [{ at: 0, name: 'slash', rate: 1.45 }, { at: 18, name: 'cleave', rate: 1.5, gain: 0.8 }] },
    feel: { holds: [4], flies: true, push: { at: 18, ...nudge } },
  },
  /** Đại Trận: a second ring around the first, which the beats of her circles charge. The drum goes on until 24, faster and
   * faster, and then nothing is heard until the view steps back on 32. */
  grand: {
    button: 'r',
    ...phases(32, 6, 22),
    cancelFrom: 46,
    buffer: patient,
    cooldown: 0,
    needs: 'circle',
    clip: 'grand',
    rooted: true,
    marks: {
      hits: [32],
      trail: [0, 24],
      sparks: [32],
      sound: [
        { at: 0, name: 'slash', rate: 0.6 },
        ...[12, 17, 21, 24].map((at, i): Heard => ({ at, name: 'taiko', rate: 1.6, gain: 0.35 + 0.1 * i })),
        { at: 32, name: 'gong', gain: 0.6 },
      ],
      shake: { at: 32, seconds: secondsOf(26), back: 0.08 },
    },
    feel: { holds: [7] },
  },
  /** Khai Trận: whatever beats are left, all at once. The last two sounds are those of wind and of stone, see `voices`. */
  unseal: {
    button: 'f',
    ...phases(14, 4, 16),
    cancelFrom: 22,
    buffer: patient,
    cooldown: 0,
    needs: 'circle',
    clip: 'unseal',
    rooted: true,
    marks: {
      hits: [14],
      sparks: [14],
      sound: [{ at: 6, name: 'recall', rate: 2.4 }, { at: 14, name: 'cleave', rate: 0.8 }, { at: 14, name: 'boom', rate: 0.85, gain: 0.8 }],
      shake: { at: 14, seconds: secondsOf(8) },
    },
    feel: { holds: [6] },
  },
} satisfies Record<string, Move>;

/** A circle of hers that stands. `left`: how many of its eight strokes are still to come, and one more for as long as it lies
 * there. `of`: its systems. */
export type Circle = Point & { id: number; radius: number; left: number; of: readonly Family[] };
/** From how far off she still has a hold on it. */
export const reach = 12;
/** Điểm Tinh. It falls on the nearest enemy within `far` metres, or `ahead` of her, and at her own feet as soon as one of them has come
 * within its `radius`: then it drives the light ones so many metres away. It lasts so many ticks. The circle nearest to it, if that
 * is within `joins`, strikes with each of its beats along the way there as well, so far to either side. In a match it is settled for the last `settles` ticks
 * where it falls, a little too few to walk out of it. `power` in first cuts. */
export const star = { far: 9, ahead: 5, radius: 1.8, power: 0.45, lasts: 480, joins: 12, half: 0.6, push: { metres: 1.2, over: 8 }, settles: 16 } as const;
/** Its stages: it falls, a beat has run along the line, from the circle to it, and it is gone. */
export const shines = { begins: 0, falls: 1, beats: 2, fades: 3 } as const;
/** Di Trận: the first and the last frame in which she is on her way. On the first one the circle is where she stood. */
export const glide = { from: skills.shift.startup, to: skills.shift.startup + skills.shift.active } as const;
/** Đại Trận: how far the circle goes from then on, what its opening does to everybody in it and what each beat after that is
 * worth, against one beat of the same circle left alone. However late it comes, so many beats are still to come. */
export const grand = { radius: 5, power: 1.3, beats: 1.25, least: 2 } as const;
/** Khai Trận: what the beats that are left do at once, against what they would have done one by one. */
export const unseal = { power: 1.3, strokes: 8 } as const;
/** Đại Trận needs 100 beats' worth, which stay with her until she uses it. */
export const full = 100;
export const gain = 5;
/** Of one beat that meets several: what each one after the first is worth. */
export const more = 0.35;
/** How many of eight strokes are left of a circle, whatever it had to begin with. */
export const strokesOf = (left: number, beats: number) => Math.max(1, Math.min(unseal.strokes, Math.ceil((left * unseal.strokes) / beats)));

/** How far each has come, as `act` tells it. `begins` is on the first frame. */
export const stages = {
  /** `leaves`: the circle lies where she stood. */
  shift: { begins: 0, leaves: 1, arrives: 2 },
  /** Four beats of the drum. On the last one the band between the two rings opens, and then it strikes. */
  grand: { begins: 0, first: 1, second: 2, third: 3, opens: 4, strikes: 5 },
  /** `gathers`: the rim falls into the middle. */
  unseal: { begins: 0, gathers: 1, bursts: 2 },
} as const;
export type Work = keyof typeof stages;
export const isWork = (id: string): id is Work => id in stages;

const frames: Record<Work, readonly (readonly [stage: number, frame: number])[]> = {
  shift: [[0, 0], [1, glide.from], [2, glide.to]],
  grand: skills.grand.marks.sound.map(({ at }, stage) => [stage, at] as const),
  unseal: [[0, 0], [1, 6], [2, skills.unseal.startup]],
};
/** The stages of a skill that her own page shows without waiting for the region, and in which frame. */
export const led = (skill: string): (typeof frames)[Work] | undefined => (isWork(skill) ? frames[skill] : skill === 'star' ? [[shines.begins, 0]] : undefined);
/** Lightning cracks where wind blows and stone breaks. */
const voices: Record<Family, Heard> = { slash: skills.unseal.marks.sound[1], pierce: { at: 14, name: 'bolt', rate: 0.6, gain: 2 }, crush: skills.unseal.marks.sound[2] };
/** What is heard when a skill gets to one of its stages, which an event of the kind `act` tells. */
export function heard(skill: string, stage = 0, family: Family = 'slash'): Heard | undefined {
  if (skill === 'star') return skills.star.marks.sound[stage];
  if (skill === 'unseal') return stage === stages.unseal.bursts ? voices[family] : stage === stages.unseal.gathers ? skills.unseal.marks.sound[0] : undefined;
  return isWork(skill) ? skills[skill].marks.sound[stage] : undefined;
}
/** How the view of whoever does it answers to a stage. */
export function felt(skill: string, stage: number) {
  if (skill === 'grand' && stage === stages.grand.strikes) return skills.grand.marks.shake;
  return skill === 'unseal' && stage === stages.unseal.bursts ? skills.unseal.marks.shake : undefined;
}

/** What somebody has of her own as a master of seals, for as long as she fights as one. */
export const fresh = () => ({
  /** What the beats of her circles have gathered, in hundredths of what Đại Trận takes. */
  charge: 0,
  /** The last tick in which one of them struck. */
  fed: 0,
  /** Di Trận: which circle it is for, and from where to where she goes. */
  swap: undefined as { began: number; ring: number; from: Point; to: Point } | undefined,
  /** Đại Trận or Khai Trận before it has any effect, and which circles it is for. */
  work: undefined as { skill: 'grand' | 'unseal'; began: number; rings: readonly number[] } | undefined,
  /** Her circles that stand. */
  circles: [] as readonly Circle[],
  /** The star she is about to dab, on whom, and the one that lies there. */
  dab: undefined as { began: number; at: Point; foe: string; close?: boolean } | undefined,
  star: undefined as { began: number; at: Point; family: Family } | undefined,
  /** Those that one at her feet drives away, from where, and the last tick in which it does. */
  driven: undefined as { ids: string[]; from: Point; until: number } | undefined,
});
/** Which of these circles the star is joined with. */
export function joined<T extends Point>(at: Point, circles: Iterable<T>): T | undefined {
  let best: T | undefined,
    least: number = star.joins;
  for (const c of circles) {
    const d = distance(c, at);
    if (d > least) continue;
    best = c;
    least = d;
  }
  return best;
}
/** Where she puts it: on somebody outside her circles if she can, for the line to him runs through nobody else's place, and on the
 * nearest one otherwise. */
export function starred<T extends Point>(from: Point, face: number, steers: boolean, foes: Iterable<T>, circles: readonly (Point & { radius: number })[]) {
  const all = [...foes],
    put = spot(from, face, steers, all.filter((f) => circles.every((c) => distance(c, f) > c.radius)), star);
  return put.foe ? put : spot(from, face, steers, all, star);
}
/** What her own page is told of it. `star`: for how many ticks more it lies there. */
export type Seen = { charge: number; circles?: readonly Circle[]; star?: Point & { left: number } };

const share = (a: number, b: number, part: number) => a + (b - a) * part;
/** So much of the way from one place to the other. */
export const between = (from: Point, to: Point, part: number): Point => ({ x: share(from.x, to.x, part), z: share(from.z, to.z, part) });
/** The nearest place to this one that can be walked on. */
export function walkable({ x, z }: Point, [area, winter, iceOpen, rope]: Ground) {
  const at = { x, z };
  constrain(at, area, winter, iceOpen);
  return rope && beyond(at, rope, rope.radius) ? offset(rope, toward(rope, at), rope.radius) : at;
}
/** Where she comes out of the ink at this circle: on ground that can be walked on, and inside it. Nowhere if there is no such
 * place, or if closed ice or water lies between. */
export function landing(from: Point, circle: Circle, ground: Ground): Point | undefined {
  const to = walkable(circle, ground);
  if (distance(to, circle) > circle.radius) return;
  if (ground[0] === 'lake')
    for (let i = 1; i < 12; i++) {
      const at = between(from, to, i / 12);
      if (distance(at, walkable(at, ground)) > 0.01) return;
    }
  return to;
}
const near = (from: Point, circles: readonly Circle[]) => circles.filter((c) => distance(from, c) <= reach);
/** Which circles a skill is for: she changes places with the one that lies nearest to the way she looks, and the other two are for
 * all of them. None if it cannot be used. */
export function chosen(id: Work, from: Point, face: number, circles: readonly Circle[], ground: Ground): readonly Circle[] {
  const close = near(from, circles);
  if (id !== 'shift') return close;
  const ahead = (c: Circle) => Math.cos(toward(from, c) - face);
  return close.filter((c) => landing(from, c, ground)).sort((a, b) => ahead(b) - ahead(a)).slice(0, 1);
}
/** She turns to the nearest of them, unless she stands in the middle of it. */
export function turned(from: Point, face: number, circles: readonly Circle[]) {
  const [first] = [...circles].sort((a, b) => distance(from, a) - distance(from, b));
  return first && distance(from, first) > 0.5 ? toward(from, first) : face;
}
/** What the events of a skill say besides its stage, one for each circle and for each system that bursts out of it. */
export const words = (skill: Work, circles: readonly Circle[]): (Pick<Effect, 'family' | 'ring' | 'radius'> & Point)[] =>
  circles.flatMap(({ id, radius, of, x, z }) => (skill === 'unseal' ? of : of.slice(0, 1)).map((family) => ({ x, z, family, ring: id, radius })));

/** Which skill it is where two of them share a slot. */
export const turn = (_slot: Slot, _craft: object): string | undefined => undefined;
export function lacks(id: string, { craft, place }: Needs): Reason | undefined {
  if (!isWork(id)) return;
  const circles = craft?.circles ?? [];
  if (!circles.length) return 'circle';
  if (id === 'grand' && (craft?.charge ?? 0) < full) return 'beats';
  if (!place) return;
  if (!near(place.at, circles).length) return 'away';
  return chosen(id, place.at, 0, circles, place.ground).length ? undefined : 'shut';
}
/** What there is to see of her while she has nothing else to do, and until when. */
export const handOf = (_seen: Partial<Seen>, _tick: number): { anim: string; until: number } | undefined => undefined;
/** How fast she walks because of what she keeps up meanwhile. */
export const gait = (_craft: object) => 1;
