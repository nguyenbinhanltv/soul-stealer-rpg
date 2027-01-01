/** A lotus of the Tower says how much its blessing gives, from what to what, and his page how much those he has do (switch `amounts`). As each
 * calling he takes all three levels of two blessings, and every number on the label is the one that the rules then have. Needs a build (`pnpm build`).
 *   node scripts/verify/tower-amounts.mjs [--web dist] [--try=-amounts]
 * Pictures are left in artifacts/tower-amounts. */
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { chromium } from 'playwright';
import { preview } from 'vite';

const { values } = parseArgs({ options: { web: { type: 'string', default: 'dist' }, try: { type: 'string', default: '' } } });
const shut = values.try.includes('-amounts'), out = 'artifacts/tower-amounts', broken = [];
mkdirSync(out, { recursive: true });
process.env.BOARD_FILE = ':memory:';
const server = await preview({ configFile: false, logLevel: 'error', build: { outDir: values.web }, preview: { host: '127.0.0.1', port: 0 } });
const browser = await chromium.launch({ channel: 'chromium', args: ['--enable-gpu', '--ignore-gpu-blocklist'] });

/** In the page: runs on for so many frames, draws the last and lets the interface follow. */
const go = async (frames) => {
  const { app } = window.__HON_KIEM__;
  for (let i = frames; i > 0; i--) {
    if (i === 1) app.hudTimer = 0;
    app.frame(1 / 60, i === 1);
  }
  await new Promise((done) => setTimeout(done, 60));
};
/** `0,85 → 0,75` is 0.85 and 0.75. */
const numbers = (line) => [...line.matchAll(/\d+(?:[.,]\d+)?/g)].map(([n]) => Number(n.replace(',', '.')));

const asked = [['sword', 'vi', '1280x720'], ['fist', 'en', '844x390'], ['seal', 'vi', '568x320'], ['seal', 'en', '390x844']];
await Promise.all(
  asked.map(async ([calling, language, size]) => {
    const [width, height] = size.split('x').map(Number), touch = Math.min(width, height) < 500, name = `${shut ? 'shut-' : ''}${calling}-${language}`;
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
      sim.startRun({ seed: 321, biome: 'summer', calling });
      window.requestAnimationFrame = () => 0;
      sim.debug.setInvulnerable(true);
      sim.state.wave.timer = Number.MAX_SAFE_INTEGER;
    }, calling);
    await page.evaluate(go, 120);
    for (let level = 1; level <= 3; level++) {
      const before = await page.evaluate(([level]) => {
        const { sim } = window.__HON_KIEM__, { player } = sim.state;
        sim.debug.offer();
        sim.state.offer = { ...sim.state.offer, lotuses: sim.state.offer.lotuses.map((lotus, i) => ({ ...lotus, blessing: ['gale', 'bones', 'ember'][i], level: i < 2 ? level : 1 })) };
        Object.assign(player, { x: 0, z: 0, vx: 0, vz: 0 });
        return { health: player.maxHp, rests: player.dashCooldown };
      }, [level]);
      await page.evaluate(go, 50);
      // The words come up by the clock on the wall.
      await page.waitForTimeout(700);
      await page.evaluate(go, 1);
      const labels = await page.evaluate(() => [...document.querySelectorAll('.offer li .offer__label')].map((label) => [...label.querySelectorAll('.amounts li')].filter((li) => li.offsetParent).map((li) => li.textContent)));
      await page.screenshot({ path: `${out}/${name}-${level}.jpg`, quality: 88 });
      const after = await page.evaluate(() => {
        const { sim } = window.__HON_KIEM__;
        sim.debug.bless('gale');
        sim.debug.bless('bones');
        sim.state.offer = null;
        return new Promise((done) => setTimeout(done));
      }).then(() => page.evaluate(go, 2)).then(() => page.evaluate(() => {
        const { player } = window.__HON_KIEM__.sim.state;
        return { health: player.maxHp, rests: player.dashCooldown };
      }));
      // Of one he does not know yet, the smallest phone has only room for the words.
      if (shut || (level === 1 && size === '568x320')) {
        assert.deepEqual(labels.flat(), [], `${name} ${level}: no numbers`);
        continue;
      }
      const [[deals, rests], [health, bears]] = labels.map((lines) => lines.map(numbers));
      assert.deepEqual(deals, level > 1 ? [60 * (level - 1), 60 * level] : [60], `${name} ${level}: ${labels[0]}`);
      assert.equal(rests.length, 2);
      for (const [i, much] of [before.rests, after.rests].entries()) assert(Math.abs(rests[i] - much) < 0.006, `${name} ${level}: ${labels[0]}, and it rests for ${much}`);
      assert.deepEqual(health, [before.health, after.health], `${name} ${level}: ${labels[1]}`);
      assert.deepEqual(bears, level > 1 ? [5 * (level - 1), 5 * level] : [5], `${name} ${level}: ${labels[1]}`);
    }
    // And his page says what it has come to.
    await page.evaluate(() => window.__HON_KIEM__.app.openPage('character'));
    await page.evaluate(go, 2);
    await page.waitForSelector('.page-gift');
    await page.evaluate(() => document.querySelector('.page-gift').scrollIntoView({ block: 'center' }));
    const held = await page.evaluate(() => [...document.querySelectorAll('.page-gift .amounts li')].map((li) => li.textContent));
    await page.screenshot({ path: `${out}/${name}-page.jpg`, quality: 88 });
    assert.deepEqual(held.map(numbers), shut ? [] : [[180], [0.54], [15]], `${name}: ${held}`);
    await page.close();
    console.log(`${name} ${size}: ${held.join(' | ') || 'no numbers'}`);
  }),
);
await browser.close();
await new Promise((done) => server.httpServer.close(done));
assert.deepEqual(broken, []);
console.log('OK');
