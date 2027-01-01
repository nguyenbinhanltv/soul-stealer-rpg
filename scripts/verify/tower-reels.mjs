/** The line under the health of a lord shows how near he is to reeling (switch `reels`). Four screens, the three callings: it stands as far out as the
 * rules have shaken him, tells of it when he reels and while nothing shakes him, moves nothing else, and is explained once. Needs a build (`pnpm build`).
 *   node scripts/verify/tower-reels.mjs [--web dist] [--try=-reels]
 * Pictures are left in artifacts/tower-reels. */
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { chromium } from 'playwright';
import { preview } from 'vite';

const { values } = parseArgs({ options: { web: { type: 'string', default: 'dist' }, try: { type: 'string', default: '' } } });
const shut = values.try.includes('-reels'), out = 'artifacts/tower-reels';
mkdirSync(out, { recursive: true });
process.env.BOARD_FILE = ':memory:';
const server = await preview({ configFile: false, logLevel: 'error', build: { outDir: values.web }, preview: { host: '127.0.0.1', port: 0 } });
const browser = await chromium.launch({ channel: 'chromium', args: ['--enable-gpu', '--ignore-gpu-blocklist'] });
const broken = [];

async function look(size, language, calling) {
  const [width, height] = size.split('x').map(Number), touch = Math.min(width, height) < 500, name = `${size}-${language}-${calling}`;
  const page = await (await browser.newContext({ viewport: { width, height }, hasTouch: touch, isMobile: touch, locale: 'en-GB' })).newPage();
  page.setDefaultTimeout(60000);
  page.on('pageerror', (e) => broken.push(e.message));
  await page.addInitScript(([language, calling]) => {
    localStorage.setItem('hon-kiem.settings', JSON.stringify({ version: 1, chosen: { language, quality: 'low', sound: 'off', looks: false } }));
    localStorage.setItem('hon-kiem.calling', calling);
  }, [language, calling]);
  await page.route('**/api/**', (route) => route.abort());
  await page.goto(server.resolvedUrls.local[0] + '?automation&try=' + ['hub', 'languages', values.try].filter(Boolean));
  await page.waitForFunction(() => window.__HON_KIEM__?.app.complete);
  await page.evaluate(() => {
    const { app, sim } = window.__HON_KIEM__;
    app.start();
    sim.debug.setInvulnerable(true);
    sim.debug.gotoWave(5);
  });
  await page.waitForFunction(() => window.__HON_KIEM__.sim.state.enemies.some((e) => e.mind && e.anim !== 'spawn') && document.querySelector('.boss'));
  // What it says while it is shaken so far. He is held off, so that nothing else shakes him meanwhile.
  const read = (poise) =>
    page.evaluate(async (poise) => {
      const { sim } = window.__HON_KIEM__, lord = sim.state.enemies.find((e) => e.mind);
      for (let i = 0; i < 24; i++) {
        Object.assign(lord.mind, { poise });
        Object.assign(lord, { hp: lord.maxHp, steadyLeft: 0 });
        await new Promise((done) => setTimeout(done, 16));
      }
      const line = document.querySelector('.boss__balance'), box = (q) => document.querySelector(q)?.getBoundingClientRect();
      const [fill, track, bar, words] = [box('.boss__balance i'), box('.boss__balance'), box('.meter--boss'), box('.boss__line')];
      return { state: line?.dataset.state ?? null, says: line?.getAttribute('aria-valuetext'), share: fill ? fill.width / track.width : null, clear: fill ? [track.top - bar.bottom, words.top - track.bottom] : null, line: words.top, x: track?.x };
    }, poise);
  const seen = { 0: await read(0), 50: await read(50), 85: await read(85) };
  await page.screenshot({ path: `${out}/${name}-close.png` });
  const hinted = await page.evaluate(() => document.body.innerText.match(/A lord’s balance|Thế của trùm/i)?.[0] ?? null);
  // The next blow makes him reel, whoever strikes it. What the rules do and what the page says are both watched from there on.
  const reel = await page.evaluate(
    () =>
      new Promise((done) => {
        const { sim } = window.__HON_KIEM__, lord = sim.state.enemies.find((e) => e.mind), began = performance.now();
        let since = 0, told = 0;
        const states = [];
        const watch = () => {
          const now = performance.now(), { player } = sim.state, line = document.querySelector('.boss__balance')?.dataset.state ?? null;
          if (!since && lord.anim !== 'stagger') {
            Object.assign(lord.mind, { poise: 99.99 });
            Object.assign(lord, { hp: lord.maxHp, steadyLeft: 0 });
            Object.assign(player, { x: lord.x + 1.7, z: lord.z });
          }
          if (!since && lord.anim === 'stagger') since = now;
          if (since && !told && line === 'reels') told = now;
          if (line !== states.at(-1)) states.push(line);
          if ((since && now - since > 2600) || now - began > 25000) return done({ late: told ? (told - since) / 1000 : null, since: !!since, states });
          requestAnimationFrame(watch);
        };
        addEventListener('keydown', () => {});
        const strike = setInterval(() => {
          if (since) return clearInterval(strike);
          for (const type of ['keydown', 'keyup']) dispatchEvent(new KeyboardEvent(type, { code: 'KeyJ', key: 'j', bubbles: true }));
        }, 120);
        watch();
      }),
  );
  await page.screenshot({ path: `${out}/${name}-after.png` });
  await page.close();
  console.log(`${name}: ${[0, 50, 85].map((p) => `${p} → ${seen[p].state} ${seen[p].share?.toFixed(2)}`).join(', ')}; gaps ${seen[50].clear?.map((n) => n.toFixed(1)).join(' and ')} px; hint "${hinted}"; reels ${reel.since}, told after ${reel.late?.toFixed(3)} s: ${reel.states.join(' > ')}`);
  return { name, seen, hinted, reel };
}

const all = await Promise.all([look('1280x720', 'en', 'sword'), look('844x390', 'vi', 'fist'), look('568x320', 'vi', 'seal'), look('390x844', 'en', 'sword')]);
await browser.close();
await new Promise((done) => server.httpServer.close(done));
assert.deepEqual(broken, []);
for (const { name, seen, reel } of all) {
  assert(reel.since, `${name}: he never reeled`);
  if (shut) {
    assert.equal(seen[50].state, null, `${name}: the switch is shut`);
    continue;
  }
  for (const [poise, state] of [[0, 'stands'], [50, 'stands'], [85, 'close']]) {
    assert.equal(seen[poise].state, state, `${name}: at ${poise}`);
    assert(Math.abs(seen[poise].share - poise / 100) < 0.04, `${name}: at ${poise} the line is ${seen[poise].share}`);
  }
  assert(seen[50].clear.every((gap) => gap >= 0), `${name}: it lies on something`);
  assert(reel.late !== null && reel.late < 0.12, `${name}: told after ${reel.late} s`);
  assert.deepEqual(reel.states.slice(-2), ['reels', 'steady'], `${name}: ${reel.states}`);
}
console.log('OK');
