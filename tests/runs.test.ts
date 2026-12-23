/** Whole runs played by the bot: the rules hold on every tick, and the balance is where it should be. */
import { beforeAll, describe, expect, it } from 'vitest';
import { BIOME_ORDER } from '../src/game/config';
import { createSim } from '../src/game/sim';
import { Bot, IDLE, playRun, type RunReport } from './bot';

const RUNS = 24;
const PATIENCE = 120_000;
/** Checking every rule on every tick takes most of the time, so only some of the runs do it. */
const INSPECTED = 8;
const LONGEST = 5400;

const mean = (values: readonly number[]) => values.reduce((total, value) => total + value, 0) / values.length;
const median = (values: readonly number[]) => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)];

function tally(values: readonly number[]): Map<number, number> {
  const counts = new Map<number, number>();
  for (const value of [...values].sort((a, b) => a - b)) counts.set(value, (counts.get(value) ?? 0) + 1);
  return counts;
}

const wavesOf = (reports: readonly RunReport[]) => reports.map((report) => report.wave);

describe('a sensible player', () => {
  let reports: RunReport[] = [];

  beforeAll(() => {
    reports = Array.from({ length: RUNS }, (_, i) => playRun({ seed: 500 + i, biome: BIOME_ORDER[i % 3], maxSeconds: LONGEST, inspect: i < INSPECTED }));
    const ends = [...tally(wavesOf(reports))].map(([wave, count]) => `${wave} (${count})`).join(', ');
    const minutes = (median(reports.map((report) => report.seconds)) / 60).toFixed(1);
    console.log(`${RUNS} runs of a sensible player: fell in wave ${ends}, after ${minutes} minutes in the middle`);
  }, PATIENCE);

  it('plays whole runs without breaking a single rule', () => {
    expect(reports.map((report) => report.violation).filter(Boolean)).toEqual([]);
  });

  it('falls in the end, however far he comes', () => {
    expect(reports.every((report) => report.died)).toBe(true);
    expect(Math.max(...wavesOf(reports))).toBeLessThan(60);
  });

  it('sees three wardens or four, in ten to sixteen minutes', () => {
    expect(median(wavesOf(reports))).toBeGreaterThanOrEqual(16);
    expect(median(wavesOf(reports))).toBeLessThanOrEqual(24);
    const minutes = median(reports.map((report) => report.seconds)) / 60;
    expect(minutes).toBeGreaterThan(10);
    expect(minutes).toBeLessThan(16);
  });

  it('meets no single wave that ends most runs', () => {
    expect(Math.max(...tally(wavesOf(reports)).values()) / RUNS).toBeLessThan(0.4);
  });

  it('conquers the first zone in two to four minutes', () => {
    const seconds = mean(reports.map((report) => report.zoneTimes[0]));
    expect(seconds).toBeGreaterThan(120);
    expect(seconds).toBeLessThan(240);
  });

  it('gains a blade in the first wave and merges by the second', () => {
    expect(reports.every((report) => report.firstBlade === 1)).toBe(true);
    expect(reports.every((report) => report.firstMerge === 1 || report.firstMerge === 2)).toBe(true);
  });
});

describe('someone who only stands there', () => {
  it('falls within the first waves', () => {
    for (let i = 0; i < 9; i++) {
      const report = playRun({ seed: 60 + i, biome: BIOME_ORDER[i % 3], decide: () => IDLE, maxSeconds: 300 });
      expect(report.violation).toBeNull();
      expect(report).toMatchObject({ died: true, zones: 0 });
      expect(report.wave).toBeLessThanOrEqual(3);
    }
  }, PATIENCE);
});

describe('the cost of a tick', () => {
  it('leaves nearly all of a frame to the renderer', () => {
    const sim = createSim();
    sim.startRun({ seed: 5 });
    sim.debug.setInvulnerable(true);
    sim.debug.gotoWave(4);
    const bot = new Bot(5);
    const costs: number[] = [];
    let alive = 0;
    for (let i = 0; i < 12000; i++) {
      for (let missing = 20 - sim.state.enemies.length; missing > 0; missing--) {
        const angle = i * 0.7 + missing;
        sim.debug.spawn(missing % 5 === 0 ? 'brute' : missing % 5 === 1 ? 'wisp' : 'husk', Math.sin(angle) * 11, Math.cos(angle) * 11);
      }
      const input = bot.decide(sim.state);
      const start = performance.now();
      sim.step(input);
      costs.push((performance.now() - start) * 1000);
      alive += sim.state.enemies.length;
      sim.drainEvents();
    }
    const average = mean(costs);
    // Unlike the average, the median hardly notices when other programs interrupt.
    const median = costs.sort((a, b) => a - b)[costs.length / 2];
    const crowd = (alive / costs.length).toFixed(1);
    console.log(`step() with ${crowd} enemies on the field: ${average.toFixed(1)} microseconds on average, median ${median.toFixed(1)}`);
    expect(median).toBeLessThan(500);
  }, PATIENCE);
});
