/** Whoever shields the others has to be found at a glance: pictures of one bearer in a pack, and of every kind that bears a shield. Needs `pnpm build:world:web`.
 *   node scripts/verify/tower-banner.mjs [--season winter] [--try=-banner] [--web artifacts/world-web] [--name before-]
 * Writes pictures to artifacts/tower-banner. */
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { chromium } from 'playwright';
import { preview } from 'vite';

const { values } = parseArgs({ options: { season: { type: 'string', default: '' }, try: { type: 'string', default: '' }, web: { type: 'string', default: 'artifacts/world-web' }, name: { type: 'string', default: '' } } });
const out = 'artifacts/tower-banner';
mkdirSync(out, { recursive: true });
process.env.BOARD_FILE = ':memory:';
const server = await preview({ configFile: false, logLevel: 'error', build: { outDir: values.web }, preview: { host: '127.0.0.1', port: 0 } });
const browser = await chromium.launch({ channel: 'chromium', args: ['--enable-gpu', '--ignore-gpu-blocklist'] });
const broken = [];
const PACKS = { one: [['husk', -2.6, -2.2]], kinds: [['husk', -2.6, -2.2], ['brute', 2.6, -3.4], ['toad', -4.6, -0.4], ['kasa', 5, 0.6]] };

await Promise.all(
  [['844x390', 'low'], ['1280x720', 'high']].map(async ([size, quality]) => {
    const [width, height] = size.split('x').map(Number), touch = height < 500;
    const page = await (await browser.newContext({ viewport: { width, height }, hasTouch: touch, isMobile: touch, locale: 'vi-VN' })).newPage();
    page.setDefaultTimeout(60000);
    page.on('pageerror', (e) => broken.push(e.message));
    await page.addInitScript((chosen) => localStorage.setItem('hon-kiem.settings', JSON.stringify({ version: 1, chosen })), { quality, sound: 'off', looks: false });
    await page.route('**/api/**', (route) => route.abort());
    await page.goto(server.resolvedUrls.local[0] + '?automation&try=' + ['hub', 'languages', values.try].filter(Boolean));
    await page.waitForFunction(() => window.__HON_KIEM__?.app.complete);
    for (const [name, bearers] of Object.entries(PACKS)) {
      const shielded = await page.evaluate(async ([bearers, season]) => {
        const { app, sim, hud } = window.__HON_KIEM__;
        app.start();
        sim.debug.gotoWave(8);
        sim.debug.setInvulnerable(true);
        if (season) sim.setBiome(season);
        sim.state.enemies.length = 0;
        for (const [kind, x, z] of bearers) sim.debug.spawn(kind, x, z, 'aegis');
        for (const [x, z] of [[-4.2, 0.6], [2.4, 1.9], [4.4, 0.2], [0.6, -4]]) sim.debug.spawn('husk', x, z);
        for (let i = 0; i < 130; i++) {
          if (hud.get().awaits) await new Promise((done) => setTimeout(done, 100));
          sim.state.player.autoSlash = false;
          app.frame(1 / 60, i > 126);
        }
        return sim.state.enemies.filter(({ wardedBy }) => wardedBy).length;
      }, [bearers, values.season]);
      assert(shielded > 0, 'Nobody is shielded');
      // The lobby has to be gone from the picture.
      await page.waitForTimeout(900);
      await page.screenshot({ path: `${out}/${values.name}${name}-${size}.jpg`, quality: 88 });
    }
    await page.context().close();
  }),
);
assert.deepEqual(broken, []);
await browser.close();
await new Promise((done) => server.httpServer.close(done));
