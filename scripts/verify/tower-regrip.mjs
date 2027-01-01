/** A fight of the Tower that was stopped goes on once there is a hand on the controls again, and after a second and a half without one
 * (switch `regrip`). In the real page, in real time: with a finger on the glass, and with the keyboard. Needs a build (`pnpm build`).
 *   node scripts/verify/tower-regrip.mjs [--web dist] [--try -regrip]
 * With `--try -regrip` it says how far the fight had gone on by then, and holds nothing against it.
 * Pictures of the waiting are left in artifacts/tower-regrip. */
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { chromium } from 'playwright';
import { preview } from 'vite';

const { values } = parseArgs({ options: { web: { type: 'string', default: 'dist' }, try: { type: 'string', default: '' } } });
const shut = values.try.includes('-regrip'), out = 'artifacts/tower-regrip';
mkdirSync(out, { recursive: true });
process.env.BOARD_FILE = ':memory:';
const server = await preview({ configFile: false, logLevel: 'error', build: { outDir: values.web }, preview: { host: '127.0.0.1', port: 0 } });
const browser = await chromium.launch({ channel: 'chromium', args: ['--enable-gpu', '--ignore-gpu-blocklist'] });
const broken = [];

async function open([width, height], language) {
  const touch = height < 500;
  const page = await (await browser.newContext({ viewport: { width, height }, hasTouch: touch, isMobile: touch, locale: 'en-GB' })).newPage();
  page.setDefaultTimeout(60000);
  page.on('pageerror', (e) => broken.push(e.message));
  await page.addInitScript((language) => localStorage.setItem('hon-kiem.settings', JSON.stringify({ version: 1, chosen: { language, quality: 'low', sound: 'off', looks: false } })), language);
  await page.route('**/api/**', (route) => route.abort());
  await page.goto(server.resolvedUrls.local[0] + '?automation&try=' + ['hub', 'languages', values.try].filter(Boolean));
  await page.waitForFunction(() => window.__HON_KIEM__?.app.complete);
  await page.evaluate(() => {
    const { app, sim } = window.__HON_KIEM__;
    app.start();
    sim.debug.setInvulnerable(true);
    sim.debug.gotoWave(7);
    for (let i = 0; i < 300; i++) app.frame(1 / 60, false);
    // When each tick was, by the clock on the wall.
    const was = app.captureStep.bind(app);
    let tick = sim.state.tick;
    window.first = null;
    app.captureStep = () => {
      if (sim.state.tick !== tick) window.first ??= performance.now();
      tick = sim.state.tick;
      return was();
    };
  });
  await page.waitForFunction(() => window.__HON_KIEM__.sim.state.enemies.length > 0);
  return page;
}

/** Stops the fight, goes back to it with `back`, and says after how many seconds it went on. `then` is done half a second later. */
async function again(page, name, back, then) {
  await page.evaluate(() => window.__HON_KIEM__.app.pause());
  await page.locator('.hub-page, .paused').first().waitFor();
  await page.waitForTimeout(700);
  await page.evaluate(() => {
    const { app, hud } = window.__HON_KIEM__;
    window.first = window.from = window.touched = null;
    const look = () => (hud.get().screen === 'playing' ? (window.from = performance.now()) : requestAnimationFrame(look));
    const was = app.resume.bind(app);
    app.resume = () => { was(); window.from ??= performance.now(); app.resume = was; };
    look();
  });
  await back();
  await page.waitForFunction(() => window.from !== null);
  if (then) {
    await page.waitForTimeout(450);
    await page.screenshot({ path: `${out}/${name}.png` });
    const shown = await page.locator('.regrip').count();
    assert(shut || shown === 1, `${name}: nothing says that it waits`);
    await page.evaluate(() => (window.touched = performance.now()));
    await then();
  }
  await page.waitForFunction(() => window.first !== null);
  const told = await page.evaluate(() => ({ waited: (window.first - window.from) / 1000, after: window.touched && (window.first - window.touched) / 1000 }));
  await page.waitForTimeout(100);
  assert.equal(await page.locator('.regrip').count(), 0, `${name}: the ring is still there`);
  console.log(`${name}: went on ${told.waited.toFixed(2)} s after the page was put away${told.after ? `, ${told.after.toFixed(2)} s after his hand was back` : ''}`);
  return told;
}

const parts = {
  async touch() {
    const page = await open([844, 390], 'vi');
    const tap = () => page.getByRole('button', { name: /^Tiếp tục/ }).first().tap();
    const stick = page.locator('.stick, .touch__stick').first();
    const alone = await again(page, 'touch-alone', tap);
    const hand = await again(page, 'touch-hand', tap, async () => {
      const { x, y, width, height } = await stick.boundingBox();
      const touch = await page.context().newCDPSession(page);
      await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: x + width / 2, y: y + height / 2 }] });
      await touch.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x + width * 0.9, y: y + height / 2 }] });
    });
    return [alone, hand];
  },
  async keys() {
    const page = await open([1280, 720], 'en');
    const esc = () => page.keyboard.press('Escape');
    return [await again(page, 'keys-alone', esc), await again(page, 'keys-hand', esc, () => page.keyboard.down('KeyD'))];
  },
  /** Nobody is about between two floors, so nothing waits. */
  async calm() {
    const page = await open([568, 320], 'vi');
    const calm = await page.evaluate(() => {
      const { sim, app } = window.__HON_KIEM__;
      for (let i = 0; i < 6000 && !app.calm; i++) {
        for (const foe of sim.state.enemies) foe.hp = Math.min(foe.hp, 1);
        app.frame(1 / 60, false);
      }
      return app.calm;
    });
    assert(calm, 'Somebody is about');
    const told = await again(page, 'calm', () => page.evaluate(() => window.__HON_KIEM__.app.resume()));
    assert(told.waited < 0.15, 'It waited though nobody is about');
    return [];
  },
};
const told = await Promise.all(Object.values(parts).map((part) => part()));
if (!shut) for (const [alone, hand] of told.filter((all) => all.length)) {
  assert(alone.waited > 1.3 && alone.waited < 1.8, 'Without a hand it should go on after a second and a half');
  assert(hand.after < 0.15 && hand.waited < 1.3, 'It should go on as soon as his hand is back');
}
assert.deepEqual(broken, []);
await browser.close();
await new Promise((done) => server.httpServer.close(done));
console.log('OK');
