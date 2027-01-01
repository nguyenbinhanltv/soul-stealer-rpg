/** A skill that is not ready says why, and knocks (switch `refusals`). Four screens: the swordsman on all of them, the others once each. E while his blades rest
 * and R without fervor are read and heard; the words go by themselves and lie on no button; a key that is hammered knocks once. Needs a build (`pnpm build`).
 *   node scripts/verify/tower-refusals.mjs [--web dist] [--try=-refusals]
 * Pictures are left in artifacts/tower-refusals. */
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { chromium } from 'playwright';
import { preview } from 'vite';

const { values } = parseArgs({ options: { web: { type: 'string', default: 'dist' }, try: { type: 'string', default: '' } } });
const shut = values.try.includes('-refusals'), out = 'artifacts/tower-refusals';
mkdirSync(out, { recursive: true });
process.env.BOARD_FILE = ':memory:';
const server = await preview({ configFile: false, logLevel: 'error', build: { outDir: values.web }, preview: { host: '127.0.0.1', port: 0 } });
const browser = await chromium.launch({ channel: 'chromium', args: ['--enable-gpu', '--ignore-gpu-blocklist'] });
const broken = [];
const KEYS = { e: 'KeyE', r: 'KeyR' };

async function look(size, language, calling) {
  const [width, height] = size.split('x').map(Number), touch = Math.min(width, height) < 500, name = `${size}-${language}-${calling}`;
  const page = await (await browser.newContext({ viewport: { width, height }, hasTouch: touch, isMobile: touch, locale: 'en-GB' })).newPage();
  page.setDefaultTimeout(90000);
  page.on('pageerror', (e) => broken.push(e.message));
  await page.addInitScript(([language, calling]) => {
    localStorage.setItem('hon-kiem.settings', JSON.stringify({ version: 1, chosen: { language, quality: 'low', sound: 'off', looks: false } }));
    localStorage.setItem('hon-kiem.calling', calling);
  }, [language, calling]);
  await page.route('**/api/**', (route) => route.abort());
  await page.goto(server.resolvedUrls.local[0] + '?automation&try=' + ['hub', 'languages', 'keys', values.try].filter(Boolean));
  await page.waitForFunction(() => window.__HON_KIEM__?.app.complete);
  await page.evaluate(() => {
    const { app, sim } = window.__HON_KIEM__;
    app.start();
    sim.debug.setInvulnerable(true);
    window.knocks = 0;
    const play = app.sound.effect.bind(app.sound);
    app.sound.effect = (cue, ...rest) => (cue.sound === 'rim' && cue.rate === 0.5 && window.knocks++, play(cue, ...rest));
  });
  await page.waitForFunction(() => window.__HON_KIEM__.sim.state.phase === 'playing' && document.querySelector(matchMedia('(pointer: coarse)').matches ? '.touch__buttons' : '.hub-keys'));
  await page.waitForTimeout(1500);
  // He asks for a skill that is held back meanwhile: three presses in a row, as somebody who hammers the key.
  const ask = (slot, calm = false, full = false) =>
    page.evaluate(
      async ([slot, code, calm, full]) => {
        const { sim } = window.__HON_KIEM__, { state } = sim, wait = (ms) => new Promise((done) => setTimeout(done, ms));
        const hold = () => {
          state.soul.fervor = calm ? 1 : 0;
          state.wheel.ready = calm;
          if (full) Object.assign(state.intent, { gauge: state.intent.need ?? 1, ready: true });
          if (slot === 'e' && !calm && state.calling === 'sword') Object.assign(state.volley, { phase: 'cooldown', cooldown: 4, cooldownLeft: 2.4 });
          if (slot === 'e' && !calm && state.fist) Object.assign(state.fist, { ward: null, wardLeft: 5 });
          if (slot === 'e' && !calm && state.seal) state.seal.drawLeft = 5;
          if (slot === 'r' && !calm && state.fist) state.fist.blows = 0;
        };
        const keeps = setInterval(hold, 4);
        hold();
        await wait(1500);
        window.knocks = 0;
        for (let i = 0; i < 3; i++) {
          hold();
          for (const type of ['keydown', 'keyup']) dispatchEvent(new KeyboardEvent(type, { code, key: slot, bubbles: true }));
          await wait(120);
        }
        await wait(160);
        const line = document.querySelector('.fight-refusal'), a = line?.getBoundingClientRect();
        const buttons = [...document.querySelectorAll('.hub-keys button, .touch__buttons button, .tower-call[data-ready="true"]')].filter((b) => b.checkVisibility({ visibilityProperty: true }));
        const seen = {
          says: line?.innerText.replace(/\s+/g, ' ').trim() ?? null,
          knocks: window.knocks,
          inside: a ? a.left >= 0 && a.right <= innerWidth && a.top >= 0 : null,
          on: a ? buttons.filter((b) => { const c = b.getBoundingClientRect(); return a.left < c.right - 1 && a.right > c.left + 1 && a.top < c.bottom - 1 && a.bottom > c.top + 1; }).map((b) => b.innerText || b.className) : [],
        };
        clearInterval(keeps);
        return seen;
      },
      [slot, KEYS[slot], calm, full],
    );
  const rest = await ask('e');
  await page.screenshot({ path: `${out}/${name}-e.png` });
  const gone = await page.waitForFunction(() => !document.querySelector('.fight-refusal'), null, { timeout: 8000 }).then(() => true, () => false);
  const short = await ask('r');
  await page.screenshot({ path: `${out}/${name}-r.png` });
  await page.waitForFunction(() => !document.querySelector('.fight-refusal'), null, { timeout: 8000 }).catch(() => {});
  const able = calling === 'sword' ? await ask('r', true) : null;
  // With his sword intent full the call for the ten thousand swords stands there as well.
  const beside = calling === 'sword' ? await ask('r', false, true) : null;
  const calls = await page.evaluate(() => document.querySelector('.tower-call')?.dataset.ready === 'true');
  if (beside) await page.screenshot({ path: `${out}/${name}-call.png` });
  await page.close();
  console.log(`${name}: E "${rest.says}" ${rest.knocks}; R "${short.says}" ${short.knocks}; gone ${gone}${able ? `; with fervor "${able.says}" ${able.knocks}` : ''}`);
  return { name, calling, rest, short, gone, able, beside, calls };
}

const all = [];
for (const pair of [[['1280x720', 'en', 'sword'], ['844x390', 'vi', 'sword']], [['568x320', 'vi', 'sword'], ['390x844', 'en', 'sword']], [['1280x720', 'vi', 'fist'], ['844x390', 'en', 'seal']]]) all.push(...(await Promise.all(pair.map((of) => look(...of)))));
await browser.close();
await new Promise((done) => server.httpServer.close(done));
assert.deepEqual(broken, []);
for (const { name, calling, rest, short, gone, able, beside, calls } of all) {
  if (shut) {
    assert.deepEqual([rest.knocks, short.knocks], [0, 0], `${name}: it knocks with the switch shut`);
    if (calling === 'sword') assert.deepEqual([rest.says, short.says], [null, null], name);
    continue;
  }
  assert.match(rest.says ?? '', /\d (s|giây)$/, `${name}: E`);
  assert(short.says, `${name}: R`);
  if (calling === 'sword') assert.match(short.says, /Not enough fervor|Chưa đủ Nhiệt/, name);
  assert(gone, `${name}: the words stay`);
  for (const [key, seen] of Object.entries({ E: rest, R: short })) {
    assert.equal(seen.knocks, 1, `${name}, ${key}: knocks`);
    assert(seen.inside, `${name}, ${key}: outside the picture`);
    assert.deepEqual(seen.on, [], `${name}, ${key}: lies on a button`);
  }
  if (beside) {
    assert(calls, `${name}: the call never stood there, so its place was not tried`);
    assert.deepEqual(beside.on, [], `${name}: lies on the call`);
  }
  if (able) assert.deepEqual([able.says, able.knocks], [null, 0], `${name}: told off although he can`);
}
console.log('OK');
