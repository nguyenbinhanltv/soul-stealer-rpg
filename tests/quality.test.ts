import { describe, expect, it } from 'vitest';
import { ResolutionGovernor } from '../src/render/quality';

/** Feeds `seconds` of frames, each as long as `frame` says for the current scale, and lists the scales chosen. */
function play(governor: ResolutionGovernor, seconds: number, frame: (scale: number, time: number) => number): number[] {
  const scales: number[] = [];
  for (let time = 0; time < seconds; ) {
    const dt = frame(governor.scale, time);
    time += dt;
    if (governor.update(dt)) scales.push(Math.round(governor.scale * 100) / 100);
  }
  return scales;
}

describe('the resolution governor', () => {
  it('stays at full sharpness through single long frames', () => {
    let last = 0;
    const hitch = (_: number, time: number) => {
      if (time - last < 10) return 1 / 60;
      last = time;
      return 0.1;
    };
    expect(play(new ResolutionGovernor(), 120, hitch)).toEqual([]);
  });

  it('gives way when frames stay long, only as far as it helps', () => {
    const governor = new ResolutionGovernor();
    const scales = play(governor, 30, (scale) => Math.max(1 / 60, (1 / 34) * scale * scale));
    expect(scales[0]).toBe(0.9);
    expect(governor.scale).toBeGreaterThanOrEqual(0.7);
    expect(governor.scale).toBeLessThan(0.9);
  });

  it('keeps a lower resolution that helps, even if a slow stretch came on suddenly', () => {
    const governor = new ResolutionGovernor();
    play(governor, 10, () => 1 / 60);
    const scales = play(governor, 20, (scale) => 0.02 + 0.06 * scale * scale);
    expect(scales).not.toContain(1);
    expect(governor.scale).toBeCloseTo(0.6);
  });

  it('gives the sharpness back when a lower resolution changes nothing', () => {
    const governor = new ResolutionGovernor();
    play(governor, 15, () => 1 / 30);
    expect(governor.scale).toBe(1);
  });
});
