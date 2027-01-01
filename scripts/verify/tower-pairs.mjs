/** Over a lotus of the Tower stands which pair of blessings it is a step towards (switch `pairs`). Three screens, both languages, with every
 * lotus a step towards something, which is as full as it gets: what is said is right by the rules, and has its place. Needs a build (`pnpm build`).
 *   node scripts/verify/tower-pairs.mjs [--web dist] [--try=-pairs]
 * Pictures are left in artifacts/tower-pairs. */
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { chromium } from 'playwright';
import { preview } from 'vite';

const { values } = parseArgs({ options: { web: { type: 'string', default: 'dist' }, try: { type: 'string', default: '' } } });
const shut = values.try.includes('-pairs'), out = 'artifacts/tower-pairs';
mkdirSync(out, { recursive: true });
process.env.BOARD_FILE = ':memory:';
const server = await preview({ configFile: false, logLevel: 'error', build: { outDir: values.web }, preview: { host: '127.0.0.1', port: 0 } });
const browser = await chromium.launch({ channel: 'chromium', args: ['--enable-gpu', '--ignore-gpu-blocklist'] });
const broken = [], crowded = [];
/** Those of each calling, twins side by side. */
const GIFTS = {
  sword: ['gale', 'thunder', 'moons', 'swords', 'mirror', 'ember', 'lotus', 'bones'],
  fist: ['gale', 'thunder', 'aftershock', 'twinforce', 'mirror', 'ember', 'lotus', 'bones'],
  seal: ['gale', 'thunder', 'gather', 'eye', 'mirror', 'ember', 'lotus', 'bones'],
};

async function look(size, language, calling, level = 2) {
  const [width, height] = size.split('x').map(Number), touch = Math.min(width, height) < 500, name = `${size}-${language}-${calling}${level > 1 ? '' : '-first'}`;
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
  const gifts = await page.evaluate(async () => {
    const { app, sim, hud } = window.__HON_KIEM__;
    app.start();
    sim.debug.setInvulnerable(true);
    sim.debug.gotoWave(6);
    for (let i = 0; i < 90 || hud.get().awaits; i++) {
      if (i % 30 === 0) await new Promise((done) => setTimeout(done));
      app.frame(1 / 60, false);
    }
    sim.debug.offer();
    app.frame(1 / 60, false);
    return Object.keys(sim.state.blessings);
  });
  const mine = GIFTS[calling];
  assert(mine.every((id) => gifts.includes(id)), `${name}: unknown blessings`);
  const others = {};
  let met = 0, cut = 0;
  for (let turn = 0; turn < mine.length; turn++) {
    const three = [0, 3, 5].map((i) => mine[(turn + i) % mine.length]);
    const labels = await page.evaluate(async ([three, mine, level]) => {
      const { app, sim, hud } = window.__HON_KIEM__;
      // Once each: whatever is offered is the third step to its pair. Or none yet, and no step to anything.
      for (const id of mine) sim.state.blessings[id] = level - 1;
      sim.state.offer = { ...sim.state.offer, lotuses: sim.state.offer.lotuses.map((lotus, i) => ({ ...lotus, held: 0, blessing: three[i], level })) };
      // It stays open, and nobody stands in one.
      for (let i = 0; i < 24; i++) {
        sim.state.offer.time = 1;
        Object.assign(sim.state.player, { x: 0, z: 0 });
        await new Promise((done) => setTimeout(done, 50));
      }
      if (hud.get().offer.some(({ blessing }, i) => blessing !== three[i])) throw Error('Other lotuses than those');
      const rest = [...document.querySelectorAll('.hud *, .headline *, button')].filter((n) => !n.closest('.offer') && n.offsetParent && [...n.childNodes].some((c) => c.nodeType === 3 && c.data.trim()) && getComputedStyle(n).visibility !== 'hidden').map((n) => { const r = document.createRange(); r.selectNodeContents(n); const { left, right, top, bottom } = r.getBoundingClientRect(); return { left, right, top, bottom, text: n.textContent.trim().slice(0, 24) }; });
      window.__rest = rest;
      return [...document.querySelectorAll('.offer li .offer__label')].map((label) => {
        const pair = label.querySelector('.offer__pair');
        const lines = [...label.querySelectorAll('p, li')].filter((p) => p.offsetParent).flatMap((p) => {
          const range = document.createRange();
          range.selectNodeContents(p);
          // The writing itself, without the room above and below it.
          return [...range.getClientRects()].filter(({ width }) => width > 1).map(({ left, right, top, bottom }) => ({ left, right, top: top + (bottom - top) * 0.2, bottom: bottom - (bottom - top) * 0.2 }));
        });
        return { lines, says: pair?.getAttribute('aria-label') ?? null, steps: pair && [...pair.querySelectorAll('[data-step]')].map((dot) => dot.dataset.step).join() };
      });
    }, [three, mine, level]);
    assert.equal(labels.length, 3, `${name}: three lotuses`);
    for (const { says, steps } of labels) {
      if (shut || level === 1) assert.equal(says, null, `${name}: no pair`);
      else assert.deepEqual([/3 (?:of|trong) 4/.test(says), steps], [true, 'made,made,this,left'], `${name}: ${says}`);
    }
    const meet = (a, b) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1;
    const over = labels.some((one, i) => labels.slice(i + 1).some((other) => one.lines.some((a) => other.lines.some((b) => meet(a, b)))));
    const out_ = labels.some(({ lines }) => lines.some((l) => l.left < 0 || l.top < 0 || l.right > width || l.bottom > height));
    const rest = await page.evaluate(() => window.__rest);
    for (const r of rest) if (labels.some(({ lines }) => lines.some((l) => meet(l, r)))) others[r.text] = (others[r.text] ?? 0) + 1;
    if (over || out_ || turn === 0) await page.screenshot({ path: `${out}/${name}-${turn}.png` });
    met += over;
    cut += out_;
  }
  await page.close();
  console.log(`${name}: of ${mine.length} offers the words of two labels meet in ${met}, and are cut off in ${cut}; on other words: ${Object.entries(others).map(([text, n]) => `"${text}" ${n}`).join(', ') || 'none'}`);
  if (met + cut) crowded.push(name);
}

await Promise.all([look('1280x720', 'en', 'sword'), look('844x390', 'vi', 'sword'), look('844x390', 'en', 'fist'), look('568x320', 'vi', 'seal'), look('568x320', 'en', 'sword'), look('390x844', 'vi', 'sword')]);
await Promise.all([look('1280x720', 'vi', 'seal', 1), look('844x390', 'en', 'sword', 1), look('844x390', 'vi', 'fist', 1), look('568x320', 'vi', 'sword', 1), look('667x375', 'en', 'seal', 1), look('667x375', 'vi', 'sword'), look('568x320', 'en', 'seal', 1), look('390x844', 'en', 'fist', 1)]);
await browser.close();
await new Promise((done) => server.httpServer.close(done));
assert.deepEqual(broken, []);
if (!shut) assert.deepEqual(crowded, [], 'The words have no place');
console.log('OK');
