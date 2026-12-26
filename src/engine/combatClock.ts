import { TICK } from '../game/config';
import type { GameEvent } from '../game/types';

// A long frame can present up to five fixed steps. Preserve ordering within a 32 ms audio window.
export function cueDelay(index: number, steps: number): number {
  return index * Math.min(TICK, 0.032 / Math.max(1, steps - 1));
}

export type Presented = GameEvent & { presentationTick?: number; sequence?: number };
export function stamp(events: Presented[], tick: number): void {
  for (let i = 0; i < events.length; i++) {
    events[i].presentationTick = tick;
    events[i].sequence = i;
  }
}
