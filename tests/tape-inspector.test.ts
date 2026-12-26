import { it, expect } from 'vitest';
import { recorded } from '../src/game/tape';
import { createSim } from '../src/game/sim';
import { inspect, snapshot, type Frame } from '../scripts/verify/determinism';
import { IDLE } from './bot';

it.each([71,321,449])('replays checkpoints and identifies the first divergent state field, seed %s', seed => {
  const sim = recorded(createSim());
  sim.startRun({ seed });
  const trace = new Map<number,Frame>();
  for(let tick = 1; tick <= 600; tick++) {
    sim.step({...IDLE, moveX: Math.sin(tick / 33), slash: tick % 19 < 3, dash: tick % 79 === 0 });
    sim.drainEvents();
    if (tick % 30 === 0) trace.set(tick, snapshot(sim.state));
  }
  const bytes = sim.takeTape()!;
  expect(inspect(bytes, seed, trace)).toBeNull();
  trace.get(90)!.player = 'diverged';
  expect(inspect(bytes, seed, trace)).toMatchObject({ tick:90, field:'player' });
});
