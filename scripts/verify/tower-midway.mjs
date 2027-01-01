/** The mark in the middle of a lord's bar (switch `midway`). Four screens, the three callings: it lies on his health and on no word, with a note over the fight
 * as without, and so do the cracks; it lights up in the last stretch before he changes, the note comes once, and while he roars it is said that nothing touches him.
 * Needs a build (`pnpm build`).
 *   node scripts/verify/tower-midway.mjs [--web dist] [--try=-midway]
 * Pictures are left in artifacts/tower-midway. */
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { chromium } from 'playwright';
import { preview } from 'vite';

const { values } = parseArgs({ options: { web: { type: 'string', default: 'dist' }, try: { type: 'string', default: '' } } });
const shut = values.try.includes('-midway'), out = 'artifacts/tower-midway';
mkdirSync(out, { recursive: true });
process.env.BOARD_FILE = ':memory:';
const server = await preview({ configFile: false, logLevel: 'error', build: { outDir: values.web }, preview: { host: '127.0.0.1', port: 0 } });
const browser = await chromium.launch({ channel: 'chromium', args: ['--enable-gpu', '--ignore-gpu-blocklist'] });
const broken = [];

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
  await page.goto(server.resolvedUrls.local[0] + '?automation&try=' + ['hub', 'languages', values.try].filter(Boolean));
  await page.waitForFunction(() => window.__HON_KIEM__?.app.complete);
  await page.evaluate(() => {
    const { app, sim } = window.__HON_KIEM__;
    app.start();
    sim.debug.setInvulnerable(true);
    sim.debug.gotoWave(5);
  });
  await page.waitForFunction(() => window.__HON_KIEM__.sim.state.enemies.some((e) => e.mind && e.anim !== 'spawn') && document.querySelector('.boss'));
  // He is held where he is asked about for half a second, cracked twice, with so much of his balance gone.
  const read = (hp, poise) =>
    page.evaluate(
      async ([hp, poise]) => {
        const { sim } = window.__HON_KIEM__, lord = sim.state.enemies.find((e) => e.mind);
        for (let i = 0; i < 30; i++) {
          Object.assign(lord.mind, { poise });
          Object.assign(lord, { hp: lord.maxHp * hp, steadyLeft: 0, wounds: 2 });
          await new Promise((done) => setTimeout(done, 16));
        }
        const box = (q) => document.querySelector(q)?.getBoundingClientRect(), bar = box('.meter--boss'), mark = box('.boss__stage'), cracks = box('.boss__cracks');
        const text = document.createRange(), words = [];
        for (const q of ['.boss__line', '.boss .notes']) {
          const el = document.querySelector(q);
          if (!el) continue;
          text.selectNodeContents(el);
          words.push(...text.getClientRects());
        }
        const over = (a) => words.some((b) => a.left < b.right && a.right > b.left && a.top < b.bottom - 2 && a.bottom > b.top + 2);
        return {
          state: document.querySelector('.boss__stage')?.dataset.state ?? null,
          note: !!document.querySelector('.boss .notes .note'),
          middle: mark?.width ? (mark.left + mark.width / 2 - bar.left) / bar.width : null,
          // It may stand out above the bar, and ends with it.
          onBar: mark?.width ? Math.abs(mark.bottom - bar.bottom) < 1.5 && mark.top <= bar.top + 0.5 : null,
          cracksOnBar: cracks ? Math.abs(cracks.top - bar.top) < 1.5 && Math.abs(cracks.bottom - bar.bottom) < 1.5 : null,
          onWords: mark?.width ? over(mark) : false,
        };
      },
      [hp, poise],
    );
  const seen = { full: await read(0.9, 10), noted: await read(0.9, 45) };
  await page.screenshot({ path: `${out}/${name}-noted.png` });
  seen.near = await read(0.6, 60);
  const note = /Half its health|Nửa máu/;
  const hinted = await page.waitForFunction((note) => new RegExp(note).test(document.querySelector('.boss')?.innerText ?? ''), note.source, { timeout: shut ? 6000 : 20000 }).then(() => true, () => false);
  await page.screenshot({ path: `${out}/${name}-near.png` });
  // From here on the rules go on by themselves.
  const roar = await page.evaluate(
    () =>
      new Promise((done) => {
        const { sim } = window.__HON_KIEM__, lord = sim.state.enemies.find((e) => e.mind), began = performance.now();
        lord.hp = lord.maxHp * 0.49;
        const says = [];
        let roared = 0, late = null;
        const watch = () => {
          const now = performance.now(), line = document.querySelector('.boss__line')?.innerText ?? '', roaring = lord.attack === 'roar' && lord.anim === 'attack';
          if (roaring && !roared) roared = now;
          const told = /It roars|Đang gầm/.test(line);
          if (told && late === null) late = (now - roared) / 1000;
          if (told !== says.at(-1)) says.push(told);
          if ((roared && !roaring && now - roared > 2100) || now - began > 25000) return done({ roared: !!roared, late, says, mark: document.querySelector('.boss__stage')?.getBoundingClientRect().width ?? null });
          requestAnimationFrame(watch);
        };
        watch();
      }),
  );
  await page.close();
  console.log(`${name}: ${Object.entries(seen).map(([at, s]) => `${at} ${s.state}${s.note ? ' (note)' : ''} at ${s.middle?.toFixed(3)}`).join(', ')}; hint ${hinted}; roar told after ${roar.late?.toFixed(2)} s, ${roar.says}`);
  return { name, touch, seen, hinted, roar };
}

// Two at a time: four pictures at once are too much for a machine that has other work.
const all = [];
for (const pair of [[['1280x720', 'en', 'sword'], ['844x390', 'vi', 'fist']], [['568x320', 'vi', 'seal'], ['390x844', 'en', 'sword']]]) all.push(...(await Promise.all(pair.map((of) => look(...of)))));
await browser.close();
await new Promise((done) => server.httpServer.close(done));
assert.deepEqual(broken, []);
assert(all.some(({ seen }) => Object.values(seen).some((s) => s.note)), 'no note ever stood over the fight, so its place was not tried');
for (const { name, seen, hinted, roar } of all) {
  for (const [at, s] of Object.entries(seen)) {
    assert(Math.abs(s.middle - 0.5) < 0.01, `${name}, ${at}: the mark is at ${s.middle}`);
    assert(s.onBar, `${name}, ${at}: the mark is off the bar`);
    assert(s.cracksOnBar, `${name}, ${at}: the cracks are off the bar`);
    assert(!s.onWords, `${name}, ${at}: the mark lies on words`);
  }
  assert.equal(seen.full.state, 'ahead', name);
  assert.equal(seen.near.state, shut ? 'ahead' : 'near', name);
  assert.equal(hinted, !shut, `${name}: the note`);
  assert(roar.roared, `${name}: he never roared`);
  assert.equal(roar.mark, 0, `${name}: the mark is still there after he has changed`);
  if (shut) assert.deepEqual(roar.says, [false], name);
  else {
    assert(roar.late !== null && roar.late < 0.15, `${name}: told after ${roar.late} s`);
    assert.deepEqual(roar.says.slice(-2), [true, false], `${name}: ${roar.says}`);
  }
}
console.log('OK');
