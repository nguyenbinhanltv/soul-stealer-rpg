import { strict as assert } from 'node:assert';
import { createSim } from '../../src/game/sim';
import { openTape } from '../../src/game/tape';
import type { WorkshopOptions } from '../../src/game/workshops/types';

/** The expansion is local. Compare a Chromium recording against Node, never a board submission. */
export function check(sample: { tape: number[]; tick: number; points: number; hp: number; seed: number; options: WorkshopOptions }) {
  const sim = createSim();
  const next = openTape(sim, Uint8Array.from(sample.tape), sample.seed, undefined, sample.options);
  while (next()) sim.drainEvents();
  assert.equal(sim.state.tick, sample.tick);
  assert.equal(sim.state.player.hp, sample.hp);
  assert.equal(sim.state.rank.points, sample.points);
  assert.equal(sim.state.wave.number, sample.options.step);
}
