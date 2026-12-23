/** Simulated time as the effects see it. */
import { TICK } from '../../game/config';
import type { FrameInfo } from '../contracts';

/**
 * `simDt` moves in whole ticks, which stutters on displays faster than 60 Hz.
 * Adding the fraction of the tick in progress gives a clock that is smooth,
 * never runs backwards, and still stands still during pause and hit-stop.
 */
export class Clock {
  now = 0;
  /** Simulated seconds since the last frame. */
  dt = 0;
  private ticked = 0;

  advance(frame: FrameInfo): void {
    this.ticked += frame.simDt;
    const now = Math.max(this.now, this.ticked + frame.alpha * TICK);
    this.dt = now - this.now;
    this.now = now;
  }

  /** Jumps ahead without anyone living through it: whatever was in the air is long gone. */
  skip(seconds: number): void {
    this.ticked += seconds;
    this.now += seconds;
  }
}
