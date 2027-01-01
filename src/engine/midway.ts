/** How near a lord is to the half of his health, where he roars and changes for good, for the mark on his bar. The rules for it are in src/game/enemies/boss.ts. */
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

/** While he roars no blow touches him. */
export const isRoaring = (enemy: Readonly<EnemyState> | null | undefined) => enemy?.attack === 'roar' && enemy.anim === 'attack';
