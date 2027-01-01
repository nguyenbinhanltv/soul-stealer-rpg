/** Run against a VITE_WORLD=1 build. Everything lives in throwaway fixtures, including the board and signing keys.
 * The browser receives normal player controls. Advance the test clock for the accelerated match.
 * Pass sword --tour for the same seeded, unassisted four-workshop match as tests/receipt.test.ts. */
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { once } from 'node:events';
import { syncBuiltinESMExports } from 'node:module';
import { mock } from 'node:test';
import { createServer } from 'node:http';
import { mkdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { launchTowerBrowser } from './tower-browser.mjs';
import { build, preview } from 'vite';
import { createApi } from '../../server/api.ts';
import { Judge } from '../../server/judge.ts';
import { Reader, Signer } from '../../server/receipt.ts';
import { Shelf } from '../../server/shelf.ts';
import { Store } from '../../server/store.ts';
import { temporaryDatabase } from './world-fixture.mjs';

const webDir = resolve(process.argv[2] ?? 'artifacts/world-web');
// Keep the same depth as tests/world so its local sign-in provider resolves from the built fixture.
const folder = resolve('artifacts/tower-ranked');
const rules = readFileSync(resolve(webDir, 'rules.js'), 'utf8');
const calling = process.argv[3] ?? 'sword';
const names = { sword: 'Kiếm Sĩ', fist: 'Võ phu', seal: 'Trận sư' };
const tour = process.argv.includes('--tour');
assert(Object.hasOwn(names, calling) && (!tour || calling === 'sword'));
mkdirSync(folder, { recursive: true });
const compiler = { configFile: false, publicDir: false, logLevel: 'error' };
const output = { outDir: folder, emptyOutDir: false, minify: false };
await build({
  ...compiler,
  build: {
    ...output,
    ssr: true,
    target: 'node20',
    rolldownOptions: {
      input: { town: 'tests/world/household.ts', keys: 'tests/receiptKeys.ts' },
      output: { entryFileNames: '[name].mjs' },
    },
  },
});
await build({
  ...compiler,
  build: {
    ...output,
    lib: { name: 'TowerBot', entry: 'tests/bot.ts', formats: ['iife'], fileName: () => 'bot.js' },
  },
});
const { fighter, lodge } = await import(pathToFileURL(resolve(folder, 'town.mjs')));
const { receiptKeys } = await import(pathToFileURL(resolve(folder, 'keys.mjs')));
const { secret, known } = receiptKeys();
const db = await temporaryDatabase();
process.env.WORLD_TEST_DB = db.url;
try {
  await lodge(check, { features: 'all,account,tower', receipts: new Reader(known) });
} finally {
  await db.dispose();
}

async function check(town, database, store) {
  const shelf = new Shelf(folder);
  shelf.own = shelf.put(rules);
  const scores = new Store(':memory:');
  const testSeed = tour ? 100368 : { sword: 321, fist: 322, seal: 327 }[calling];
  {
    // Deal the first ordinary ticket from the same sample as tests/towerClimb and the receipt tests.
    // Only the synchronous call generating that fixture sees the test UUID. The client never chooses a ticket.
    const begin = scores.begin.bind(scores);
    scores.begin = (time, version, daily, own) => {
      if (daily) return begin(time, version, daily, own);
      scores.begin = begin;
      const key = testSeed.toString(16).padStart(8, '0') + crypto.randomUUID().slice(8);
      const deal = mock.method(crypto, 'randomUUID', () => key, { times: 1 });
      try {
        syncBuiltinESMExports();
        return begin(time, version, false, own);
      } finally {
        deal.mock.restore();
        syncBuiltinESMExports();
      }
    };
  }
  const judge = new Judge(scores, shelf);
  let now = Date.now() - 3600000;
  const api = createServer(createApi({ store: scores, judge, signer: new Signer(secret) }, () => now));
  let browser, web, page;
  const file = (name) => resolve(folder, (tour ? 'tour' : calling) + '-' + name + '.jpg');
  const errors = [];
  try {
    api.listen(0, '127.0.0.1');
    await once(api, 'listening');
    const target = 'http://127.0.0.1:' + api.address().port;
    web = await preview({
      configFile: false,
      logLevel: 'error',
      build: { outDir: webDir },
      preview: {
        host: '127.0.0.1',
        port: Number(new URL(town.origin).port),
        strictPort: true,
        proxy: { '/api/': { target }, '/world/': { target: town.api, ws: true, headers: { 'x-test-address': '10.0.0.1' } } },
      },
    });
    const b = town.browser();
    await b.signIn('ranked', fighter);
    const ash = async () => (await store().lookup(b.token)).hero.ash;
    const before = await ash();
    browser = await launchTowerBrowser();
    const viewport = tour || calling === 'sword' ? { width: 1366, height: 768 } :
      calling === 'fist' ? { width: 844, height: 390 } : { width: 390, height: 844 };
    const context = await browser.newContext({ locale: 'vi-VN', viewport, hasTouch: calling !== 'sword' });
    await context.addCookies([...b.jar].map(([name, value]) => ({ name, value, url: town.origin })));
    page = await context.newPage();
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('response', (r) => {
      if (r.status() >= 400) errors.push(r.status() + ' ' + new URL(r.url()).pathname.split('/').slice(0, 3).join('/'));
    });
    page.setDefaultTimeout(120000);
    await page.addInitScript(() =>
      localStorage.setItem(
        'hon-kiem.settings',
        JSON.stringify({ version: 1, chosen: { quality: 'low', looks: false, language: 'vi', sound: 'off' } }),
      ),
    );
    await page.goto(town.origin + '/?automation');
    await page.waitForFunction(() => window.__HON_KIEM__?.app.complete);
    await page.waitForFunction(() => {
      const { app } = window.__HON_KIEM__;
      return app.ladder.tickets.usual && app.tower?.wanted;
    });
    await page.addScriptTag({ path: resolve(folder, 'bot.js') });
    const lobby = page.locator('.lobby__box--tower');
    if (!(await lobby.isVisible())) await page.locator('button', { hasText: 'Tháp Vô Hạn' }).first().click();
    if (calling !== 'sword') await lobby.locator('.lobby__calling button', { hasText: names[calling] }).first().click();
    await page.evaluate((tour) => {
      const { app } = window.__HON_KIEM__;
      app.setBiome(tour ? 'spring' : 'summer');
      app.framesEnabled = false;
      cancelAnimationFrame(app.raf);
      app.frozen = false;
    }, tour);
    await page.screenshot({ path: file('lobby') });
    await lobby.locator('.lobby__acts button').first().click();
    const start = await page.evaluate((tour) => {
      const { app, sim, hud } = window.__HON_KIEM__;
      const s = sim.state;
      const bot = window.TowerBot.botFor(s.calling, s.seed, { reaction: 0.1, awareness: 1 });
      if (tour && (s.seed !== 100368 || s.biome !== 'spring' || s.arms !== 'pair')) {
        throw Error('Unexpected tour start ' + JSON.stringify([s.seed, s.biome, s.arms]));
      }
      // A short run stops moving at the first workshop boss. In a full tour, fight until death.
      app.nextInput = () => {
        if (tour || s.wave.number < 10 || s.offer) return bot.decide(s);
        // Turning off auto attack is itself recorded. Idle hands can otherwise finish a boss.
        return s.player.autoSlash ? { ...app.tickInput, toggleAuto: true } : app.tickInput;
      };
      const ready = async () => {
        const started = performance.now();
        while (app.held) {
          if (performance.now() - started > 90000) throw Error('asset wait on ' + s.wave.number + ' ' + hud.get().error);
          await new Promise((done) => setTimeout(done, 15));
          app.frame(0, false);
        }
      };
      window.advanceTower = async (floor) => {
        let steps = 0;
        const seen = () =>
          floor &&
          s.wave.number === floor &&
          s.wave.phase === (floor % 5 === 0 ? 'boss' : 'fighting') &&
          s.workshop?.casts.some((c) => c.due - s.workshop.clock >= 12 && c.born + 8 <= s.workshop.clock);
        while (s.phase === 'playing' && !seen()) {
          if (s.wave.number > (floor || (tour ? 42 : 10))) throw Error('missed the workshop on ' + floor);
          if (app.held) await ready();
          if (++steps > 96000 || app.paused) throw Error('stalled on ' + s.wave.number + ' / ' + s.tick);
          app.frame(1 / 60, false);
          if (steps % 750 === 0) await new Promise((done) => setTimeout(done, 0));
        }
        await ready();
        app.hudTimer = 0;
        app.frame(0);
        return {
          floor: s.wave.number,
          site: s.workshop?.site,
          tick: s.tick,
          screen: hud.get().screen,
          main: hud.get().workshop?.main,
          hp: s.player.hp,
          boss: s.enemies.find((e) => e.mind)?.workshopRole,
          entry: hud.get().entry.state,
          by: hud.get().downfall?.byCraft,
        };
      };
      return { ticket: !!app.ladder.attempt?.ticket, practice: !!hud.get().practice, start: s.wave.number, calling: s.calling, seed: s.seed };
    }, tour);
    assert.deepEqual(start, { ticket: true, practice: false, start: 1, calling, seed: testSeed });
    console.log('Ordinary ticket', start, shelf.own);
    const advance = async (floor) => {
      const result = await page.evaluate((n) => window.advanceTower(n), floor);
      console.log(result);
      if (floor && floor % 5 === 0) await page.waitForTimeout(2300); // The title gives way to the health bar.
      await page.screenshot({ path: file(floor ? 'floor-' + floor : 'defeat') });
      assert.equal(result.main, true);
      return result;
    };
    const sites = [];
    let boss;
    for (const floor of tour ? [6, 16, 26, 36] : [6]) {
      const first = await advance(floor);
      assert.equal(first.floor, floor);
      assert(first.site);
      sites.push(first.site);
      boss = await advance(floor + 4);
      assert.equal(boss.floor, floor + 4);
      assert.equal(boss.site, first.site);
      assert(boss.boss);
    }
    if (tour) assert.deepEqual(sites, ['kiln', 'paper', 'puppet', 'drum']);
    const death = await advance(0);
    assert.equal(death.screen, 'dead');
    assert.equal(death.entry, 'unsigned');
    assert.equal(death.floor, tour ? 42 : 10);
    if (!tour) assert.equal(death.by, boss.boss);
    now = Date.now();
    const name = page.locator('.signature input');
    await name.fill('Tu Nghe');
    await name.press('Enter');
    await page.waitForFunction(() => ['placed', 'refused'].includes(window.__HON_KIEM__.hud.get().entry.state));
    const entry = await page.evaluate(() => window.__HON_KIEM__.hud.get().entry);
    assert.equal(entry.state, 'placed', entry.reason);
    assert.equal(entry.standing.own.calling, calling);
    for (const board of [entry.standing, entry.standing.own]) {
      assert.equal(board.all.place, 1);
      assert.equal(board.week.place, 1);
    }
    await page.waitForFunction(() => window.__HON_KIEM__.hud.get().tower.brought?.length);
    const reward = await page.evaluate(() => {
      const h = window.__HON_KIEM__.hud.get();
      return { wave: h.best.wave, ash: h.tower.brought.at(-1).ash, paid: h.tower.today.paid, rewind: h.rewindReady };
    });
    const expected = tour ? 123 : 27;
    assert.deepEqual(reward, { wave: death.floor, ash: expected, paid: expected, rewind: true });
    assert.equal(await ash(), before + expected);
    assert.equal((await database.query("SELECT count(*) FROM world_receipt WHERE source LIKE 'tower/%'")).rows[0].count, '1');
    const resultLine = page.locator('.fallen__brought');
    await resultLine.waitFor();
    const resultBox = () => resultLine.evaluate((line) => {
      const { top, bottom, left, right } = line.getBoundingClientRect();
      const actions = document.querySelector('.fallen > .menu__actions').getBoundingClientRect();
      const ranks = document.querySelector('.signature').getBoundingClientRect();
      const wave = document.querySelector('.fallen__wave').getBoundingClientRect();
      return { top: Math.min(top, ranks.top), bottom: Math.max(bottom, ranks.bottom),
        left: Math.min(left, ranks.left), right: Math.max(right, ranks.right),
        controls: actions.top, wave: wave.top, height: innerHeight, width: innerWidth };
    });
    const checkResult = (box) => {
      console.log('Receipt', box);
      assert.ok(box.top >= 0 && box.bottom <= Math.min(box.controls, box.height) + 1);
      assert.ok(box.left >= 0 && box.right <= box.width + 1);
    };
    const visible = await resultBox();
    checkResult(visible);
    await page.screenshot({ path: file('ranked') });
    assert.ok(visible.wave >= 0, 'floor heading is clipped');
    if (calling === 'fist') {
      for (const [width, height] of [[375, 667], [667, 375], [568, 320], [390, 844]]) {
        await page.setViewportSize({ width, height });
        await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => done()))));
        checkResult(await resultBox());
        await page.screenshot({ path: file('ranked-' + width + 'x' + height) });
      }
    }
    console.log({
      reward,
      rank: entry.standing.all.place,
      classRank: entry.standing.own.all.place,
      weekRank: entry.standing.week.place,
      classWeekRank: entry.standing.own.week.place,
      signature: await page.locator('.signature__news').innerText(),
      message: await resultLine.innerText(),
    });
    assert.deepEqual(errors, []);
  } catch (error) {
    if (page && !page.isClosed()) {
      console.error(
        errors,
        await page
          .locator('body')
          .innerText({ timeout: 3000 })
          .then((s) => s.slice(0, 750))
          .catch(() => ''),
      );
      await page.screenshot({ path: file('failure'), timeout: 8000 }).catch(() => {});
    }
    throw error;
  } finally {
    await browser?.close();
    await web?.close();
    judge.close();
    api.close();
    api.closeAllConnections();
    scores.close();
  }
}
