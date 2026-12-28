/** Real browser + server timing on one clock. Hooks exist only in these disposable Vite builds. */
import { strict as assert } from 'node:assert';
import { appendFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { build } from 'vite';
import { launch } from './world-browser.mjs';
import { until } from './world-fixture.mjs';
import { places } from '../../src/world/shore.ts';
import { clockMs } from '../../server/world/timing.ts';

const args = Object.fromEntries(process.argv.slice(2).map((v) => v.slice(2).split('=')));
const count = Number(args.count ?? 200);
const latencies = (args.rtt ?? '0,50,100,180').split(',').map(Number);
const noise = (args.jitter ?? '0,20').split(',').map(Number);
const label = args.log ?? 'response';
assert(/^[\w-]+$/.test(label) && Number.isSafeInteger(count) && count >= 4);
assert([...latencies, ...noise].every((v) => Number.isSafeInteger(v) && v >= 0 && v <= 500));
const out = 'artifacts/world-play/' + label;
const serverDir = 'artifacts/world-probe/server',
  webDir = 'artifacts/world-probe/client';

function hooks() {
  // The observer stamps a real strike, not its scheduled time or a frame sent up to three ticks later.
  const inserts = [
    [
      '/src/world/zone.ts',
      /private strike\(m: Mob\)\s*\{/,
      'if(m.kind==="dummy")this.traceHit={tick:this.t,at:Number(process.hrtime.bigint()/1000n)/1000};',
    ],
    ['/src/world/zone.ts', /const \{ x, z, keys \} = p.input;/, 'if(keys&key.slash)p.traceInput=t;'],
    [
      '/server/world/region.ts',
      /const p = c\.p;(?=\s*if \(m\.op === 'remove'\))/,
      "if(m.op==='latency')p.tracePongs=(p.tracePongs??0)+1;",
    ],
    [
      '/server/world/interest.ts',
      /op: 'frame',/,
      'trace:{at:Number(process.hrtime.bigint()/1000n)/1000,hit:zone.traceHit,press:p.traceInput,lag:p.latency,pongs:p.tracePongs??0,guard:p.guard},',
    ],
    ['/src/render/worldView.ts', /this\.effects\.receive\(frame\.events,\s*self\);/, 'window.combatTrace.note(frame);'],
    ['/src/render/worldView.ts', /this\.drawFx\(dt\);/, 'window.combatTrace.draw(frame,local,link.actors);'],
  ];
  return {
    name: 'local-response-clock',
    enforce: 'pre',
    transform(source, id) {
      let code = source;
      for (const [file, pattern, value] of inserts) {
        if (!id.endsWith(file)) continue;
        assert(pattern.test(code), 'Missing trace location ' + pattern);
        code = code.replace(pattern, (match) => match + '\n' + value + '\n');
      }
      if (code !== source) return code;
    },
  };
}
await build({
  configFile: false,
  publicDir: false,
  logLevel: 'error',
  plugins: [hooks()],
  build: {
    ssr: 'server/world/main.ts',
    target: 'node24',
    outDir: serverDir,
    emptyOutDir: true,
    rollupOptions: { output: { entryFileNames: 'main.mjs' } },
  },
});
process.env.VITE_WORLD = '1';
await build({ plugins: [hooks()], logLevel: 'error', build: { outDir: webDir, emptyOutDir: true } });
mkdirSync('artifacts/world-play', { recursive: true });
writeFileSync(out + '.jsonl', '');

// OS wall time can slew during a run. Map performance.now() onto the region's
// monotonic clock via the local browser control channel, outside the simulated wire.
async function calibrate(page) {
  let best;
  for (let i = 0; i < 9; i++) {
    const start = clockMs();
    const browser = await page.evaluate(() => performance.now());
    const end = clockMs();
    const probe = { offset: (start + end) / 2 - browser, error: (end - start) / 2 + 0.1 };
    if (!best || probe.error < best.error) best = probe;
  }
  return best;
}

function trace({ rtt, jitter, count }) {
  // Bidirectional delay with bounded jitter. Preserve WebSocket ordering in each direction.
  let shift = 0;
  const now = () => performance.now() + shift;
  const wire = (seed) => {
    let last = 0;
    return (fn) => {
      seed = (1664525 * seed + 1013904223) >>> 0;
      const t = performance.now();
      last = Math.max(last, t, t + rtt / 2 + jitter * (seed / 2 ** 32 - 0.5));
      if (last > t) setTimeout(fn, last - t);
      else fn();
    };
  };
  const Native = window.WebSocket;
  window.WebSocket = class extends Native {
    up = wire(591);
    down = wire(984);
    set onmessage(handler) {
      super.onmessage = (evt) => this.down(() => handler.call(this, evt));
    }
    send(data) {
      this.up(() => {
        if (this.readyState === Native.OPEN) super.send(data);
      });
    }
  };
  const samples = [],
    effects = [];
  let last = 0,
    active = false,
    duplicates = 0;
  // Use server time solely to drive the same mix of input offsets at every RTT.
  // One early attack, two valid guards and one press close to the deadline.
  const offsets = [6, 12, 23, 2];
  window.combatTrace = {
    samples,
    enable(offset) {
      shift = offset;
      active = true;
    },
    get duplicates() {
      return duplicates;
    },
    note(f) {
      if (!active) return;
      const hit = f.trace.hit;
      for (const e of f.events) {
        if (e.remote || !hit || !(e.type === 'parry' || (e.type === 'hit' && e.hurt))) continue;
        const row = samples.find((a) => a.tick === hit.tick);
        if (!row) continue;
        if (row.contact) {
          duplicates++;
          continue;
        }
        row.contact = hit.at;
        row.outcome = e.type === 'parry' ? (e.amount ? 'perfect' : 'guard') : 'miss';
        row.guard = f.trace.guard;
        row.compensated = f.trace.lag;
        effects.push(row);
      }
    },
    draw(f, local, actors) {
      if (!active) return;
      const t = now();
      for (const e of effects.splice(0)) e.feedback = t - e.contact;
      const prev = samples.at(-1);
      if (prev?.press) {
        if (prev.pose === undefined && (local.anim === 'guard' || local.anim.startsWith('slash_'))) {
          prev.pose = t - prev.press;
          prev.animation = local.anim;
        }
        if (f.trace.press > prev.tick - 40) prev.received = f.trace.press;
      }
      if (samples.length >= count || !f.held) return;
      const warn = [...actors.values()].find((a) => a.kind === 'dummy')?.warn;
      if (!warn || warn <= last) return;
      last = warn;
      const target = f.trace.at + ((warn - f.tick) * 1000) / 60;
      const a = { tick: warn, offset: offsets[samples.length % offsets.length], warningAt: t };
      samples.push(a);
      const key = (type) =>
        window.dispatchEvent(new KeyboardEvent(type, { code: 'KeyJ', key: 'j', bubbles: true, cancelable: true }));
      setTimeout(
        () => {
          a.press = now();
          key('keydown');
          setTimeout(() => key('keyup'), 38);
        },
        Math.max(0, target - t - (a.offset * 1000) / 60),
      );
    },
  };
}
const pct = (values, p) => [...values].sort((a, b) => a - b)[Math.ceil(values.length * p) - 1];
const fix = (n) => Math.round(n * 100) / 100;
for (const rtt of latencies)
  for (const jitter of noise) {
    const f = await launch({ serverBundle: serverDir + '/main.mjs', webDir });
    let timer;
    try {
      const hero = await f.server.create('Thử đỡ', { x: places.dummy.x - 0.5, z: places.dummy.z + 1.2, auto: false });
      const p = await f.play(hero, { prepare: (page) => page.addInitScript(trace, { rtt, jitter, count }) });
      const { page } = p;
      await until(() => p.frame.trace?.at && (!rtt || p.frame.trace.lag > 0), 'No latency sample', 13000);
      // Playwright sees the server's frames before the emulated downlink.
      // Start only when the training interaction is available on the rendered HUD.
      const training = page.locator('.world-actions button').filter({ hasText: 'Luyện đỡ đòn' });
      await training.waitFor({ state: 'visible', timeout: 6000 });
      // The welcome ping includes page startup. Log it separately and wait for one
      // periodic ping after the HUD is ready, even at 0 ms. Keep all training inputs.
      const { pongs, lag: startupLag } = p.frame.trace;
      await until(() => p.frame.trace?.pongs > pongs, 'No in-game latency sample', 13000);
      const playLag = p.frame.trace.lag;
      console.log('Compensation in ticks', { rtt, jitter, startupLag, playLag });
      const origin = await calibrate(page);
      let drift = 0,
        error = origin.error;
      await page.evaluate((offset) => window.combatTrace.enable(offset), origin.offset);
      const train = () => page.keyboard.press('c', { delay: 62 });
      await training.click({ timeout: 6000 });
      await until(() => p.frame.held, 'Dummy not active', 4000).catch(async (cause) => {
        await p.shot(label + '-training-failure');
        throw Error('Training was not confirmed at ' + rtt + '/' + jitter + ' ms. ' + p.messages.slice(-2).join(', '), { cause });
      });
      timer = setInterval(() => train().catch(() => {}), 23000);
      let n = 0,
        last = Date.now();
      await until(
        async () => {
          const m = await page.evaluate(
            () => window.combatTrace.samples.filter((v) => v.contact && v.received && v.feedback !== undefined).length,
          );
          if (m !== n) {
            last = Date.now();
            n = m;
            if (n % 20 === 0 || n === count) {
              const check = await calibrate(page);
              drift = Math.max(drift, Math.abs(check.offset - origin.offset));
              error = Math.max(error, check.error);
              console.log(new Date().toISOString(), { rtt, jitter, n, drift: fix(drift), error: fix(error) });
            }
          }
          if (Date.now() - last > 11000)
            throw Error(
              'Missing input or feedback ' + JSON.stringify(await page.evaluate(() => window.combatTrace.samples.slice(-3))),
            );
          return n === count;
        },
        'Incomplete training',
        count * 3050 + 15000,
        250,
      );
      const { samples, duplicates } = await page.evaluate(() => ({
        samples: window.combatTrace.samples,
        duplicates: window.combatTrace.duplicates,
      }));
      writeFileSync(out + '-' + rtt + '-' + jitter + '.json', JSON.stringify(samples, null, 2));
      const poses = samples.map((v) => v.pose).filter(Number.isFinite);
      const feedback = samples.map((v) => v.feedback);
      // Same cohort as timing.test.ts. Compare each on-time press to the zero-lag
      // outcome for its own offset, so changing the mix of late presses cannot
      // improve the result. These are the specified windows for a level-one hero.
      const valid = samples.filter((v) => v.received <= v.tick && v.offset >= 0 && v.offset <= 16);
      const reference = valid.filter((v) => v.offset <= 7).length;
      const perfect = valid.filter((v) => v.outcome === 'perfect').length;
      const late = samples.filter((v) => v.received > v.tick);
      const summary = {
        rtt,
        jitter,
        count,
        startupLag,
        playLag,
        clockDrift: fix(drift),
        clockError: fix(error),
        poses: poses.length,
        duplicates,
        pose50: fix(pct(poses, 0.5)),
        pose95: fix(pct(poses, 0.95)),
        pose99: fix(pct(poses, 0.99)),
        feedbackMin: fix(Math.min(...feedback)),
        feedback50: fix(pct(feedback, 0.5)),
        feedback95: fix(pct(feedback, 0.95)),
        feedback99: fix(pct(feedback, 0.99)),
        feedbackMax: fix(Math.max(...feedback)),
        warning05: fix(
          pct(
            samples.map((v) => v.contact - v.warningAt),
            0.05,
          ),
        ),
        lateWarnings: samples.filter((v) => v.warningAt >= v.contact - 280).length,
        lateInputs: late.length,
        lateParries: late.filter((v) => v.outcome !== 'miss').length,
        valid: valid.length,
        expectedPerfect: reference,
        validPerfect: perfect,
        deltaPoints: valid.length ? fix((100 * (perfect - reference)) / valid.length) : null,
        ...Object.fromEntries(['perfect', 'guard', 'miss'].map((k) => [k, samples.filter((v) => v.outcome === k).length])),
      };
      summary.pass =
        error <= 1 &&
        drift <= 1 &&
        Math.min(...feedback) >= 0 &&
        !duplicates &&
        poses.length === count &&
        summary.pose95 <= 50 &&
        (rtt > 100 || summary.feedback95 <= 120) &&
        summary.lateWarnings === 0 &&
        summary.lateParries === 0 &&
        (rtt !== 100 || (valid.length > 0 && Math.abs(perfect - reference) / valid.length <= 0.05)) &&
        summary.perfect > 0 &&
        summary.miss > 0;
      console.log(JSON.stringify(summary));
      appendFileSync(out + '.jsonl', JSON.stringify(summary) + '\n');
      if (!summary.pass) process.exitCode = 1;
    } finally {
      clearInterval(timer);
      await f.stop();
    }
  }
