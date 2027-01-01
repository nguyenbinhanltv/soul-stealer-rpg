/** Every lord who falls in a run leaves a light on the pond (switch `lamps`). Three lords are felled in the real page: the light is set on the water by the grave,
 * drifts to its place while the season passes, and burns low or goes out while the next lord has the water. Needs a build (`pnpm build`).
 *   node scripts/verify/tower-lamps.mjs [--web dist] [--try=-lamps]
 * Pictures are left in artifacts/tower-lamps. */
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { chromium } from 'playwright';
import { preview } from 'vite';

const { values } = parseArgs({ options: { web: { type: 'string', default: 'dist' }, try: { type: 'string', default: '' } } });
const shut = values.try.includes('-lamps'), out = 'artifacts/tower-lamps', broken = [];
mkdirSync(out, { recursive: true });
process.env.BOARD_FILE = ':memory:';
const server = await preview({ configFile: false, logLevel: 'error', build: { outDir: values.web }, preview: { host: '127.0.0.1', port: 0 } });
const browser = await chromium.launch({ channel: 'chromium', args: ['--enable-gpu', '--ignore-gpu-blocklist'] });

/** In the page: runs on for so many seconds, draws the last picture, and tells what is on the pond. */
const go = async ([seconds, fell]) => {
  const { app, sim, hud } = window.__HON_KIEM__, { state } = sim, before = state.stats.bossKills;
  window.__SAID__ ??= new Set();
  const steps = Math.round(seconds * 60);
  for (let i = 0; i < steps; i++) {
    if (i % 60 === 0) await new Promise((done) => setTimeout(done));
    if (hud.get().awaits) { i--; await new Promise((done) => setTimeout(done, 50)); continue; }
    if (fell && state.boss) sim.debug.hurtBoss(1);
    // He takes the first lotus that is open, or the next floor does not begin.
    const lotus = state.offer?.lotuses[0];
    if (lotus) Object.assign(state.player, { x: lotus.x, z: lotus.z });
    app.frame(1 / 60, false);
    const { banner } = hud.get();
    if (banner && typeof banner.sub === 'function') window.__SAID__.add(banner.sub((key) => key));
    if (fell && state.stats.bossKills > before) break;
  }
  app.frame(1 / 240, true);
  const mesh = app.scene.getObjectByName('lamps'), at = mesh?.instanceMatrix.array, flames = mesh?.geometry.getAttribute('aFlame');
  const lamps = mesh?.visible ? Array.from({ length: mesh.count }, (_, k) => ({ x: at[k * 16 + 12], z: at[k * 16 + 14], flame: flames.getX(k) })) : [];
  return { lamps, kills: state.stats.bossKills, lord: state.dragon ? 'dragon' : state.giant ? 'giant' : state.fox ? 'fox' : state.rival ? 'rival' : state.boss ? 'warden' : null, maze: !!state.fox?.maze, wave: state.wave.number, omen: state.omen?.id ?? null, there: !!mesh, said: [...window.__SAID__] };
};

const asked = [[5, 'spring', '1280x720', 'high', 'vi-VN'], [15, 'autumn', '844x390', 'low', 'en-GB'], [25, 'winter', '568x320', 'low', 'vi-VN']];
const all = await Promise.all(
  asked.map(async ([wave, season, size, quality, locale]) => {
    const [width, height] = size.split('x').map(Number), touch = height < 500;
    const page = await (await browser.newContext({ viewport: { width, height }, hasTouch: touch, isMobile: touch, locale })).newPage();
    page.setDefaultTimeout(90000);
    page.on('pageerror', (e) => broken.push(e.message));
    await page.addInitScript((quality) => localStorage.setItem('hon-kiem.settings', JSON.stringify({ version: 1, chosen: { quality, sound: 'off', looks: false } })), quality);
    await page.route('**/api/**', (route) => route.abort());
    await page.goto(server.resolvedUrls.local[0] + '?automation&try=' + ['hub', 'languages', values.try].filter(Boolean));
    await page.waitForFunction(() => window.__HON_KIEM__?.app.complete);
    const shot = (name) => page.screenshot({ path: `${out}/${shut ? 'shut-' : ''}${wave}-${name}.jpg`, quality: 88 });
    await page.evaluate(([wave, season]) => {
      const { app, sim } = window.__HON_KIEM__;
      app.start();
      sim.debug.setInvulnerable(true);
      // The page no longer runs by itself.
      window.requestAnimationFrame = () => 0;
      sim.state.stats.bossKills = wave / 5 - 1;
      sim.state.biome = season;
      sim.debug.gotoWave(wave);
    }, [wave, season]);
    const got = { wave };
    got.fight = await page.evaluate(go, [7, false]);
    await page.waitForTimeout(900);
    await shot('1-fight');
    got.fallen = await page.evaluate(go, [40, true]);
    got.set = await page.evaluate(go, [2.4, false]);
    await shot('2-set');
    got.passes = await page.evaluate(go, [2, false]);
    await shot('3-passes');
    got.after = await page.evaluate(go, [5, false]);
    await shot('4-after');
    // Heaven tries him first, then a lotus is offered, and the next floor begins.
    got.there = await page.evaluate(go, [26, false]);
    await shot('5-there');
    await page.close();
    return got;
  }),
);
await browser.close();
await new Promise((done) => server.httpServer.close(done));
const gap = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
for (const { wave, ...got } of all) console.log(wave, JSON.stringify(got, (_, v) => (typeof v === 'number' ? +v.toFixed(2) : v)));
assert.deepEqual(broken, []);
for (const { wave, fight, fallen, set, after, there } of all) {
  const lords = wave / 5;
  assert.equal(fallen.kills, lords, `${wave}: the lord has not fallen`);
  if (shut) {
    assert(!after.there && !there.said.includes('notices.lamps'), `${wave}: the switch is shut`);
    continue;
  }
  if (['dragon', 'giant'].includes(fight.lord) || fight.maze) assert.equal(fight.lamps.length, 0, `${wave}: the water is his`);
  else assert.equal(fight.lamps.length, lords - 1, `${wave}: those of the lords before him`);
  assert.equal(after.lamps.length, lords, `${wave}: his own is on the water`);
  const last = lords - 1;
  if (set.lamps.length) assert(gap(set.lamps[last], after.lamps[last]) > 0.8, `${wave}: it drifts`);
  for (const { lamps } of [after, there]) for (const { x, z } of lamps) assert(Math.hypot(x, z) > 7.4, `${wave}: on the water, not on the stones`);
  assert(there.lamps.every(({ flame }) => (there.omen === 'eclipse' ? flame > 0 : flame > 0.3)), `${wave}: all of them burn`);
  for (const lamp of fight.lamps) assert(lamp.flame < 0.8, `${wave}: they burn low before a lord`);
  assert(there.said.includes('notices.lamps'), `${wave}: it is told what they are`);
}
console.log('OK');
