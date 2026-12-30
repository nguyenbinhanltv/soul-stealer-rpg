/**
 * How everybody with the ronin's bones moves: which clips there are, how each of them takes over, and what the legs may
 * do meanwhile. FigureMotion knows none of this by itself. A new clip needs a line here and nothing else in the renderer.
 */
import type { CutForm } from '../../game/types';

const SIDES = ['L', 'R'] as const;
const both = (...names: string[]) => names.flatMap((name) => SIDES.map((side) => `${name}_${side}`));

/**
 * The 33 bones and sockets that all of them share (scripts/assets/contract.json), by the half of the body they belong to.
 * Whatever else a model has, such as fingers, hair and hems, goes with the one it hangs on.
 */
export const CORE = {
  legs: ['root', 'hips', 'socket_sheath', ...both('thigh', 'shin', 'foot', 'toes')],
  torso: [
    ...['spine', 'ribs', 'chest', 'neck', 'head'],
    ...both('collar', 'upper_arm', 'lower_arm', 'hand'),
    ...both('socket_hand', 'socket_scarf'),
    ...['socket_blade_base', 'socket_blade_tip', 'socket_hat', 'socket_back', 'socket_chest'],
  ],
} as const;

export const SLASHES = ['slash_1', 'slash_2', 'slash_3'] as const;
/** By the side to which the sword swings. */
export const PARRIES = ['parry_1', 'parry_2'] as const;
/** The third of them by its form. */
export const THIRDS = { fall: 'slash_3', thrust: 'thrust', whirl: 'whirl', rise: 'rise' } as const satisfies Record<CutForm, string>;
/** What only a fist fighter has, besides his rush. */
const FISTS = ['ward', 'ward_hold', 'ward_out', 'quake', 'chain_thrust', 'chain_push', 'chain_whirl'] as const;
/** What only a master of seals has, besides drawing her circle. */
const SEALS = ['shift', 'grand', 'unseal'] as const;
export type Clip = (typeof SLASHES)[number] | (typeof THIRDS)[CutForm] | 'run' | 'prowl' | 'title' | 'idle' | 'dash' | 'ride' | 'cast' | 'point' | 'point_home' | 'recall' | 'hurt' | 'death' | 'iai_windup' | 'iai' | 'issen' | 'myriad' | 'awaken' | 'sheathe' | 'poised' | 'draw' | 'guard' | 'bear' | 'rush' | 'inscribe' | (typeof PARRIES)[number] | (typeof FISTS)[number] | (typeof SEALS)[number];

/**
 * How he bears himself between his moves: a stance for a fight, two more paces, a turn on the spot to either side, a fall,
 * the way up again, and a blow that nearly brings him down. The ronin's come in a file of their own, after everything else.
 */
export const BEARING = ['stance', 'walk', 'sprint', 'turn_l', 'turn_r', 'fall', 'get_up', 'stagger'] as const;
/** What somebody is doing. It goes by the name of its clip. */
export type State = Clip | (typeof BEARING)[number];

export interface Way {
  /** Seconds in which it takes over from whatever was on screen. The calm ones let a swing die away. */
  fade: number;
  /** And from one of these. */
  after?: Partial<Record<State, number>>;
  /** Seconds in which anything at all takes over from it. With 0 the next pose is there at once. */
  leave?: number;
  /**
   * What sets its pace. `time`: it goes round by itself. `ground`: it goes round as he covers ground. `action`: it lasts
   * exactly as long as what it shows. `lead`: whoever asks for it says how far it is, at a pace of its own.
   */
  by: 'time' | 'ground' | 'action' | 'lead';
  /** The legs may run while the torso shows it, all along or from this share of its clip on. Until then he goes where it takes him. */
  over?: true | number;
  /** It brings its own weight, so he does not lean against a start or a stop. */
  weighs?: true;
  /** It throws the whole of him about, and no foot is held to the ground. */
  tumbles?: true;
  /** He may look aside. */
  looks?: true;
  /** What stands in for it while the model has no such clip. */
  instead?: State;
}

/** How far the hips may turn from the chest, and beyond which angle he would rather run backwards, and forward again. In radians. */
export interface Twist {
  most: number;
  back: number;
  forth: number;
}

export interface Manner {
  /** The bones that the upper layer moves, with all that hangs on them. */
  torso: readonly string[];
  twist: Twist;
  /** How far in front of him his toes end when he stands at rest, in metres. */
  toes: number;
  /** Whatever does not take over at once does so in no fewer pictures than that, however few there are in a second. */
  pictures?: number;
  states: Partial<Record<State, Way>>;
}

const cut = (fade: number): Way => ({ fade, by: 'action', over: true });

/** What the ronin of the tower can do. */
const ronin = {
  // Only here is he in no hurry.
  title: { fade: 0.45, by: 'time', leave: 0.45 },
  idle: { fade: 0.26, by: 'time', looks: true },
  run: { fade: 0.15, by: 'ground', looks: true },
  prowl: { fade: 0.2, by: 'ground' },
  slash_1: cut(0.07),
  slash_2: cut(0.07),
  slash_3: cut(0.08),
  thrust: cut(0.06),
  whirl: cut(0.06),
  rise: cut(0.07),
  dash: { fade: 0.06, by: 'action', weighs: true },
  ride: { fade: 0.14, by: 'time', weighs: true, looks: true },
  cast: { fade: 0.08, by: 'action', over: true, looks: true },
  point: { fade: 0.12, by: 'time', over: true, looks: true },
  point_home: { fade: 0.12, by: 'time', over: true },
  recall: { fade: 0.08, by: 'action', over: true, looks: true },
  hurt: { fade: 0.05, by: 'action', over: true },
  // Nobody rises from the dead: after a fall the next pose belongs to a new run.
  death: { fade: 0.1, by: 'lead', weighs: true, leave: 0 },
  iai_windup: { fade: 0.12, by: 'lead' },
  iai: { fade: 0.03, by: 'action', weighs: true },
  issen: { fade: 0.05, by: 'action', weighs: true },
  myriad: { fade: 0.12, by: 'action', weighs: true },
  awaken: { fade: 0.12, by: 'lead' },
  sheathe: { fade: 0.14, by: 'lead' },
  poised: { fade: 0.14, by: 'time', over: true },
  draw: { fade: 0.04, by: 'action', over: true },
  guard: { fade: 0.03, by: 'action', over: true },
  parry_1: { fade: 0.02, by: 'action', over: true },
  parry_2: { fade: 0.02, by: 'action', over: true },
  bear: { fade: 0.03, by: 'action', over: true },
  rush: { fade: 0.05, by: 'action', weighs: true },
  inscribe: { fade: 0.06, by: 'action' },
} satisfies Partial<Record<Clip, Way>>;

/** The eight of them. Without the clips, everything is as it was before there were any. */
const bearing: Record<(typeof BEARING)[number], Way> = {
  stance: { fade: 0.3, by: 'time', looks: true, instead: 'idle' },
  walk: { fade: 0.2, by: 'ground', looks: true, instead: 'run' },
  sprint: { fade: 0.25, by: 'ground', looks: true, instead: 'run' },
  turn_l: { fade: 0.1, by: 'action', instead: 'idle' },
  turn_r: { fade: 0.1, by: 'action', instead: 'idle' },
  fall: { fade: 0.14, by: 'action', weighs: true, tumbles: true, instead: 'hurt' },
  get_up: { fade: 0.1, by: 'action', weighs: true, tumbles: true, instead: 'idle' },
  stagger: { fade: 0.12, by: 'action', weighs: true, instead: 'hurt' },
};

/** Behind a ward he walks. For everything else his feet stay where the clip puts them. */
const fists: Record<(typeof FISTS)[number], Way> = {
  ward: { fade: 0.05, by: 'action', over: true, instead: 'guard' },
  ward_hold: { fade: 0.12, by: 'time', over: true, instead: 'guard' },
  ward_out: { fade: 0.05, by: 'action', weighs: true, instead: 'thrust' },
  quake: { fade: 0.07, by: 'action', weighs: true, instead: 'slash_3' },
  chain_thrust: { fade: 0.06, by: 'action', weighs: true, instead: 'thrust' },
  chain_push: { fade: 0.06, by: 'action', weighs: true, instead: 'thrust' },
  chain_whirl: { fade: 0.06, by: 'action', weighs: true, instead: 'whirl' },
};

/** All of them take the whole of her. */
const seals: Record<(typeof SEALS)[number], Way> = {
  shift: { fade: 0.05, by: 'action', weighs: true, instead: 'dash' },
  grand: { fade: 0.08, by: 'action', weighs: true, instead: 'cast' },
  unseal: { fade: 0.06, by: 'action', weighs: true, instead: 'cast' },
};

/** He himself, his reflection, and whoever the player is in the open world for as long as not everybody there moves as he does. */
export const tower: Manner = { torso: CORE.torso, twist: { most: 1.2, back: 2.1, forth: 1.75 }, toes: 0.18, states: { ...ronin, ...bearing, ...fists, ...seals } };

/** What everybody in the open world does alike, some of it just as in the tower. */
const { cast, dash, death, hurt, idle, issen, myriad, parry_1, parry_2, prowl, run, slash_1, slash_2, slash_3, thrust, title } = ronin;
const alike: Partial<Record<State, Way>> = {
  ...{ cast, dash, hurt, idle, parry_1, run, slash_1, slash_2, slash_3, thrust, title },
  // As fast as in the tower, a hand would jump by half a metre from a run into the guard, and so would a foot.
  guard: { fade: 0.08, by: 'action', over: true },
  death: { ...death, tumbles: true },
  // The whole of him goes round, and legs that ran on would wring his waist.
  whirl: { fade: 0.06, by: 'action', over: 0.56 },
  ...bearing,
};
/** A leap into two blows. From the first of them on he may run. */
const rush: Way = { fade: 0.05, by: 'action', weighs: true, over: 0.4 };
const inscribe: Way = { fade: 0.06, by: 'action', over: true };

/**
 * Feet that stay on the ground have to point where he goes. In the tower the legs may be half a radian off when he strikes
 * across his way, which here would pull each foot 40 centimetres from its place and make him trip along.
 */
const twist: Twist = { most: 1.4, back: 1.8, forth: 1.45 };
const calling = (toes: number, states: Partial<Record<State, Way>>): Manner => ({ torso: CORE.torso, twist, toes, pictures: 3, states: { ...alike, ...states } });

/** The three callings of the open world, by their models. */
export const manners = {
  // He also stands in for the other two while their models are on their way.
  ronin: calling(0.18, { issen, myriad, rush: { ...rush, instead: 'thrust' }, inscribe: { ...inscribe, instead: 'cast' }, ...fists, ...seals }),
  vophu: calling(0.2, { rush, prowl, parry_2, ...fists }),
  transu: calling(0.18, { inscribe, prowl, parry_2, ...seals }),
};
