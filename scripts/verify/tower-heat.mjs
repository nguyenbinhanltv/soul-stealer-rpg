/** In the Tower a ring round his face says how high his fervor is (switch `heat`). As each calling he cuts down a crowd and then stands still:
 * the ring goes up and down with what the rules say, he is told once what it is for, and his page says what it is worth just now. Needs a
 * build (`pnpm build`).
 *   node scripts/verify/tower-heat.mjs [--web dist] [--try=-heat]
 * Pictures are left in artifacts/tower-heat. */
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { chromium } from 'playwright';
import { preview } from 'vite';

const { values } = parseArgs({ options: { web: { type: 'string', default: 'dist' }, try: { type: 'string', default: '' } } });
const shut = values.try.includes('-heat'), out = 'artifacts/tower-heat', broken = [];
mkdirSync(out, { recursive: true });
process.env.BOARD_FILE = ':memory:';
const server = await preview({ configFile: false, logLevel: 'error', build: { outDir: values.web }, preview: { host: '127.0.0.1', port: 0 } });
const browser = await chromium.launch({ channel: 'chromium', args: ['--enable-gpu', '--ignore-gpu-blocklist'] });

/** In the page: runs on for so many frames and lets the interface follow. Returns what the rules say, what the ring says and what he reads. */
const go = async (frames) => {
  const { app, sim } = window.__HON_KIEM__;
  for (let i = frames; i > 0; i--) {
    if (i === 1) app.hudTimer = 0;
    app.frame(1 / 60, i === 1);
  }
  await new Promise((done) => setTimeout(done, 60));
  const ring = document.querySelector('.hub-heat');
  return { fervor: sim.state.soul.fervor, ring: ring && Number(ring.getAttribute('aria-valuenow')), full: ring?.dataset.full, name: ring?.getAttribute('aria-label') };
};

const asked = [['sword', 'vi', '1280x720', 'Nhiệt'], ['fist', 'en', '844x390', 'Fervor'], ['seal', 'vi', '568x320', 'Nhiệt']];
await Promise.all(
  asked.map(async ([calling, language, size, word]) => {
    const [width, height] = size.split('x').map(Number), touch = height < 500, name = `${shut ? 'shut-' : ''}${calling}-${language}`;
    const page = await (await browser.newContext({ viewport: { width, height }, hasTouch: touch, isMobile: touch, locale: 'en-GB' })).newPage();
    page.setDefaultTimeout(60000);
    page.on('pageerror', (e) => broken.push(e.message));
    await page.addInitScript(([language, calling]) => {
      localStorage.setItem('hon-kiem.settings', JSON.stringify({ version: 1, chosen: { language, quality: 'low', sound: 'off', looks: false } }));
      localStorage.setItem('hon-kiem.calling', calling);
    }, [language, calling]);
    await page.route('**/api/**', (route) => route.abort());
    await page.goto(server.resolvedUrls.local[0] + '?automation&try=' + ['hub', 'languages', values.try].filter(Boolean));
    await page.waitForFunction(() => window.__HON_KIEM__?.app.complete);
    await page.evaluate((calling) => {
      const { app, sim } = window.__HON_KIEM__;
      app.start();
      sim.startRun({ seed: 321, biome: 'autumn', calling });
      window.requestAnimationFrame = () => 0;
      sim.debug.setInvulnerable(true);
      sim.state.wave.timer = Number.MAX_SAFE_INTEGER;
      // Every headline that is given to the interface, whether or not it has come up yet.
      window.__SAID__ = [];
      const { announce } = app;
      app.announce = function (notice) {
        window.__SAID__.push(notice.kind);
        return announce.call(this, notice);
      };
    }, calling);
    const near = ({ fervor, ring, full }, when) => {
      assert(Math.abs(ring - fervor * 100) <= 1.01, `${name} ${when}: the ring says ${ring}, and it is ${fervor}`);
      assert.equal(full, String(ring >= 95), `${name} ${when}`);
    };
    const cold = await page.evaluate(go, 120);
    if (shut) assert.equal(cold.ring, null, `${name}: the switch is shut`);
    else {
      near(cold, 'at the start');
      assert.equal(cold.name, word);
    }
    // Souls of those who fall raise it, for whoever brings them down.
    const heights = [];
    for (let round = 0; round < 12; round++) {
      await page.evaluate(() => {
        const { sim } = window.__HON_KIEM__, { player } = sim.state;
        for (let i = 0; i < 5; i++) sim.debug.spawn('husk', player.x + Math.sin(i * 1.26) * 1.5, player.z + Math.cos(i * 1.26) * 1.5);
        for (const enemy of sim.state.enemies) enemy.hp = 1;
      });
      const now = await page.evaluate(go, 75);
      if (!shut) near(now, `after crowd ${round + 1}`);
      heights.push(now.fervor);
    }
    const hot = Math.max(...heights);
    assert(hot > 0.5, `${name}: it never gets hot, only ${hot}`);
    await page.waitForTimeout(250);
    await page.screenshot({ path: `${out}/${name}-hot.jpg`, quality: 88 });
    const said = await page.evaluate(() => window.__SAID__.filter((kind) => kind === 'wheel').length);
    // The swordsman also hears of the wheel, once.
    assert.equal(said, (shut ? 0 : 1) + (calling === 'sword' ? 1 : 0), `${name}: told ${said} times`);
    const { fervor } = await page.evaluate(go, 1);
    await page.evaluate(() => window.__HON_KIEM__.app.openPage('character'));
    await page.evaluate(go, 1);
    const line = await page.evaluate(() => [...document.querySelectorAll('.settings__hint')].map((p) => p.textContent).find((text) => /\d%.*\d%.*\d%/.test(text)) ?? null);
    await page.screenshot({ path: `${out}/${name}-page.jpg`, quality: 88 });
    if (shut) assert.equal(line, null, `${name}: the switch is shut`);
    else
      for (const [i, share] of [1, 0.6, 0.55].entries()) {
        const much = Number(line.match(/\d+(?=%)/g)[i]);
        assert(Math.abs(much - fervor * share * 100) <= 1.5, `${name}: ${line}, and it is ${fervor}`);
      }
    // Nobody falls any more, and it cools.
    await page.evaluate(() => {
      const { app, sim } = window.__HON_KIEM__;
      app.resume();
      sim.state.enemies.length = 0;
      sim.state.orbs.length = 0;
    });
    await page.evaluate(go, 300);
    const later = await page.evaluate(go, 300);
    assert(later.fervor < fervor - 0.2, `${name}: it does not cool, ${fervor} and then ${later.fervor}`);
    if (!shut) near(later, 'at rest');
    await page.close();
    console.log(`${name} ${size}: hot ${hot.toFixed(2)}, ten seconds later ${later.fervor.toFixed(2)}; ${line ?? 'no words'}`);
  }),
);
await browser.close();
await new Promise((done) => server.httpServer.close(done));
assert.deepEqual(broken, []);
console.log('OK');
