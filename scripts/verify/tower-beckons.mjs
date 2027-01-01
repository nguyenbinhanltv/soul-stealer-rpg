/** In the Tower a round sign at the edge of the picture shows the way to the great bell when it is time to strike it, and to the boat of the dead
 * (switch `beckons`). For each calling: the bell out of the picture and in it, a blow coming from beyond the edge, the boat with its lanterns and
 * without. Needs a build (`pnpm build`).
 *   node scripts/verify/tower-beckons.mjs [--web dist] [--try=-beckons]
 * Pictures are left in artifacts/tower-beckons. */
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { chromium } from 'playwright';
import { preview } from 'vite';

const { values } = parseArgs({ options: { web: { type: 'string', default: 'dist' }, try: { type: 'string', default: '' } } });
const shut = values.try.includes('-beckons'), out = 'artifacts/tower-beckons', broken = [];
mkdirSync(out, { recursive: true });
process.env.BOARD_FILE = ':memory:';
const server = await preview({ configFile: false, logLevel: 'error', build: { outDir: values.web }, preview: { host: '127.0.0.1', port: 0 } });
const browser = await chromium.launch({ channel: 'chromium', args: ['--enable-gpu', '--ignore-gpu-blocklist'] });

/** In the page: brings one scene about, lets the camera and the signs come to rest, and returns what is drawn at the edge. */
const go = async ([scene, calling, season]) => {
  const { app, sim } = window.__HON_KIEM__, { state } = sim;
  const still = { moveX: 0, moveZ: 0, slash: false, dash: false, dashHeld: false, volley: false, volleyHeld: false, wheel: false, myriad: false, formation: false, cycleTarget: false, toggleAuto: false, thrust: false };
  if (scene === 'bell' || scene === 'boat') {
    sim.startRun({ seed: 321, biome: season, calling });
    sim.debug.setInvulnerable(true);
    if (scene === 'boat') {
      sim.debug.gotoWave(6);
      for (let i = 0; i < 60 * 14 && !(state.ferry?.waits <= 0); i++) { sim.step(still); sim.drainEvents(); }
    } else state.wave.timer = Number.MAX_SAFE_INTEGER;
  }
  // He looks the other way when the boat comes.
  const away = [state.ferry?.x > 0 ? -5 : 5, 4.5];
  const [x, z] = { bell: [-6, 1], seen: [5.2, 0.5], blow: [-6, 1], boat: away, freed: away }[scene];
  for (let i = 0; i < 150; i++) {
    if (i % 50 === 49) await new Promise((done) => setTimeout(done));
    Object.assign(state.player, { x, z, px: x, pz: z, autoSlash: false });
    if (scene === 'freed') state.ferry?.lamps.fill(1);
    const foes = state.enemies;
    if (scene === 'boat' || scene === 'freed') foes.length = 0;
    else {
      state.toll.charge = 1;
      while (foes.length < 6) sim.debug.spawn('husk', -5 + foes.length, -3);
      foes.forEach((foe, n) => {
        const beyond = scene === 'blow' && n === 0;
        const [fx, fz] = beyond ? [9, 1] : [(scene === 'seen' ? 3 : -8) + n * 0.9, -2.6];
        Object.assign(foe, { x: fx, z: fz, px: fx, pz: fz, hp: foe.maxHp, anim: beyond ? 'windup' : 'idle', attack: beyond ? 'claw' : null, animTime: 0.3, animDuration: beyond ? 1 : 9 });
      });
    }
    app.hudTimer = 0;
    app.frame(1 / 60, i > 146);
  }
  const read = (name) => {
    const mesh = app.scene.getObjectByName(name), count = mesh?.visible ? mesh.geometry.instanceCount : 0;
    return Array.from({ length: count }, (_, i) => ['aPlace', 'aState'].flatMap((key) => [...mesh.geometry.getAttribute(key).data.array.slice(i * 8 + (key === 'aState' ? 4 : 0), i * 8 + (key === 'aState' ? 8 : 4))]));
  };
  return { signs: read('vfx.beckons'), arrows: read('vfx.beyond'), ferry: state.ferry && { x: state.ferry.x, z: state.ferry.z, waits: state.ferry.waits } };
};

const asked = [['sword', 'spring', '1280x720', 'high', 'vi-VN'], ['fist', 'winter', '844x390', 'low', 'en-GB'], ['seal', 'summer', '568x320', 'low', 'vi-VN']];
const all = await Promise.all(
  asked.map(async ([calling, season, size, quality, locale]) => {
    const [width, height] = size.split('x').map(Number), touch = height < 500;
    const page = await (await browser.newContext({ viewport: { width, height }, hasTouch: touch, isMobile: touch, locale })).newPage();
    page.setDefaultTimeout(90000);
    page.on('pageerror', (e) => broken.push(e.message));
    await page.addInitScript(([quality, calling]) => {
      localStorage.setItem('hon-kiem.settings', JSON.stringify({ version: 1, chosen: { quality, sound: 'off', looks: false } }));
      localStorage.setItem('hon-kiem.calling', calling);
    }, [quality, calling]);
    await page.route('**/api/**', (route) => route.abort());
    await page.goto(server.resolvedUrls.local[0] + '?automation&try=' + ['hub', 'languages', values.try].filter(Boolean));
    await page.waitForFunction(() => window.__HON_KIEM__?.app.complete);
    await page.evaluate((season) => {
      const { app } = window.__HON_KIEM__;
      app.start();
      app.env.setBiome(season, 0, 0, false);
      window.requestAnimationFrame = () => 0;
    }, season);
    // The lobby goes by the clock on the wall.
    await page.waitForTimeout(900);
    const told = {};
    for (const scene of ['bell', 'seen', 'blow', 'boat', 'freed']) {
      told[scene] = await page.evaluate(go, [scene, calling, season]);
      await page.waitForTimeout(60);
      await page.screenshot({ path: `${out}/${shut ? 'shut-' : ''}${calling}-${scene}.jpg`, quality: 88 });
    }
    await page.close();
    return [calling, width, height, told];
  }),
);
await browser.close();
await new Promise((done) => server.httpServer.close(done));
for (const [calling, , , told] of all) for (const scene in told) console.log(calling, scene, JSON.stringify(told[scene], (_, v) => (typeof v === 'number' ? +v.toFixed(2) : v)));
assert.deepEqual(broken, []);
for (const [calling, width, height, told] of all) {
  const want = { bell: [0, 0.9, 1], seen: null, blow: [0, 0.25, 0.35], boat: [1, 0.9, 1], freed: null };
  for (const scene in want) {
    const { signs, arrows } = told[scene], who = `${calling}, ${scene}`;
    assert.equal(signs.length, shut || !want[scene] ? 0 : 1, who);
    if (!signs.length) continue;
    const [[x, y, , size, kind, presence]] = signs, [which, least, most] = want[scene];
    assert.equal(kind, which, `${who}: the right sign`);
    assert(presence >= least && presence <= most, `${who}: ${presence}`);
    assert(Math.abs(x) * width <= width - size * 2 && Math.abs(y) * height <= height - size * 2, `${who}: all of it is in the picture`);
    if (scene !== 'boat') assert(x > 0.3, `${who}: on the side of the bell`);
    for (const arrow of arrows) assert(Math.hypot((arrow[0] - x) * width, (arrow[1] - y) * height) / 2 > size + arrow[3] * 0.9, `${who}: clear of the arrow`);
  }
}
console.log('OK');
