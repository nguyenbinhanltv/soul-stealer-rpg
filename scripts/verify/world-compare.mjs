/** Put the lake game's menus and the open world's pages next to each other and compare what they are drawn with.
 * Writes picture pairs, and fails when a world page uses a typeface, corner, shadow or gradient the lake game has not. */
import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { setTimeout as wait } from 'node:timers/promises';
import { launch } from './world-browser.mjs';

const sizes = [
  [844, 390],
  [568, 320],
  [390, 844],
  [1440, 900],
];
const folder = 'artifacts/world-play/compare';
mkdirSync(folder, { recursive: true });
/** Every value in use on visible elements, with one example each. */
const collect = (page, root) =>
  page.evaluate((root) => {
    const used = {};
    const note = (kind, value, e) => {
      const key = kind + ' ' + value;
      used[key] ??=
        (e.className?.baseVal ?? e.className ?? '') + ' "' + (e.textContent ?? '').trim().slice(0, 24) + '"';
    };
    for (const top of document.querySelectorAll(root))
      for (const e of [top, ...top.querySelectorAll('*')]) {
        const b = e.getBoundingClientRect(),
          s = getComputedStyle(e);
        if (b.width < 2 || b.height < 2 || s.visibility === 'hidden' || e.closest('svg')) continue;
        const own = [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
        if (own) {
          note('font', s.fontFamily.split(',')[0].replaceAll('"', ''), e);
          note('text', s.color, e);
        }
        if (s.borderRadius !== '0px') note('corner', s.borderRadius, e);
        if (s.boxShadow !== 'none') note('shadow', s.boxShadow, e);
        if (s.backgroundImage.includes('gradient'))
          note('gradient', s.backgroundImage.replace(/\s+/g, ' ').slice(0, 90), e);
        if (s.backgroundColor !== 'rgba(0, 0, 0, 0)') note('fill', s.backgroundColor, e);
      }
    return used;
  }, root);
const merge = (into, from) => {
  for (const [k, v] of Object.entries(from)) into[k] ??= v;
};
const f = await launch({ features: 'all' });
const lake = {},
  world = {};
try {
  const context = await f.browser.newContext({ viewport: { width: 844, height: 390 }, hasTouch: true });
  const page = await context.newPage();
  page.setDefaultTimeout(60000);
  // Both games fill the screen on a phone, and a window that fills the screen cannot be resized.
  await page.addInitScript(() => (Element.prototype.requestFullscreen = async () => {}));
  await page.route('**/api/**', (r) => r.fulfill({ status: 503, body: '{}' }));
  await page.goto(f.origin + '/?automation');
  await page.waitForFunction(() => window.__HON_KIEM__?.app.complete, null, { timeout: 60000 });
  const scenes = {
    title: () => window.__HON_KIEM__.app.toTitle(),
    settings: () => window.__HON_KIEM__.app.openSettings(),
    record: () => {
      window.__HON_KIEM__.app.toTitle();
      window.__HON_KIEM__.app.openRecord();
    },
    fight: () => {
      window.__HON_KIEM__.app.toTitle();
      window.__HON_KIEM__.app.start();
    },
    pause: () => window.__HON_KIEM__.app.pause(),
  };
  for (const [name, go] of Object.entries(scenes)) {
    await page.evaluate(go);
    await wait(name === 'fight' ? 1500 : 700);
    for (const [width, height] of sizes) {
      await page.setViewportSize({ width, height });
      await wait(200);
      merge(lake, await collect(page, 'body'));
      await page.screenshot({ path: folder + '/lake-' + name + '-' + width + '.jpg', quality: 88 });
    }
    await page.setViewportSize({ width: 844, height: 390 });
  }
  await page.goto('about:blank');
  await context.close();

  const quests = ['shrine', 'bridge', 'bamboo', 'gate', 'ferry', 'lake', 'warden'];
  const guest = await f.server.create('Nguyệt Trúc', { x: -3, z: 75 }, quests);
  const db = f.db.connection;
  const h = (await db.query('SELECT hero FROM world_character WHERE id=$1', [guest.id])).rows[0].hero;
  Object.assign(h, {
    xp: 60000,
    ash: 4000,
    linked: true,
    rootKnown: true,
    owned: ['link', 'sun', 'coal', 'form', 'ink'],
  });
  h.journey.book.passed = 3;
  await db.query('UPDATE world_character SET hero=$1 WHERE id=$2', [h, guest.id]);
  const p = await f.play(guest, { touch: true, width: 844, height: 390 });
  await p.page.evaluate(() => document.fullscreenElement && document.exitFullscreen());
  const panel = p.page.locator('.world-panel');
  const button = (name) => p.page.getByRole('button', { name, exact: true }).first();
  for (const [name, path] of [
    ['hud', []],
    ['journal', ['.rank__name']],
    ['realm', ['.rank__name', 'Võ cảnh']],
    ['plan', ['.rank__name', 'Việc kế']],
    ['forge', ['Kiếm phổ']],
    ['map', ['Bản đồ']],
    ['market', ['Đồng hành', 'Chợ bến']],
    ['guild', ['Đồng hành', 'Nhà đèn']],
    ['runs', ['Đồng hành', 'Tìm nhóm']],
    ['versus', ['Đồng hành', 'Tranh đèn']],
  ]) {
    for (const step of path) await (step.startsWith('.') ? p.page.locator(step).first() : button(step)).click();
    await wait(500);
    for (const [width, height] of sizes) {
      await p.page.setViewportSize({ width, height });
      await wait(200);
      merge(world, await collect(p.page, 'body'));
      await p.page.screenshot({ path: folder + '/world-' + name + '-' + width + '.jpg', quality: 88 });
    }
    await p.page.setViewportSize({ width: 844, height: 390 });
    while (await panel.isVisible()) {
      await panel.locator('.settings__foot button').click();
      await panel.waitFor({ state: 'detached', timeout: 700 }).catch(() => {});
    }
  }
} finally {
  await f.stop();
}
const extra = Object.entries(world).filter(([k]) => !(k in lake));
writeFileSync(folder + '/styles.json', JSON.stringify({ lake, world, extra }, null, 1));
for (const [k, v] of extra) console.log('only in the world: ' + k + ' · ' + v);
const foreign = extra.filter(([k]) => /^(font|corner|shadow|gradient) /.test(k));
assert.equal(foreign.length, 0, foreign.length + ' ways of drawing the lake game does not use');
console.log('Compared ' + Object.keys(lake).length + ' values of the lake game with ' + Object.keys(world).length);
