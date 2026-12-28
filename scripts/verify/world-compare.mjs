/** Two comparisons, which HK_PARTS picks from: `styles` and `released`.
 * `styles` puts the lake game's menus and the open world's pages next to each other, and fails when a world page uses
 * a typeface, corner, shadow or gradient the lake game has not.
 * `released` opens the same pages in this build and in the one that players run now, both without any of the new
 * features, and fails when anything but what is agreed below has changed. Writes picture pairs. */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, symlinkSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { setTimeout as wait } from 'node:timers/promises';
import { launch } from './world-browser.mjs';
import { places } from '../../src/world/shore.ts';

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
async function styles() {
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
}

/** The build that players run now, or the one that HK_RELEASED names. */
function released() {
  const git = (...args) => execFileSync('git', args, { encoding: 'utf8', maxBuffer: 1 << 30 }).trim();
  const named = /^Deploy ([0-9a-f]{40})$/.exec(git('log', '-1', '--format=%s', 'origin/deploy'))?.[1];
  const commit = git('rev-parse', '--verify', (process.env.HK_RELEASED ?? named ?? 'origin/main') + '^{commit}');
  const dir = resolve('artifacts/released', commit),
    serverBundle = dir + '/artifacts/world/main.mjs',
    webDir = dir + '/artifacts/world-web';
  if (!existsSync(webDir + '/index.html') || !existsSync(serverBundle)) {
    mkdirSync(dir, { recursive: true });
    const files = ['archive', commit, '--', '.', ':!docs', ':!unreal', ':!tests'];
    execFileSync('tar', ['-x', '-C', dir], { input: execFileSync('git', files, { maxBuffer: 1 << 30 }) });
    if (!existsSync(dir + '/node_modules')) symlinkSync(resolve('node_modules'), dir + '/node_modules');
    const run = (script, ...args) =>
      execFileSync(process.execPath, [script, ...args], {
        cwd: dir,
        stdio: ['ignore', 'ignore', 'inherit'],
        env: { ...process.env, VITE_WORLD: '1' },
      });
    run('scripts/world-build.mjs');
    run('node_modules/vite/bin/vite.js', 'build', '--outDir', webDir);
  }
  return { commit, serverBundle, webDir };
}
/** Every text, field, picture and line on the page with its place and its looks. The moving picture is left out. */
const inventory = (page) =>
  page.evaluate(() => {
    const seen = [];
    for (const e of document.body.querySelectorAll('*')) {
      if (e.closest('canvas, script, style') || (e.closest('svg') && e.tagName !== 'svg')) continue;
      const b = e.getBoundingClientRect(),
        s = getComputedStyle(e);
      if (b.width < 1 || b.height < 1 || s.visibility === 'hidden') continue;
      if (b.bottom < 0 || b.right < 0 || b.top > innerHeight || b.left > innerWidth) continue;
      const text = [...e.childNodes]
        .filter((n) => n.nodeType === 3)
        .map((n) => n.textContent)
        .join('')
        .replace(/\s+/g, ' ')
        .trim();
      const line = ['Top', 'Right', 'Bottom', 'Left'].map((k) => s['border' + k + 'Width'] + s['border' + k + 'Color']);
      const filled = s.backgroundColor !== 'rgba(0, 0, 0, 0)' || line.some((l) => parseFloat(l) > 0);
      if (!text && !filled && !e.matches('svg, input, img')) continue;
      seen.push({
        text: text || '<' + e.tagName.toLowerCase() + ' ' + (e.className?.baseVal ?? e.className) + '>',
        at: [b.left, b.top, b.width, b.height].map(Math.round),
        looks: [s.color, s.backgroundColor, s.fontFamily.split(',')[0], s.fontSize, s.fontWeight, s.opacity].join(' '),
      });
    }
    return seen;
  });
/** Opens every page a player reaches without the new features, and keeps what is on it at each size. */
async function visit(label, options) {
  const pages = new Map();
  const f = await launch(options);
  try {
    const sql = (q, args) => f.db.connection.query(q, args);
    const plain = (page) =>
      page.addStyleTag({
        content: `canvas { visibility: hidden !important } *, ::before, ::after { animation: none !important;
          transition: none !important; caret-color: transparent !important }`,
      });
    const look = async (p, name) => {
      for (const [width, height] of [[568, 320], [320, 568], ...sizes]) {
        await p.page.setViewportSize({ width, height });
        await p.page.evaluate(() => {
          document.activeElement?.blur();
          for (const list of document.querySelectorAll('.settings__list')) list.scrollTop = 0;
          return new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
        });
        pages.set(name + '-' + width, await inventory(p.page));
        if ([568, 844].includes(width))
          await p.page.screenshot({ path: folder + '/' + label + '-' + name + '-' + width + '.jpg', quality: 88 });
      }
      await p.page.setViewportSize({ width: 844, height: 390 });
    };
    const door = await f.play(null, { width: 844, height: 390 });
    await plain(door.page);
    await door.page.locator('.loading').waitFor({ state: 'detached' });
    await look(door, 'entry');
    await door.page.locator('.world-restore').click();
    await look(door, 'restore');
    await door.context.close();
    // One who has just begun, and one who has seen the whole lake.
    for (const [who, name, place, quests, hero] of [
      ['new', 'Lam Khê', { x: -3, z: 75 }, [], {}],
      [
        'old',
        'Nguyệt Trúc',
        places.forge,
        ['shrine', 'bridge', 'bamboo', 'gate', 'ferry', 'lake', 'warden'],
        { xp: 60000, ash: 4000, seals: 5, rootKnown: true, owned: ['link', 'sun', 'coal', 'form', 'ink'] },
      ],
    ]) {
      const guest = await f.server.create(name, place, quests);
      await sql('UPDATE world_character SET hero=hero || $1::jsonb WHERE id=$2', [hero, guest.id]);
      const p = await f.play(guest, { width: 844, height: 390 });
      await plain(p.page);
      const panel = p.page.locator('.world-panel');
      const press = (name, within = p.page) => within.getByRole('button', { name, exact: true }).first().click();
      const shut = async () => {
        while (await panel.isVisible()) {
          await panel.locator('.settings__foot button').click();
          await panel.waitFor({ state: 'detached', timeout: 700 }).catch(() => {});
        }
      };
      /** This page, each of its tabs, and each page it leads to. */
      const open = async (label, enter) => {
        await enter();
        await panel.waitFor();
        await look(p, label);
        const tabs = panel.locator('.choice').first();
        const words = (await tabs.count()) ? await tabs.getByRole('button').allInnerTexts() : [];
        for (const word of words.slice(1)) {
          await press(word, tabs);
          await look(p, label + '-' + word.replaceAll(' ', '-'));
        }
        await shut();
        await enter();
        await panel.waitFor();
        const title = await panel.locator('.menu__title').innerText();
        for (const word of ['Việc kế', 'Võ cảnh', 'Theo đuổi', 'Hồi tưởng', 'Tự săn', 'Cài đặt', 'Riêng tư']) {
          if (!(await panel.isVisible())) await enter();
          const next = panel.getByRole('button', { name: word, exact: true });
          if (!(await next.count()) || words.includes(word)) continue;
          await next.first().click();
          if ((await panel.locator('.menu__title').innerText()) !== title)
            await look(p, label + '-' + word.replaceAll(' ', '-'));
          await shut();
        }
        await shut();
      };
      await look(p, who + '-hud');
      await open(who + '-journal', () => p.page.locator('.rank__name').click());
      await open(who + '-forge', () => press('Kiếm phổ'));
      await open(who + '-party', () => press('Đồng hành'));
      await open(who + '-help', () => press('Trình đơn'));
      // The last, because choosing a place there sets where he is going, and his group hears of it a moment later.
      await open(who + '-map', () => press('Bản đồ'));
      await p.context.close();
    }
  } finally {
    await f.stop();
  }
  return pages;
}
/** Signs that no typeface of the game holds looked different on every device, and are drawn now. That is all that was
 * meant to change for the players of today. */
const settled = (seen) =>
  seen
    .filter((e) => e.text !== '<svg world-mark>')
    .map((e) => ({ ...e, text: e.text.replace(/[◆◇✓→↑●]/g, '').replace(/\s+/g, ' ').trim() }))
    .filter((e) => e.text);
async function screens() {
  const { commit, ...build } = released();
  const before = await visit('released', build),
    after = await visit('current', {});
  const found = [];
  for (const name of new Set([...before.keys(), ...after.keys()])) {
    const [was, is] = [before.get(name), after.get(name)];
    if (!was || !is) {
      found.push({ page: name, was: was ? 'there' : 'missing', is: is ? 'there' : 'missing' });
      continue;
    }
    const rest = settled(is);
    const gone = settled(was).filter((a) => {
      // A drawn sign is a little wider or narrower than the one it took the place of, and nothing may move for it.
      const near = (b) => a.at.every((n, k) => Math.abs(n - b.at[k]) <= (k === 2 ? 3 : 1));
      const i = rest.findIndex((b) => a.text === b.text && a.looks === b.looks && near(b));
      if (i >= 0) rest.splice(i, 1);
      return i < 0;
    });
    if (gone.length + rest.length) found.push({ page: name, was: gone, is: rest });
  }
  writeFileSync(folder + '/released.json', JSON.stringify({ commit, pages: [...after.keys()], found }, null, 1));
  assert(after.size >= 100, 'Only ' + after.size + ' screens were opened');
  for (const { page, was, is } of found.slice(0, 20)) console.log(page, JSON.stringify({ was, is }).slice(0, 600));
  assert.equal(found.length, 0, found.length + ' screens differ from the released version, see released.json');
  console.log('Without the new features ' + after.size + ' screens are those of ' + commit.slice(0, 7));
}
const parts = { styles, released: screens };
for (const name of process.env.HK_PARTS?.split(',') ?? Object.keys(parts)) await parts[name]();
