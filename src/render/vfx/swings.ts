import type { CutForm } from '../../game/types';

/**
 * How the katana moves in the ronin's three slashes, in the other forms of the third and in the cut he draws, read off the clips in
 * ronin.glb, so the light in the air keeps pace with the steel. Times are shares
 * of the slash's duration; angles are in radians, 0 straight ahead.
 */
export interface Swing {
  /** When the blade enters the arc, after he has drawn back, and how long it takes to cross it. */
  readonly start: number;
  readonly travel: number;
  /** Tilt of the arc: 0 lies flat, positive lifts his left side, a quarter turn stands upright. */
  readonly roll: number;
}

/** From his right, sinking a little; back from his left hip, rising; and straight down over the hat. */
export const SWINGS: readonly [Swing, Swing, Swing] = [
  { start: 0.29, travel: 0.27, roll: -0.15 },
  { start: 0.28, travel: 0.28, roll: -0.4 },
  { start: 0.25, travel: 0.21, roll: 1.22 },
];

/** The third cut by its form. A thrust has no arc: these are the moments its point sets off and arrives. */
const THIRDS: Record<CutForm, Swing> = {
  fall: SWINGS[2],
  thrust: { start: 0.25, travel: 0.1, roll: 0 },
  whirl: { start: 0.21, travel: 0.3, roll: -0.03 },
  rise: { start: 0.25, travel: 0.34, roll: 1.36 },
};

/** Out of the scabbard at his left hip and across to his right, almost level. */
const DRAWN: Swing = { start: 0.155, travel: 0.1, roll: -0.1 };

export const swingOf = ({ combo, drawn, form }: Readonly<{ combo: 0 | 1 | 2; drawn: boolean; form: CutForm }>): Swing =>
  drawn ? DRAWN : combo === 2 ? THIRDS[form] : SWINGS[combo];
