import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { balanceOf } from '../src/engine/reels';
import { isBoss } from '../src/game/config';
import type { EnemyState } from '../src/game/types';
import type { Enemy } from '../src/game/world';
import { playRun } from './bot';

const lord = (has: Partial<Enemy>) => ({ anim: 'move', kneels: 0, steadyLeft: 0, mind: { poise: 0 }, ...has }) as Enemy as EnemyState;
const shaken = (poise: number, more: Partial<Enemy> = {}) => balanceOf(lord({ mind: { poise } as Enemy['mind'], ...more }));

it('tells how far a lord is shaken', () => {
  expect(shaken(0)).toEqual({ share: 0, state: 'stands' });
  expect(shaken(50)).toEqual({ share: 0.5, state: 'stands' });
  expect(shaken(80)).toEqual({ share: 0.8, state: 'close' });
  expect(shaken(0, { anim: 'stagger', steadyLeft: 8 })).toEqual({ share: 1, state: 'reels' });
  expect(shaken(0, { steadyLeft: 4 })).toEqual({ share: 0.5, state: 'steady' });
});

it('says nothing of whoever has no balance, and is empty once he kneels or has fallen', () => {
  expect(balanceOf(undefined)).toBeNull();
  expect(balanceOf(lord({ mind: null }))).toBeNull();
  expect(shaken(40, { anim: 'stagger', kneels: 2 })).toEqual({ share: 0, state: 'steady' });
  expect(shaken(40, { anim: 'death' })).toEqual({ share: 0, state: 'steady' });
});

it('knows the numbers of the rules', () => {
  const rules = readFileSync(new URL('../src/game/enemies/boss.ts', import.meta.url), 'utf8');
  const [, limit, steady] = /const POISE = \{ limit: (\d+),.* steady: (\d+) \}/.exec(rules)!;
  const told = readFileSync(new URL('../src/engine/reels.ts', import.meta.url), 'utf8');
  expect(told).toContain(`const LIMIT = ${limit};`);
  expect(told).toContain(`const STEADY = ${steady};`);
});

it('grows through a fight until he reels, and is empty after that', () => {
  let reeled = 0;
  for (const calling of ['sword', 'fist', 'seal'] as const) {
    const before = new Map<number, ReturnType<typeof balanceOf>>();
    playRun({
      seed: 207,
      pondOnly: true, // Keep the original sequence of pond lords in this regression.
      calling,
      skill: { reaction: 0.26, awareness: 0.8 },
      maxSeconds: 420,
      inspect: false,
      onTick({ state }) {
        for (const enemy of state.enemies.filter(isBoss)) {
          const now = balanceOf(enemy), last = before.get(enemy.id);
          before.set(enemy.id, now);
          if (!now || !last) continue;
          expect(now.share).toBeGreaterThanOrEqual(0);
          expect(now.share).toBeLessThanOrEqual(1);
          if (now.state === 'reels' && last.state !== 'reels') reeled++;
          // Whatever he has lost comes back only after the time in which nothing shakes him.
          if (last.state === 'reels' && now.state !== 'reels') expect(now.state).toBe('steady');
          if (last.state === 'steady' && now.state === 'stands') expect(now.share).toBeLessThan(0.7);
        }
      },
    });
  }
  expect(reeled).toBeGreaterThan(3);
}, 30_000);
