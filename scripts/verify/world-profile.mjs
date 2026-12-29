/** Real browser frame cadence and time to the first controllable world frame, in temporary profiles. With --guests
 * phone and --guests desk it plays three guests instead (level 1, level 8 and above 12,000 XP) at the dock and in a
 * fight, on a screen of that size, and writes one table and the pictures to artifacts/world-profile. It measures the
 * computer it runs on and no phone. */
import { strict as assert } from 'node:assert';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { cpus, loadavg, platform, release, totalmem } from 'node:os';
import { parseArgs } from 'node:util';
import { setTimeout as wait } from 'node:timers/promises';
import { graphics } from './memory.mjs';
import { launch, watched } from './world-browser.mjs';
import { battleBudget } from './world-budget.mjs';
import { until } from './world-fixture.mjs';
import { drive, read, radius } from './world-bots.mjs';
import { marks, offset, places } from '../../src/world/shore.ts';

const { values } = parseArgs({
  options: {
    seconds: { type: 'string', default: '30' },
    repeat: { type: 'string', default: '1' },
    participants: { type: 'string', default: '1' },
    profiles: { type: 'string', default: 'medium,low' },
    entry: { type: 'string', default: '0' },
    guests: { type: 'string', default: '' },
    log: { type: 'string', default: 'profile-' + Date.now() },
  },
});
const seconds = Number(values.seconds),
  repeat = Number(values.repeat),
  profiles = values.profiles.split(','),
  entries = Number(values.entry);
assert([repeat, seconds, entries].every((n) => Number.isSafeInteger(n) && n >= 0));
assert(values.guests.split(',').every((k) => ['', 'phone', 'desk'].includes(k)));
assert(profiles.every((k) => ['high', 'medium', 'low'].includes(k)) && /^[a-zA-Z0-9_-]+$/.test(values.log));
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
    triangles: 0,
    alerts: [],
    missed: 0,
    cadence: [],
    steps: [],
    draws: [],
    shapes: [],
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
      const at = key.startsWith('drawArrays') ? 2 : 1,
        copies = key.endsWith('Instanced') ? args.at(-1) : 1;
      if (args[0] === this.TRIANGLES) probe.triangles += (args[at] / 3) * copies;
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
      probe.shapes.push(probe.triangles);
      if (now - stamp >= 50) {
        probe.slow.push({ at: stamp, ms: now - stamp, raf: t - ts, draws: probe.calls, hidden: document.hidden });
      }
    }
    stamp = now;
    ts = t;
    probe.calls = probe.triangles = 0;
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}
async function observe(page, level) {
  await watched(page);
  await page.addInitScript(monitor, level);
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
/** One guest who enters over a line of 25 Mbit/s, and enters again with everything already in his cache. */
async function arrive(f, account, level, options = {}) {
  const p = await f.play(account, {
    ...options,
    prepare: async (page) => {
      await observe(page, level);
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
  const first = await stats(p.page);
  await p.page.goto('about:blank');
  await p.page.goto(f.origin + '/?world');
  await p.page.locator('form .button--primary').click();
  await p.page.locator('.world .vitals').waitFor();
  return { p, first, cached: await stats(p.page) };
}
async function entry(f, trial, account) {
  const { p, first, cached } = await arrive(f, account, 'medium');
  try {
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
    start,
    held;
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
        prepare: (page) => observe(page, level),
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
      held = await page.evaluate(() => window.__HON_KIEM__.world.memory.report());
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
    graphics: graphics(level, held),
    rounds,
    deaths: revived,
    casts,
    wins,
  };
  log(result);
  assert(result.frames > 0 && result.casts > 0);
  if (result.failed) process.exitCode = 1;
}
/** The three guests that the plan names, each at the dock and in a fight, on one kind of screen. */
async function guests(kind) {
  const folder = 'artifacts/world-profile';
  mkdirSync(folder, { recursive: true });
  const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trim();
  const quests = ['shrine', 'bridge', 'bamboo', 'gate', 'ferry', 'lake'];
  const people = [
    { name: 'Cấp 1', called: 'Lam', xp: 0, quests: [] },
    { name: 'Cấp 8', called: 'Mai', xp: 12000, quests },
    { name: 'Trên 12.000 XP', called: 'Trúc', xp: 20315, passed: 1, quests },
  ];
  const { level, ...screen } = {
    phone: { level: 'low', touch: true, width: 844, height: 390 },
    desk: { level: 'medium', touch: false, width: 1440, height: 900 },
  }[kind];
  const size = screen.width + 'x' + screen.height;
  const f = await launch({ features: 'all' }),
    rows = [];
  let gpu;
  const browser = f.browser.version();
  const create = async (name, at, { xp, passed = 0, quests }) => {
    const guest = await f.server.create(name, at, quests);
    const { hero } = (await f.db.connection.query('SELECT hero FROM world_character WHERE id=$1', [guest.id])).rows[0];
    if (xp) Object.assign(hero, { xp, ash: 4000, rootKnown: true, linked: true });
    hero.journey.book.passed = passed;
    await f.db.connection.query('UPDATE world_character SET hero=$1 WHERE id=$2', [hero, guest.id]);
    return guest;
  };
  /** Every picture that is drawn within these seconds, and one of them to keep. */
  const sample = async (p, ms, name) => {
    await p.page.evaluate(() => {
      const { probe } = window;
      for (const list of [probe.cadence, probe.draws, probe.shapes]) list.length = 0;
      probe.active = true;
    });
    await wait(ms);
    const { cadence, draws, shapes, size, held } = await p.page.evaluate(() => {
      window.probe.active = false;
      const { width, height } = document.querySelector('.world-stage canvas');
      return { ...window.probe, size: width + 'x' + height, held: window.__HON_KIEM__.world.memory.report() };
    });
    assert(cadence.length > 20, 'Only ' + cadence.length + ' pictures of ' + name);
    const picture = await p.page.screenshot({ path: folder + '/' + name + '.jpg', quality: 92 });
    return {
      drawn: size,
      frames: cadence.length,
      p50: round(percentile(cadence, 0.5)),
      p95: round(percentile(cadence)),
      draws: percentile(draws),
      triangles: Math.round(percentile(shapes)),
      graphics: graphics(level, held),
      picture: name + '.jpg',
      sha256: createHash('sha256').update(picture).digest('hex'),
    };
  };
  try {
    for (const [i, who] of people.entries()) {
      const label = 'guest-' + (i + 1) + '-',
        base = { guest: who.name, xp: who.xp, size, quality: level };
      const home = await create(who.called + ' Khê', { x: 0, z: 76 }, who);
      const { p, first, cached } = await arrive(f, home, level, screen);
      gpu = first.gpu;
      assert.equal(first.models, first.distinct, 'Model downloaded more than once');
      await wait(1500);
      // The models are fetched while he still reads the first page, so the wait after the tap is not all of it.
      const enter = { opened: first.navigationMs, first: first.ms, cached: cached.ms, bytes: first.transferred };
      rows.push({ ...base, place: 'Bến Đèn', ...enter, ...(await sample(p, 4000, label + 'dock-' + screen.width)) });
      await p.context.close();
      const camp = await create(who.called + ' Sơn', offset(marks('shore').camp0, 0, 3), who);
      const q = await f.play(camp, { ...screen, prepare: (page) => observe(page, level) });
      await until(() => q.frame.combat, 'Nobody fights', 25000);
      const cuts = setInterval(() => q.page.keyboard.press('j').catch(() => {}), 300);
      rows.push({ ...base, place: 'Giao tranh', ...(await sample(q, 5000, label + 'fight-' + screen.width)) });
      clearInterval(cuts);
      await q.context.close();
    }
  } finally {
    await f.stop();
  }
  const about = {
    date: new Date().toISOString(),
    commit: git('rev-parse', 'HEAD'),
    // What was measured may not be committed yet.
    changed: git('status', '--porcelain', '--', 'src', 'server').split('\n').filter(Boolean).length,
    machine: cpus()[0].model + ', ' + cpus().length + ' cores, ' + Math.round(totalmem() / 2 ** 30) + ' GB',
    system: platform() + ' ' + release(),
    load: loadavg().map(round),
    gpu,
    browser,
    network: '25 Mbit/s, 50 ms, emulated',
  };
  // The other kind of screen stays in the table as long as it was measured on the same commit.
  const file = folder + '/guests.json',
    kept = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : {};
  const all = Object.fromEntries(
    Object.entries({ ...kept, [kind]: { ...about, rows } }).filter(([, part]) => part.commit === about.commit),
  );
  const number = new Intl.NumberFormat('vi-VN');
  const head = [
    ...['Khách', 'Cỡ, chất lượng', 'Nơi', 'Tải mô hình', 'Mở trang tới khi chơi', 'Bấm vào tới khi chơi'],
    ...['Vào lại', 'Khung p50', 'Khung p95'],
    ...['Lệnh vẽ p95', 'Tam giác p95', 'Bộ nhớ đồ họa', 'Ảnh', 'SHA-256'],
  ];
  const lines = [all.phone, all.desk].flatMap((part) => part?.rows ?? []).map((r) => [
    r.guest,
    r.size + ', ' + (r.quality === 'low' ? 'thấp' : 'vừa'),
    r.place,
    r.bytes ? number.format(round(r.bytes / 1e6)) + ' MB' : '',
    ...[r.opened, r.first, r.cached].map((ms) => (ms ? number.format(ms) + ' ms' : '')),
    number.format(r.p50) + ' ms',
    number.format(r.p95) + ' ms',
    number.format(r.draws),
    number.format(r.triangles),
    number.format(r.graphics.total) + ' MB',
    r.picture,
    '`' + r.sha256.slice(0, 16) + '`',
  ]);
  const table = [head, head.map(() => '---'), ...lines].map((cells) => '| ' + cells.join(' | ') + ' |').join('\n');
  writeFileSync(file, JSON.stringify(all, null, 1) + '\n');
  writeFileSync(folder + '/guests.md', table + '\n');
  console.log(about);
  console.log(table);
  assert.equal(rows.length, 2 * people.length);
  assert.equal(new Set(rows.map((r) => r.sha256)).size, rows.length, 'Two pictures are the same');
}
if (values.guests) for (const kind of values.guests.split(',')) await guests(kind);
else for (let i = 1; i <= repeat && seconds; i++) for (const profile of profiles) await battle(i, profile);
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
