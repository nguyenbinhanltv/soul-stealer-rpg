// Debug only. Keep the scorer bundle and the normal frame loop free of trace work.
import type { SimState } from '../../src/game/types';
import { createSim } from '../../src/game/sim';
import { openTape } from '../../src/game/tape';

export type Frame = Record<string, string>;
export function snapshot(state: SimState): Frame {
  const frame: Frame = {};
  for (const [field, value] of Object.entries(state)) {
    frame[field] = JSON.stringify(value, (_,v) => v instanceof Set ? [...v] : v instanceof Map ? [...v.entries()] : v);
  }
  return frame;
}

export function inspect(bytes: Uint8Array, seed: number, expected: Map<number,Frame>) {
  const sim = createSim();
  const next = openTape(sim, bytes, seed);
  let step = 0;
  for (const [tick, reference] of expected) {
    if (tick <= step || tick > 216000) throw Error('Unordered or excessive trace');
    while (step < tick) {
      if (!next()) return { tick: step + 1, field: 'end' };
      sim.drainEvents();
      step++;
    }
    const actual = snapshot(sim.state);
    const field = Object.keys(reference).find(k => reference[k] !== actual[k]);
    if (field) return { tick, field, expected: reference[field], actual: actual[field] };
  }
  return null;
}
