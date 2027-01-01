/** Some blows send a ring across the pond, and the sign of such a blow shows how far it will run (switch `swells`). Every foe that has one is
 * brought to it: a picture as it winds up, and one with the ring on its way. In between it is counted what is drawn. Needs a build (`pnpm build`).
 *   node scripts/verify/tower-swells.mjs [--web dist] [--try=-swells]
 * Pictures are left in artifacts/tower-swells. */
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { chromium } from 'playwright';
import { preview } from 'vite';

const { values } = parseArgs({ options: { web: { type: 'string', default: 'dist' }, try: { type: 'string', default: '' } } });
const shut = values.try.includes('-swells'), out = 'artifacts/tower-swells', broken = [];
mkdirSync(out, { recursive: true });
process.env.BOARD_FILE = ':memory:';
const server = await preview({ configFile: false, logLevel: 'error', build: { outDir: values.web }, preview: { host: '127.0.0.1', port: 0 } });
const browser = await chromium.launch({ channel: 'chromium', args: ['--enable-gpu', '--ignore-gpu-blocklist'] });

/** In the page: lets `kind` fight until it winds up the blow `attack`, and then until so much of that is over, or the ring has set out. Nothing harms the player. */
const reach = async ([kind, attack, wave, moment, calling, season]) => {
  const { app, sim, hud } = window.__HON_KIEM__, { state } = sim;
  const still = { moveX: 0, moveZ: 0, slash: false, dash: false, dashHeld: false, volley: false, volleyHeld: false, wheel: false, myriad: false, formation: false, cycleTarget: false, toggleAuto: false, thrust: false };
  if (moment === 'sign') {
    sim.startRun({ seed: 321, biome: season, calling });
    sim.debug.setInvulnerable(true);
    state.wave.number = wave;
    state.wave.timer = Number.MAX_SAFE_INTEGER;
    // The giant has to have him in front of his hands, and the others come to him.
    const [px, pz] = kind === 'giant' ? [0, 0] : [1.6, 3.4];
    Object.assign(state.player, { x: px, z: pz, px, pz });
    sim.debug.spawn(kind, 0, -2);
  }
  for (let tick = 0, drawn = 0; drawn < 60 * 12 && tick < 60 * 600; tick++) {
    for (let i = state.enemies.length; i--; ) if (state.enemies[i].kind !== kind) state.enemies.splice(i, 1);
    const foe = state.enemies[0];
    foe.hp = foe.maxHp;
    state.player.autoSlash = false;
    if (kind === 'toad') foe.belly = Math.max(foe.belly, 3);
    // Only what leads up to the blow is worth a frame. Until then the rules run by themselves, which is a hundred times as fast.
    if (moment === 'sign' && foe.attack !== attack) {
      sim.step(still);
      sim.drainEvents();
      continue;
    }
    if (++drawn % 60 === 0) await new Promise((done) => setTimeout(done));
    app.frame(1 / 60, false);
    const sign = state.telegraphs.find(({ ownerId, radius }) => ownerId === foe.id && (kind !== 'warden' || radius > 3));
    const ring = state.shockwaves.find(({ hostile, radius }) => hostile && radius > 3.9);
    const said = hud.get().banner?.sub, words = typeof said === 'function' ? said((key) => key) : '';
    if (moment === 'word' ? words !== 'notices.swells' : moment === 'sign' ? !(foe.attack === attack && sign && sign.time > sign.duration * 0.55) : !ring) continue;
    app.hudTimer = 0;
    for (let i = 0; i < 3; i++) app.frame(1 / 2000, true);
    const mark = app.scene.getObjectByName('vfx.swells'), count = mark?.visible ? mark.geometry.instanceCount : 0;
    // Where it stands and how far out the line is, and how clearly it is to be seen.
    const [x, z, , line, seen] = count ? mark.geometry.getAttribute('aPlace').data.array : [];
    return { attack: foe.attack, count, x, z, line, seen, ring: ring && { x: ring.x, z: ring.z, reach: ring.maxRadius } };
  }
  return null;
};

const foes = [['brute', 'slam', 6], ['brute', 'slam', 5], ['warden', 'leap', 5], ['toad', 'croak', 8], ['giant', 'palm', 20], ['dragon', 'breach', 15]];
const asked = [['sword', 'spring', '1280x720', 'high', 'vi-VN'], ['fist', 'winter', '844x390', 'low', 'en-GB'], ['seal', 'summer', '568x320', 'low', 'vi-VN']];
/** Foes, what they are called in the pictures, and whether a ring follows. */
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
      // The page no longer runs by itself.
      window.requestAnimationFrame = () => 0;
    }, season);
    // The lobby goes by the clock on the wall.
    await page.waitForTimeout(900);
    const told = [];
    for (const [kind, attack, wave] of foes) {
      const rings = kind !== 'brute' || wave > 5;
      // The note comes once in a run, with the first blow of this kind that a player sees wound up.
      for (const moment of !rings ? ['sign'] : kind === 'brute' ? ['sign', 'ring', 'word'] : ['sign', 'ring']) {
        const at = await page.evaluate(reach, [kind, attack, wave, moment, calling, season]);
        if (moment === 'word') {
          assert.equal(!!at, !shut, `${calling}: the note that a ring follows`);
          if (!at) continue;
          await page.waitForTimeout(800);
          await page.screenshot({ path: `${out}/${calling}-word.jpg`, quality: 88 });
          continue;
        }
        assert(at, `${calling}: the ${kind} never comes to its ${attack} (${moment})`);
        await page.waitForTimeout(60);
        await page.screenshot({ path: `${out}/${shut ? 'shut-' : ''}${calling}-${kind}${wave}-${moment}.jpg`, quality: 88 });
        told.push({ kind, wave, moment, rings, ...at });
      }
    }
    await page.close();
    return [calling, told];
  }),
);
await browser.close();
await new Promise((done) => server.httpServer.close(done));
for (const [calling, told] of all) for (const at of told) console.log(calling, JSON.stringify(at, (_, v) => (typeof v === 'number' ? +v.toFixed(2) : v)));
assert.deepEqual(broken, []);
for (const [calling, told] of all)
  for (const { kind, wave, moment, rings, count, x, z, line, seen, ring } of told) {
    const who = `${calling}, ${kind} on floor ${wave}, ${moment}`;
    assert.equal(count, rings && !shut ? 1 : 0, who);
    if (!count) continue;
    assert(seen > 0.9, `${who}: clearly to be seen`);
    if (ring) assert(Math.hypot(ring.x - x, ring.z - z) < 0.5 && line >= ring.reach + 0.4 && line < ring.reach + 0.8, `${who}: the line is where the ring ends`);
  }
console.log('OK');
