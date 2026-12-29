/**
 * What somebody shows while he does nothing in particular: he stands easy or ready, walks, runs or sprints, and turns on
 * the spot. It is only looks. Where he is, how fast he goes and where he faces come from elsewhere.
 */
import { MathUtils } from 'three';
import { dampAngle, turnBetween } from './turns';

/** Clips that the open world got in one go, and that nobody needs in order to understand a fight. */
export const CALM: readonly string[] = ['stance', 'walk', 'sprint', 'turn_l', 'turn_r'];

/** Metres to a foe, and seconds after a blow, for which he stands ready. */
const NEAR = 12;
const READY = 3;
/** Metres a second below which he walks and above which he runs again, how much of a stick that is, and for how long his speed has to say so. */
const WALKS = { below: 3, above: 3.4, stick: 0.5, after: 0.15 };
/** Below that many metres a second he stands. */
const STANDS = 0.3;
/** Seconds of running without a break or a foe before he runs as long as his legs are. */
const SPRINTS = 1.5;
/** How fast he turns if it is no turn worth a step. */
const TURN = 24;
/**
 * A turn on the spot: beyond how many radians it takes one, how long that is, and the part of it in which the whole of him
 * goes round. The head and the feet do so before and after, which is in the clip (scripts/ronin/bearing.mjs).
 */
export const ROUND = { beyond: Math.PI / 3, seconds: 20 / 60, from: 3 / 20, to: 13 / 20 };
/** Whoever is to face elsewhere by so much more does not finish his turn. */
const MIND = 0.35;

export interface Scene {
  /** He is in the middle of something else, and whether that is part of a fight. */
  busy: boolean;
  fights: boolean;
  /** Metres to the nearest foe. */
  foe: number;
  /** Nobody can harm him here, so nobody has to hurry either. */
  safe?: boolean;
  /** Metres a second over the ground. */
  speed: number;
  /** How far the stick is pushed, 0 to 1, if this is oneself. */
  stick?: number;
}

export class Bearing {
  clip: 'idle' | 'stance' | 'turn_l' | 'turn_r' = 'idle';
  gait: 'run' | 'walk' | 'sprint' = 'run';
  /** How far he has turned, 0 to 1, and whether he has just begun to. */
  progress = 0;
  begins = false;
  private ready = 0;
  private ran = 0;
  private slow = 0;
  private stands = false;
  private turn: { from: number; way: number; to: number; age: number } | null = null;

  /** `turns` says whether his model knows how to turn on the spot, and `sprints` whether he may. */
  constructor(private readonly can: { turns: boolean; sprints: boolean }) {}

  update(dt: number, { busy, fights, foe, safe = false, speed, stick }: Readonly<Scene>): void {
    this.ready = fights ? READY : Math.max(0, this.ready - dt);
    const wary = !safe && (foe < NEAR || this.ready > 0);
    const goes = speed > STANDS;
    this.stands = !busy && !goes;
    this.pace(dt, goes && !busy, speed, stick, !wary && !safe);
    if (!this.stands) this.turn = null;
    this.clip = this.turn ? (this.turn.way > 0 ? 'turn_l' : 'turn_r') : wary ? 'stance' : 'idle';
  }

  private pace(dt: number, goes: boolean, speed: number, stick: number | undefined, free: boolean): void {
    if (!goes) {
      this.ran = this.slow = 0;
      this.gait = 'run';
      return;
    }
    const slow = speed < (this.gait === 'walk' ? WALKS.above : WALKS.below);
    // He has to get going first, and to stop. Only his own stick says at once which of them it is.
    this.slow = slow ? (stick !== undefined && stick > 0.1 && stick < WALKS.stick ? WALKS.after : this.slow + dt) : 0;
    this.ran = slow || !free ? 0 : this.ran + dt;
    if (this.slow >= WALKS.after) this.gait = 'walk';
    else if (this.gait !== 'walk' || !slow) this.gait = this.can.sprints && this.ran >= SPRINTS ? 'sprint' : 'run';
  }

  /** The heading to draw him with, given the last one and the one he should have. To be asked after update(). */
  face(dt: number, drawn: number, wanted: number): number {
    this.begins = false;
    if (this.turn && Math.abs(turnBetween(this.turn.to, wanted)) > MIND) this.turn = null;
    const gap = turnBetween(drawn, wanted);
    if (!this.turn && this.can.turns && this.stands && Math.abs(gap) > ROUND.beyond) {
      this.turn = { from: drawn, way: gap, to: wanted, age: 0 };
      this.begins = true;
      this.clip = gap > 0 ? 'turn_l' : 'turn_r';
    }
    const { turn } = this;
    if (!turn) return dampAngle(drawn, wanted, TURN, dt);
    turn.age += dt;
    this.progress = Math.min(1, turn.age / ROUND.seconds);
    if (turn.age >= ROUND.seconds) this.turn = null;
    return turn.from + turn.way * MathUtils.smoothstep(this.progress, ROUND.from, ROUND.to);
  }
}
