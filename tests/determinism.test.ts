import { describe, expect, it } from 'vitest';
import { Rng } from '../src/game/rng';
import { createSim } from '../src/game/sim';
import type { Sim } from '../src/game/types';
import { Bot } from './bot';

/** Plays for a while and boils every tick down to one line of numbers. */
function record(sim: Sim, seed: number, seconds: number): string[] {
  sim.startRun({ seed, biome: 'autumn' });
  sim.drainEvents();
  const bot = new Bot(seed);
  const lines: string[] = [];
  for (let i = 0; i < seconds * 60; i++) {
    sim.step(bot.decide(sim.state));
    const events = sim.drainEvents().map((event) => event.type);
    const { player, blades, enemies, orbs, projectiles } = sim.state;
    const poses = [player, ...blades, ...enemies, ...orbs, ...projectiles].map((body) => `${body.x},${body.z}`);
    lines.push(`${player.hp} ${player.facing} ${events} ${poses}`);
  }
  return lines;
}

describe('a run', { timeout: 60_000 }, () => {
  it('repeats exactly with the same seed and the same inputs', () => {
    expect(record(createSim(), 42, 90)).toEqual(record(createSim(), 42, 90));
  });

  it('leaves the same state behind, down to the last digit', () => {
    const [a, b] = [createSim(), createSim()];
    record(a, 7, 60);
    record(b, 7, 60);
    expect(JSON.stringify(a.state)).toBe(JSON.stringify(b.state));
  });

  it('does not depend on what was played before', () => {
    const fresh = record(createSim(), 11, 45);
    const used = createSim();
    record(used, 3, 70);
    expect(record(used, 11, 45)).toEqual(fresh);
  });

  it('differs with another seed', () => {
    expect(record(createSim(), 1, 20)).not.toEqual(record(createSim(), 2, 20));
  });
});

describe('the random numbers', () => {
  it('are spread evenly and stay in range', () => {
    const rng = new Rng(123);
    const buckets = new Array<number>(10).fill(0);
    for (let i = 0; i < 20000; i++) buckets[Math.floor(rng.next() * 10)]++;
    for (const bucket of buckets) expect(Math.abs(bucket - 2000)).toBeLessThan(200);
    for (let i = 0; i < 1000; i++) {
      expect(rng.int(3)).toBeLessThan(3);
      expect(rng.range(2, 5)).toBeGreaterThanOrEqual(2);
    }
  });

  it('choose in proportion to weights, and never what weighs nothing', () => {
    const rng = new Rng(5);
    const picks = [0, 0, 0, 0];
    for (let i = 0; i < 6000; i++) picks[rng.weighted([1, 0, 2, 3])]++;
    expect(picks[1]).toBe(0);
    expect(picks[3] / picks[0]).toBeCloseTo(3, 0);
    expect(rng.weighted([0, 0])).toBe(-1);
  });
});
