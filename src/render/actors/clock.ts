/** Simulated time as it is drawn: continuous between ticks, still during pauses and hit-stop. */
import { TICK } from '../../game/config';
import type { FrameInfo } from '../contracts';

export class DrawnClock {
  private alpha = 0;

  /** Simulated seconds between the previous drawn moment and this one. */
  advance(frame: FrameInfo): number {
    const dt = Math.max(0, frame.simDt + (frame.alpha - this.alpha) * TICK);
    this.alpha = frame.alpha;
    return dt;
  }
}

/** Seconds since something began, given its age at the latest tick. */
export const drawnAge = (age: number, alpha: number) => Math.max(0, age - (1 - alpha) * TICK);
