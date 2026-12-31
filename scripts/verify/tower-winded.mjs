/** Whoever is out of breath after his blow, and takes a third more, has to look like it: pictures of every lord as his opening begins, halfway and near its end.
 * Needs `pnpm build:world:web`.
 *   node scripts/verify/tower-winded.mjs [--foes giant,fox,rival,dragon,kasa] [--size 844x390] [--quality low] [--season winter] [--try=-winded] [--web artifacts/world-web] [--name before-]
 * Writes pictures to artifacts/tower-winded. */
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { chromium } from 'playwright';
import { preview } from 'vite';

const { values } = parseArgs({
  options: {
    foes: { type: 'string', default: 'giant,fox,rival,dragon,kasa' }, size: { type: 'string', default: '844x390' }, quality: { type: 'string', default: 'low' },
    season: { type: 'string', default: '' }, try: { type: 'string', default: '' }, web: { type: 'string', default: 'artifacts/world-web' }, name: { type: 'string', default: '' },
  },
});
const out = 'artifacts/tower-winded';
mkdirSync(out, { recursive: true });
process.env.BOARD_FILE = ':memory:';
const server = await preview({ configFile: false, logLevel: 'error', build: { outDir: values.web }, preview: { host: '127.0.0.1', port: 0 } });
const browser = await chromium.launch({ channel: 'chromium', args: ['--enable-gpu', '--ignore-gpu-blocklist'] });
const broken = [], [width, height] = values.size.split('x').map(Number);

async function open() {
  const touch = Math.min(width, height) < 500;
  const page = await (await browser.newContext({ viewport: { width, height }, hasTouch: touch, isMobile: touch, locale: 'vi-VN' })).newPage();
  page.setDefaultTimeout(60000);
  page.on('pageerror', (e) => broken.push(e.message));
  await page.addInitScript((chosen) => localStorage.setItem('hon-kiem.settings', JSON.stringify({ version: 1, chosen })), { quality: values.quality, sound: 'off', looks: false });
  await page.route('**/api/**', (route) => route.abort());
  await page.goto(server.resolvedUrls.local[0] + '?automation&try=' + ['hub', 'languages', values.try].filter(Boolean));
  await page.waitForFunction(() => window.__HON_KIEM__?.app.complete);
  return page;
}

/** In the page: on to the next moment at which `kind` has spent `share` of the time for which he recovers. He is left alone and harms nobody. */
const reach = async ([kind, share, fresh, season]) => {
  const { app, sim, hud } = window.__HON_KIEM__;
  if (fresh) {
    app.start();
    sim.debug.gotoWave(12);
    sim.debug.setInvulnerable(true);
    sim.debug.spawn(kind, 0, -5);
    if (season) sim.setBiome(season);
  }
  const { state } = sim, until = performance.now() + 30000;
  for (let tick = 0; tick < 60 * 90 && performance.now() < until; tick++) {
    if (hud.get().awaits || tick % 60 === 0) await new Promise((done) => setTimeout(done, hud.get().awaits ? 100 : 0));
    for (let i = state.enemies.length; i--; ) if (state.enemies[i].kind !== kind) state.enemies.splice(i, 1);
    state.player.autoSlash = false;
    const foe = state.enemies[0];
    app.frame(1 / 60, false);
    if (foe?.anim !== 'recover' || foe.animTime < share * foe.animDuration) continue;
    for (let i = 0; i < 2; i++) app.frame(1 / 240, true);
    return { attack: foe.attack, spent: +foe.animTime.toFixed(2), of: +foe.animDuration.toFixed(2) };
  }
  return null;
};

const foes = values.foes.split(',');
await Promise.all(
  [0, 1].map(async () => {
    const page = await open();
    for (let kind; (kind = foes.shift()); )
      for (const [i, share] of [0.12, 0.5, 0.85].entries()) {
        const at = await page.evaluate(reach, [kind, share, i === 0, values.season]);
        assert(at, `The ${kind} never catches his breath`);
        await page.screenshot({ path: `${out}/${values.name}${kind}-${i + 1}.jpg`, quality: 88 });
        console.log(kind, i + 1, JSON.stringify(at));
      }
    await page.context().close();
  }),
);
assert.deepEqual(broken, []);
await browser.close();
await new Promise((done) => server.httpServer.close(done));
