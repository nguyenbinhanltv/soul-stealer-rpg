// Run from the repository root against a production build. See docs/web-perf-report.md.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { chromium } from 'playwright';
import { preview } from 'vite';
import { graphics } from './memory.mjs';

const [build = 'dist', folder = 'artifacts/profile', mode = 'timing'] = process.argv.slice(2);
if (!['timing', 'visual'].includes(mode)) throw new Error('Expected timing or visual');
const visual = mode === 'visual';
/** Whom the Tower is measured with. Anybody but the swordsman needs HK_TRY=tower_classes as well. */
const calling = process.env.HK_CALLING ?? 'sword';
const output = (name, data) => writeFileSync(join(folder, name), data);
mkdirSync(folder, { recursive: true });
process.env.BOARD_FILE = ':memory:';
const server = await preview({ logLevel: 'error', build: { outDir: resolve(build) }, preview: { host: '127.0.0.1', port: 4393 } });
let browser;
try {
  browser = await chromium.launch({
    executablePath: process.env.CHROMIUM,
    args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-dev-shm-usage', '--enable-precise-memory-info'],
  });
  const page = await browser.newPage({ viewport: { width: 480, height: 270 }, deviceScaleFactor: 1 });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  const cdp = await page.context().newCDPSession(page);
  await page.addInitScript((level) => {
    let seed = 9876;
    Math.random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
    // Bind the automation API before asset loading. Hold the title still during
    // late downloads so the two builds start combat with the same camera clock.
    Object.defineProperty(window, '__HON_KIEM__', { configurable: true, set(api) {
      Object.defineProperty(window, '__HON_KIEM__', { value: api, configurable: true });
      const { app, hud } = api;
      app.adaptive = false;
      app.set({ quality: level });
      const frame = app.frame.bind(app);
      window.render = frame;
      app.frame = (...args) => { if (!window.loadSample) return frame(...args); };
      const set = hud.set.bind(hud);
      hud.set = (patch) => {
        set(patch);
        if (patch.screen !== 'title' || window.loadSample) return;
        window.loadSample = {
          title: performance.now(),
          resources: performance.getEntriesByType('resource').map((e) => [e.name.split('/').pop(), e.encodedBodySize, e.decodedBodySize]),
          html: performance.getEntriesByType('navigation')[0].encodedBodySize,
        };
      };
    } });
  }, visual ? 'high' : 'low');
  await page.addInitScript((id) => localStorage.setItem('hon-kiem.calling', id), calling);
  const asked = [process.env.HK_COMPACT && 'meshopt', process.env.HK_TRY && `try=${process.env.HK_TRY}`].filter(Boolean);
  await page.goto(server.resolvedUrls.local[0] + ['?automation', ...asked].join('&'));
  await page.waitForFunction(() => window.__HON_KIEM__?.app.complete || window.__HON_KIEM__?.hud.get().error, null, { timeout: 180000 });
  const load = await page.evaluate(({ calling, visual, school }) => {
    const { app, sim, hud } = window.__HON_KIEM__;
    if (hud.get().error) throw new Error(hud.get().error);
    window.loadSample.ready = performance.now();
    cancelAnimationFrame(app.raf);
    let seed = 77;
    if (visual) Math.random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
    app.start();
    sim.startRun({ seed: 321, biome: 'spring', calling });
    if (school) sim.debug.school({skills:['pursuit','flow'], augment:'cyclone', weapon:'sun', charm:'coal'}, true);
    sim.debug.setInvulnerable(true);
    for (let i = 0; i < 10; i++) {
      const radius = i === 0 ? 1.5 : 5;
      sim.debug.spawn(i % 4 === 3 ? 'wisp' : 'husk', Math.sin(i * 2.4) * radius, Math.cos(i * 2.4) * radius);
    }
    sim.state.player.autoSlash = true;
    return window.loadSample;
  }, { calling, visual, school: !visual && process.env.HK_SCHOOL === '1' });
  const gc = [];
  cdp.on('Tracing.dataCollected', ({ value }) => {
    for (const e of value) if (e.ph === 'X' && ['MinorGC', 'MajorGC'].includes(e.name)) gc.push([e.name, e.dur]);
  });
  await cdp.send('Tracing.start', { categories: 'devtools.timeline,v8', transferMode: 'ReportEvents' });
  const { frames, images } = await page.evaluate(async (visual) => {
    const frames = [], images = {};
    const raf = () => new Promise((done) => requestAnimationFrame(() => done(performance.now())));
    const { app, sim } = window.__HON_KIEM__;
    let prev = await raf();
    for (let i = 0; i < (visual ? 11 : 115); i++) {
      const capture = [1, 6, 9].includes(i);
      if (visual) {
        let key = 1000 + i;
        Math.random = () => ((key = (Math.imul(key, 1664525) + 1013904223) >>> 0) / 4294967296);
        if (capture) for (let k = 0; k < (i === 1 ? 30 : 14); k++) window.render(1 / 60, false);
      }
      const start = performance.now();
      window.render(1 / 60);
      const cpu = performance.now() - start;
      const info = app.renderer.info;
      const sample = { calls: info.render.calls, tris: info.render.triangles, ...info.memory, programs: info.programs.length,
        passes: structuredClone(app.meter.counts), tick: sim.state.tick, action: sim.state.player.action };
      if (capture) images[i] = app.renderer.domElement.toDataURL();
      const next = await raf();
      frames.push({ i, ms: next - prev, cpu, ...sample });
      prev = next;
    }
    return { frames, images };
  }, visual);
  const done = new Promise((resolve) => cdp.once('Tracing.tracingComplete', resolve));
  await cdp.send('Tracing.end');
  await done;
  for (const [i, data] of Object.entries(images)) output(`${mode}-${i}.png`, Buffer.from(data.split(',')[1], 'base64'));
  if (visual && process.env.HK_REGRESSION) {
    const signatures = await page.evaluate(async images => {
      const { app, sim } = window.__HON_KIEM__;
      sim.startRun({ seed: 321, biome: 'winter' });
      sim.debug.gotoWave(5);
      sim.debug.setInvulnerable(true);
      for (let i = 0; i < 120; i++) window.render(1 / 60, false);
      window.render(1 / 60);
      if (!sim.state.enemies.length) throw Error('Expected winter encounter');
      images.winter = app.renderer.domElement.toDataURL();
      const ctx = document.createElement('canvas').getContext('2d');
      ctx.canvas.width = 32;
      ctx.canvas.height = 18;
      ctx.imageSmoothingQuality = 'high';
      const signatures = {};
      for (const [name, data] of Object.entries(images)) {
        const image = new Image();
        image.src = data;
        await image.decode();
        ctx.drawImage(image, 0, 0, 32, 18);
        const pixels = ctx.getImageData(0, 0, 32, 18).data.filter((_, i) => i % 4 !== 3);
        if (Math.max(...pixels) - Math.min(...pixels) < 60) throw Error('Blank frame ' + name);
        signatures[name] = Array.from(pixels);
      }
      return signatures;
    }, images);
    output('signatures.json', JSON.stringify(signatures));
    if (process.env.HK_REGRESSION !== 'record') {
      const ref = JSON.parse(readFileSync(new URL('./signatures.json', import.meta.url)));
      for (const [key, original] of Object.entries(ref)) {
        const delta = original.map((v, i) => Math.abs(v - signatures[key][i]));
        const mean = delta.reduce((a,b) => a+b) / delta.length;
        console.log('RGB error', key, mean);
        if (!(mean <= 4) || delta.filter(v => v > 32).length > delta.length * 0.03) throw Error('Scene drift ' + key);
      }
    }
    await page.evaluate(() => window.__HON_KIEM__.app.renderer.forceContextLoss());
    await page.waitForFunction(() => window.__HON_KIEM__.app.lost);
    await page.evaluate(() => window.__HON_KIEM__.app.renderer.forceContextRestore());
    await page.waitForFunction(() => window.__HON_KIEM__.hud.get().screen === 'paused', null, { timeout: 90000 });
    await page.evaluate(() => window.render(0));
    if (process.env.HK_SOAK) {
      const { soak } = await import('./soak.mjs');
      output('soak.json', JSON.stringify(await soak(page, Number(process.env.HK_SOAK))));
    }
  }
  const held = await page.evaluate(() => window.__HON_KIEM__.app.memory?.report());
  const memory = await page.evaluate(async () => {
    const { app } = window.__HON_KIEM__;
    app.dispose();
    await new Promise((resolve) => setTimeout(resolve, 300));
    return app.renderer.info.memory;
  });
  output(`${mode}.json`, JSON.stringify({ load, frames, gc, memory, graphics: held && graphics(visual ? 'high' : 'low', held), errors }, null, 2));
  if (errors.length || memory.geometries || memory.textures > 2) throw new Error(JSON.stringify({ errors, memory }));
  console.log({ mode, titleMs: load.title, bytes: load.resources.reduce((sum, [, bytes]) => sum + bytes, load.html), memory });
} finally {
  await browser?.close();
  await server.close();
}
