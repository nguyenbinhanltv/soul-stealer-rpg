/** What the two lords of a zone have in common: a name over the pond, a mind that varies its attacks, and a balance that can be broken. */
import { TICK } from '../config';
import { Math } from '../exact';
import { approach } from '../math';
import { emit, type Enemy, type World } from '../world';
import { interrupt } from './common';

const MAX_WAITED = 4;
const POISE = { limit: 100, recovery: 2.5, stagger: 1.2, steady: 8 };

export interface BossMind {
  phase: 1 | 2;
  /** Seconds before it picks another attack. */
  rest: number;
  /** For each attack it chooses from, how many others it has made since: 0 for the latest one. */
  waited: number[];
  /** How far its balance is shaken. */
  poise: number;
}

/** Puts a freshly risen enemy at the head of the wave. */
export function crown(w: World, enemy: Enemy, { name, epithet }: { name: string; epithet: string }, art: { name: string; meaning: string }): void {
  w.state.boss = { enemyId: enemy.id, name, epithet, art, hp: enemy.hp, maxHp: enemy.maxHp, phase: 1 };
  emit(w, { type: 'bossSpawn', enemyId: enemy.id, name, epithet });
}

/** At half its health it changes for good. */
export function enterSecondPhase(w: World, mind: BossMind): void {
  mind.phase = 2;
  mind.poise = 0;
  if (w.state.boss) w.state.boss.phase = 2;
  emit(w, { type: 'bossPhase', phase: 2 });
}

/** Never the same thing twice in a row, and the longer something has not come, the likelier it is. Returns -1 if nothing fits. */
export function pickAttack(w: World, weights: number[], waited: number[]): number {
  for (let i = 0; i < weights.length; i++) weights[i] *= waited[i];
  const index = w.rng.weighted(weights);
  if (index >= 0) for (let i = 0; i < waited.length; i++) waited[i] = i === index ? 0 : Math.min(MAX_WAITED, waited[i] + 1);
  return index;
}

export function regainPoise(mind: BossMind): void {
  mind.poise = approach(mind.poise, 0, POISE.recovery * TICK);
}

/** Heavy blows wear down its balance until it staggers. */
export function shakePoise(w: World, boss: Enemy, amount: number): void {
  const { mind } = boss;
  if (!mind || amount <= 0 || boss.steadyLeft > 0 || boss.anim === 'stagger') return;
  mind.poise += amount;
  if (mind.poise < POISE.limit) return;
  mind.poise = 0;
  interrupt(w, boss, 'stagger', POISE.stagger);
  boss.steadyLeft = POISE.steady;
}
