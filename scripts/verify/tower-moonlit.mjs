/** Whoever plays has to be found at a glance on ground as dark as he is: pictures of every calling in a storm and in an eclipse, with warnings around him. Needs `pnpm build:world:web`.
 *   node scripts/verify/tower-moonlit.mjs [--try=-moonlit] [--seasons spring,winter] [--web artifacts/world-web] [--name before-]
 * Writes pictures to artifacts/tower-moonlit. */
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { chromium } from 'playwright';
import { preview } from 'vite';

const { values } = parseArgs({ options: { seasons: { type: 'string', default: 'spring,winter' }, try: { type: 'string', default: '' }, web: { type: 'string', default: 'artifacts/world-web' }, name: { type: 'string', default: '' } } });
const out = 'artifacts/tower-moonlit';
mkdirSync(out, { recursive: true });
process.env.BOARD_FILE = ':memory:';
const server = await preview({ configFile: false, logLevel: 'error', build: { outDir: values.web }, preview: { host: '127.0.0.1', port: 0 } });
const browser = await chromium.launch({ channel: 'chromium', args: ['--enable-gpu', '--ignore-gpu-blocklist'] });
const broken = [];

await Promise.all(
  [['sword', '1280x720', 'high'], ['sword', '844x390', 'low'], ['fist', '844x390', 'low'], ['seal', '844x390', 'low']].map(async ([calling, size, quality]) => {
    const [width, height] = size.split('x').map(Number), touch = height < 500;
    const page = await (await browser.newContext({ viewport: { width, height }, hasTouch: touch, isMobile: touch, locale: 'vi-VN' })).newPage();
    page.setDefaultTimeout(60000);
    page.on('pageerror', (e) => broken.push(e.message));
    await page.addInitScript(([chosen, calling]) => {
      localStorage.setItem('hon-kiem.settings', JSON.stringify({ version: 1, chosen }));
      localStorage.setItem('hon-kiem.calling', calling);
    }, [{ quality, sound: 'off', looks: false }, calling]);
    await page.route('**/api/**', (route) => route.abort());
    await page.goto(server.resolvedUrls.local[0] + '?automation&try=' + ['hub', 'languages', values.try].filter(Boolean));
    await page.waitForFunction((calling) => window.__HON_KIEM__?.app.complete && window.__HON_KIEM__.sim.state.calling === calling, calling);
    for (const season of values.seasons.split(','))
      for (const omen of ['storm', 'eclipse']) {
        await page.evaluate(async ([season, omen]) => {
          const { app, sim, hud } = window.__HON_KIEM__, { state } = sim;
          if (state.phase !== 'playing') {
            app.start();
            sim.debug.gotoWave(8);
            sim.debug.setInvulnerable(true);
          }
          app.env.setBiome(season, 0, 0, false, omen);
          const sign = { ownerId: -5, halfAngle: 0.7, width: 1.6, duration: 1, time: 0.5 };
          for (let i = 0; i < 240; i++) {
            if (hud.get().awaits) await new Promise((done) => setTimeout(done, 100));
            state.enemies.length = state.telegraphs.length = 0;
            for (const [x, z] of [[-1, -3], [-2.4, 0.4], [3.6, -2.4]]) sim.debug.spawn('husk', x, z);
            state.telegraphs.push({ ...sign, id: 900001, shape: 'circle', x: -1.6, z: 1.8, facing: 0, radius: 1.7 }, { ...sign, id: 900002, shape: 'line', x: 4.4, z: -3.2, facing: 0.1, radius: 5 });
            Object.assign(state.player, { x: 1.4, px: 1.4, z: 0.4, pz: 0.4, autoSlash: false });
            app.frame(1 / 60, i > 236);
          }
        }, [season, omen]);
        // The lobby has to be gone from the picture.
        await page.waitForTimeout(900);
        await page.screenshot({ path: `${out}/${values.name}${calling}-${size}-${season}-${omen}.jpg`, quality: 88 });
      }
    await page.context().close();
  }),
);
assert.deepEqual(broken, []);
await browser.close();
await new Promise((done) => server.httpServer.close(done));
