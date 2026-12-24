import { TICK } from './config';
import { Math } from './exact';

export const TAU = Math.PI * 2;

/** Slack for comparing sums of ticks with planned durations. */
export const EPSILON = 1e-6;

export const clamp = (value: number, min: number, max: number) => (value < min ? min : value > max ? max : value);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** Length on the ground plane. Math.hypot does the same several times slower. */
export const length = (x: number, z: number) => Math.sqrt(x * x + z * z);

/** 0..1 eased at both ends; values outside are clamped. */
export function smoothstep(t: number): number {
  const x = clamp(t, 0, 1);
  return x * x * (3 - 2 * x);
}

export const approach = (value: number, target: number, step: number) =>
  value < target ? Math.min(target, value + step) : Math.max(target, value - step);

/** Rounds a planned duration to whole ticks, so that durations that belong together end on the same tick. */
export const wholeTicks = (seconds: number) => Math.round(seconds / TICK) * TICK;

/** Counts a timer down to zero. */
export const countDown = (seconds: number) => (seconds > TICK ? seconds - TICK : 0);

/** Share of a gap to close each tick so that it shrinks at `rate` per second. */
export const share = (rate: number) => 1 - Math.exp(-rate * TICK);

/** Signed shortest turn between two angles, -PI..PI. */
export function turnBetween(from: number, to: number): number {
  const turn = (to - from) % TAU;
  return turn > Math.PI ? turn - TAU : turn < -Math.PI ? turn + TAU : turn;
}

/**
 * Turns towards an angle the short way. The result keeps counting past a full
 * turn instead of wrapping, so views can interpolate it without a jump.
 */
export const turnTowards = (from: number, to: number, part: number, maxStep: number) =>
  from + clamp(turnBetween(from, to) * part, -maxStep, maxStep);

/** Removes items in place and in order, without allocating. */
export function removeWhere<T>(items: T[], gone: (item: T) => boolean): void {
  let kept = 0;
  for (const item of items) if (!gone(item)) items[kept++] = item;
  items.length = kept;
}
