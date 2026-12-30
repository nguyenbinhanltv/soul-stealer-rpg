import { describe, expect, it } from 'vitest';
import { freeStepsOf, Governor, QUALITY, settingsFor, stepsOf } from '../src/render/quality';

type State = Pick<Governor, 'scale' | 'given'>;

/** Feeds `seconds` of frames, each as long as `frame` says for what is given up by then, and lists what is chosen. */
function play(governor: Governor, seconds: number, frame: (state: State, time: number) => number, calm: boolean | ((time: number) => boolean) = false): State[] {
  const chosen: State[] = [];
  for (let time = 0; time < seconds; ) {
    const dt = frame(governor, time);
    time += dt;
    if (governor.update(dt, typeof calm === 'boolean' ? calm : calm(time))) chosen.push({ scale: Math.round(governor.scale * 100) / 100, given: governor.given });
  }
  return chosen;
}

describe('a quality level', () => {
  it('takes half of the samples where the pixels are fine', () => {
    expect(settingsFor('high', 1, 0, false)).toEqual(QUALITY.high);
    expect(settingsFor('high', 1.25).samples).toBe(4);
    expect(settingsFor('high', 1.5).samples).toBe(2);
    expect(settingsFor('high', 3).samples).toBe(2);
    expect(settingsFor('medium', 1).samples).toBe(2);
    expect(settingsFor('medium', 3).samples).toBe(2);
    // It is drawn at a ratio of 1 on every screen.
    expect(settingsFor('low', 3, 0, false)).toEqual(QUALITY.low);
  });

  it('loses smooth edges first and the sharpness of the mirror second', () => {
    for (const dpr of [1, 2]) {
      const [whole, first, second] = [0, 1, 2].map((given) => settingsFor('high', dpr, given, false));
      expect(first.samples).toBeLessThan(whole.samples);
      expect(first.reflection).toBe(whole.reflection);
      expect(second.samples).toBe(first.samples);
      expect(second.reflection).toBeLessThan(first.reflection);
      // Never so far that the pond needs another shader.
      expect(second.reflection).toBeGreaterThan(0);
    }
    expect(stepsOf('high', false)).toBe(2);
    expect(stepsOf('low', false)).toBe(0);
  });

  it('gives the scenery dark corners on high alone and a shadow that is kept everywhere, and lets go of the corners before all else', () => {
    expect(settingsFor('high', 1, 0, true)).toEqual({ ...QUALITY.high, corners: true, kept: true });
    expect(settingsFor('high', 1, 1, true)).toEqual({ ...QUALITY.high, corners: false, kept: true });
    for (const given of [1, 2]) expect(settingsFor('high', 1, given + 1, true)).toEqual({ ...settingsFor('high', 1, given, false), corners: false, kept: true });
    for (const level of ['medium', 'low'] as const) expect(settingsFor(level, 1, 0, true)).toEqual({ ...QUALITY[level], corners: false, kept: true });
    expect([stepsOf('high', true), stepsOf('medium', true), stepsOf('low', true)]).toEqual([3, 2, 0]);
    expect([freeStepsOf('high', true), freeStepsOf('medium', true), freeStepsOf('high', false)]).toEqual([1, 0, 0]);
  });
});

describe('the governor', () => {
  it('stays at full sharpness through single long frames', () => {
    let last = 0;
    const hitch = (_: State, time: number) => {
      if (time - last < 10) return 1 / 60;
      last = time;
      return 0.1;
    };
    for (const calm of [true, false]) expect(play(new Governor(2), 120, hitch, calm)).toEqual([]);
  });

  it('gives way when frames stay long, only as far as it helps', () => {
    const governor = new Governor(0);
    const chosen = play(governor, 30, ({ scale }) => Math.max(1 / 60, (1 / 34) * scale * scale));
    expect(chosen[0].scale).toBe(0.9);
    expect(governor.scale).toBeGreaterThanOrEqual(0.7);
    expect(governor.scale).toBeLessThan(0.9);
  });

  it('gives up samples, then the mirror, and the resolution last', () => {
    const chosen = play(new Governor(2), 9, () => 1 / 30, true);
    expect(chosen.slice(0, 4)).toEqual([
      { scale: 1, given: 1 },
      { scale: 1, given: 2 },
      { scale: 0.9, given: 2 },
      { scale: 0.8, given: 2 },
    ]);
  });

  it('touches nothing but the resolution while somebody is about, and pays it back once it is quiet', () => {
    const governor = new Governor(2);
    // Heavy, and half of it are samples.
    const frame = ({ scale, given }: State) => Math.max(1 / 60, (given ? 0.5 : 1) * 0.034 * scale * scale);
    const fight = play(governor, 20, frame);
    expect(fight.length).toBeGreaterThan(0);
    expect(fight.every(({ given }) => given === 0)).toBe(true);
    expect(governor.scale).toBeLessThan(0.9);
    const [first] = play(governor, 1, frame, true);
    expect(first).toEqual({ scale: 1, given: 1 });
    // From then on the whole resolution is there again, and stays.
    play(governor, 60, frame);
    expect(governor.scale).toBe(1);
    expect(governor.given).toBe(1);
  });

  it('takes a step back once there is headroom, but not in a fight', () => {
    const governor = new Governor(2);
    play(governor, 4.5, () => 1 / 30, true);
    const { given } = governor;
    expect(given).toBeGreaterThan(0);
    play(governor, 90, () => 1 / 120);
    expect(governor.given).toBe(given);
    expect(governor.scale).toBe(1);
    play(governor, 200, () => 1 / 120, true);
    expect(governor.given).toBe(0);
  });

  it('keeps a lower resolution that helps, even if a slow stretch came on suddenly', () => {
    const governor = new Governor(0);
    play(governor, 10, () => 1 / 60);
    const chosen = play(governor, 20, ({ scale }) => 0.02 + 0.06 * scale * scale);
    expect(chosen.map(({ scale }) => scale)).not.toContain(1);
    expect(governor.scale).toBeCloseTo(0.6);
  });

  it('sees that a lower resolution helps after a free step as well, however slow the frames have become since that was taken', () => {
    // From a card that hardly has anything else to do to one that needs a while for the rest too.
    for (const rest of [0.002, 0.004, 0.008, 0.012]) {
      for (const pixels of [0.04, 0.056, 0.08]) {
        const governor = new Governor(3, 1);
        play(governor, 10, () => 1 / 60);
        const chosen = play(governor, 90, ({ scale, given }) => Math.max(1 / 60, rest + (pixels - (given ? 0.0015 : 0)) * scale * scale));
        expect(chosen[0]).toEqual({ scale: 1, given: 1 });
        expect(chosen.slice(1).map(({ scale }) => scale)).not.toContain(1);
        expect(governor.scale).toBeLessThan(0.9);
      }
    }
  });

  it('gives everything back when nothing of it helps', () => {
    for (const calm of [true, false, (time: number) => time % 20 < 4]) {
      const governor = new Governor(2);
      play(governor, 45, () => 1 / 30, calm);
      expect(governor).toMatchObject({ scale: 1, given: 0 });
    }
  });

  it('takes a step that is free in the middle of a fight, before the resolution, and gives it back only when it is quiet', () => {
    const governor = new Governor(3, 1);
    const frame = ({ scale, given }: State) => Math.max(1 / 60, (given ? 0.9 : 1) * 0.026 * scale * scale);
    const fight = play(governor, 20, frame);
    expect(fight[0]).toEqual({ scale: 1, given: 1 });
    expect(fight.every(({ given }) => given === 1)).toBe(true);
    expect(governor.scale).toBeLessThan(1);
    play(governor, 120, () => 1 / 120);
    expect(governor).toMatchObject({ scale: 1, given: 1 });
    play(governor, 200, () => 1 / 120, true);
    expect(governor.given).toBe(0);
    governor.reset(3, 1);
    expect(play(governor, 5, () => 1 / 30)[0]).toEqual({ scale: 1, given: 1 });
  });

  it('begins anew with another level', () => {
    const governor = new Governor(2);
    play(governor, 10, () => 1 / 30, true);
    governor.reset(0);
    expect(governor).toMatchObject({ scale: 1, given: 0 });
    expect(play(governor, 6, () => 1 / 30, true).every(({ given }) => given === 0)).toBe(true);
  });
});

it('caps the adaptive medium mirror without reducing fixed or High quality', async () => {
  const { reflectionScale } = await import('../src/render/quality');
  expect(reflectionScale(4000, 2000, QUALITY.medium, true)).toBe(0.2);
  expect(reflectionScale(4000, 2000, QUALITY.medium, false)).toBe(0.35);
  expect(reflectionScale(4000, 2000, QUALITY.high, true)).toBe(0.5);
  expect(reflectionScale(4000, 2000, QUALITY.low, true)).toBe(0);
});
