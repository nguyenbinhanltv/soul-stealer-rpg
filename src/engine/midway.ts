/** The mark on a boss's health bar. Pond lords roar at the transition. Workshop lords finish their telegraphed attack. */
import type { BossState, EnemyState } from '../game/types';

/** Where he changes, and how much health before that it begins to matter: the last few seconds of his first half. */
const HALF = 0.5;
const NEAR = 0.15;
/** So much of his balance has to be gone before it is worth a word that the roar gives it all back to him. */
export const WORTH = 0.3;

export type Midway = 'ahead' | 'near' | 'past';

export function midwayOf({ hp, maxHp, phase }: Readonly<Pick<BossState, 'hp' | 'maxHp' | 'phase'>>): Midway {
  if (phase === 2) return 'past';
  return hp / maxHp <= HALF + NEAR ? 'near' : 'ahead';
}

export const midwayHint = (enemy: Readonly<EnemyState> | null | undefined) => (enemy?.workshopRole ? 'workshopMidway' : 'midway');

/** While he roars no blow touches him. */
export const isRoaring = (enemy: Readonly<EnemyState> | null | undefined) => enemy?.attack === 'roar' && enemy.anim === 'attack';
