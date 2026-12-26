/** What each pass of a frame costs: draw calls, triangles and, while somebody asks for it, time on the graphics card. */
import { WebGLRenderTarget, type WebGLRenderer } from 'three';

/** In the order in which a frame ends them. */
export const PASSES = ['mirror', 'shadow', 'scene', 'bloom', 'grade'] as const;
export type PassName = (typeof PASSES)[number];

export interface PassCost {
  calls: number;
  triangles: number;
  /** Milliseconds on the graphics card, or null if they are not known. */
  gpuMs: number | null;
}

export type PassCosts = Readonly<Record<PassName, Readonly<PassCost>>>;

/** The part of EXT_disjoint_timer_query_webgl2 that is used here. TypeScript does not know it. */
interface TimerExtension {
  readonly TIME_ELAPSED_EXT: number;
  readonly GPU_DISJOINT_EXT: number;
}

/** A clock that has run from the start of a frame to the end of this pass. */
interface Timing {
  readonly query: WebGLQuery;
  readonly pass: PassName;
}

/** Answers come a few frames late. With more than this many outstanding, none will. */
const PATIENCE = 120;
/** One frame in so many is timed. The others run on undisturbed. */
const EVERY = 6;
/** So many answers for each pass are kept, and so many are needed to say anything. */
const KEPT = 9;
const NEEDED = 3;

const tally = <T>(value: () => T) => Object.fromEntries(PASSES.map((pass) => [pass, value()])) as Record<PassName, T>;

const median = (values: readonly number[]) => [...values].sort((a, b) => a - b)[values.length >> 1];

/**
 * `begin` and `end` enclose a pass, and may be nested: three draws the shadows in the middle of the main pass. What
 * is drawn counts for the innermost one. Counting costs a few subtractions a frame. The clock runs only while `timing`.
 *
 * A graphics card works on several passes at once, and on more than one frame. A clock for each pass would count the
 * same moment several times, and the wait for whatever came before. So there is a single one. It starts with a frame,
 * once the card has nothing else of ours to do, and stops after another pass every time. What a pass costs is how much
 * later than the one before it the clock stops, so the passes always add up to the whole frame. Other programs that use
 * the card still show in the figures.
 */
export class PassMeter {
  private readonly counts = tally(() => ({ calls: 0, triangles: 0 }));
  private readonly open: PassName[] = [];
  /** What the renderer had counted when it was last asked. */
  private calls = 0;
  private triangles = 0;
  /** The passes this frame has ended so far, and those of the frame before. */
  private ended: PassName[] = [];
  private order: PassName[] = [];

  private readonly gl: WebGL2RenderingContext;
  private clock: TimerExtension | null = null;
  /** Where the clock is to stop in this frame, and which of the passes that is. */
  private running: Timing | null = null;
  private turn = 0;
  private frame = 0;
  /** Something to wait for: a single pixel, drawn after everything else and read back. */
  private last: WebGLRenderTarget | null = null;
  private readonly pixel = new Uint8Array(4);
  /** Milliseconds this frame has stood still for the clock. They are not the game's. */
  waited = 0;
  private readonly waiting: Timing[] = [];
  /** Milliseconds from the start of a frame to the end of each pass, the latest last. */
  private readonly stops = tally((): number[] => []);

  constructor(private readonly renderer: WebGLRenderer) {
    this.gl = renderer.getContext() as WebGL2RenderingContext;
    this.watchShadows();
  }

  get timing(): boolean {
    return this.clock !== null;
  }

  /** Stays off where the browser has no such clock. */
  set timing(on: boolean) {
    if (on === this.timing) return;
    if (on) this.clock = this.gl.getExtension('EXT_disjoint_timer_query_webgl2') as TimerExtension | null;
    else this.forget();
  }

  /** Before anything is drawn. */
  startFrame(): void {
    this.renderer.info.reset();
    this.calls = this.triangles = this.waited = 0;
    for (const pass of PASSES) this.counts[pass].calls = this.counts[pass].triangles = 0;
    const { ended, order } = this;
    this.ended = order;
    this.order = ended;
    // Another set of passes is another frame altogether.
    if (ended.length !== order.length || ended.some((pass, i) => pass !== order[i])) this.restart();
    order.length = 0;
    if (this.clock) this.collect(this.clock);
    if (this.clock && ended.length > 0 && this.frame++ % EVERY === 0) this.start(this.clock, ended[this.turn++ % ended.length]);
  }

  begin(pass: PassName): void {
    this.settle();
    this.open.push(pass);
  }

  end(): void {
    this.settle();
    const pass = this.open.pop();
    if (!pass) return;
    this.ended.push(pass);
    if (this.running?.pass === pass && this.clock) {
      this.gl.endQuery(this.clock.TIME_ELAPSED_EXT);
      this.waiting.push(this.running);
      this.running = null;
    }
  }

  /** The counts of the frame just drawn, and the time that a frame takes these days. */
  report(): PassCosts {
    const costs = tally<PassCost>(() => ({ calls: 0, triangles: 0, gpuMs: null }));
    for (const pass of PASSES) Object.assign(costs[pass], this.counts[pass]);
    const { ended, stops } = this;
    if (ended.length === 0 || ended.some((pass) => stops[pass].length < NEEDED)) return costs;
    let before = 0;
    for (const pass of ended) {
      const stop = Math.max(before, median(stops[pass]));
      costs[pass].gpuMs = stop - before;
      before = stop;
    }
    return costs;
  }

  /** What has been timed so far no longer holds. */
  restart(): void {
    for (const pass of PASSES) this.stops[pass].length = 0;
  }

  /** The graphics card was reset, and three has made itself new parts. */
  onContextRestored(): void {
    const { timing } = this;
    // They went with the old context. The new one does not know them, and complains when it is told to delete them.
    this.waiting.length = 0;
    this.running = null;
    this.last = null;
    this.forget();
    this.watchShadows();
    this.timing = timing;
  }

  dispose(): void {
    this.forget();
  }

  /** The shadows have no pass that could be enclosed from outside. three also knocks here when there are none to draw. */
  private watchShadows(): void {
    const { shadowMap } = this.renderer;
    const render = shadowMap.render.bind(shadowMap);
    shadowMap.render = (lights, scene, camera) => {
      const due = lights.length > 0 && (shadowMap.autoUpdate || shadowMap.needsUpdate);
      if (due) this.begin('shadow');
      render(lights, scene, camera);
      if (due) this.end();
    };
  }

  /** Whatever has been drawn since the last time belongs to the pass that was under way. */
  private settle(): void {
    const { calls, triangles } = this.renderer.info.render;
    const pass = this.open.at(-1);
    if (pass) {
      this.counts[pass].calls += calls - this.calls;
      this.counts[pass].triangles += triangles - this.triangles;
    }
    this.calls = calls;
    this.triangles = triangles;
  }

  private start(clock: TimerExtension, pass: PassName): void {
    const { gl, running } = this;
    // The last frame never came to the pass it was meant to stop at.
    if (running) {
      gl.endQuery(clock.TIME_ELAPSED_EXT);
      gl.deleteQuery(running.query);
    }
    this.waitForCard();
    const query = gl.createQuery();
    this.running = query && { query, pass };
    if (query) gl.beginQuery(clock.TIME_ELAPSED_EXT, query);
  }

  /** Waits until the card has done all it was given. `gl.finish()` promises that too, but browsers do not keep it. */
  private waitForCard(): void {
    const { renderer } = this;
    const from = performance.now();
    this.last ??= new WebGLRenderTarget(1, 1, { depthBuffer: false });
    renderer.setRenderTarget(this.last);
    renderer.clear();
    renderer.readRenderTargetPixels(this.last, 0, 0, 1, 1, this.pixel);
    renderer.setRenderTarget(null);
    this.waited = performance.now() - from;
  }

  private collect(clock: TimerExtension): void {
    const { gl, waiting } = this;
    // Something else, such as a laptop changing its pace, has spoilt every clock that was running.
    const spoilt = Boolean(gl.getParameter(clock.GPU_DISJOINT_EXT));
    while (waiting.length > 0) {
      const { query, pass } = waiting[0];
      if (!gl.getQueryParameter(query, gl.QUERY_RESULT_AVAILABLE)) break;
      if (!spoilt) {
        const stops = this.stops[pass];
        stops.push((gl.getQueryParameter(query, gl.QUERY_RESULT) as number) / 1e6);
        if (stops.length > KEPT) stops.shift();
      }
      gl.deleteQuery(query);
      waiting.shift();
    }
    if (waiting.length > PATIENCE) this.forget();
  }

  private forget(): void {
    const { gl, clock, running, waiting } = this;
    if (running && clock) gl.endQuery(clock.TIME_ELAPSED_EXT);
    for (const { query } of running ? [...waiting, running] : waiting) gl.deleteQuery(query);
    waiting.length = 0;
    this.running = null;
    this.clock = null;
    this.last?.dispose();
    this.last = null;
    this.restart();
  }
}
