/** Real browser frame cadence and time to the first controllable world frame, in temporary profiles. */
import { strict as assert } from 'node:assert';
import { mkdirSync, appendFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { setTimeout as wait } from 'node:timers/promises';
import { launch } from './world-browser.mjs';
import { battleBudget } from './world-budget.mjs';
import { until } from './world-fixture.mjs';
import { drive, read, radius } from './world-bots.mjs';
import { places } from '../../src/world/shore.ts';

const { values } = parseArgs({
  options: {
    seconds: { type: 'string', default: '30' },
    repeat: { type: 'string', default: '1' },
    participants: { type: 'string', default: '1' },
    profiles: { type: 'string', default: 'medium,low' },
    entry: { type: 'string', default: '0' },
    log: { type: 'string', default: 'profile-' + Date.now() },
  },
});
const seconds = Number(values.seconds),
  repeat = Number(values.repeat),
  profiles = values.profiles.split(','),
  entries = Number(values.entry);
assert([repeat, seconds, entries].every((n) => Number.isSafeInteger(n) && n >= 0));
assert(profiles.every((k) => k === 'medium' || k === 'low') && /^[a-zA-Z0-9_-]+$/.test(values.log));
const percentile = (a, p = 0.95) => [...a].sort((x, y) => x - y)[Math.ceil(a.length * p) - 1] ?? 0;
const round = (n) => Math.round(n * 100) / 100;
const participants = Number(values.participants);
assert(Number.isSafeInteger(participants) && participants >= 1 && participants <= 30);
mkdirSync('artifacts/world-play', { recursive: true });
function log(row) {
  console.log(JSON.stringify(row));
  appendFileSync(
    'artifacts/world-play/' + values.log + '.jsonl',
    JSON.stringify({ at: new Date().toISOString(), ...row }) + '\n',
  );
}
function monitor(level) {
  if (location.protocol !== 'http:') return;
  localStorage.setItem('hon-kiem.settings', JSON.stringify({ version: 1, chosen: { quality: level, adaptive: true } }));
  const probe = (window.probe = {
    active: false,
    calls: 0,
    alerts: [],
    missed: 0,
    cadence: [],
    steps: [],
    draws: [],
    start: 0,
    ready: 0,
    slow: [],
    taskTiming: PerformanceObserver.supportedEntryTypes.includes('longtask'),
    tasks: [],
  });
  // A warning is issued synchronously while taking a frame. Measure dispatch to Web Audio,
  // not speaker latency. The 620 ms recipe is unique in the current bank.
  let arrival;
  const Socket = window.WebSocket;
  window.WebSocket = class extends Socket {
    constructor(...args) {
      super(...args);
      this.addEventListener('message', () => { arrival = performance.now(); });
    }
  };
  const source = AudioBufferSourceNode.prototype, play = source.start;
  source.start = function (...args) {
    if (probe.active && arrival && Math.abs(this.buffer?.duration - 0.62) < 0.001)
      probe.alerts.push(performance.now() - arrival);
    return play.apply(this, args);
  };
  if (probe.taskTiming) {
    new PerformanceObserver((list) => {
      if (!probe.active) return;
      for (const task of list.getEntries()) probe.tasks.push({ start: task.startTime, duration: task.duration });
    }).observe({ type: 'longtask' });
  }
  let stamp, ts;
  document.addEventListener('submit', () => (probe.start = performance.now()), true);
  const gl = WebGL2RenderingContext.prototype;
  for (const key of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) {
    const draw = gl[key];
    gl[key] = function (...args) {
      probe.calls++;
      return draw.apply(this, args);
    };
  }
  const tick = (t) => {
    const now = performance.now();
    if (probe.start && !probe.ready && probe.calls && document.querySelector('.world .vitals')) {
      probe.ready = now - probe.start;
      const canvas = document.querySelector('.world-stage canvas');
      const gl = canvas.getContext('webgl2');
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      probe.gpu = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
      probe.size = [canvas.width, canvas.height, window.devicePixelRatio];
    }
    // Do not report a skipped draw as a fast frame. Its time belongs to the next draw.
    if (probe.active && !probe.calls) {
      probe.missed++;
      requestAnimationFrame(tick);
      return;
    }
    if (probe.active && stamp) {
      probe.cadence.push(now - stamp);
      probe.steps.push(t - ts);
      probe.draws.push(probe.calls);
      if (now - stamp >= 50) {
        probe.slow.push({ at: stamp, ms: now - stamp, raf: t - ts, draws: probe.calls, hidden: document.hidden });
      }
    }
    stamp = now;
    ts = t;
    probe.calls = 0;
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}
async function stats(page) {
  await page.waitForFunction(() => window.probe.ready > 0);
  return await page.evaluate(() => {
    const { gpu, size, ready, start } = window.probe;
    const models = performance.getEntriesByType('resource').filter((e) => e.name.includes('.glb?'));
    return {
      gpu,
      size,
      ms: Math.round(ready),
      navigationMs: Math.round(start + ready),
      models: models.length,
      distinct: new Set(models.map((e) => e.name)).size,
      transferred: models.reduce((s, e) => s + e.transferSize, 0),
      memory: performance.memory?.usedJSHeapSize,
    };
  });
}
async function entry(f, trial, account) {
  const p = await f.play(account, {
    prepare: async (page) => {
      await page.addInitScript(monitor, 'medium');
      const cdp = await page.context().newCDPSession(page);
      await cdp.send('Network.enable');
      await cdp.send('Network.emulateNetworkConditions', {
        offline: false,
        latency: 50,
        downloadThroughput: 25e6 / 8,
        uploadThroughput: 25e6 / 8,
        connectionType: 'wifi',
      });
    },
  });
  try {
    const first = await stats(p.page);
    await p.page.goto('about:blank');
    await p.page.goto(f.origin + '/?world');
    await p.page.locator('form .button--primary').click();
    await p.page.locator('.world .vitals').waitFor();
    const cached = await stats(p.page);
    log({ trial, first, cached });
    assert.equal(first.models, first.distinct, 'Model downloaded more than once');
    assert.equal(cached.models, cached.distinct);
    return { first, cached };
  } finally {
    await p.page.goto('about:blank');
    await p.context.close();
  }
}
async function battle(run, level) {
  const cadence = [],
    draws = [],
    steps = [];
  let measured = 0,
    rounds = 0,
    missed = 0,
    revived = 0,
    casts = 0,
    wins = 0,
    start;
  // Gate cooldown lasts four minutes. Sample successive real fights in clean instances so idle time
  // cannot improve combat percentiles. Count all frames from the first attack to a win, death or timeout.
  while (measured < seconds * 1000) {
    const f = await launch(),
      bots = [];
    let timer;
    try {
      const account = await f.server.create('Khảo ' + run + level, { x: places.gate.x + 1.5, z: places.gate.z - 1.2 }, [
        'shrine',
        'bridge',
        'bamboo',
      ]);
      const touch = level === 'low';
      const p = await f.play(account, {
        touch,
        width: touch ? 844 : 1280,
        height: touch ? 390 : 720,
        prepare: (page) => page.addInitScript(monitor, level),
      });
      const { page } = p;
      start = { ...(await stats(page)), areaPreview: !!p.frame.areaPreview };
      if (rounds === 0)
        log({
          browser: f.browser.version(),
          node: process.version,
          platform: process.platform,
          run,
          level,
          participants,
          ...start,
        });
      assert.equal(start.models, start.distinct);
      for (let i = 1; i < participants; i++) {
        const other = await f.server.create('Phụ ' + i, radius(places.gate, i * 2.4, 2.4), ['shrine', 'bridge', 'bamboo']);
        bots.push(await f.server.connect(other, read));
      }
      if (bots.length) timer = setInterval(() => bots.forEach((b, i) => drive(b, i, 'gate')), 50);
      await until(() => p.frame.gate.phase === 'fight', 'Gate did not start', 35000);
      assert.equal(p.frame.online, participants);
      await page.evaluate(() => {
        window.probe.begin = performance.now();
        window.probe.active = true;
      });
      const begin = performance.now();
      while (performance.now() - begin + measured < seconds * 1000 && p.frame.gate.phase === 'fight' && !p.frame.dead) {
        await page.keyboard.press('j');
        if (!p.frame.cast) {
          await page.keyboard.press('e');
          casts++;
        }
        await wait(200);
      }
      const data = await page.evaluate(() => {
        window.probe.active = false;
        return window.probe;
      });
      const elapsed = data.cadence.reduce((a, b) => a + b, 0);
      assert(elapsed > 0 && p.epochs === 1);
      cadence.push(...data.cadence);
      missed += data.missed;
      draws.push(...data.draws);
      steps.push(...data.steps);
      rounds++;
      measured += elapsed;
      if (p.frame.dead) revived++;
      if (p.hero.xp) wins++;
      log({
        level,
        run,
        participants,
        rounds,
        measured: round(measured / 1000),
        frames: data.cadence.length,
        p95: round(percentile(data.cadence)),
        slow: data.slow.length,
        slowest: data.slow
          .sort((a, b) => b.ms - a.ms)
          .slice(0, 5)
          .map((v) => ({
            second: round((v.at - data.begin) / 1000),
            ms: round(v.ms),
            raf: round(v.raf),
            draws: v.draws,
            hidden: v.hidden,
            // Report only the duration inside this interval. A long task can straddle two frames.
            mainThreadMs: data.taskTiming
              ? round(
                  data.tasks.reduce(
                    (total, task) =>
                      total + Math.max(0, Math.min(task.start + task.duration, v.at + v.ms) - Math.max(task.start, v.at)),
                    0,
                  ),
                )
              : null,
          })),
        warnings: data.alerts.length,
        warningMaxMs: data.alerts.length ? round(Math.max(...data.alerts)) : null,
        deaths: revived,
        wins,
      });
      await p.shot('profile-' + participants + '-' + level);
    } finally {
      clearInterval(timer);
      for (const bot of bots) bot.ws.terminate();
      await f.stop();
    }
  }
  const draws95 = percentile(draws);
  const frame95 = percentile(cadence);
  const result = {
    run,
    level,
    participants,
    seconds,
    ...start,
    frames: cadence.length,
    avgFPS: round((cadence.length * 1000) / measured),
    frame50: round(percentile(cadence, 0.5)),
    frame95: round(frame95),
    frame99: round(percentile(cadence, 0.99)),
    frameMax: round(Math.max(...cadence)),
    over50ms: cadence.filter((ms) => ms >= 50).length,
    over100ms: cadence.filter((ms) => ms >= 100).length,
    raf95: round(percentile(steps)),
    draws95,
    missed,
    measured: round(measured / 1000),
    ...battleBudget(level, participants, draws95, frame95, seconds),
    rounds,
    deaths: revived,
    casts,
    wins,
  };
  log(result);
  assert(result.frames > 0 && result.casts > 0);
  if (result.failed) process.exitCode = 1;
}
for (let i = 1; i <= repeat && seconds; i++) for (const profile of profiles) await battle(i, profile);
if (entries) {
  const f = await launch();
  try {
    log({ browser: f.browser.version(), node: process.version, platform: process.platform });
    const results = [];
    const account = await f.server.create('Bạch Trà');
    for (let t = 1; t <= entries; t++) results.push(await entry(f, t, account));
    const firstP95 = percentile(results.map((r) => r.first.ms));
    const cachedP95 = percentile(results.map((r) => r.cached.ms));
    const withinBudget = firstP95 <= 8000 && cachedP95 <= 3000;
    log({
      entries,
      firstP95,
      cachedP95,
      withinBudget,
      firstNavigationP95: percentile(results.map((r) => r.first.navigationMs)),
      cachedNavigationP95: percentile(results.map((r) => r.cached.navigationMs)),
    });
    if (entries >= 30 && !withinBudget) process.exitCode = 1;
  } finally {
    await f.stop();
  }
}
