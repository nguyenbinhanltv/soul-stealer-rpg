import { describe, expect, it } from 'vitest';
import { follow, REACH, tilt, type Grip } from './stick';

const landed: Grip = { x: 100, y: 200, dx: 0, dy: 0 };
const speed = (grip: Grip) => Math.hypot(tilt(grip).x, tilt(grip).z);

describe('the floating joystick', () => {
  it('stands still under a resting thumb', () => {
    expect(speed(landed)).toBe(0);
    expect(speed(follow(landed, 104, 203))).toBe(0);
  });

  it('reaches full speed at the rim, in the direction of the thumb', () => {
    const { x, z } = tilt(follow(landed, 100, 200 - REACH));
    expect(x).toBeCloseTo(0);
    expect(z).toBeCloseTo(-1);
  });

  it('gains speed smoothly from the edge of the dead zone', () => {
    const speeds = [0.15, 0.4, 0.7, 1].map((share) => speed(follow(landed, 100 + share * REACH, 200)));
    expect(speeds[0]).toBeLessThan(0.05);
    expect(speeds).toEqual([...speeds].sort((a, b) => a - b));
  });

  it('is dragged along by a thumb that strays, so turning back answers at once', () => {
    const far = follow(landed, 300, 200);
    expect(far.x).toBeCloseTo(300 - REACH);
    expect(speed(far)).toBeCloseTo(1);
    expect(tilt(follow(far, 300 - 2 * REACH, 200)).x).toBeCloseTo(-1);
  });
});
