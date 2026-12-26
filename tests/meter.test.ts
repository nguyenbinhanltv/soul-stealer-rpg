/** The meter shares out what the renderer counts, and what the graphics card says about time. */
import type { WebGLRenderer, WebGLRenderTarget } from 'three';
import { describe, expect, it } from 'vitest';
import { PassMeter } from '../src/render/meter';

/** A renderer that only counts, and a graphics card that answers `late` frames later. */
function fake({ clock = true, late = 2 } = {}) {
  const render = { calls: 0, triangles: 0 };
  const queries = new Map<object, { ns: number; at: number }>();
  const busy = { started: 0, waits: 0 };
  const freed: object[] = [];
  let now = 0;
  /** Milliseconds of work the card has been given and nobody has waited for. */
  let queued = 0;
  let work = 0;
  let running: object | null = null;
  const gl = {
    QUERY_RESULT: 1,
    QUERY_RESULT_AVAILABLE: 2,
    disjoint: false,
    getExtension: () => (clock ? { TIME_ELAPSED_EXT: 3, GPU_DISJOINT_EXT: 4 } : null),
    getParameter: () => gl.disjoint,
    createQuery: () => ({}),
    deleteQuery: (query: object) => void (queries.delete(query), freed.push(query)),
    beginQuery(_: number, query: object) {
      if (running) throw new Error('two clocks at once');
      running = query;
      busy.started++;
      // TIME_ELAPSED starts when the GPU reaches the query in the command stream.
      work = 0;
    },
    endQuery() {
      if (!running) throw new Error('no clock is running');
      queries.set(running, { ns: work * 1e6, at: now });
      running = null;
    },
    getQueryParameter: (query: object, what: number) => (what === 1 ? queries.get(query)!.ns : queries.get(query)!.at + late <= now),
  };
  const draw = (calls: number, ms = 0) => {
    render.calls += calls;
    render.triangles += calls * 100;
    work += ms;
    queued += ms;
  };
  const makeShadows = () => ({ autoUpdate: true, needsUpdate: false, render: (lights: readonly unknown[]) => void (lights.length > 0 && draw(5, 1)) });
  const renderer = {
    info: { render, reset: () => Object.assign(render, { calls: 0, triangles: 0 }) },
    getContext: () => gl,
    setRenderTarget: (target: WebGLRenderTarget | null) => target?.addEventListener('dispose', () => freed.push(target)),
    clear() {},
    readRenderTargetPixels: () => {
      queued = 0;
      busy.waits++;
    },
    shadowMap: makeShadows(),
  };
  const meter = new PassMeter(renderer as unknown as WebGLRenderer);
  /** As three does it: every render, a blit too, asks for the shadows first. */
  const shadows = (lights: readonly unknown[]) => (renderer.shadowMap.render as (...args: unknown[]) => void)(lights, null, null);
  const frame = ({ mirror = true, cut = false } = {}) => {
    now++;
    meter.startFrame();
    if (mirror) {
      meter.begin('mirror');
      renderer.shadowMap.autoUpdate = false;
      draw(20, 2);
      renderer.shadowMap.autoUpdate = true;
      meter.end();
    }
    if (cut) return;
    meter.begin('scene');
    draw(1, 0.5);
    shadows(['sun']);
    draw(30, 7.5);
    meter.end();
    meter.begin('bloom');
    for (let i = 0; i < 11; i++) {
      shadows([]);
      draw(1, 0.2);
    }
    meter.end();
    meter.begin('grade');
    shadows([]);
    draw(1, 1);
    meter.end();
  };
  const play = (frames: number, options?: Parameters<typeof frame>[0]) => {
    for (let i = 0; i < frames; i++) frame(options);
  };
  const times = () => Object.fromEntries(Object.entries(meter.report()).map(([pass, { gpuMs }]) => [pass, gpuMs === null ? null : Math.round(gpuMs * 1000) / 1000]));
  return { meter, play, times, gl, render, queries, renderer, makeShadows, busy, freed };
}

const UNKNOWN = { mirror: null, shadow: null, scene: null, bloom: null, grade: null };
/** What the frame above takes. The shadows stop the clock before most of the scene, but after its first half millisecond. */
const TRUE = { mirror: 2, shadow: 1.5, scene: 7.5, bloom: 2.2, grade: 1 };

describe('the pass meter', () => {
  it('gives each pass its own, and the shadows theirs out of the middle of the scene', () => {
    const { meter, play, render, busy } = fake();
    play(2);
    const costs = meter.report();
    expect(costs).toEqual({
      mirror: { calls: 20, triangles: 2000, gpuMs: null },
      shadow: { calls: 5, triangles: 500, gpuMs: null },
      scene: { calls: 31, triangles: 3100, gpuMs: null },
      bloom: { calls: 11, triangles: 1100, gpuMs: null },
      grade: { calls: 1, triangles: 100, gpuMs: null },
    });
    expect(Object.values(costs).reduce((total, { calls }) => total + calls, 0)).toBe(render.calls);
    expect(busy).toEqual({ started: 0, waits: 0 });
  });

  it('finds out what each pass takes, not counting what the card still had to do before', () => {
    const { meter, play, times, busy } = fake();
    meter.timing = true;
    play(200);
    expect(times()).toEqual(TRUE);
    expect(busy.waits).toBe(0);
    expect(busy.started).toBeGreaterThan(0);
    expect(busy.started).toBeLessThan(200 / 5);
  });

  it('leaves nothing behind once nobody wants to know any more', () => {
    const { meter, play, times, queries, busy } = fake();
    meter.timing = true;
    play(200);
    meter.timing = false;
    expect(queries.size).toBe(0);
    const { started } = busy;
    play(50);
    expect(busy.started).toBe(started);
    expect(times()).toEqual(UNKNOWN);
  });

  it('starts afresh when a pass goes or comes, and copes with a frame that is cut short', () => {
    const { meter, play, times } = fake();
    meter.timing = true;
    play(200);
    play(2, { mirror: false });
    expect(times()).toEqual(UNKNOWN);
    play(200, { mirror: false });
    expect(times()).toEqual({ ...TRUE, mirror: null });
    for (let i = 0; i < 20; i++) {
      play(1, { cut: true });
      play(3);
    }
    play(200);
    expect(times()).toEqual(TRUE);
  });

  it('drops what was measured while the card changed its pace', () => {
    const { meter, play, times, gl } = fake();
    meter.timing = true;
    gl.disjoint = true;
    play(200);
    expect(times()).toEqual(UNKNOWN);
  });

  it('gives up on a card that never answers, and does without a clock where there is none', () => {
    const silent = fake({ late: Infinity });
    silent.meter.timing = true;
    silent.play(1000);
    expect(silent.meter.timing).toBe(false);
    expect(silent.queries.size).toBe(0);
    const without = fake({ clock: false });
    without.meter.timing = true;
    without.play(50);
    expect(without.meter.report().bloom).toEqual({ calls: 11, triangles: 1100, gpuMs: null });
  });

  it('finds the shadows again after the graphics card was reset, and goes on timing', () => {
    const { meter, play, times, renderer, makeShadows, freed } = fake({ late: 9 });
    meter.timing = true;
    play(3);
    renderer.shadowMap = makeShadows();
    meter.onContextRestored();
    // What belonged to the old one is gone, and must not be deleted in the new one.
    expect(freed).toEqual([]);
    play(200);
    expect(meter.report().shadow.calls).toBe(5);
    expect(times()).toEqual(TRUE);
  });
});
