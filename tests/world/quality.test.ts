import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { Governor, QUALITY, settingsFor, stepsOf } from '../../src/render/quality';
import { labelScale } from '../../src/render/worldQuality';
import { settingsOf } from '../../src/engine/settings';

beforeEach(() => {
  vi.stubGlobal('devicePixelRatio', 3);
  vi.stubGlobal('matchMedia', () => ({ matches: true }));
});
afterEach(() => vi.unstubAllGlobals());

/** The view without a graphics card: only what the quality of the picture goes through is real. */
async function view(level: 'low' | 'medium' | 'high' = 'medium') {
  const { WorldView } = await import('../../src/render/worldView');
  const seen = { ratio: 0, quality: [] as object[], size: [0, 0], mirror: 0, label: [0, 0], small: [] as boolean[] };
  const v = Object.assign(Object.create(WorldView.prototype), {
    settings: settingsOf({ quality: level, adaptive: true, targetFps: 60 }, { quality: level, calm: false }),
    governor: new Governor(stepsOf(level)),
    context: { quality: settingsFor(level, 3) },
    host: { clientWidth: 800, clientHeight: 400 },
    w: 800,
    h: 400,
    cpuMs: 0,
    cast: { set() {} },
    assets: { setSmall: async (small: boolean) => void seen.small.push(small) },
    canvas: { setPixelRatio: (n: number) => (seen.ratio = n) },
    pipeline: {
      feedback: {},
      setQuality: (q: object) => seen.quality.push(q),
      setSize: (...size: number[]) => (seen.size = size),
    },
    map: { area: 'landing', winter: false, setQuality: () => seen.mirror++ },
    light: { castShadow: false, shadow: { map: null, mapSize: { x: 0, set() {} } } },
    hud: {},
    g: { setTransform: (x: number, _b: number, _c: number, y: number) => (seen.label = [x, y]) },
    // The picture itself starts here, and that is not what is asked about.
    motion: {
      advance() {
        throw Error('drawn');
      },
    },
  });
  const link = {
    me: 'a',
    actors: new Map([['a', { id: 'a', x: 0, z: 0 }]]),
    frame: { area: 'landing', combat: false },
  };
  /** So many seconds at this pace. */
  const play = (seconds: number, fps: number, combat = false) => {
    link.frame.combat = combat;
    for (let t = 0; t < seconds; t += 1 / fps) expect(() => v.draw(link, 1 / fps, { x: 0, z: 0 }, '')).toThrow('drawn');
  };
  return { v, seen, play };
}

test('the world draws no more pixels than the lake game does at the same level', async () => {
  for (const level of ['low', 'medium', 'high'] as const) {
    const { v, seen } = await view(level);
    v.resolution();
    expect(seen.ratio).toBe(QUALITY[level].maxDpr);
    expect(seen.size).toEqual([800 * seen.ratio, 400 * seen.ratio]);
    expect(seen.quality.at(-1)).toEqual(settingsFor(level, 3));
  }
});

test('a slow picture gives way in the world, and its labels with it but never below one pixel', async () => {
  const { v, seen, play } = await view();
  play(6, 25, true);
  expect(v.governor.scale).toBeLessThan(1);
  expect(seen.ratio).toBeCloseTo(1.5 * v.governor.scale);
  expect(seen.label[0]).toBe(labelScale(3, seen.ratio));
  expect(v.hud.width).toBeCloseTo(800 * seen.label[0]);
  expect(seen.label[0]).toBeGreaterThanOrEqual(1);
  // Nobody about: the smooth edges and the mirror go instead, and the map is told of the smaller one.
  play(6, 25);
  expect(v.governor.given).toBeGreaterThan(0);
  expect(v.context.quality).toEqual(settingsFor('medium', 3, v.governor.given));
  expect(seen.mirror).toBeGreaterThan(0);
});

test('fewer pixels are not tried when the processor sets the pace or the player wants a fixed picture', async () => {
  const slow = await view();
  slow.v.cpuMs = 30;
  slow.play(20, 25, true);
  expect([slow.v.governor.scale, slow.v.governor.given, slow.seen.quality.length]).toEqual([1, 0, 0]);
  const fixed = await view();
  fixed.v.settings.adaptive = false;
  fixed.play(20, 25, true);
  expect([fixed.v.governor.scale, fixed.seen.quality.length]).toEqual([1, 0]);
});

test('a level chosen in the world starts afresh, and any other setting leaves the picture alone', async () => {
  const { v, seen, play } = await view();
  play(6, 25, true);
  const before = seen.quality.length;
  v.set({ ...v.settings, patterns: !v.settings.patterns });
  expect(seen.quality).toHaveLength(before);
  v.set({ ...v.settings, quality: 'low' });
  expect([v.governor.scale, v.governor.given]).toEqual([1, 0]);
  expect(seen.ratio).toBe(QUALITY.low.maxDpr);
  expect(v.context.quality).toEqual(settingsFor('low', 3));
  expect(seen.small).toEqual([true]);
  // Low has no steps to take, so only the resolution may give way.
  play(6, 25);
  expect(v.governor.given).toBe(0);
  expect(v.governor.scale).toBeLessThan(1);
});

test('the model of a calling is let go of a minute after the last who has it has gone', async () => {
  const { v } = await view();
  const gone: string[] = [],
    had = new Set(['vophu', 'transu']);
  Object.assign(v, {
    metAt: new Map([
      ['vophu', 0],
      ['transu', 50_000],
    ]),
    calledAt: { vophu: 0, transu: 0 },
    actors: new Map([['far', { actor: { model: 'vophu' } }]]),
    assets: { has: (figure: string) => had.has(figure), drop: (figure: string) => had.delete(figure) },
    cast: { forget: (figure: string) => gone.push(figure) },
  });
  v.letGo(59_000);
  // One who stands too far away to be drawn anew still wears it.
  v.letGo(61_000);
  expect(gone).toEqual([]);
  v.actors.clear();
  v.letGo(61_000);
  expect([gone, [...had]]).toEqual([['vophu'], ['transu']]);
  // The next one is asked for at once.
  expect(v.calledAt).toEqual({ transu: 0 });
  v.letGo(200_000);
  expect(gone).toEqual(['vophu', 'transu']);
});
