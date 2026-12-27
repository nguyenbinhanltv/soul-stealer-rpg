// Render the isolated paired-Husk test with the unmodified production web client.
// Compile only the test fixture into memory. No server data or profile survives.
import { strict as assert } from 'node:assert';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from 'playwright';
import { build, preview } from 'vite';

const meta = JSON.parse(readFileSync('docs/ue5/ordinary-12345.json'));
execFileSync('git', ['diff', '--exit-code', '--quiet', meta.revision, '--', 'src', 'public', 'tests/bot.ts']);
assert.equal(createHash('sha256').update(readFileSync('dist/rules.js')).digest('hex'), meta.rulesSha256);
const quality = process.argv[2] ?? 'low';
assert(['low', 'high'].includes(quality));
const dir = 'artifacts/ue5/u06';
mkdirSync(dir, { recursive: true });
const out = mkdtempSync(join(dir, 'browser-'));
console.log('Output', out);
const bundle = await build({ configFile: false, logLevel: 'error', publicDir: false,
  build: { lib: { entry: 'scripts/ue5/native/training.mjs', name: 'PondFixture', formats: ['iife'] },
    write: false, minify: false } });
const [{ code }] = (Array.isArray(bundle) ? bundle[0] : bundle).output;
assert.ok(code);
process.env.BOARD_FILE = ':memory:';
const server = await preview({ logLevel: 'error', preview: { host: '127.0.0.1', port: 0 } });
let browser;
try {
  const args = process.platform === 'darwin' ? ['--use-angle=metal', '--enable-gpu'] : [];
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM, args });
  const url = server.resolvedUrls.local[0];
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.route('**/*', route => {
    const req = route.request();
    if (req.url() === url + 'pond-fixture.js') return route.fulfill({ contentType: 'application/javascript', body: code });
    if (req.url().startsWith(url + 'api/')) return route.fulfill({ status: 503, json: { error: 'down' } });
    return req.url().startsWith(url) && req.method() === 'GET' ? route.continue() : route.abort();
  });
  await page.addInitScript(quality => {
    Object.defineProperty(window, '__HON_KIEM__', { configurable: true, set(api) {
      Object.defineProperty(window, '__HON_KIEM__', { configurable: true, value: api });
      const { app, hud } = api;
      app.adaptive = false;
      app.set({ quality });
      const frame = app.frame.bind(app);
      app.frame = (...args) => { if (hud.get().screen !== 'title') return frame(...args); };
    } });
  }, quality);
  await page.goto(url + '?automation');
  await page.waitForFunction(() => window.__HON_KIEM__?.app.complete || window.__HON_KIEM__?.hud.get().error,
    null, { timeout: 250000 });
  await page.addScriptTag({ url: url + 'pond-fixture.js' });
  await page.evaluate(() => {
    const { app, sim, hud } = window.__HON_KIEM__;
    if (hud.get().error) throw Error(hud.get().error);
    cancelAnimationFrame(app.raf);
    app.clearUp();
    app.accumulator = app.time = 0;
    const titleIds = sim.state.blades.map(b => b.id);
    if (sim.state.phase !== 'title' || titleIds.length !== 5) throw Error('expected title blades');
    const { w, step } = window.PondFixture.training(12345, [-1.8, 5, 2.4, 6.5], true, true, Math.max(...titleIds));
    if (w.state.blades.some(b => titleIds.includes(b.id))) throw Error('blade ID reused');
    app.sim = { ...sim, state: w.state, step() {
      const t = w.state.tick + 1;
      step(0, 0, t === 42 || t === 49 ? 8 : 0);
    }, drainEvents() { return w.events.splice(0); } };
    app.setOut();
    const keys = ['root', 'hand_R', 'hand_L', 'socket_hand_R', 'socket_hand_L', 'socket_sheath',
      'socket_blade_base', 'socket_blade_tip'];
    const frames = [];
    window.pond = { frames, play(to) {
      while (w.state.tick < to && frames.length < 600) {
        const eye = app.camera.position.toArray();
        const start = performance.now();
        app.frame(1 / 60, true);
        const submitMs = performance.now() - start;
        const { calls, triangles } = app.renderer.info.render;
        const passes = app.meter.report();
        const render = { submitMs, calls, triangles, passes, ...app.renderer.info.memory,
          heapBytes: performance.memory?.usedJSHeapSize ?? null };
        const { tick, player } = w.state;
        const actors = new Set();
        app.scene.traverseVisible(obj => {
          if (!obj.isSkinnedMesh || obj.skeleton.bones.length !== 122) return;
          const tip = obj.parent.getObjectByName('socket_blade_tip');
          if (!tip || app.anchors.bladeTip.clone().setFromMatrixPosition(tip.matrixWorld)
            .distanceToSquared(app.anchors.bladeTip) > 1e-14) return;
          actors.add(obj.parent);
        });
        if (actors.size !== 1) throw Error('unexpected ronin count ' + actors.size);
        const [actor] = actors;
        const bones = keys.map(k => {
          const bone = actor.getObjectByName(k);
          if (!bone) throw Error('missing ' + k);
          return bone.matrixWorld.toArray();
        });
        const fan = app.scene.children.filter(obj => obj.visible && obj.isMesh &&
          obj.children.some(child => child.material?.name === 'sword light')).map(obj => {
            const { emissiveIntensity, emissive, userData } = obj.material;
            const light = obj.children.find(child => child.material?.name === 'sword light');
            const aura = userData.fx.aura.value.b / emissive.b;
            return [obj.id, { pose: obj.matrixWorld.toArray(),
              steel: [emissiveIntensity, aura, light.material.uniforms.uClock.value] }];
          });
        frames.push({ tick, eye, render, action: player.action, alpha: app.frameInfo.alpha, bones, fan,
          base: app.anchors.bladeBase.toArray(), tip: app.anchors.bladeTip.toArray() });
      }
      const { stats, soul, tick, player } = w.state;
      return [tick, stats.kills, player.hp, soul.devoured, frames.length];
    } };
  });
  const cuts = [64, 116, 147, 153, 156, 157, 163, 171, 177, 180, 181, 195, 203, 206, 211, 255, 268];
  for (const tick of cuts) {
    const state = await page.evaluate(to => window.pond.play(to), tick);
    assert.equal(state[0], tick);
    if (tick === 268) assert.deepEqual(state.slice(0, 4), [268, 2, 120, 3]);
    console.log('Pond web', state.join(' '));
    await page.screenshot({ path: join(out, tick + '.png') });
  }
  const frames = await page.evaluate(() => window.pond.frames);
  // The title fan is still fading at the start. Track the two meshes that
  // remain visible throughout the fight, including during hitstop.
  const ids = frames.at(-1).fan.map(([id]) => id);
  assert.equal(new Set(ids).size, 2);
  for (const frame of frames) {
    const visible = new Map(frame.fan);
    assert.ok(ids.every(id => visible.has(id)));
    frame.fan = ids.map(id => visible.get(id).pose);
    frame.steel = ids.map(id => visible.get(id).steel);
  }
  assert.deepEqual(errors, []);
  writeFileSync(join(out, 'frames.ndjson'), frames.map(f => JSON.stringify(f)).join('\n') + '\n');
  writeFileSync(join(out, 'source.json'), JSON.stringify({ revision: meta.revision, rules: meta.rules,
    idBoundary: "title", quality, browser: browser.version(), ticks: cuts.at(-1), frames: frames.length }, null, 2) + '\n');
} finally {
  await browser?.close();
  await server.close();
}
