import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { isRoaring, midwayHint, midwayOf } from '../src/engine/midway';
import { balanceOf } from '../src/engine/reels';
import type { EnemyState } from '../src/game/types';
import { playRun } from './bot';

const LORDS = ['warden', 'rival', 'dragon', 'giant', 'fox'];

it('tells how near the half of his health is', () => {
  const at = (hp: number, phase: 1 | 2 = 1) => midwayOf({ hp, maxHp: 200, phase });
  expect([at(200), at(131)]).toEqual(['ahead', 'ahead']);
  expect([at(130), at(101)]).toEqual(['near', 'near']);
  // He may be in the middle of a blow when he gets there, and roars only after it.
  expect(at(80)).toBe('near');
  expect([at(100, 2), at(10, 2)]).toEqual(['past', 'past']);
});

it('knows who roars', () => {
  const has = (attack: EnemyState['attack'], anim: EnemyState['anim']) => isRoaring({ attack, anim } as EnemyState);
  expect(has('roar', 'attack')).toBe(true);
  expect([has('roar', 'recover'), has('art', 'attack'), isRoaring(undefined), isRoaring(null)]).toEqual([false, false, false, false]);
});

it('stands where the rules have every lord change', () => {
  for (const lord of LORDS) expect(readFileSync(new URL(`../src/game/enemies/${lord}.ts`, import.meta.url), 'utf8'), lord).toMatch(/mind\.phase === 1 && \w+\.hp <= \w+\.maxHp \/ 2 /);
});

it.each(['sword', 'fist', 'seal'] as const)('says of the roar what the rules do, as %s', (calling) => {
  let roars = 0, warned = 0, near = 0;
  let before: { hp: number; roaring: boolean } | null = null;
  playRun({
    // A great blow carries him past it in one run of twelve. This one is not among them.
    seed: 208,
    pondOnly: true, // Keep the original sequence of pond lords in this regression.
    calling,
    skill: { reaction: 0.26, awareness: 0.8 },
    maxSeconds: 420,
    inspect: false,
    onTick({ state }, events) {
      const { boss } = state, host = boss && state.enemies.find(({ id }) => id === boss.enemyId);
      if (events.some(({ type }) => type === 'bossSpawn')) near = 0;
      if (!boss || !host) return void (before = null);
      const midway = midwayOf(boss), roaring = isRoaring(host);
      if (midway === 'near') near++;
      if (events.some(({ type }) => type === 'bossPhase')) {
        roars++;
        // A third of a second is enough to see it light up. One great blow may still carry him past all of it.
        if (near > 20) warned++;
        expect(midway).toBe('past');
        expect(roaring).toBe(true);
        expect(midwayHint(host)).toBe('midway');
        // What the line shows after he has reeled is how long he stands firm, and that the roar leaves as it is.
        const balance = balanceOf(host)!;
        if (balance.state !== 'steady') expect(balance).toEqual({ share: 0, state: 'stands' });
      }
      if (before?.roaring && roaring) expect(host.hp).toBe(before.hp);
      before = { hp: host.hp, roaring };
    },
  });
  expect(roars).toBeGreaterThan(0);
  expect(warned / roars).toBeGreaterThanOrEqual(0.5);
});
