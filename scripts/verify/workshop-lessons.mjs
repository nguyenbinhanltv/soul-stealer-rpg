/** Pause an answer, watch the end of a lesson, retry and leave with the same saved climb. */
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { launchTowerBrowser } from './tower-browser.mjs';
import { preview } from 'vite';

process.env.BOARD_FILE = ':memory:';
const root = 'artifacts/tu-nghe';
mkdirSync(root, { recursive: true });
const server = await preview({ logLevel: 'error', preview: { host: '127.0.0.1', port: 4415 } });
let browser;
try {
  const errors = [];
  browser = await launchTowerBrowser();
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, locale: 'vi-VN' });
  page.on('pageerror', (e) => errors.push(e.message));
  page.setDefaultTimeout(120000);
  await page.addInitScript(() => localStorage.setItem('hon-kiem.settings', JSON.stringify({
    version: 1, chosen: { quality: 'low', language: 'vi', looks: false, sound: 'off', warning: 'yellow', flashes: 0 },
  })));
  await page.goto(server.resolvedUrls.local[0] + '?automation');
  await page.waitForFunction(() => window.__HON_KIEM__?.app.complete);
  const start = async (site, step, demo = false) => {
    await page.evaluate(({ site, step, demo }) => {
      const { app } = window.__HON_KIEM__;
      app.frozen = false;
      app.startWorkshop({ site, step, demo, seed: 321, biome: 'summer', calling: 'seal' });
    }, { site, step, demo });
    await page.waitForFunction(() => !window.__HON_KIEM__.app.held && window.__HON_KIEM__.sim.state.tick > 14);
  };
  const advance = async (until) => {
    const result = await page.evaluate((until) => {
      const { sim, app } = window.__HON_KIEM__;
      app.frozen = true;
      const input = { moveX: 0, moveZ: 0, slash: false, dash: false, dashHeld: false, volley: false, volleyHeld: false,
        wheel: false, myriad: false, formation: false, cycleTarget: false, toggleAuto: false };
      for (let i = 0; i < 1500; i++) {
        sim.step(input);
        app.captureStep();
        const { workshop } = sim.state;
        const ready = until === 'complete' ? workshop.complete
          : until === 'gap' ? workshop.casts.some((c) => c.move === 'ink' && c.gaps === 1 && c.due > workshop.clock)
          : workshop.casts.some((c) => c.move === until && workshop.clock - c.born > 20)
            && !sim.state.enemies.some((e) => e.flash > 0);
        if (ready) return sim.state.tick;
      }
      return -1;
    }, until);
    assert.ok(result > 0, 'missing ' + until);
    await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => done(true)))));
    return result;
  };
  const back = () => page.evaluate(() => window.__HON_KIEM__.app.toTitle());
  await start(null, 1);
  const saved = await page.evaluate(() => {
    const { app } = window.__HON_KIEM__;
    app.toTitle();
    return localStorage.getItem('hon-kiem.workshops.local.v1');
  });
  assert.ok(saved);
  await start('paper', 2, true);
  await advance('gap');
  await page.screenshot({ path: root + '/gap.jpg', quality: 95 });
  await back();
  await start('puppet', 5);
  await advance('rail');
  await page.screenshot({ path: root + '/puppet-rail.jpg', quality: 90 });
  await back();
  await start('drum', 4, true);
  const before = await advance('answer');
  await page.evaluate(() => { const { app } = window.__HON_KIEM__; app.pause(); app.frozen = false; });
  await page.waitForFunction(() => window.__HON_KIEM__.hud.get().screen === 'paused');
  await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => done(true)))));
  assert.equal(await page.evaluate(() => window.__HON_KIEM__.sim.state.tick), before);
  await page.evaluate(() => window.__HON_KIEM__.app.resume());
  await advance('complete');
  await page.evaluate(() => { window.__HON_KIEM__.app.frozen = false; });
  await page.getByText('Hết bài mẫu', { exact: true }).waitFor();
  await page.screenshot({ path: root + '/lesson.jpg', quality: 90 });
  await page.getByRole('button', { name: 'Luyện Cảnh', exact: true }).last().click();
  await page.waitForFunction(() => {
    const { sim } = window.__HON_KIEM__, s = sim.state;
    return s.tick > 12 && s.workshop?.site === 'drum' && !s.workshop.options.demo && s.wave.number === 4 && s.calling === 'seal' && s.seed === 321;
  });
  await back();
  assert.equal(await page.evaluate(() => localStorage.getItem('hon-kiem.workshops.local.v1')), saved);
  await page.reload();
  await page.waitForFunction(() => window.__HON_KIEM__?.app.complete);
  await page.evaluate(() => window.__HON_KIEM__.app.resumeWorkshop());
  await page.waitForFunction(() => window.__HON_KIEM__.hud.get().screen === 'paused');
  const restored = await page.evaluate(() => window.__HON_KIEM__.sim.state.tick);
  assert.equal(restored, JSON.parse(saved).ticks);
  assert.deepEqual(errors, []);
  console.log('Paused on an answer at tick', before, 'and retried the same lesson. Reload restored the climb at tick', restored);
} finally {
  await browser?.close();
  server.httpServer.close();
}
