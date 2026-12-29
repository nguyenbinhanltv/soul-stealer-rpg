import type { SoundName } from '../audio/sounds';
import { ISSEN, MYRIAD, PLAYER, SLASH, WHEEL } from '../game/config';
import type { Calling } from './callings';
import { HZ, type Frame, type Pose } from './protocol';

/**
 * When everything in a move happens, for all who have to agree on it: the region, the page that runs ahead of it, the clips
 * and the sounds. How far a move reaches and what it takes stay in callings.ts and bouts.ts, and so does the dash of a match.
 *
 * A frame is a tick of the region, 1/60 of a second, counted from the one that answers the press. docs/mmorpg/classes.md
 * tells how to add a move.
 */
export type Heard = { at: number; name: SoundName; rate?: number };
/**
 * Of these the game reads `hits`, and what a sound is and how fast it is played. The rest is a record: the view and the light
 * follow the events of the region with numbers of their own (worldEffects.ts, worldFists.ts, worldSeals.ts, worldView.ts), and
 * moves.test.ts compares the two wherever an effect has frames of its own. A new number here has to be written there as well.
 */
export type Marks = {
  /** A blow lands, a blade leaves the hand, a circle opens. A move without any of these does nobody harm. */
  hits: readonly number[];
  /** The first and the last frame in which a line is drawn behind the weapon or behind himself. */
  trail?: readonly [from: number, to: number];
  sparks?: readonly number[];
  sound?: readonly Heard[];
  /** The view is pushed so many metres his way, or only trembles. It moves between ticks, so its length is in seconds. */
  shake?: { at: number; seconds: number; push?: number };
};
/** A stretch of a clip, in its frames, and over how many of the move he goes through it. Then he stays as he is. */
export type Part = { from: number; to: number; takes: number };
export type Move = {
  /** Where it goes once every calling has four. Cuts and dashes have buttons of their own. */
  button?: 'q' | 'e' | 'r' | 'f';
  /** The frame of the first blow, or of the first effect of a move that does no harm. */
  startup: number;
  /** From there to the last one, 0 when there is only one. */
  active: number;
  /** What is left until he can do something else. */
  recovery: number;
  total: number;
  /** A dash ends it from this frame on. Null: never. */
  cancelFrom: number | null;
  /** A press that comes too early waits for its turn, but no longer than this. */
  buffer: number;
  /** From one press to the next, 0 when only `needs` counts. */
  cooldown: number;
  /** What it takes besides the clock. */
  needs?: 'heat' | 'intent' | 'opening' | 'ward' | 'blows' | 'hit' | 'circle';
  clip: string;
  /** What he shows of it, if that is not all of it from the first frame to the last over the whole move. */
  part?: Part;
  /** And what he shows when he lets go of a move that he holds. */
  close?: Part;
  /** The legs have no part in it. */
  aloft?: true;
  marks: Marks;
  /** Frames until what it left on the ground strikes again. A circle goes on like that for as long as it lies. */
  echo?: number;
  /** What is heard after the move, up to the echo. Counted from the press like the marks, so past its end. */
  after?: readonly Heard[];
  /** The least and the most frames he can keep it up once it is there. */
  holds?: readonly [least: number, most: number];
  /** After how many of them it ends by itself, if that can be before the most. */
  lasts?: number;
  /** Nothing takes its effect from him from this frame on, `startup` if it is not given. Broken off before, it has none, and half
   * its cooldown comes back. */
  sure?: number;
  /** Which of its blows throw somebody down: all of them, the last one, or the one he lets go of it with. */
  fells?: 'all' | 'last' | 'close';
  /**
   * Settled on paper and not in the game yet. `combos`, `second` and `moveOf` never hand one out. Its frames are those of
   * docs/plan-tong.md, 5.2 to 5.6. Its buffer, and the rate of a sound the plan only calls low or light, are proposals.
   */
  planned?: true;
};
/** A move that can be used today. */
export type Live = Move & { planned?: never };
/** Tempo stretches a cut before it is rounded to frames, so its own measure is seconds. Its frames are those at a tempo of 100. */
export type Cut = Live & {
  seconds: number;
  /** The share of it at which it lands. */
  lands: number;
  /** Frames after its end in which the next cut goes on from it. */
  chain: number;
};
type Dash = Live & {
  /** Nothing hurts him before this frame, some time after he has stopped. */
  immune: number;
  /** Frames after its end in which a cut becomes the last of the chain, and with the root of pursuit. */
  chain: number;
  pursued: number;
};

const frames = (seconds: number) => Math.round(seconds * HZ);
export const secondsOf = (frames: number) => frames / HZ;
const phases = (startup: number, active: number, recovery: number) => ({ startup, active, recovery, total: startup + active + recovery });

/** How long a cut takes at this tempo, and when it lands. */
export function paced({ seconds, lands }: Pick<Cut, 'seconds' | 'lands'>, tempo = 100) {
  const total = frames((seconds * 100) / tempo);
  return { total, lands: Math.round(total * lands) };
}

/** Today a dash ends whatever he is doing at once. The first move with a later frame here also needs a rule that asks for it. */
const always = 0;
/** How long the second button waits for its turn. For the moves that are only planned it is a proposal. */
const patient = 30;

/** How the last blow of the chain pushes the view, for now only in the preview of the first area. */
export const jolt = { seconds: 0.14, push: 0.085 };

type Three<T> = readonly [T, T, T];
function cuts(clock: Three<number>, trails: Three<Marks['trail']>, rate?: number) {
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
    };
  });
  const last: Cut = { ...third, marks: { ...third.marks, shake: { at: third.startup, ...jolt } } };
  return {
    slash_1: first,
    slash_2: second,
    slash_3: last,
    // Its two other shapes, straight ahead and all around him, sent only where callings are open. All three begin alike.
    slash_3n: { ...last, clip: 'thrust' },
    slash_3w: { ...last, clip: 'whirl' },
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
  ...cuts(SLASH.duration, [[7, 13], [7, 13], [8, 14]]),
  dash,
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
  },
  /** Xuyên Vân: through everybody on 4.6 metres, from the first of its hits to the last. Sound still to be made: a small
   * breath drawn in from 0. */
  thrust: {
    button: 'q',
    ...phases(10, 5, 16),
    cancelFrom: 18,
    buffer: patient,
    cooldown: 330,
    clip: 'thrust',
    sure: 8,
    marks: {
      hits: [10, 15],
      trail: [8, 15],
      sparks: [10, 15],
      sound: [{ at: 8, name: 'pierce', rate: 0.72 }, { at: 10, name: 'cut' }],
      shake: { ...jolt, at: 8, push: 0.1 },
    },
    planned: true,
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
    marks: { hits: [0], trail: [0, 23], sound: [{ at: 0, name: 'wheel' }] },
    planned: true,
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
    },
    planned: true,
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
    sure: 4,
    marks: {
      hits: [frames(ISSEN.lands)],
      trail: [frames(ISSEN.draw), frames(ISSEN.draw + ISSEN.pass)],
      sparks: [frames(ISSEN.lands)],
      sound: [{ at: 0, name: 'heavySlash', rate: 1.6 }, { at: frames(ISSEN.lands), name: 'catch', rate: 1.7 }],
    },
    planned: true,
  },
} satisfies Record<string, Move>;

const fist = {
  ...cuts([0.36, 0.36, 0.5], [[7, 19], [7, 19], [10, 24]]),
  dash,
  /** Song Kình. He is on his way until the first of its two blows lands. */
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
    },
  },
  /** Hộ Thể. He may walk behind it, let go at any time with a second press, and lets go by himself after three blows. Each of
   * them adds 42 frames to the 120 it lasts alone. In a match it always lasts 90. When he falls or staggers it is gone, with all
   * it has taken. Sound still to be made: a breath at 0. */
  ward: {
    button: 'e',
    ...phases(8, 0, 16),
    cancelFrom: 12,
    buffer: patient,
    cooldown: 600,
    holds: [0, 240],
    lasts: 120,
    clip: 'ward',
    marks: { hits: [], trail: [0, 4], sparks: [8], sound: [{ at: 8, name: 'stomp', rate: 1.35 }] },
    planned: true,
  },
  /** Letting go of it, which is the blow. The plan gives its first frame only, the others are those of `ward` for now. The push
   * is for one blow taken, up to 0.2 for three. */
  ward_out: {
    button: 'e',
    ...phases(8, 0, 16),
    cancelFrom: 12,
    buffer: patient,
    cooldown: 0,
    needs: 'ward',
    clip: 'ward_out',
    marks: { hits: [8], sparks: [8], sound: [{ at: 8, name: 'stomp', rate: 0.85 }], shake: { ...jolt, at: 8, push: 0.1 } },
    planned: true,
  },
  /** Địa Chấn. The ground answers once more when he is long gone, or lies there himself, after four beats of a far drum that
   * come closer and closer. Sound still to be made: a low pull inwards from 0 to 8. */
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
      ...[56, 82, 100, 109].map((at): Heard => ({ at, name: 'taiko', rate: 0.8 })),
      { at: 114, name: 'boom', rate: 0.75 },
    ],
    clip: 'quake',
    marks: { hits: [24], trail: [21, 24], sparks: [24], sound: [{ at: 24, name: 'boom' }], shake: { at: 24, seconds: secondsOf(8) } },
    planned: true,
  },
  /** Liên Hoàn. What he has just hit with decides on the last beat, so there are two more clips like this one. */
  chain: {
    button: 'f',
    ...phases(10, 16, 14),
    cancelFrom: 30,
    buffer: patient,
    cooldown: 0,
    needs: 'hit',
    clip: 'chain_thrust',
    marks: { hits: [10, 18, 26], sparks: [10, 18, 26], sound: [10, 18, 26].map((at): Heard => ({ at, name: 'fist' })) },
    planned: true,
  },
} satisfies Record<string, Move>;

const seal = {
  // The brush has no pace of its own yet, so its clips are drawn out to that of a sword. It is lighter than a blade to hear.
  ...cuts(SLASH.duration, [[8, 17], [8, 17], [11, 20]], 1.45),
  dash,
  /** Bày Trận. */
  inscribe: {
    button: 'e',
    ...phases(24, 0, 6),
    cancelFrom: always,
    buffer: patient,
    cooldown: 480,
    echo: HZ,
    clip: 'inscribe',
    marks: {
      hits: [24],
      trail: [0, 16],
      sparks: [24],
      // And slower where it draws a whole circle.
      sound: [{ at: 0, name: 'slash', rate: 0.72 }, { at: 24, name: 'cleave' }],
    },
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
    marks: {
      hits: [],
      trail: [8, 16],
      sparks: [16],
      sound: [{ at: 0, name: 'slash', rate: 1.45 }, { at: 8, name: 'dash' }, { at: 16, name: 'volley' }],
    },
    planned: true,
  },
  /** Đại Trận: a second ring around the first, which the beats of the first one charge. The drum goes on until 24, faster and
   * faster, and on 32 the view steps back by 8 percent. */
  grand: {
    button: 'r',
    ...phases(32, 6, 22),
    cancelFrom: 46,
    buffer: patient,
    cooldown: 0,
    needs: 'circle',
    clip: 'grand',
    marks: {
      hits: [32],
      trail: [0, 24],
      sparks: [32],
      sound: [{ at: 0, name: 'slash', rate: 0.72 }, { at: 12, name: 'taiko', rate: 1.6 }, { at: 32, name: 'gong' }],
    },
    planned: true,
  },
  /** Khai Trận: whatever beats are left, all at once, each system with its own sound as in `inscribe`. Sound still to be
   * made: a pull inwards from 6 to 10. */
  unseal: {
    button: 'f',
    ...phases(14, 4, 16),
    cancelFrom: 22,
    buffer: patient,
    cooldown: 0,
    needs: 'circle',
    clip: 'unseal',
    marks: { hits: [14], sparks: [14, 18], sound: [{ at: 14, name: 'cleave', rate: 0.8 }] },
    planned: true,
  },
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
/** The tick from which on a dash gets him away, for the region and for the page that runs ahead of it. 0: he is not down. */
export function outOf({ anim, until }: Pick<Pose, 'anim' | 'until'>) {
  if (!isDown(anim)) return 0;
  return anim === 'fall' ? until + downs.get_up.out : until - downs[anim].total + downs[anim].out;
}
/** Ticks until he can dash, as the button shows it. The region sends only the rest of the dash itself. */
export const dashIn = ({ dash, tick }: Pick<Frame, 'dash' | 'tick'>, self: Pick<Pose, 'anim' | 'until'>) =>
  Math.max(dash, outOf(self) - tick);
