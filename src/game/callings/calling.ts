/**
 * What the rules of the Tower have to know of whoever fights there. All that differs from one calling to another stands in its
 * description, and they ask that and never which calling it is. Each has a file of its own beside this one, and none of those knows
 * of another. A new one also needs its name in `CallingId` and in `CALLING_ORDER`.
 *
 * The same for everybody: how far he sees and dashes, what heals him, rank, floors, foes and lords. Nothing in a description may
 * draw a random number before he does something of his own. So the same seed begins alike for all callings.
 */
import type { Slot } from '../../slots';
import type { AttackId, BlessingId, CallingId, CutForm, PlayerInput, ProjectileState } from '../types';
import type { Enemy, World } from '../world';

/** Metres it reaches and how wide it opens to both sides, in radians, or half the width of a straight strip. */
export interface Arc {
  readonly range: number;
  readonly halfAngle: number;
  readonly halfWidth: number;
}

/** One of the three blows, or what becomes of one. */
export interface Blow extends Arc {
  /** Seconds at an attack speed of 1, and the share of them after which it lands. */
  readonly lasts: number;
  readonly lands: number;
  /** He begins it by himself as soon as the edge of somebody is this close, in metres. */
  readonly reach: number;
  /** Times the damage of a first blow. */
  readonly damage: number;
  readonly push: number;
  readonly stagger: number;
  /** What it takes from the posture of a lord, which breaks at 100. */
  readonly poise: number;
  /** It finds an opening in everybody. */
  readonly sure: boolean;
  /** It throws the light ones into the air. */
  readonly lifts: boolean;
  /** Metres per second along the blow with which he goes with it until it lands. 0: his own steps carry him. */
  readonly stride: number;
  /** Fire that comes this close to it flies back. */
  readonly turns: Pick<Arc, 'range' | 'halfAngle'>;
  /** Only the first one in its way feels it, and everybody else so many metres round that one. Left out, it goes through all of them. */
  readonly bursts?: number;
}

/** What he does with those in his way while a skill carries him: cut them if he has the gift of the wind, as with a dash, pass
 * between them, or slide round the heavy ones as at a walk. */
export type Passage = 'cuts' | 'through' | 'round';

/**
 * One of the four keys. All of it is optional, and `player.ts` and `sim.ts` ask for it at these moments of every tick, in this order.
 * Each moment asks the four in an order of its own, which stands with it. Whoever comes later finds what the earlier ones have done.
 */
export interface Skill {
  /** R, then he may dash, then F, Q, E. Asked on every tick, whether a key is down or not. The skill itself has to look which key of
   * the tape is its own, whether that was pressed a moment ago (`volleyBuffer` and the like), and whether he is free to begin. */
  readonly heed?: (w: World, input: PlayerInput) => void;
  /** Only F is asked. He is about to dash along this unit vector. True if that has become the skill. `aimed`: he steers. */
  readonly dash?: (w: World, dirX: number, dirZ: number, aimed: boolean) => boolean;
  /** F, Q, E, R. Its blow may be due. */
  readonly strike?: (w: World) => void;
  /** F, Q, E, R. Null unless it is this that carries him on this tick, and not his feet. After one that does, no other is asked, and
   * none is while he dashes or rides a blade. */
  readonly carry?: (w: World) => Passage | null;
  /** Q, E, R, F. He stands where this tick has brought him. */
  readonly arrive?: (w: World) => void;
  /** E, R, Q, F. Everybody else has moved, and what it has set in motion goes on. */
  readonly goOn?: (w: World) => void;
}

/** What he holds up against blows instead of answering them with his weapon. */
export interface Shield {
  /** It is up, for the fire of the sky as well, and has just taken a bolt of that. */
  readonly isUp: (w: World) => boolean;
  readonly takes: (w: World) => void;
  /** The blow of this one is about to land, or something else comes along this unit vector. True if it goes no further. */
  readonly stopsFoe: (w: World, enemy: Enemy) => boolean;
  readonly stops: (w: World, dirX: number, dirZ: number) => boolean;
}

export interface Calling {
  readonly id: CallingId;
  /** At the start of a run, before his arms. */
  readonly health: number;
  /** Metres per second at a run. */
  readonly speed: number;
  /** What a first blow takes at the start of a run, how likely it finds an opening, and how much more it takes then. */
  readonly strength: number;
  readonly crit: { readonly chance: number; readonly harm: number };
  readonly blows: readonly [Blow, Blow, Blow];
  /** What his step makes of the third one. Left out, it is always the same. */
  readonly forms?: Readonly<Record<CutForm, Blow>>;
  /** The first blow after he has put his weapon away. Left out, he never does. */
  readonly drawn?: Blow;
  /** A third blow has landed. */
  readonly ends?: (w: World, facing: number) => void;
  /** So many have felt one of the three; and the first of them was there, if it is one that only the first one feels. */
  readonly meets?: (w: World, count: number, first?: Readonly<{ x: number; z: number }>) => void;
  /** All else on this tick is over, and what has happened begins at this index of `w.events`. */
  readonly hears?: (w: World, from: number) => void;
  /** His weapon goes far, and he does not step up to whoever he strikes. */
  readonly far?: true;
  readonly keys: Readonly<Record<Slot, Skill>>;
  /** Blades fly for him. Only then are there formations, a wheel, a blade to ride, an edge and an intent that fill up, and arms to choose from. */
  readonly blades: boolean;
  /** Left out, he turns blows aside with his weapon if he strikes at the right moment. */
  readonly shield?: Shield;
  /** What only he has is laid out, before a run and on the title. */
  readonly begins?: (w: World) => void;
  /** No dash cuts short what he is doing. */
  readonly isRooted: (w: World) => boolean;
  /** A blow has thrown him out of what he was doing; and one that he does not survive. */
  readonly breaks?: (w: World) => void;
  /** Times the speed of his blows. */
  readonly haste?: (w: World) => number;
  /** How much of a blow he feels, from 0 to 1. Left out, all of it. */
  readonly bears?: (w: World) => number;
  readonly falls?: (w: World) => void;
  readonly souls: {
    /** They have filled his gauge. Returns false while that has to wait. */
    readonly spend: (w: World) => boolean;
    /** Times the strength of his own blows for all they have become so far. */
    readonly power: (w: World) => number;
  };
  /** What the lotuses may offer him. A gift that others have as well stands at the same place in each list, and all lists are of the
   * same length: then the same draws bring everybody the same ones. */
  readonly gifts: readonly BlessingId[];
  /** What a lord loses of his posture when his blow is answered, and when his fire comes back to him. For his own blows it stands
   * there, and for his skills with the skill. */
  readonly posture: { readonly answered: Readonly<Partial<Record<AttackId, number>>>; readonly fire: Readonly<Record<ProjectileState['kind'], number>> };
}
