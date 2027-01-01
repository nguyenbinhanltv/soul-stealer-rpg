/** The skills of a swordsman, as far as the region and his page have to agree on them. What the region does with all this is in
 * swordRules.ts, how it looks in render/worldSword.ts. */
import { ISSEN, MYRIAD, THRUST, WHEEL } from '../../game/config';
import type { Slot } from '../../slots';
import { always, frames, jolt, nudge, patient, phases, type Heard, type Move } from '../frames';
import { HZ } from '../protocol';
import { distance, toward, type Point } from '../shore';
import type { Needs } from './craft';

export const skills = {
  /** Phi Kiếm. The blades leave at once and land when they get there, so the clip begins where the hand is stretched out. */
  cast: {
    button: 'e',
    ...phases(0, 0, 18),
    cancelFrom: always,
    buffer: patient,
    cooldown: 210,
    clip: 'cast',
    part: { from: 10, to: 27, takes: 18 },
    marks: { hits: [0], sound: [{ at: 0, name: 'volley' }] },
    feel: { holds: [4], flies: true, push: { at: 0, ...nudge } },
  },
  /** Xuyên Vân: through everybody on 4.6 metres, from the first of its hits to the last. */
  thrust: {
    button: 'q',
    ...phases(frames(THRUST.bites), frames(THRUST.arrives - THRUST.bites), frames(THRUST.lasts - THRUST.arrives)),
    cancelFrom: frames(THRUST.frees),
    buffer: patient,
    cooldown: frames(THRUST.rests),
    clip: 'thrust',
    rooted: true,
    sure: frames(THRUST.leaves),
    marks: {
      hits: [frames(THRUST.bites), frames(THRUST.arrives)],
      trail: [frames(THRUST.leaves), frames(THRUST.arrives)],
      sparks: [frames(THRUST.bites), frames(THRUST.arrives)],
      // A breath drawn in, the point of the sword, and whoever it meets.
      sound: [
        { at: 0, name: 'recall', rate: 2.6, gain: 0.35 },
        { at: frames(THRUST.leaves), name: 'pierce', rate: 0.72 },
        { at: frames(THRUST.bites), name: 'cut' },
      ],
      shake: { ...jolt, at: frames(THRUST.leaves), push: 0.1 },
    },
    // He goes on through whoever he meets first.
    feel: { holds: [0, 5] },
  },
  /** Huyền Nguyệt: one cut that opens far from him, across the way he looks, and hangs there as a moon until he shuts it or it fades. */
  moon: {
    button: 'q',
    ...phases(16, 0, 12),
    cancelFrom: always,
    buffer: patient,
    cooldown: 330,
    clip: 'slash_2',
    part: { from: 0, to: 14, takes: 28 },
    rooted: true,
    stays: true,
    marks: {
      hits: [16],
      trail: [8, 16],
      sparks: [16],
      sound: [{ at: 0, name: 'recall', rate: 2.2, gain: 0.4 }, { at: 16, name: 'cleave', rate: 1.35 }],
    },
    feel: { holds: [4], flies: true, push: { at: 16, ...nudge } },
  },
  /** And how he shuts it, with one hand, whatever else he does. */
  moon_shut: {
    button: 'q',
    ...phases(12, 0, 8),
    cancelFrom: always,
    buffer: patient,
    cooldown: 0,
    clip: 'cast',
    part: { from: 6, to: 27, takes: 20 },
    aloft: true,
    stays: true,
    marks: { hits: [12], sparks: [12], sound: [{ at: 0, name: 'recall', rate: 1.7, gain: 0.5 }, { at: 12, name: 'catch', rate: 0.85 }], shake: { at: 12, seconds: 0.13 } },
    feel: { holds: [5], flies: true },
  },
  /** Kiếm Luân. He goes on walking and cutting. One hand opens it on frames 0 to 6 of the clip and lets go on the rest. A light
   * blow does not break it. When he falls or staggers it is gone, and nothing is thrown. */
  wheel: {
    button: 'r',
    ...phases(0, frames(WHEEL.longest), 0),
    cancelFrom: null,
    buffer: patient,
    cooldown: 0,
    needs: 'heat',
    holds: [frames(WHEEL.shortest), frames(WHEEL.longest)],
    clip: 'cast',
    part: { from: 0, to: 6, takes: 23 },
    close: { from: 6, to: 27, takes: 21 },
    fells: 'close',
    aloft: true,
    // It is letting go of it that shakes the ground.
    marks: { hits: [0], trail: [0, 23], sound: [{ at: 0, name: 'wheel' }], shake: { at: 0, seconds: 0.16 } },
    // That of letting go of it, too.
    feel: { holds: [6], flies: true },
  },
  /** Vạn Kiếm Quy Tông, when his intent is full: eight beats of rain, then all of them as one, which throws down whoever is
   * under it. */
  myriad: {
    button: 'r',
    ...phases(frames(MYRIAD.falls), 0, 36),
    cancelFrom: null,
    buffer: patient,
    cooldown: 0,
    needs: 'intent',
    clip: 'myriad',
    rooted: true,
    sure: 45,
    fells: 'last',
    marks: {
      hits: [...Array(MYRIAD.rain.beats).keys()].map((i) => frames(MYRIAD.rain.from + i * MYRIAD.rain.every)).concat(frames(MYRIAD.falls)),
      sparks: [frames(MYRIAD.falls)],
      sound: [
        { at: 0, name: 'gong', rate: 0.75 },
        { at: frames(MYRIAD.rises), name: 'flurry', rate: 0.8 },
        { at: frames(MYRIAD.gathers), name: 'recall', rate: 0.6 },
        { at: frames(MYRIAD.falls), name: 'boom', rate: 0.6 },
      ],
      shake: { at: frames(MYRIAD.falls), seconds: 0.32 },
    },
    // The rain goes on whatever it meets.
    feel: { holds: [...Array<number>(MYRIAD.rain.beats).fill(0), 8] },
  },
  /** Nhất Thiểm. He is past them long before the guard clicks home and the cut opens. */
  issen: {
    button: 'f',
    ...phases(frames(ISSEN.lands), 0, 9),
    cancelFrom: 26,
    buffer: patient,
    cooldown: 0,
    needs: 'opening',
    clip: 'issen',
    rooted: true,
    sure: 4,
    marks: {
      hits: [frames(ISSEN.lands)],
      trail: [frames(ISSEN.draw), frames(ISSEN.draw + ISSEN.pass)],
      sparks: [frames(ISSEN.lands)],
      sound: [{ at: 0, name: 'heavySlash', rate: 1.6 }, { at: frames(ISSEN.lands), name: 'catch', rate: 1.7 }],
      shake: { at: frames(ISSEN.lands), seconds: 0.15 },
    },
    feel: { holds: [6] },
  },
} satisfies Record<string, Move>;

/** Where he goes in one of the two that carry him: on his way from the first of these frames to the last one, both included. It
 * meets whoever is less than `half` metres beside that way. All that a blow takes is counted in first cuts. The thrust is weaker
 * than in the Tower: here it also saves him the walk to the next one, and hunts may not get more than 8% faster by it. */
const [passes, passed] = skills.thrust.marks.trail,
  [flies, flown] = skills.issen.marks.trail;
export const pass = { from: passes, to: passed, length: THRUST.length, half: THRUST.halfWidth, power: 1 } as const;
/** `beyond`: so many metres behind the one whose stance is broken. Whoever else stands in the way gets only a `share`. In a match
 * nobody's stance breaks. There a guard opens whoever it has turned for `open` ticks, and he sees it coming for `notice`. */
export const flash = { from: flies, to: flown, reach: ISSEN.reach, beyond: ISSEN.beyond, half: ISSEN.width, power: 3, share: 0.4, open: 45, notice: 45 } as const;
export const ways = { thrust: pass, issen: flash } as const;
export const isWay = (anim: string): anim is keyof typeof ways => anim in ways;

/** Huyền Nguyệt. It opens on the nearest enemy within `far` metres, or `ahead` of him: so wide to either side and so deep. Shut, it takes
 * whoever stands within `shut` metres of its middle, and wears their stance down by `wears` more than such a blow does. It lasts so
 * many ticks, but not once he is further than `holds` from it. In a match it follows nobody any more for the last `settles` ticks before it
 * opens, a little too few to walk out of it. Powers are in first cuts. */
export const moon = { far: 6, ahead: 4, wide: 2.1, deep: 0.5, power: 0.4, shut: 1.65, close: 0.6, wears: 21, lasts: 240, holds: 12, settles: 7 } as const;

/** How far each has come, as `act` tells it. `begins` is on the first frame. */
export const stages = {
  /** It opens, he has called it to shut, it does, and it fades without that. */
  moon: { begins: 0, opens: 1, called: 2, shuts: 3, fades: 4 },
  /** He sets off, meets somebody, and has arrived. */
  thrust: { begins: 0, leaves: 1, meets: 2, arrives: 3 },
  /** It goes on turning, he lets go of it, or it is gone without that. */
  wheel: { begins: 0, turns: 1, flies: 2, gone: 3 },
  /** The swords rise, leave their prey, hang still as one, and come down. */
  myriad: { begins: 0, rises: 1, gathers: 2, hangs: 3, falls: 4 },
  /** He sets off and has arrived, and then the cut opens. */
  issen: { begins: 0, leaves: 1, arrives: 2, opens: 3 },
} as const;
/** What is heard of it then, if anything: those of the table, and of the wheel that it turns and flies apart. */
const sounds: Record<keyof typeof stages, readonly (Heard | undefined)[]> = {
  moon: [skills.moon.marks.sound[0], skills.moon.marks.sound[1], skills.moon_shut.marks.sound[0], skills.moon_shut.marks.sound[1], { at: 0, name: 'ash', gain: 0.5 }],
  thrust: skills.thrust.marks.sound,
  wheel: [skills.wheel.marks.sound[0], { at: 36, name: 'whirl' }, { at: 0, name: 'cleave', rate: 1.25 }],
  myriad: [skills.myriad.marks.sound[0], skills.myriad.marks.sound[1], skills.myriad.marks.sound[2], undefined, skills.myriad.marks.sound[3]],
  issen: [skills.issen.marks.sound[0], undefined, undefined, skills.issen.marks.sound[1]],
};
/** The stages that his own page shows as soon as he is there, and in which frame that is. It is sure of them: whom he meets on his
 * way, or when the swords come down, only the region can say. */
const sure: Partial<Record<string, readonly (readonly [stage: number, frame: number])[]>> = {
  moon: [[stages.moon.begins, 0]],
  thrust: [[stages.thrust.begins, 0], [stages.thrust.leaves, pass.from]],
  myriad: [[stages.myriad.begins, 0]],
  issen: [[stages.issen.begins, 0], [stages.issen.leaves, flash.from], [stages.issen.opens, skills.issen.startup]],
};
export const led = (skill: string) => sure[skill];
/** The stage in which the view of whoever does it answers, as the table says. */
const shaking: Record<Exclude<keyof typeof stages, 'moon'>, number> = { thrust: stages.thrust.leaves, wheel: stages.wheel.flies, myriad: stages.myriad.falls, issen: stages.issen.opens };
export const felt = (skill: string, stage: number) =>
  skill === 'moon' ? (stage === stages.moon.shuts ? skills.moon_shut.marks.shake : undefined) : skill in shaking && shaking[skill as keyof typeof shaking] === stage ? skills[skill as keyof typeof shaking].marks.shake : undefined;
export const heard = (skill: string, stage = 0) => (skill in sounds ? sounds[skill as keyof typeof sounds][stage] : undefined);

/** `power` of every beat and `out` of letting go, in shares of the blades that turn in it. They are the two of Phi Kiếm, so nothing
 * can be thrown meanwhile. */
export const wheel = { reach: WHEEL.reach, out: 7.35, beat: 12, power: 0.11, close: 0.6 } as const;
/** The rain falls so far around the place where it was called, and the great sword within `radius`. */
export const myriad = {
  aims: 12,
  ahead: 4,
  settles: frames(MYRIAD.settles),
  reach: 7,
  radius: MYRIAD.great.radius,
  drop: 0.9,
  fall: 7,
  /** What he still takes of a blow once they have risen. */
  shelter: 0.5,
} as const;

/** Both are full at 100. Heat comes from every blow that lands and is gone soon after the fight. Intent comes from what is hard to do
 * and stays with him. */
export const full = 100;
export const heat = {
  /** From here on it is enough for a wheel, which burns so much of it every tick. */
  ready: WHEEL.ready * full,
  burns: (WHEEL.burn * full) / HZ,
  cools: 8 / HZ,
  gains: { cut: 3.2, last: 5.5, blade: 2.5, skill: 5, answer: 8 },
  /** Of one swing that meets several: what each one after the first is worth. */
  more: 0.35,
} as const;
export const intent = { gains: { guard: 6, dodge: 9, issen: 12, wheel: 4, kill: 1.6, lord: 15 } } as const;

/** What somebody has of his own as a swordsman, for as long as he fights as one. */
export const fresh = () => ({
  heat: 0,
  intent: 0,
  /** Since when it turns, whether he wants to let go of it and on which tick it flies apart, and until when his hand is still busy
   * with the last one. */
  wheel: undefined as { began: number; over: boolean; flies?: number } | undefined,
  closed: 0,
  /** Where it hangs, or will, which way he looked, on whom, and on which tick it shuts once he has called it. `over`: he has called it
   * before it was there. And until when his hand is busy with that. */
  moon: undefined as { began: number; at: Point; face: number; foe: string; over: boolean; shuts?: number } | undefined,
  shut: 0,
  /** The way he goes in `thrust` or `issen`: where he set off, how fast, and whom he has met. */
  way: undefined as { skill: keyof typeof ways; began: number; from: Point; face: number; speed: number; foe: string; met: Set<string> } | undefined,
  rain: undefined as { began: number; at: Point; foe: string } | undefined,
  /** The last tick in which a blow of his has warmed him. */
  warmed: 0,
});
/** What his own page is told of it. `wheel`: for how many ticks it has been turning, and `closing`: for how many more he lets go of
 * one. `open`: whose stance is broken, and for how many ticks more. `moon`: for how many ticks more it hangs, and `shutting`: for how
 * many his hand is up for it. */
export type Seen = { heat: number; intent: number; wheel?: number; closing?: number; open?: [id: string, left: number][]; moon?: number; shutting?: number };
/** What there is to see of his hand while he has nothing else to do. The last frames are those in which he lets go. */
export function handOf({ wheel, closing, shutting }: Partial<Seen>, tick: number) {
  const { holds, close } = skills.wheel;
  if (wheel) return { anim: 'wheel', until: tick - wheel + holds[1] + close.takes };
  if (closing) return { anim: 'wheel', until: tick + closing };
  return shutting ? { anim: 'moon_shut', until: tick + shutting } : undefined;
}

/** R is the great one as soon as his intent is full, but he lets go of a wheel first. Q shuts a moon that hangs. */
export const turn = (slot: Slot, { intent = 0, wheel, moon }: { intent?: number; wheel?: unknown; moon?: unknown }) =>
  slot === 'q' ? (moon ? 'moon_shut' : 'moon') : slot === 'r' && intent >= full && !wheel ? 'myriad' : undefined;
export function lacks(id: string, { craft, open }: Needs) {
  if (id === 'cast' && craft?.wheel) return 'blades';
  if (id === 'wheel' && !craft?.wheel && (craft?.heat ?? 0) < heat.ready) return 'heat';
  return id === 'issen' && !open ? 'opening' : undefined;
}

/** Nothing that he keeps up makes him slower. */
export const gait = (_craft: object) => 1;

/** Half of what he sees ahead of him counts as the way he steers. */
const cone = 0.7;
/** Which way Xuyên Vân goes: to the nearest enemy he can get at, but not to one that he steers away from. */
export function headed(from: Point, face: number, steers: boolean, foes: Iterable<Point>) {
  let best: Point | undefined,
    least = pass.length + 0.6;
  for (const foe of foes) {
    const d = distance(from, foe);
    if (d >= least || (steers && Math.cos(toward(from, foe) - face) < Math.cos(cone))) continue;
    best = foe;
    least = d;
  }
  return best && least > 0.05 ? toward(from, best) : face;
}
/** How far he goes in a tick, from the first frame of his way to the last one. */
export const pace = (skill: keyof typeof ways, metres: number) => metres / (ways[skill].to - ways[skill].from + 1);
/** Nhất Thiểm: to somebody whose stance is broken, and past him. */
export const past = (from: Point, foe: Point) => distance(from, foe) + flash.beyond;
/** And to whom: the nearest of those. */
export function opening<T extends Point & { id: string; hp: number }>(from: Point, foes: Iterable<T>, open: (foe: T) => boolean) {
  let best: T | undefined,
    least: number = flash.reach;
  for (const foe of foes) {
    const d = distance(from, foe);
    if (foe.hp <= 0 || d > least || !open(foe)) continue;
    best = foe;
    least = d;
  }
  return best;
}
