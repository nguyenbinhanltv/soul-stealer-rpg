import { expect, it } from 'vitest';
import { PracticeStats, rehearse } from '../src/engine/practice';
import { createSim } from '../src/game/sim';
import { recorded } from '../src/game/tape';
import { IDLE } from './bot';

it('repeats a boss opening and never records practice as a ranked run', () => {
  const sim = recorded(createSim());
  const setup = { wave: 5, biome: 'winter', blade: 'crush', safe: true } as const;
  for (let i = 0; i < 2; i++) {
    rehearse(sim, setup);
    sim.step(IDLE);
    expect(sim.state.wave.number).toBe(5);
    expect(sim.state.biome).toBe('winter');
    expect(sim.state.blades.some(b => b.tier === 5 && b.archetype === 'crush')).toBe(true);
    expect(sim.takeTape()).toBeNull();
  }
  rehearse(sim, { ...setup, blade: 'standard', safe: false });
  sim.step(IDLE);
  expect(sim.takeTape()).toBeNull();
  sim.startRun({ seed: 11 });
  sim.step(IDLE);
  expect(sim.takeTape()).not.toBeNull();
});

it('excludes pauses, reports uncapped stalls and rolls over at 3600 intervals', () => {
  const log = new PracticeStats();
  for (let i = 1; i <= 100; i++) log.frame(i * 10);
  expect(log.summary().low).toBeNull();
  log.interrupt();
  log.frame(7000);
  log.frame(7200);
  expect(log.summary()).toMatchObject({ frames: 100, low: 5, p99ms: 10 });
  for (let i = 1; i <= 3600; i++) log.frame(7200 + 20 * i);
  expect(log.summary()).toMatchObject({ frames: 3600, fps: 50, low: 50 });
});

it('exports chronological intervals and counts the time discarded by the frame cap', () => {
  const log = new PracticeStats();
  for (let i = 1; i <= 3601; i++) log.frame(i * 10);
  log.frame(36050);
  log.discard(0.05);
  expect(log.intervalsMs().at(-1)).toBe(40);
  expect(log.intervalsMs()).toHaveLength(3600);
  expect(log.summary().droppedTicks).toBe(3);
});
