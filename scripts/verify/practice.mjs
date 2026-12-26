/** Exercise the public controls on a touch viewport. No real board or network account. */
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';
import { preview } from 'vite';
process.env.BOARD_FILE = ':memory:';
const server = await preview({ logLevel: 'error', preview: { host: '127.0.0.1', port: 4395 } });
let browser;
try {
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-dev-shm-usage'] });
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 });
  page.setDefaultTimeout(90000);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.addInitScript(() => localStorage.setItem('hon-kiem.settings', JSON.stringify({ version: 1, chosen: { quality: 'low', looks: false } })));
  await page.goto(server.resolvedUrls.local[0] + '?automation');
  await page.waitForFunction(() => window.__HON_KIEM__?.app.complete);
  const scores = () => page.evaluate(() => {
    const { best, souls, duels } = window.__HON_KIEM__.hud.get();
    return { best, souls, duels };
  });
  const before = await scores();
  const tap = name => page.getByRole('button', { name, exact: true }).tap();
  mkdirSync('artifacts/touch', { recursive: true });
  await tap('Sandbox');
  await page.waitForFunction(() => window.__HON_KIEM__.app.sound.mixer?.context.state === 'running');
  await page.evaluate(() => window.__HON_KIEM__.app.set({ accents: true, output: 'phone' }));
  await page.waitForFunction(() => window.__HON_KIEM__.app.sound.mixer.eq[0].gain.value < -4.9);
  await tap('3');
  await tap('Crush');
  await page.getByRole('button', { name: 'Crush', pressed: true }).waitFor();
  await page.screenshot({ path: 'artifacts/touch/sandbox.png' });
  await page.setViewportSize({ width: 844, height: 390 });
  await tap('Practice');
  await page.waitForFunction(() => window.__HON_KIEM__.sim.state.time > 0.4);
  await page.evaluate(() => {
    const { app, sim } = window.__HON_KIEM__;
    app.set({ output: 'headphones' });
    sim.debug.spawn('husk', 0, -4, 'aegis');
  });
  await page.waitForFunction(() => {
    const { app } = window.__HON_KIEM__;
    return app.scene.getObjectByName('elite.crests')?.count > 0 && app.sound.mixer.eq[2].gain.value < -1.9;
  });
  await page.locator('.thumb--dash').tap();
  await page.waitForFunction(() => window.__HON_KIEM__.sim.state.player.action === 'dash' || window.__HON_KIEM__.sim.state.player.dashCooldownLeft > 0);
  await tap('Pause');
  await page.locator('.practice-result').waitFor();
  const inspect = () => page.evaluate(() => {
    const { sim, hud } = window.__HON_KIEM__;
    return { config: hud.get().practice, sample: hud.get().sample, wave: sim.state.wave.number, tape: sim.takeTape() };
  });
  const result = await inspect();
  console.log(result);
  assert.equal(result.wave, 3);
  assert.equal(result.config.blade, 'crush');
  assert.equal(result.tape, null);
  assert.ok(result.sample.frames > 0);
  await tap('Restart');
  await page.waitForFunction(() => window.__HON_KIEM__.sim.state.time > 0.1);
  assert.deepEqual((await inspect()).config, result.config);
  await tap('Pause');
  await tap('Back to title');
  await page.locator('.title:not([inert])').waitFor();
  assert.deepEqual(await scores(), before);
  assert.equal((await inspect()).config, null);
  const remaining = await page.evaluate(() => {
    const { app } = window.__HON_KIEM__;
    app.dispose();
    return app.renderer.info.memory;
  });
  assert.equal(remaining.geometries, 0);
  assert.equal(remaining.textures, 0);
  assert.deepEqual(errors, []);
} finally {
  await browser?.close();
  await server.close();
}
