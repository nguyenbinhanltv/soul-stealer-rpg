/** The sign on the ground answers a blow on whoever is winding up (switch `foils`): it springs apart if the attack is broken off, and flares up if it comes all the
 * same. A husk and a brute are struck in the real page, once while nothing holds them and once while they stand firm. Needs a build (`pnpm build`).
 *   node scripts/verify/tower-foils.mjs [--web dist] [--try=-foils] [--size 1280x720]
 * Pictures are left in artifacts/tower-foils. */
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { chromium } from 'playwright';
import { preview } from 'vite';

const { values } = parseArgs({ options: { web: { type: 'string', default: 'dist' }, try: { type: 'string', default: '' }, size: { type: 'string', default: '1280x720' } } });
const shut = values.try.includes('-foils'), out = 'artifacts/tower-foils', [width, height] = values.size.split('x').map(Number);
mkdirSync(out, { recursive: true });
process.env.BOARD_FILE = ':memory:';
const server = await preview({ configFile: false, logLevel: 'error', build: { outDir: values.web }, preview: { host: '127.0.0.1', port: 0 } });
const browser = await chromium.launch({ channel: 'chromium', args: ['--enable-gpu', '--ignore-gpu-blocklist'] });
const broken = [];

/** In the page: he winds up before a player who stands still, is struck in the middle of it, and the picture stands `frames` after the blow. */
const meet = async ([kind, firm, season, frames]) => {
  const { app, sim } = window.__HON_KIEM__;
  app.start();
  sim.debug.gotoWave(6);
  sim.debug.setInvulnerable(true);
  sim.setBiome?.(season);
  const { state } = sim, id = sim.debug.spawn(kind, 0, -2.2);
  /** What the sign of this one says in the buffer of the picture: below 0 it is broken off, and a presence above 1 is a flare. */
  const signs = () => {
    const { geometry } = app.scene.getObjectByName('vfx.telegraphs'), at = geometry.getAttribute('aState');
    return Array.from({ length: geometry.instanceCount }, (_, i) => ({ snap: at.getY(i), presence: at.getZ(i) }));
  };
  const step = () => {
    for (let i = state.enemies.length; i--; ) if (state.enemies[i].id !== id) state.enemies.splice(i, 1);
    state.player.autoSlash = false;
    app.frame(1 / 60, false);
  };
  const press = (type) => dispatchEvent(new KeyboardEvent(type, { code: 'KeyJ', key: 'j', bubbles: true }));
  for (let tick = 0; tick < 60 * 40; tick++) {
    if (tick % 60 === 0) await new Promise((done) => setTimeout(done));
    step();
    const foe = state.enemies.find((e) => e.id === id);
    if (!foe) return 'gone';
    Object.assign(foe, { hp: foe.maxHp, steadyLeft: 0 });
    if (foe.anim !== 'windup' || foe.animTime < 0.12 || !state.telegraphs.some((t) => t.ownerId === id)) continue;
    const hp = foe.hp;
    press('keydown');
    press('keyup');
    for (let i = 0; i < 40; i++) {
      foe.steadyLeft = firm ? 0.9 : 0;
      step();
      if (foe.hp === hp) continue;
      const seen = signs(), anim = foe.anim;
      for (let n = 0; n < frames; n++) step();
      app.frame(1 / 240, true);
      // The picture stands still until it has been taken.
      window.requestAnimationFrame = () => 0;
      return { kind, anim, seen, after: signs() };
    }
    return 'missed';
  }
  return 'never';
};

const ask = [['husk', false, 'spring', 1], ['husk', false, 'winter', 6], ['husk', true, 'spring', 1], ['brute', false, 'autumn', 6]];
const all = await Promise.all(
  ask.map(async ([kind, firm, season, frames]) => {
    const page = await (await browser.newContext({ viewport: { width, height }, locale: 'en-GB' })).newPage();
    page.setDefaultTimeout(60000);
    page.on('pageerror', (e) => broken.push(e.message));
    await page.addInitScript(() => localStorage.setItem('hon-kiem.settings', JSON.stringify({ version: 1, chosen: { quality: 'high', sound: 'off', looks: false } })));
    await page.route('**/api/**', (route) => route.abort());
    await page.goto(server.resolvedUrls.local[0] + '?automation&try=' + ['hub', 'languages', values.try].filter(Boolean));
    await page.waitForFunction(() => window.__HON_KIEM__?.app.complete);
    const got = await page.evaluate(meet, [kind, firm, season, frames]);
    await page.screenshot({ path: `${out}/${shut ? 'shut-' : ''}${kind}-${firm ? 'firm' : 'loose'}-${frames}.png` });
    await page.close();
    console.log(kind, firm ? 'firm' : 'loose', season, JSON.stringify(got, (_, v) => (typeof v === 'number' ? +v.toFixed(2) : v)));
    return { kind, firm, got };
  }),
);
await browser.close();
await new Promise((done) => server.httpServer.close(done));
assert.deepEqual(broken, []);
for (const { kind, firm, got } of all) {
  assert(got.after, `${kind}: ${got}`);
  const stands = firm || kind === 'brute';
  assert.equal(got.anim === 'windup', stands, `${kind}: ${got.anim}`);
  const says = [...got.seen, ...got.after];
  if (shut) assert(says.every(({ snap, presence }) => snap >= 0 && presence <= 1), `${kind}: the switch is shut`);
  else if (stands) assert(got.after.some(({ presence }) => presence > 1.1) && says.every(({ snap }) => snap >= 0), `${kind}: the sign does not flare`);
  else assert(got.after.some(({ snap }) => snap < 0), `${kind}: the sign does not spring apart`);
}
console.log('OK');
