/** Whole runs played by the bot: the rules hold on every tick, and the balance is where it should be. */
import { beforeAll, describe, expect, it } from 'vitest';
import { BIOME_ORDER } from '../src/game/config';
import { createSim } from '../src/game/sim';
import { Bot, IDLE, playRun, type RunReport } from './bot';

const RUNS = 24;
const PATIENCE = 120_000;
const mean = (values: readonly number[]) => values.reduce((total, value) => total + value, 0) / values.length;

function tally(values: readonly (string | null)[]): string {
  const counts = new Map<string, number>();
  for (const value of values) counts.set(value ?? 'never', (counts.get(value ?? 'never') ?? 0) + 1);
  return [...counts].map(([value, count]) => `${value} (${count})`).join(', ');
}

function summarize(reports: readonly RunReport[]): string {
  const lines = [`Balance over ${reports.length} runs of a sensible player:`];
  for (let zone = 1; ; zone++) {
    const reached = reports.filter((report) => report.zones >= zone - 1);
    const won = reports.filter((report) => report.zones >= zone);
    if (won.length === 0) {
      lines.push(`  zone ${zone}: 0 of ${reached.length} won`);
      break;
    }
    const seconds = won.map((report) => report.zoneTimes[zone - 1] - (zone > 1 ? report.zoneTimes[zone - 2] : 0));
    const boss = won.map((report) => report.bossTimes[zone - 1]);
    const health = won.map((report) => report.health[zone - 1] * 100);
    lines.push(
      `  zone ${zone}: ${won.length} of ${reached.length} won in ${mean(seconds).toFixed(0)} s (${Math.min(...seconds).toFixed(0)} to ${Math.max(...seconds).toFixed(0)}), ` +
        `boss ${mean(boss).toFixed(0)} s, ${mean(health).toFixed(0)}% health left`,
    );
    if (won.every((report) => report.zones === zone && !report.died)) break;
  }
  lines.push(`  first new blade in wave ${tally(reports.map((report) => report.firstBlade))}, first merge in wave ${tally(reports.map((report) => report.firstMerge))}`);
  lines.push(`  ended in wave ${tally(reports.map((report) => (report.died ? `${report.zone}-${report.wave}` : 'survived')))}`);
  return lines.join('\n');
}

describe('a sensible player', () => {
  const reports: RunReport[] = [];
  const conquerors = (zone: number) => reports.filter((report) => report.zones >= zone);

  beforeAll(() => {
    for (let i = 0; i < RUNS; i++) reports.push(playRun({ seed: 500 + i, biome: BIOME_ORDER[i % 3], zones: 3 }));
    console.log(summarize(reports));
  }, PATIENCE);

  it('plays whole runs without breaking a single rule', () => {
    expect(reports.map((report) => report.violation).filter(Boolean)).toEqual([]);
  });

  it('usually conquers the first zone, in two and a half to four minutes', () => {
    expect(conquerors(1).length / RUNS).toBeGreaterThanOrEqual(0.8);
    const seconds = mean(conquerors(1).map((report) => report.zoneTimes[0]));
    expect(seconds).toBeGreaterThan(150);
    expect(seconds).toBeLessThan(240);
  });

  it('is put to a real test in the third', () => {
    expect(conquerors(3).length).toBeGreaterThan(0);
    expect(conquerors(3).length / conquerors(2).length).toBeLessThan(0.9);
  });

  it('gains a blade in the first wave and merges by the second', () => {
    expect(reports.every((report) => report.firstBlade === '1-1')).toBe(true);
    expect(reports.every((report) => report.firstMerge === '1-1' || report.firstMerge === '1-2')).toBe(true);
  });
});

describe('someone who only stands there', () => {
  it('falls within the first waves', () => {
    for (let i = 0; i < 9; i++) {
      const report = playRun({ seed: 60 + i, biome: BIOME_ORDER[i % 3], decide: () => IDLE, maxSeconds: 300 });
      expect(report.violation).toBeNull();
      expect(report).toMatchObject({ died: true, zone: 1 });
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
