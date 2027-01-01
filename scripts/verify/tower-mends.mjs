/** Health that comes back is seen on him and on his bar, and heard (switch `mends`). The page is told of a small share of it and of a large one, as
 * each calling, and a real blessing that mends is taken as well. Needs a build (`pnpm build`).
 *   node scripts/verify/tower-mends.mjs [--web dist] [--try=-mends]
 * Pictures are left in artifacts/tower-mends. */
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { chromium } from 'playwright';
import { preview } from 'vite';

const { values } = parseArgs({ options: { web: { type: 'string', default: 'dist' }, try: { type: 'string', default: '' } } });
const shut = values.try.includes('-mends'), out = 'artifacts/tower-mends', broken = [];
mkdirSync(out, { recursive: true });
process.env.BOARD_FILE = ':memory:';
const server = await preview({ configFile: false, logLevel: 'error', build: { outDir: values.web }, preview: { host: '127.0.0.1', port: 0 } });
const browser = await chromium.launch({ channel: 'chromium', args: ['--enable-gpu', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });

/** In the page: runs on for so many seconds and draws every sixth picture, with the interface as it is at the last one. */
const go = async (seconds) => {
  const { app } = window.__HON_KIEM__;
  for (let i = Math.round(seconds * 60); i > 0; i--) {
    // The interface goes by the clock on the wall, and this is faster.
    if (i === 1) app.hudTimer = 0;
    app.frame(1 / 60, i % 6 === 1);
  }
  await new Promise((done) => setTimeout(done, 40));
};

const asked = [['sword', 'spring', '1280x720', 'high', 'vi-VN'], ['fist', 'winter', '844x390', 'low', 'en-GB'], ['seal', 'summer', '568x320', 'low', 'vi-VN']];
const all = await Promise.all(
  asked.map(async ([calling, season, size, quality, locale]) => {
    const [width, height] = size.split('x').map(Number), touch = height < 500;
    const page = await (await browser.newContext({ viewport: { width, height }, hasTouch: touch, isMobile: touch, locale })).newPage();
    page.setDefaultTimeout(90000);
    page.on('pageerror', (e) => broken.push(e.message));
    await page.addInitScript(([quality, calling]) => {
      localStorage.setItem('hon-kiem.settings', JSON.stringify({ version: 1, chosen: { quality, sound: 'full', looks: false } }));
      localStorage.setItem('hon-kiem.calling', calling);
      // Whatever lights up on a bar is told here.
      window.__LIT__ = [];
      const animate = Element.prototype.animate;
      Element.prototype.animate = function (...args) {
        if (this.classList.contains('meter__gain')) window.__LIT__.push(args[0][0].transform);
        return animate.apply(this, args);
      };
    }, [quality, calling]);
    await page.route('**/api/**', (route) => route.abort());
    await page.goto(server.resolvedUrls.local[0] + '?automation&try=' + ['hub', 'languages', values.try].filter(Boolean));
    await page.waitForFunction(() => window.__HON_KIEM__?.app.complete);
    const shot = (name) => page.screenshot({ path: `${out}/${shut ? 'shut-' : ''}${calling}-${name}.jpg`, quality: 88 });
    await page.evaluate(([calling, season]) => {
      const { app, sim } = window.__HON_KIEM__;
      app.start();
      sim.startRun({ seed: 321, biome: season, calling });
      // The page no longer runs by itself.
      window.requestAnimationFrame = () => 0;
      sim.debug.setInvulnerable(true);
    }, [calling, season]);
    await page.evaluate(go, 3);
    const mend = async (left, share, name) => {
      const before = await page.evaluate((left) => {
        const { player } = window.__HON_KIEM__.sim.state;
        player.hp = player.maxHp * left;
        return window.__LIT__.length;
      }, left);
      await page.evaluate(go, 0.5);
      const got = await page.evaluate((share) => {
        const { sim } = window.__HON_KIEM__, { player } = sim.state, hp = player.hp;
        if (!share) sim.debug.bless('bones');
        else {
          player.hp += share * player.maxHp;
          const { drainEvents } = sim;
          sim.drainEvents = (...args) => {
            sim.drainEvents = drainEvents;
            return [...drainEvents.apply(sim, args), { type: 'playerHeal', amount: share * player.maxHp }];
          };
        }
        return { amount: player.hp - hp, share: (player.hp - hp) / player.maxHp };
      }, share);
      for (const [i, seconds] of [0.2, 0.25, 0.4].entries()) {
        await page.evaluate(go, seconds);
        await shot(`${name}-${i}`);
      }
      return { ...got, lit: await page.evaluate((from) => window.__LIT__.slice(from), before) };
    };
    const told = { little: await mend(0.6, 0.06, 'little'), much: await mend(0.3, 0.3, 'much'), blessed: await mend(0.5, 0, 'blessed') };
    // From the menu he begins anew with little health left. That fills his bar too, and nobody has mended him.
    told.anew = await page.evaluate(async (go) => {
      const { app, sim } = window.__HON_KIEM__, run = (0, eval)(`(${go})`), { player } = sim.state;
      player.hp = player.maxHp * 0.3;
      await run(0.5);
      const from = window.__LIT__.length;
      app.pause();
      app.again();
      await run(1);
      return { share: sim.state.player.hp / sim.state.player.maxHp, lit: window.__LIT__.slice(from) };
    }, String(go));
    await page.close();
    return [calling, told];
  }),
);
await browser.close();
await new Promise((done) => server.httpServer.close(done));
for (const [calling, told] of all) console.log(calling, JSON.stringify(told, (_, v) => (typeof v === 'number' ? +v.toFixed(2) : v)));
assert.deepEqual(broken, []);
for (const [calling, told] of all)
  for (const [name, { amount, share, lit }] of Object.entries(told)) {
    if (name === 'anew') {
      assert(share > 0.9 && !lit.length, `${calling}: a new run lights up nothing`);
      continue;
    }
    assert(amount >= 5, `${calling}, ${name}: too little to be told of`);
    assert.equal(lit.length, shut ? 0 : 1, `${calling}, ${name}: the bar lights up once`);
  }
console.log('OK');
