/** How far the balance of a lord is shaken, for the line under his health. The rules for it are in src/game/enemies/boss.ts. */
import type { EnemyState } from '../game/types';
import type { Enemy } from '../game/world';

/** What it takes until he reels, and how many seconds nothing shakes him from then on. */
const LIMIT = 100;
const STEADY = 8;
/** From here on one good blow may do it. */
const CLOSE = 0.7;
/** It is told in steps, so that the slow way back does not draw the line anew with every frame. */
const STEPS = 50;

export interface Balance {
  /** 0 to 1: how far he is shaken, or how much is left of the time in which nothing shakes him. */
  readonly share: number;
  readonly state: 'stands' | 'close' | 'reels' | 'steady';
}

/** Null for whoever has no balance to lose, as a gate. */
export function balanceOf(enemy: Readonly<EnemyState> | null | undefined): Balance | null {
  const { mind, steadyLeft, anim, kneels } = (enemy ?? {}) as Partial<Enemy>;
  if (!mind) return null;
  // On his knees, and after that, nothing is left to shake.
  if (kneels! > 0 || anim === 'death') return { share: 0, state: 'steady' };
  if (anim === 'stagger') return { share: 1, state: 'reels' };
  const told = (share: number) => Math.min(1, Math.ceil(share * STEPS) / STEPS);
  if (steadyLeft! > 0) return { share: told(steadyLeft! / STEADY), state: 'steady' };
  const share = told(mind.poise / LIMIT);
  return { share, state: share >= CLOSE ? 'close' : 'stands' };
}
