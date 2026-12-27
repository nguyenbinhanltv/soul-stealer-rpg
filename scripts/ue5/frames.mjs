// Offline measurement of the production web bundle. The per-tick reference comes from U01.
import { strict as assert } from 'node:assert';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from 'playwright';
import { preview } from 'vite';

const source = 'artifacts/ue5/u01';
const out = 'artifacts/ue5/frames';
const sha = data => createHash('sha256').update(data).digest('hex');
const meta = JSON.parse(readFileSync('docs/ue5/ordinary-12345.json', 'utf8'));
const tape = readFileSync('docs/ue5/ordinary-12345.tape');
const log = readFileSync(join(source, 'ticks.ndjson'), 'utf8');
assert.equal(sha(log), meta.traceSha256);
assert.equal(sha(tape), meta.tapeSha256);
assert.equal(sha(readFileSync('dist/rules.js')), meta.rulesSha256);
const expected = log.trim().split('\n').map(line => {
  const { input, events, state } = JSON.parse(line);
  return sha(JSON.stringify({ input, events, state }));
});
mkdirSync(out, { recursive: true });
process.env.BOARD_FILE = ':memory:';
const server = await preview({ logLevel: 'error', preview: { host: '127.0.0.1', port: 0 } });
let browser;
try {
  const args = process.platform === 'darwin' ? ['--use-angle=metal', '--enable-gpu'] : [];
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM, args });
  const url = server.resolvedUrls.local[0];
  for (const mode of ['30', '60', '120', 'hitch', 'wall']) {
    const page = await browser.newPage({ viewport: { width: 480, height: 270 }, deviceScaleFactor: 1 });
    await page.route('**/*', route => {
      const req = route.request();
      if (req.url().startsWith(url + 'api/')) return route.fulfill({ status: 503, json: { error: 'down' } });
      return req.url().startsWith(url) && req.method() === 'GET' ? route.continue() : route.abort();
    });
    await page.addInitScript(() => {
      Object.defineProperty(window, '__HON_KIEM__', { configurable: true, set(api) {
        Object.defineProperty(window, '__HON_KIEM__', { configurable: true, value: api });
        const { app, hud } = api;
        app.adaptive = false;
        app.set({ quality: 'low' });
        const frame = app.frame.bind(app);
        app.frame = (...args) => { if (hud.get().screen !== 'title') return frame(...args); };
      } });
    });
    await page.goto(url + '?automation');
    await page.waitForFunction(() => window.__HON_KIEM__?.app.complete || window.__HON_KIEM__?.hud.get().error,
      null, { timeout: 260000 });
    const { frames, hashes } = await page.evaluate(async ({ bytes, seed, mode, ticks }) => {
      const { app, sim, hud } = window.__HON_KIEM__;
      if (hud.get().error) throw Error(hud.get().error);
      cancelAnimationFrame(app.raf);
      app.clearUp();
      app.accumulator = 0;
      const advance = sim.resumeTape(new Uint8Array(bytes), seed);
      app.setOut();
      const step = app.core.step, drain = sim.drainEvents, freeze = app.freeze.bind(app);
      const encoder = new TextEncoder(), sums = [], frames = [], initial = [];
      const serialize = (_, v) => v instanceof Set || v instanceof Map ? [...v] : v;
      let input, requests, busy = false;
      app.core.step = value => { input = { ...value }; step(value); };
      app.freeze = (seconds, weight) => { requests.push({ seconds, weight }); freeze(seconds, weight); };
      app.sim = { ...sim, step() {
        if (sim.state.tick >= ticks || !advance()) throw Error('unexpected end of tape');
        busy = true;
      }, drainEvents(reuse) {
        const batch = drain(reuse);
        // At 120 Hz a zero-step frame can consume runStart before tick 1.
        if (!busy && sim.state.tick === 0) initial.push(...structuredClone(batch));
        if (busy) {
          busy = false;
          const events = sim.state.tick === 1 ? [...initial, ...batch] : batch;
          const row = JSON.stringify({ input, events, state: sim.state }, serialize);
          sums.push(crypto.subtle.digest('SHA-256', encoder.encode(row))
            .then(x => Array.from(new Uint8Array(x), a => a.toString(16).padStart(2, '0')).join('')));
        }
        return batch;
      } };
      const raf = () => new Promise(done => requestAnimationFrame(done));
      let now = await raf();
      while (sim.state.tick < ticks && frames.length < 16000) {
        const from = sim.state.tick;
        let delta = mode === 'hitch' ? (frames.length === 100 ? 0.15 : 1 / 60) : 1 / Number(mode);
        if (mode === 'wall') {
          const next = await raf();
          delta = (next - now) / 1000;
          now = next;
        }
        const dt = Math.min(delta, 0.1, (ticks - from) / 60);
        requests = [];
        app.frame(dt, mode === 'wall');
        const { alpha, foeAlpha } = app.frameInfo;
        frames.push({ delta, dt, from, to: sim.state.tick, requests, hitstop: app.hitstop, alpha, foeAlpha });
      }
      return { frames, hashes: await Promise.all(sums) };
    }, { bytes: Array.from(tape), seed: meta.seed, mode, ticks: meta.ticks });
    assert.equal(hashes.length, meta.ticks);
    hashes.forEach((hash, i) => assert.equal(hash, expected[i], mode + ' tick ' + (i + 1)));
    writeFileSync(join(out, mode + '-frames.ndjson'), frames.map(f => JSON.stringify(f) + '\n').join(''));
    const rows = frames.map(f => [f.dt, f.from, f.to, f.hitstop, f.alpha, f.foeAlpha]);
    console.log({ mode, browser: browser.version(), frames: frames.length, sha256: sha(JSON.stringify(rows)) });
    await page.close();
  }
} finally {
  await browser?.close();
  await server.close();
}
