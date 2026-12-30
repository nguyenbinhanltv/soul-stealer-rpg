import { PLAYER, SLASH } from '../game/config';
import type { Calling } from './callings';
import { skills as fistSkills } from './crafts/fist';
import { skills as sealSkills } from './crafts/seal';
import { skills as swordSkills } from './crafts/sword';
import { always, frames, jolt, paced, phases, type Cut, type Heard, type Live, type Marks, type Move } from './frames';
import { HZ, type Frame, type Pose } from './protocol';

export { jolt, paced, secondsOf } from './frames';
export type { Cut, Feel, Heard, Live, Marks, Move, Part } from './frames';

/**
 * When everything in a move happens, for all who have to agree on it: the region, the page that runs ahead of it, the clips
 * and the sounds. The skills of each calling have a file of their own in crafts, with how far they reach and what they take. The
 * same of the cuts is in callings.ts, and what a match makes of all this in bouts.ts.
 *
 * A frame is a tick of the region, 1/60 of a second, counted from the one that answers the press. docs/mmorpg/classes.md
 * tells how to add a move.
 */
type Dash = Live & {
  /** Nothing hurts him before this frame, some time after he has stopped. */
  immune: number;
  /** Frames after its end in which a cut becomes the last of the chain, and with the root of pursuit. */
  chain: number;
  pursued: number;
};

type Three<T> = readonly [T, T, T];
/** `feel`: how long each of them holds, and the frames of its clips in which the weapon has met whoever stands before him. */
function cuts(clock: Three<number>, trails: Three<Marks['trail']>, feel: { holds: Three<number>; meets?: Three<number>; low: Omit<Heard, 'at' | 'name'> }, rate?: number) {
  const [first, second, third] = clock.map((seconds, i): Cut => {
    const { total, lands } = paced({ seconds, lands: SLASH.hitAt });
    return {
      ...phases(lands, 0, total - lands),
      seconds,
      lands: SLASH.hitAt,
      cancelFrom: always,
      buffer: 12,
      cooldown: 0,
      chain: 30,
      clip: 'slash_' + (i + 1),
      marks: { hits: [lands], trail: trails[i], sparks: [lands], sound: [{ at: lands, name: 'slash', rate }] },
      feel: { holds: [feel.holds[i]], meets: feel.meets?.[i], swing: { at: 0, name: 'slash', rate } },
    };
  });
  // Something low lies under the last one, and it goes through the view of whoever strikes.
  const last: Cut = {
    ...third,
    marks: { ...third.marks, shake: { at: third.startup, ...jolt } },
    feel: { ...third.feel, holds: third.feel!.holds, low: { at: third.startup, name: 'stomp', ...feel.low } },
  };
  const shaped = { ...last, feel: { ...last.feel!, meets: undefined } };
  return {
    slash_1: first,
    slash_2: second,
    slash_3: last,
    // Its two other shapes, straight ahead and all around him, sent only where callings are open. All three begin alike.
    slash_3n: { ...shaped, clip: 'thrust' },
    slash_3w: { ...shaped, clip: 'whirl' },
  };
}

/** The same for everybody. */
const dash: Dash = {
  ...phases(0, frames(PLAYER.dashDuration), 0),
  cancelFrom: null,
  buffer: 6,
  cooldown: frames(PLAYER.dashCooldown),
  immune: frames(PLAYER.dashInvuln),
  chain: 6,
  pursued: 12,
  clip: 'dash',
  marks: { hits: [], trail: [0, 12], sound: [{ at: 0, name: 'dash' }] },
};

const sword = {
  ...cuts(SLASH.duration, [[7, 13], [7, 13], [8, 14]], { holds: [3, 3, 5], meets: [9, 9, 11], low: { rate: 1.5, gain: 0.3 } }),
  dash,
  ...swordSkills,
} satisfies Record<string, Move>;

const fist = {
  ...cuts([0.36, 0.36, 0.5], [[7, 19], [7, 19], [10, 24]], { holds: [2, 2, 5], meets: [8, 8, 11], low: { rate: 1.3, gain: 0.35 } }),
  dash,
  ...fistSkills,
} satisfies Record<string, Move>;

const seal = {
  // The brush has no pace of its own yet, so its clips are drawn out to that of a sword. It is lighter than a blade to hear.
  ...cuts(SLASH.duration, [[8, 17], [8, 17], [11, 20]], { holds: [2, 2, 4], low: { rate: 1.8, gain: 0.22 } }, 1.45),
  dash,
  ...sealSkills,
} satisfies Record<string, Move>;

/** Every move by the pose that is sent for it. */
export const frameData = { sword, fist, seal } satisfies Record<Calling, Record<string, Move>>;

/** The three cuts, in the order in which they follow one another. */
export const combos: Record<Calling, Three<Cut>> = {
  sword: [sword.slash_1, sword.slash_2, sword.slash_3],
  fist: [fist.slash_1, fist.slash_2, fist.slash_3],
  seal: [seal.slash_1, seal.slash_2, seal.slash_3],
};
/** What the second button does today. */
export const second: Record<Calling, Live> = { sword: sword.cast, fist: fist.rush, seal: seal.inscribe };

/** The move somebody is seen in, if his pose is one. */
export function moveOf({ calling = 'sword', anim }: Pick<Pose, 'calling' | 'anim'>): Live | undefined {
  const all: Record<string, Move | undefined> = frameData[calling],
    move = all[anim];
  return move?.planned ? undefined : (move as Live | undefined);
}

/** In a match every blow is seen coming for at least so many frames, however quick it is in the open. */
export const notice = 40;
/** Frames from the press to the first blow in a match. A move that does no harm needs no warning. */
export const warning = ({ startup, marks }: Move) => (marks.hits.length ? Math.max(notice, startup) : 0);

/** What a heavy blow does besides hurting: it throws somebody down, or shakes him so that he can hardly stand. */
export type Heavy = 'fall' | 'stagger';
/**
 * How long somebody is down, by the pose that is sent for it, alike for all callings and only where 'falls' is on. He neither
 * walks nor does anything else meanwhile, but from frame `out` on a dash gets him away. The clips are as long as this.
 */
export const downs = {
  /** He loses his balance, and lies there from `touches` on. Then he gets up by himself. */
  fall: { total: 32, touches: 18 },
  /** Nothing hurts him from the frame in which he touches the ground to the last one of this, unless he dashes out of it: then
   * the dash protects him as any other does, and that is all. */
  get_up: { total: 40, out: 24 },
  stagger: { total: 36, out: 36 },
} as const;
/** Heard as he touches the ground. */
export const thud: Heard = { at: downs.fall.touches, name: 'stomp', rate: 0.72, gain: 0.5 };
export const isDown = (anim: string): anim is keyof typeof downs => anim === 'fall' || anim === 'get_up' || anim === 'stagger';
/** Whoever has been hit for all of his posture staggers. It mends by so many points a frame, so many frames after the last blow. */
export const posture = { rests: 75, mends: 0.5 } as const;
/** Frames after either of them, once he stands, in which nothing throws him down or shakes him. A blow still hurts. */
export const steadied = { open: 3 * HZ, match: 6 * HZ } as const;

/** What the blows do that take a whole second to come, by the pose in which they are seen coming. Only lords have them. */
export const heavies: Readonly<Partial<Record<string, Heavy>>> = {
  gate: 'stagger',
  field_sweep: 'stagger',
  field_quake: 'fall',
};
/** What the usual blows do on top of that, of whoever leads the enemy in a dungeon or a hunt. The same fist and the same blade
 * only hurt when they are anybody else's, and a bolt always only hurts. */
export const lordly: Readonly<Partial<Record<string, Heavy>>> = {
  slam_windup: 'fall',
  cleave_windup: 'stagger',
};
/** The tick from which on a dash gets him away, for the region and for the page that runs ahead of it. 0: nothing holds him. */
export function outOf(pose: Pick<Pose, 'anim' | 'until' | 'calling'>) {
  const { anim, until } = pose;
  if (anim === 'fall') return until + downs.get_up.out;
  if (anim === 'get_up' || anim === 'stagger') return until - downs[anim].total + downs[anim].out;
  const move = moveOf(pose);
  // A dash has a clock of its own, and what only takes a hand holds nobody.
  if (!move?.button || move.aloft || move.cancelFrom === always) return 0;
  return until - move.total + (move.cancelFrom ?? move.total);
}
/** Ticks until he can dash, as the button shows it. The region sends only the rest of the dash itself. */
export const dashIn = ({ dash, tick }: Pick<Frame, 'dash' | 'tick'>, self: Pick<Pose, 'anim' | 'until' | 'calling'>) =>
  Math.max(dash, outOf(self) - tick);
