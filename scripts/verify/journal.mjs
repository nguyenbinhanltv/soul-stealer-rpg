// Local in-memory server. No scores sent to production.
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { preview } from 'vite';
process.env.BOARD_FILE = ':memory:';
const server = await preview({ logLevel: 'error', preview: { host: '127.0.0.1', port: 4397 } });
let browser;
try {
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-dev-shm-usage'] });
  const page = await browser.newPage({ viewport: { width: 800, height: 450 } });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.setDefaultTimeout(90000);
  await page.addInitScript(() => localStorage.setItem('hon-kiem.settings', JSON.stringify({ version: 1, chosen: { quality: 'low', looks: false, patterns: true, focusTarget: true } })));
  await page.goto(server.resolvedUrls.local[0] + '?automation');
  await page.waitForFunction(() => window.__HON_KIEM__?.app.complete);
  const before = await page.evaluate(() => {
    const { app, sim } = window.__HON_KIEM__;
    cancelAnimationFrame(app.raf);
    app.start();
    for (let i = 0; i < 120; i++) app.frame(1/60, false);
    const pos = [sim.state.player.x, sim.state.player.z, sim.state.tick];
    app.toTitle();
    app.openSettings();
    return pos;
  });
  await page.locator('summary').filter({ hasText: 'Wave ' }).first().click();
  await page.getByText('Watch replay', { exact: true }).first().click();
  const after = await page.evaluate(() => {
    const { app, sim } = window.__HON_KIEM__;
    app.speed(0);
    app.seek(90);
    for (let i = 0; i < 200 && sim.state.tick < 90; i++) app.frame(0,false);
    app.seek(20);
    for (let i = 0; i < 200 && sim.state.tick !== 20; i++) app.frame(0,false);
    if (sim.state.tick !== 20) throw Error('Cannot seek backwards');
    app.speed(1);
    for (let i = 0; i < 102; i++) app.frame(1/60,false);
    app.frame(0);
    const pos = [sim.state.player.x, sim.state.player.z, sim.state.tick];
    app.toTitle();
    if (JSON.parse(localStorage.getItem('hon-kiem.history.v1')).entries.length !== 1) throw Error('Replay created a run');
    return pos;
  });
  assert.deepEqual(after, before);
  await page.evaluate(() => window.__HON_KIEM__.app.openSettings());
  await page.getByText('New offline run', { exact: true }).click();
  const saved = await page.evaluate(() => {
    const { app, sim } = window.__HON_KIEM__;
    app.input.stick.x = 0.72;
    for (let i = 0; i < 220; i++) app.frame(1/60, false);
    app.pause();
    const state = [sim.state.player.x, sim.state.player.z, sim.state.tick, sim.state.seed];
    app.toTitle();
    return state;
  });
  await page.reload();
  await page.waitForFunction(() => window.__HON_KIEM__?.app.complete);
  await page.evaluate(() => window.__HON_KIEM__.app.openSettings());
  await page.getByText(/^Continue wave/).click();
  await page.waitForFunction(() => window.__HON_KIEM__.hud.get().screen === 'paused');
  const back = await page.evaluate(() => {
    const { app, sim, hud } = window.__HON_KIEM__;
    if (!hud.get().offline || JSON.parse(localStorage.getItem('hon-kiem.history.v1')).entries.length !== 1) throw Error('Invalid offline result');
    const state = [sim.state.player.x, sim.state.player.z, sim.state.tick, sim.state.seed];
    app.dispose();
    return state;
  });
  assert.deepEqual(back, saved);
  console.log('Restored offline checkpoint', back);
  assert.deepEqual(errors, []);
  console.log('Playback matched', before);
} finally {
  await browser?.close();
  await server.close();
}
