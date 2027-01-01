/** The skills of a fist fighter, as far as the region and his page have to agree on them. What the region does with all this is in
 * fistRules.ts, how it looks in render/worldFists.ts. */
import type { Slot } from '../../slots';
import type { Family } from '../build';
import { always, jolt, patient, phases, secondsOf, type Heard, type Move } from '../frames';
import { distance, toward, type Point } from '../shore';
import type { Needs, Reason } from './craft';

/** Liên Hoàn: two low blows and the one that ends it, which differs from one of the three to the next. */
const link = <C extends string>(clip: C, ends: Omit<Heard, 'at'>) => ({
  button: 'f' as const,
  ...phases(10, 16, 14),
  cancelFrom: 30,
  buffer: patient,
  cooldown: 0,
  needs: 'hit' as const,
  clip,
  rooted: true as const,
  marks: {
    hits: [10, 18, 26],
    trail: [10, 38] as const,
    sparks: [10, 18, 26],
    sound: [{ at: 10, name: 'dash', rate: 1.5, gain: 0.7 }, { at: 18, name: 'dash', rate: 1.3, gain: 0.7 }, { at: 26, ...ends }] satisfies Heard[],
    shake: { ...jolt, at: 26, push: 0.14 },
  },
  feel: { holds: [3, 3, 7], swing: { at: 0, name: 'slash' as const, rate: 1.1 } },
});

export const skills = {
  /** Song Kình. He is on his way until the first of its two blows lands. The push is there with the other skills only. */
  rush: {
    button: 'q',
    ...phases(12, 10, 8),
    cancelFrom: always,
    buffer: patient,
    cooldown: 210,
    clip: 'rush',
    marks: {
      hits: [12, 22],
      trail: [0, 21],
      sparks: [0, 12, 22],
      sound: [{ at: 0, name: 'dash' }, { at: 12, name: 'fist' }, { at: 22, name: 'stomp' }],
      shake: { at: 22, seconds: secondsOf(8), push: 0.14 },
    },
    feel: { holds: [4, 4] },
  },
  /** Thốn Lôi: one short blow whose force goes straight through everybody on the way. It clings to the first of them,
   * and a moment later it thunders where that one is by then, or at its end if it has met nobody. Both blows have the systems of Song Kình, and open Liên Hoàn as that does. */
  thunder: {
    button: 'q',
    ...phases(12, 0, 12),
    cancelFrom: always,
    buffer: patient,
    cooldown: 210,
    echo: 30,
    clip: 'thrust',
    part: { from: 0, to: 20, takes: 24 },
    rooted: true,
    stays: true,
    after: [{ at: 42, name: 'bolt', rate: 0.8, gain: 1.4 }],
    marks: {
      hits: [12],
      trail: [6, 14],
      sparks: [12],
      sound: [{ at: 0, name: 'recall', rate: 2.4, gain: 0.35 }, { at: 12, name: 'stomp', rate: 1.15 }],
      shake: { ...jolt, at: 12, push: 0.12 },
    },
    feel: { holds: [5] },
  },
  /** Hộ Thể. He may walk behind it, let go at any time with a second press, and lets go by himself after three blows. Each of
   * them adds to the time it lasts alone. When he falls or staggers it is gone, with all it has taken. */
  ward: {
    button: 'e',
    ...phases(8, 0, 16),
    cancelFrom: 12,
    buffer: patient,
    cooldown: 600,
    holds: [0, 240],
    lasts: 120,
    clip: 'ward',
    // A breath drawn in, and a dry stamp.
    marks: { hits: [], trail: [0, 4], sparks: [8], sound: [{ at: 0, name: 'recall', rate: 2.2, gain: 0.45 }, { at: 8, name: 'stomp', rate: 1.35 }] },
  },
  /** And how he stands behind it from then on. Nobody asks for it, and it keeps nothing of him busy but his arms. */
  ward_hold: {
    ...phases(0, 240, 0),
    cancelFrom: null,
    buffer: 0,
    cooldown: 0,
    holds: [0, 240],
    clip: 'ward_hold',
    loops: true,
    marks: { hits: [] },
  },
  /** One blow that it stops goes through both arms. Nobody asks for this either. */
  ward_hit: {
    ...phases(0, 0, 14),
    cancelFrom: always,
    buffer: 0,
    cooldown: 0,
    holds: [0, 14],
    clip: 'ward',
    part: { from: 8, to: 24, takes: 14 },
    marks: { hits: [] },
  },
  /** Letting go of it, which is the blow. The push is for one blow taken, see `out`. */
  ward_out: {
    button: 'e',
    ...phases(8, 0, 16),
    cancelFrom: 12,
    buffer: patient,
    cooldown: 0,
    needs: 'ward',
    clip: 'ward_out',
    rooted: true,
    marks: { hits: [8], trail: [8, 24], sparks: [8], sound: [{ at: 8, name: 'stomp', rate: 0.85 }], shake: { ...jolt, at: 8, push: 0.1 } },
    feel: { holds: [5], swing: { at: 0, name: 'slash', rate: 0.7 } },
  },
  /** Địa Chấn. The ground answers once more when he is long gone, or lies there himself, after four beats of a far drum that
   * come closer and closer. */
  quake: {
    button: 'r',
    ...phases(24, 4, 26),
    cancelFrom: 40,
    buffer: patient,
    cooldown: 0,
    needs: 'blows',
    fells: 'all',
    echo: 90,
    after: [
      ...[56, 82, 100, 109].map((at, i): Heard => ({ at, name: 'taiko', rate: 0.8, gain: 0.45 + 0.15 * i })),
      { at: 114, name: 'boom', rate: 0.75 },
    ],
    clip: 'quake',
    rooted: true,
    // Low, as if the ground drew it in, and then nothing at all until it is struck.
    marks: {
      hits: [24],
      trail: [21, 24],
      sparks: [24],
      sound: [{ at: 0, name: 'recall', rate: 0.75, gain: 0.8 }, { at: 24, name: 'boom' }],
      shake: { at: 24, seconds: secondsOf(8) },
    },
    feel: { holds: [7] },
  },
  /** Liên Hoàn. What he has just hit with decides which of the three it is: Xuyên Tâm after Song Kình, Đẩy Sơn after Hộ Thể and
   * Toàn Phong after Địa Chấn. */
  chain_thrust: link('chain_thrust', { name: 'pierce', rate: 0.7 }),
  chain_push: link('chain_push', { name: 'stomp', rate: 1.1 }),
  chain_whirl: link('chain_whirl', { name: 'whirl', rate: 0.8, gain: 1.8 }),
} satisfies Record<string, Move>;

/** Hộ Thể: how fast he walks behind it, how much longer each blow makes it, and how many it takes. It stops whatever comes
 * from in front of him, half a circle wide. In a match it stands for `match` ticks, whatever it has taken. */
export const ward = { walks: 0.6, more: 42, most: 3, match: 90 } as const;
/** Until which frame it lasts after so many blows. */
export const lastsFor = (notches: number, match = false) =>
  skills.ward.startup + (match ? ward.match : Math.min(skills.ward.holds[1], skills.ward.lasts + ward.more * notches));
/** Letting go of it after no blow, one, two or three: metres, how wide it opens to either side in radians, first cuts, and metres of
 * push for the view. */
export const out = {
  reach: [2.4, 2.7, 3, 3.3],
  half: [0.5, 0.65, 0.85, 1.05],
  power: [0.7, 1.5, 2.2, 2.9],
  push: [0.07, 0.1, 0.15, 0.2],
} as const;
/** How many he had taken, by how far the blow goes. */
export const notchesOf = (metres: number) => Math.max(0, Math.min(ward.most, Math.round((metres - out.reach[0]) / (out.reach[1] - out.reach[0]))));

/** Thốn Lôi: how far its blow goes, how far to either side, and how far the thunder reaches around the place it has marked. In a match he
 * turns to nobody any more for the last ticks before he strikes, too few to walk out of it, and the thunder lies still for so many that one
 * can. */
export const thunder = { reach: 4, half: 0.65, radius: 1.35, match: { turns: 8, lies: 24 } } as const;
/** Địa Chấn: what the first burst and the one after it reach, and how hard they are in first cuts. */
export const quake = { reach: 2.7, power: 1.6, again: 3.7, after: 1.4 } as const;
/** It needs 100 blows' worth, which stay with him until he uses them. */
export const full = 100;
export const gains = { cut: 3, last: 5, skill: 5 } as const;
/** Of one swing that meets several: what each one after the first is worth. */
export const more = 0.35;

/** Liên Hoàn: for how many ticks after a hit it can be used, its two low blows, and the three ways it ends. */
export const chain = {
  window: 240,
  /** From this frame on, right after the second low blow, a guard gets him out of it in the open, and the last blow is lost. A
   * dash has to wait for `cancelFrom` there too. In a match he is bound as long as it takes. */
  guards: 19,
  blow: { reach: 2.6, half: 0.9, power: 0.4 },
  /** Through everybody on a line, so many metres to either side of it. */
  thrust: { reach: 4, half: 0.6, power: 1.25 },
  /** Whoever is light enough is driven back so many metres, over so many ticks. */
  push: { reach: 3.3, half: 1.15, power: 1.2, metres: 1.8, over: 8 },
  whirl: { reach: 2.7, power: 1.2 },
} as const;
/** The three skills that open it, and which ending each of them leads to. */
const endings = { rush: 'chain_thrust', ward_out: 'chain_push', quake: 'chain_whirl' } as const;
export type Opener = keyof typeof endings;
export type Chain = (typeof endings)[Opener];
export const isChain = (id: string): id is Chain => id.startsWith('chain_');
/** He is in one of them, and far enough to guard. */
export const guardsOut = ({ anim, until }: { anim: string; until: number }, tick: number) =>
  isChain(anim) && tick >= until - skills[anim].total + chain.guards;
/** How far each of them is drawn, and how far off he looks for somebody to face. */
export const spans: Record<Chain, number> = { chain_thrust: chain.thrust.reach, chain_push: chain.push.reach, chain_whirl: chain.whirl.reach };

/** How far each has come, as `act` tells it. `begins` is on the first frame. */
export const stages = {
  /** It strikes, it thunders, and whoever has struck it is dead before that. */
  thunder: { begins: 0, strikes: 1, answers: 2, gone: 3 },
  /** It stands, has taken one, two or three blows, and is gone without a blow of its own. While it stands the region says so every
   * half a second, for those who come near only then: `still`, and one more for each blow it has taken. */
  ward: { begins: 0, stands: 1, first: 2, second: 3, third: 4, gone: 5, still: 6 },
  ward_out: { begins: 0, opens: 1 },
  /** The ground breaks, beats four times and answers. `gone`: whoever struck it has died. */
  quake: { begins: 0, strikes: 1, first: 2, second: 3, third: 4, fourth: 5, answers: 6, gone: 7 },
  ...(Object.fromEntries(['chain_thrust', 'chain_push', 'chain_whirl'].map((id) => [id, { begins: 0, left: 1, right: 2, ends: 3 }])) as Record<
    Chain,
    { begins: 0; left: 1; right: 2; ends: 3 }
  >),
} as const;
/** Ticks from one word of the region on a ward to the next. */
export const beat = 30;

const sounds: Record<keyof typeof stages, readonly (Heard | undefined)[]> = {
  ward: [
    ...skills.ward.marks.sound,
    // Higher with every notch, and a breath let out.
    ...[0.62, 0.78, 0.98].map((rate): Heard => ({ at: 0, name: 'catch', rate, gain: 2.6 })),
    { at: 0, name: 'dash', rate: 0.7, gain: 0.5 },
  ],
  thunder: [...skills.thunder.marks.sound, ...skills.thunder.after],
  ward_out: [undefined, ...skills.ward_out.marks.sound],
  quake: [...skills.quake.marks.sound, ...skills.quake.after],
  chain_thrust: [undefined, ...skills.chain_thrust.marks.sound],
  chain_push: [undefined, ...skills.chain_push.marks.sound],
  chain_whirl: [undefined, ...skills.chain_whirl.marks.sound],
};
/** What is heard when a skill gets to one of its stages, which an event of the kind `act` tells. */
export const heard = (skill: string, stage = 0) => (skill in sounds ? sounds[skill as keyof typeof sounds][stage] : undefined);

const beats = [[1, 10], [2, 18], [3, 26]] as const;
const sure: Partial<Record<string, readonly (readonly [stage: number, frame: number])[]>> = {
  thunder: [[stages.thunder.begins, 0], [stages.thunder.strikes, skills.thunder.startup]],
  ward: [[stages.ward.begins, 0], [stages.ward.stands, skills.ward.startup]],
  ward_out: [[stages.ward_out.begins, 0], [stages.ward_out.opens, skills.ward_out.startup]],
  quake: [[stages.quake.begins, 0], [stages.quake.strikes, skills.quake.startup]],
  chain_thrust: [[0, 0], ...beats],
  chain_push: [[0, 0], ...beats],
  chain_whirl: [[0, 0], ...beats],
};
/** The stages of a skill that his own page shows without waiting for the region, and in which frame. */
export const led = (skill: string) => sure[skill];
/** How the view of whoever does it answers to a stage. `metres`: how far a ward goes that he lets go of. */
export function felt(skill: string, stage: number, metres = 0) {
  if (skill === 'ward_out' && stage === stages.ward_out.opens) return { ...skills.ward_out.marks.shake, push: out.push[notchesOf(metres)] };
  if (skill === 'thunder') return stage === stages.thunder.strikes ? skills.thunder.marks.shake : stage === stages.thunder.answers ? { at: 0, seconds: secondsOf(8) } : undefined;
  if (skill === 'quake') return stage === stages.quake.strikes || stage === stages.quake.answers ? skills.quake.marks.shake : undefined;
  return isChain(skill) && stage === 3 ? skills[skill].marks.shake : undefined;
}

/** What somebody has of his own as a fist fighter, for as long as he fights as one. */
export const fresh = () => ({
  /** Blows that have landed since the ground was last struck, in hundredths of what it takes. */
  blows: 0,
  /** The last tick in which one of them did. */
  dealt: 0,
  /** Since when it stands, how many blows it has taken, and whether he lets go as soon as he can. */
  ward: undefined as { began: number; notches: number; over: boolean } | undefined,
  /** `asked`: he has let go of it himself, and it has not gone off because it was full. */
  out: undefined as { began: number; notches: number; asked: boolean } | undefined,
  /** Thốn Lôi, whom he aims at until it strikes, where it will thunder once that is known, and what both of its blows are worth. */
  bolts: [] as { began: number; aims?: string; at?: Point; foe?: string; powers: readonly number[]; reply: string }[],
  /** Everywhere he has struck the ground and it has not answered yet. */
  quakes: [] as { began: number; at: Point }[],
  chain: undefined as { skill: Chain; began: number; family: Family } | undefined,
  /** What he has hit with last, for Liên Hoàn, and until when that counts. */
  link: undefined as { by: Opener; until: number; family: Family } | undefined,
  /** Those he drives back, from where, and the last tick in which he does. */
  driven: undefined as { ids: string[]; from: Point; until: number } | undefined,
});
/** What his own page is told of it: for how many ticks the ward has stood, how many blows it has taken and until which frame it
 * lasts, if that is not what they make it, and what he has hit with last, for how many ticks more that counts and of which system
 * it was. */
export type Seen = { blows: number; ward?: readonly [since: number, notches: number, whole?: number]; link?: readonly [by: Opener, left: number, family: Family] };

export const standsFor = ([, notches, whole = lastsFor(notches)]: NonNullable<Seen['ward']>) => whole;

/** Whether both arms are up in this pose. He may let go at any moment of it. */
export const behind = (anim: string) => anim === 'ward' || anim === 'ward_hit';
/** The system that a skill is seen in and strikes with: the left hand leads behind a ward, and the right fist strikes the ground. */
export const familyOf = (skill: string, pair: readonly Family[]) => pair[skill === 'quake' ? 1 : 0];

type Has = Partial<Pick<ReturnType<typeof fresh>, 'ward' | 'link'>> | Pick<Partial<Seen>, 'ward' | 'link'>;
/** E lets go of a ward that stands, and F is what he has hit with last. */
export function turn(slot: Slot, { ward: raised, link }: Has): string | undefined {
  if (slot === 'e') return raised ? 'ward_out' : 'ward';
  if (slot === 'f' && link) return endings['by' in link ? link.by : link[0]];
}
export function lacks(id: string, { craft }: Needs): Reason | undefined {
  if (id === 'ward_out') return craft?.ward ? undefined : 'ward';
  // Both arms are busy.
  if (craft?.ward) return 'held';
  if (id === 'quake') return (craft?.blows ?? 0) < full ? 'blows' : undefined;
  return isChain(id) && !craft?.link ? 'hit' : undefined;
}
/** How fast he walks, whatever else he does. */
export const gait = ({ ward: raised }: Has) => (raised ? ward.walks : 1);
/** What there is to see of him while he has nothing else to do, and until when. */
export const handOf = ({ ward: raised }: Partial<Seen>, tick: number) =>
  raised && { anim: 'ward_hold', until: tick - raised[0] + 1 + standsFor(raised) };

/** Half of what he sees ahead of him counts as the way he steers. */
const cone = 0.7;
/** Which way a blow goes: to the nearest enemy within so many metres, but not to one that he steers away from. */
export function faced(from: Point, face: number, steers: boolean, foes: Iterable<Point>, reach: number) {
  let best: Point | undefined,
    least = reach;
  for (const foe of foes) {
    const d = distance(from, foe);
    if (d >= least || d < 0.05 || (steers && Math.cos(toward(from, foe) - face) < Math.cos(cone))) continue;
    best = foe;
    least = d;
  }
  return best ? toward(from, best) : face;
}
/** How far off he looks for somebody to face when he uses it. Whoever strikes the ground looks at nobody. */
export const looks = (id: string) => (id === 'thunder' ? thunder.reach + 0.35 : id === 'ward' ? 6 : id === 'ward_out' ? out.reach[ward.most] : isChain(id) ? spans[id] : 0);
