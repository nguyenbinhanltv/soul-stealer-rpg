/** Which formation to take is a matter of taste and of the moment: none of them is the right choice every time. */
import { describe, expect, it } from 'vitest';
import { BIOME_ORDER, FORMATION_ORDER } from '../src/game/config';
import type { FormationId } from '../src/game/types';
import { playRun } from './bot';

const RUNS = 10;
const means = new Map<FormationId, number>();

describe('a sensible player', () => {
  it.each(FORMATION_ORDER)('gets far as the %s', (formation) => {
    const waves = Array.from({ length: RUNS }, (_, i) => playRun({ seed: 700 + i, biome: BIOME_ORDER[i % 3], formation, maxSeconds: 5400, inspect: false }).wave);
    means.set(formation, waves.reduce((total, wave) => total + wave, 0) / RUNS);
    expect(means.get(formation)).toBeGreaterThan(15);
  }, 120_000);

  it('gets about as far as either', () => {
    console.log(`waves reached: ${[...means].map(([formation, mean]) => `${formation} ${mean.toFixed(1)}`).join(', ')}`);
    expect(means.size).toBe(3);
    expect(Math.max(...means.values()) / Math.min(...means.values())).toBeLessThan(1.3);
  });
});
