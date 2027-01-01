/** End-to-end smoke and image capture on the production bundle, memory board only. */
import { launchTowerBrowser } from './tower-browser.mjs';
import { preview, build } from 'vite';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
const root = 'artifacts/tu-nghe';
mkdirSync(root, { recursive: true });
process.env.BOARD_FILE = ':memory:';
const server = await preview({ logLevel: 'error', preview: { host: '127.0.0.1', port: 4414 } });
let browser;
const errors = [];
try {
  browser = await launchTowerBrowser();
  let page = await browser.newPage({ viewport: { width: 1152, height: 648 }, deviceScaleFactor: 1, hasTouch: true, locale: 'en-US' });
  page.on('pageerror', (e) => {
    errors.push(e.message);
    console.error(e.stack);
  });
  page.on('console', (m) => {
    if (m.type() === 'error') {
      errors.push(m.text());
      console.error(m.text().slice(0, 400));
    }
  });
  page.setDefaultTimeout(90000);
  await page.addInitScript(() =>
    localStorage.setItem('hon-kiem.settings', JSON.stringify({ version: 1, chosen: { quality: 'low', looks: false, language: 'en' } })),
  );
  const shot = (name) => page.screenshot({ path: root + '/' + name + '.jpg', quality: 90 });
  await page.goto(server.resolvedUrls.local[0] + '?automation');
  await page.waitForFunction(() => window.__HON_KIEM__?.app.complete);
  const read = () =>
    page.evaluate(() => {
      const { app, sim, hud } = window.__HON_KIEM__,
        s = sim.state,
        h = hud.get();
      return {
        calling: s.calling,
        step: s.wave.number,
        site: s.workshop?.site,
        tick: s.tick,
        screen: h.screen,
        paused: app.paused,
        score: h.best,
        stamps: h.workshopStamps,
      };
    });
  const before = await read();
  const button = (name) => page.getByRole('button', { name, exact: true });
  await shot('title');
  const entry = button('Practise Four Crafts');
  if (await entry.count()) await entry.click();
  else {
    await button('Menu').click();
    await page.locator('.page-ways button', { hasText: 'Sandbox' }).click();
    await page.getByText('Four Crafts of the Soul', { exact: true }).first().click();
  }
  await page.locator('[data-workshop-site=paper]').click();
  await shot('selector');
  await page.setViewportSize({ width: 844, height: 390 });
  await page.locator('[data-workshop-class=sword]').tap();
  await page.locator('[data-workshop-step="1"]').tap();
  await shot('phone');
  await page.setViewportSize({ width: 1152, height: 648 });
  await button('Practise a scene').tap();
  await page.waitForFunction(() => window.__HON_KIEM__.sim.state.workshop?.site === 'paper');
  await page.keyboard.down('KeyA');
  await page.waitForFunction(() => window.__HON_KIEM__.sim.state.tick > 20);
  await page.keyboard.up('KeyA');
  const left = await page.evaluate(() => {
    const { app, sim } = window.__HON_KIEM__;
    app.set({ language: 'vi', warning: 'yellow', sound: 'off', looks: false });
    const pad = { id: 'Virtual Xbox', index: 0, connected: true, mapping: 'standard', axes: [1, 0, 0, 0], buttons: [] };
    Object.defineProperty(navigator, 'getGamepads', { configurable: true, value: () => [pad] });
    return sim.state.player.x;
  });
  await page.waitForFunction((left) => window.__HON_KIEM__.sim.state.player.x > left + 0.75, left);
  await page.waitForFunction(() => window.__HON_KIEM__.hud.get().settings.language === 'vi');
  console.log('Keyboard, emulated pad and language change', left, await page.evaluate(() => window.__HON_KIEM__.sim.state.player.x));
  console.log('UI', await read());
  await page.close();
  page = await browser.newPage({ viewport: { width: 1280, height: 720 }, locale: 'vi-VN' });
  page.setDefaultTimeout(90000);
  page.on('pageerror', (e) => {
    errors.push(e.message);
    console.error(e.stack);
  });
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  await page.addInitScript(() =>
    localStorage.setItem('hon-kiem.settings', JSON.stringify({ version: 1, chosen: { quality: 'low', language: 'vi' } })),
  );
  await page.goto(server.resolvedUrls.local[0] + '?automation');
  await page.waitForFunction(() => window.__HON_KIEM__?.app.complete);
  await shot('title-vi');
  await button('Tập Tứ Nghệ').click();
  await page.locator('[data-workshop-site=paper]').click();
  await page.locator('[data-workshop-step="2"]').click();
  await page.locator('[data-workshop-class=sword]').click();
  await page.locator('[data-workshop-season=summer]').click();
  await button('Luyện Cảnh').waitFor();
  assert.equal(await page.locator('.atelier input').inputValue(), '321');
  const seed = page.locator('.atelier input');
  const more = page.locator('.atelier__more');
  if (await more.isVisible()) {
    await more.click();
    await seed.click({ timeout: 5000 });
    assert.equal(await seed.inputValue(), '321');
    await seed.press('Tab');
  }
  await page.setViewportSize({ width: 1280, height: 960 });
  await shot('choices-vi');
  await page.keyboard.press('Escape');
  await page.setViewportSize({ width: 1280, height: 720 });
  await button('Tập Tứ Nghệ').waitFor();
  const replayDir = root + '/browser-replay';
  await build({
    configFile: false,
    logLevel: 'error',
    build: {
      ssr: true,
      outDir: replayDir,
      target: 'node20',
      rolldownOptions: { input: 'scripts/verify/workshop-replay.ts', output: { entryFileNames: 'verify.mjs' } },
    },
  });
  const { check: verifyReplay } = await import(pathToFileURL(resolve(replayDir, 'verify.mjs')).href);
  const table = [];
  for (const site of ['paper', 'kiln', 'puppet', 'drum']) {
    for (const [i, calling] of ['sword', 'fist', 'seal'].entries()) {
      const step = [1, 4, 5][i];
      await page.evaluate(
        ({ site, calling, step }) => {
          const { app } = window.__HON_KIEM__;
          app.frozen = false;
          app.startWorkshop({ seed: 321, step, site, biome: 'summer', calling });
        },
        { site, calling, step },
      );
      await page.waitForFunction(() => !window.__HON_KIEM__.app.held && window.__HON_KIEM__.sim.state.tick >= 14);
      await page.evaluate(() => {
        window.__HON_KIEM__.app.frozen = true;
      });
      await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(true)))));
      if (i === 0) await shot(site + '-quiet');
      const state = await page.evaluate((i) => {
        const { sim, app } = window.__HON_KIEM__,
          s = sim.state;
        const idle = {
          moveX: 0,
          moveZ: 0,
          slash: false,
          dash: false,
          dashHeld: false,
          volley: false,
          volleyHeld: false,
          wheel: false,
          myriad: false,
          formation: false,
          cycleTarget: false,
          toggleAuto: false,
        };
        let found = 0;
        for (let t = 0; t < 650; t++) {
          sim.step(idle);
          app.captureStep();
          if (s.workshop.casts.length && ++found >= (i === 1 ? 120 : 28)) break;
        }
        return {
          enemies: s.enemies.map((e) => e.workshopRole ?? e.kind),
          moves: s.workshop.casts.map((a) => a.move),
          hp: s.player.hp,
          site: s.workshop.site,
          calling: s.calling,
          wave: s.wave.number,
          tick: s.tick,
        };
      }, i);
      assert.equal(state.site, site);
      assert.equal(state.calling, calling);
      assert.equal(state.wave, step);
      const sample = await page.evaluate(() => {
        const { sim } = window.__HON_KIEM__,
          s = sim.state;
        return {
          tape: Array.from(sim.snapshotTape()),
          tick: s.tick,
          points: s.rank.points,
          hp: s.player.hp,
          seed: s.seed,
          options: s.workshop.options,
        };
      });
      verifyReplay(sample);
      state.replay = true;
      table.push(state);
      console.log(JSON.stringify(state));
      await page.evaluate(
        () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(() => r(true))))),
      );
      if (i === 1) {
        await page.evaluate(() => {
          window.__HON_KIEM__.app.frozen = false;
        });
        await page.waitForFunction((tick) => window.__HON_KIEM__.sim.state.tick > tick + 12, state.tick);
        await shot(site + '-fight');
      }
      if (i === 2) {
        await page.evaluate(() => {
          window.__HON_KIEM__.app.frozen = false;
        });
        await page.waitForFunction(
          (tick) => !window.__HON_KIEM__.hud.get().entrance && window.__HON_KIEM__.sim.state.tick > tick + 24,
          state.tick,
        );
        await shot(site + '-boss');
      }
      await page.evaluate(() => {
        const { app } = window.__HON_KIEM__;
        app.frozen = false;
        app.toTitle();
      });
    }
  }
  writeFileSync(root + '/browser.json', JSON.stringify(table, null, 2));
  const after = await read();
  assert.deepEqual(after.score, before.score);
  assert.deepEqual(after.stamps, before.stamps);
  await page.evaluate(() => {
    window.__HON_KIEM__.app.startWorkshop({ seed: 123, step: 1, site: null, biome: 'winter', calling: 'seal' });
  });
  await page.waitForFunction(() => window.__HON_KIEM__.sim.state.tick > 115);
  const check = await page.evaluate(() => {
    const { app, sim } = window.__HON_KIEM__;
    const tick = sim.state.tick;
    app.toTitle();
    app.startWorkshop({ site: 'kiln', step: 4, seed: 321, calling: 'fist', biome: 'summer' });
    app.toTitle();
    app.resumeWorkshop();
    return tick;
  });
  await page.waitForFunction(() => window.__HON_KIEM__.hud.get().screen === 'paused');
  const restored = await read();
  assert.equal(restored.calling, 'seal');
  assert.equal(restored.tick, check);
  console.log('Resumed', restored);
  assert.deepEqual(errors, []);
} finally {
  await browser?.close();
  server.httpServer.close();
}
