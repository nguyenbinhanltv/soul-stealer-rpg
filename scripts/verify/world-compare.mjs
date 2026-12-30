/** Three comparisons, which HK_PARTS picks from: `styles`, `released` and `fight`.
 * `styles` puts the lake game's menus and the open world's pages next to each other, and fails when a world page uses
 * a typeface, corner, shadow or gradient the lake game has not, or no longer uses one of its three `strips`.
 * `released` opens the same pages in this build and in the one that players run now, both without any of the new
 * features, and fails when anything but what is agreed below has changed. `fight` does the same for what is on the
 * screen in a fight, before a boss and after death. Writes picture pairs, and artifacts/world-compare/result.json.
 * With HK_FEATURES=realm,classes both builds get the switches of the live site, more heroes and pages are visited, and
 * what is `meant` to be new is listed instead of failing. That goes to result-live.json next to the other. */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, symlinkSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { setTimeout as wait } from 'node:timers/promises';
import { approved, launch, watched } from './world-browser.mjs';
import { running, until } from './world-fixture.mjs';
import { pack } from '../../src/world/protocol.ts';
import { marks, offset, places } from '../../src/world/shore.ts';

/** The smallest phone is left to the comparison of the two builds. */
const sizes = approved.filter(([width]) => width !== 320);
/** The switches that both builds are given, when it is not the comparison without any. */
const switches = process.env.HK_FEATURES?.split(',').filter(Boolean) ?? [];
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
          note('gradient', s.backgroundImage.replace(/\s+/g, ' '), e);
        if (s.backgroundColor !== 'rgba(0, 0, 0, 0)') note('fill', s.backgroundColor, e);
      }
    return used;
  }, root);
const merge = (into, from) => {
  for (const [k, v] of Object.entries(from)) into[k] ??= v;
};
/** What the hub of the open world writes on while he plays, where the tower has nothing of the kind: ink that fades out,
 * so that no box stands in the picture (docs/mmorpg/hub-implementation.md). Everything else the two have to share. */
const strips = {
  'the name of the place': 'linear-gradient(90deg, rgba(0, 0, 0, 0), rgba(8, 9, 11, 0.88) 12%, rgba(8, 9, 11, 0.88) 88%, rgba(0, 0, 0, 0))',
  'the goal under the map': 'linear-gradient(90deg, rgba(0, 0, 0, 0), rgba(8, 9, 11, 0.86) 12%)',
  'what can be done here': 'linear-gradient(90deg, rgba(0, 0, 0, 0), rgba(8, 9, 11, 0.88) 13%, rgba(8, 9, 11, 0.88) 87%, rgba(0, 0, 0, 0))',
};
/** The edge of a thin line, out of the parts they share. The corners of the tower have two such lines, the screen in
 * their place, which comes with the switch `hub`, has rings around its skills. */
const hairline = 'shadow rgba(8, 9, 11, 0.7) 0px 0px 3px 0px';
async function styles() {
  const f = await launch({ features: 'all' });
  const lake = {},
    world = {};
  try {
    const context = await f.browser.newContext({ viewport: { width: 844, height: 390 }, hasTouch: true, locale: 'vi-VN' });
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
    // The frame of the pages is one for all modes. The tower has it with the switch `hub`.
    await page.goto(f.origin + '/?automation&try=hub');
    await page.waitForFunction(() => window.__HON_KIEM__?.app.complete, null, { timeout: 60000 });
    await page.evaluate(() => {
      const { app } = window.__HON_KIEM__;
      app.start();
      app.pause();
      app.openSettings();
    });
    // Under the pointer the way back has a line of its own.
    await page.locator('.hub-return').hover();
    for (const [width, height] of sizes) {
      await page.setViewportSize({ width, height });
      await wait(500);
      merge(lake, await collect(page, '.hub-page'));
      await page.screenshot({ path: folder + '/lake-hub-' + width + '.jpg', quality: 88 });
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
  const foreign = extra.map(([k]) => k).filter((k) => /^(font|corner|shadow|gradient) /.test(k));
  const own = [...Object.values(strips).map((value) => 'gradient ' + value), ...(hairline in lake ? [] : [hairline])];
  assert.deepEqual(foreign.sort(), own.sort(), 'The open world is drawn in ways the lake game does not use');
  console.log('Compared ' + Object.keys(lake).length + ' values of the lake game with ' + Object.keys(world).length);
}

/** The build that players run now, or the one that HK_RELEASED names. */
function released() {
  const git = (...args) => execFileSync('git', args, { encoding: 'utf8', maxBuffer: 1 << 30 }).trim();
  const commit = git('rev-parse', '--verify', (process.env.HK_RELEASED ?? running(git)) + '^{commit}');
  const dir = resolve('artifacts/released', commit),
    serverBundle = dir + '/artifacts/world/main.mjs',
    webDir = dir + '/artifacts/world-web';
  if (!existsSync(webDir + '/index.html') || !existsSync(serverBundle)) {
    mkdirSync(dir, { recursive: true });
    // A later pnpm test must collect only this checkout's tests, not another copy under artifacts/.
    const files = ['archive', commit, '--', '.', ':!docs', ':!unreal', ':!tests', ':!*.test.*'];
    // In the folder itself, because the tar of Git on Windows takes the letter of a drive for another machine.
    execFileSync('tar', ['-x'], { cwd: dir, input: execFileSync('git', files, { maxBuffer: 1 << 30 }) });
    if (!existsSync(dir + '/node_modules')) symlinkSync(resolve('node_modules'), dir + '/node_modules', 'junction');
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
/** What is different for the players of today, was looked at, and is meant. Nothing else may be. */
const agreed = {
  signs: 'Signs that no typeface of the game holds (◆ ◇ ✓ → ↑ ●) are drawn now, and up to 3 px wider or narrower',
  turn: 'The hint to turn the phone (.rotate-tip), not compared, no longer stands in front of a boss',
  still: 'With less motion, not compared, the line under a switch (.tool[aria-pressed]::after) no longer grows',
};
/** What players see for the first time when only the switches of the live site are on. Looked at, and meant. With
 * `beside` it holds only for a page that has such a line now. */
const meant = [
  {
    what: 'What is still missing has a line of its own, in red, and says "Cần" everywhere',
    text: /^(Cần )?[\d.]+ (tu vi|mục tiêu|dấu)$|· Cần [\d.]+ tu vi$|^(Mục tiêu .* m|M)ở ở [\d.]+ tu vi/,
  },
  {
    what: 'The marks to be worn name the page where they are taken off, and what they need takes more room',
    page: /-merits-Nét-dấu/,
    text: /^Đổi màu và nét vòng dưới chân\. |^Qua bài tại hình nhân$/,
  },
  {
    what: 'A trial that was passed can be gone through again at the dummy',
    page: /-Võ-cảnh/,
    text: /^Ôn lại |^Ôn được khi |^Ôn thế \d|^Ghim hình nhân$|^· Thế cuối ở /,
  },
  {
    what: 'Whoever passed a trial only at the dummy is sent to the road for it, which leaves less time for the rest',
    page: /-Việc-kế|-map|-hud/,
    beside: /^Thực chiến · /,
    text: /./,
  },
  { what: 'The help on the map speaks of the blows of his own calling', page: /-map/, text: /^Ở Trúc Lâm, / },
];
/** What the opening of a switch of the page has changed for everybody. Looked at, and meant. */
const opened = [
  { what: 'The way out leads to the lobby', page: /^(entry|restore|fallen|rise|\w+-help)-\d+$/, text: /^(Về Tháp Vô Hạn|Về sảnh)$/ },
  { what: 'With its shorter name it stands beside the other button', page: /^(entry|restore)-390$/, text: /./ },
  { what: 'The settings begin with the language', page: /-help-Cài-đặt-/, text: /./ },
  { what: 'The entry is dressed as the lobby beside it', page: /^(entry|restore)-/, text: /./ },
  { what: 'The menu does not name again what stands in the row of the groups', page: /^\w+-help-\d+$/, text: /./ },
  { what: 'The profile and the boards are one step from the character and from the records', page: /-(journal-\d|merits)/, beside: /^Hồ sơ$/, text: /./ },
];
/** Every text, field, picture and line on the page with its place and its looks, and what CSS draws before and after
 * it. The moving picture is left out, and what `agreed` says. With `whole` only the open page, down to its end. */
const inventory = (page, whole = false) =>
  page.evaluate((whole) => {
    const seen = [];
    const root = (whole && document.querySelector('.world-panel')) || document.body;
    // The two builds stand at different addresses and give their files different names.
    const drawn = (value) => value.replace(/url\("?[^")]*?([\w.]+)(-[\w-]{8})?(\.\w+)"?\)/g, 'url($1$3)');
    const lines = (s) =>
      ['Top', 'Right', 'Bottom', 'Left'].map((k) => {
        const [width, colour, kind] = ['Width', 'Color', 'Style'].map((part) => s['border' + k + part]);
        return parseFloat(width) > 0 ? [width, kind, colour].join(' ') : '';
      });
    /** Everything that is drawn without a word being there. Only what is not the usual is told. */
    const drawing = (s) =>
      Object.entries({
        ...{ fill: s.backgroundColor, picture: drawn(s.backgroundImage), frame: drawn(s.borderImageSource) },
        ...{ lines: lines(s).join(), mask: drawn(s.maskImage), filter: s.filter, behind: s.backdropFilter },
        ...{ shadow: s.boxShadow, clip: s.clipPath, outline: s.outlineStyle === 'none' ? 'none' : s.outline },
      })
        .filter(([, v]) => v && !['none', ',,,', 'rgba(0, 0, 0, 0)'].includes(v))
        .map((pair) => pair.join(' '));
    // Where something is moved to is seen by its place.
    const turned = (s) => (/^(none|matrix\(1, 0, 0, 1,.*)$/.test(s.transform) ? [] : [s.transform]);
    const beside = (e, side) => {
      const s = getComputedStyle(e, side);
      if (['none', 'normal'].includes(s.content) || s.display === 'none' || !+s.opacity) return [];
      const shape = drawing(s);
      if (!shape.length && s.content === '""') return [];
      return [side, s.content, s.width, s.height, s.inset, s.color, s.opacity, ...turned(s), ...shape].join(' ');
    };
    for (const e of root.querySelectorAll('*')) {
      if (e.closest('canvas, script, style, .rotate-tip') || (e.closest('svg') && e.tagName !== 'svg')) continue;
      const b = e.getBoundingClientRect(),
        s = getComputedStyle(e);
      if (b.width < 1 || b.height < 1 || s.visibility === 'hidden') continue;
      if (!whole && (b.bottom < 0 || b.right < 0 || b.top > innerHeight || b.left > innerWidth)) continue;
      const text = [...e.childNodes]
        .filter((n) => n.nodeType === 3)
        .map((n) => n.textContent)
        .join('')
        .replace(/\s+/g, ' ')
        .trim();
      const shape = [...drawing(s), beside(e, '::before'), beside(e, '::after')].flat();
      if (!text && !shape.length && !e.matches('svg, input, img')) continue;
      const words = [s.color, s.fontFamily.split(',')[0], s.fontSize, s.fontWeight, s.fontStyle, s.letterSpacing];
      seen.push({
        text: text || '<' + e.tagName.toLowerCase() + ' ' + (e.className?.baseVal ?? e.className) + '>',
        at: [b.left, b.top, b.width, b.height].map(Math.round),
        looks: [...words, s.textShadow, s.textDecorationLine, s.borderRadius, s.opacity, ...turned(s), ...shape]
          .join(' · '),
      });
    }
    return seen;
  }, whole);
/** No picture behind it, and nothing on its way from one place to another. */
const plain = (page) =>
  page.addStyleTag({
    content: `canvas { visibility: hidden !important } *, ::before, ::after { animation: none !important;
      transition: none !important; caret-color: transparent !important }`,
  });
/** One who has just begun, and one who has seen the whole lake. */
const heroes = [
  ['new', 'Lam Khê', { x: -3, z: 75 }, [], {}],
  [
    'old',
    'Nguyệt Trúc',
    places.forge,
    ['shrine', 'bridge', 'bamboo', 'gate', 'ferry', 'lake', 'warden'],
    { xp: 60000, ash: 4000, seals: 5, rootKnown: true, owned: ['link', 'sun', 'coal', 'form', 'ink'] },
  ],
];
/** Those of the live site: one of each calling, before, at and behind the gates of the realms. */
if (switches.includes('realm')) {
  const [, , , quests, kit] = heroes[1];
  const once = ['lesson'],
    twice = ['lesson', 'field'];
  const book = (passed, ...trials) => ({
    schema: 1,
    features: [],
    active: false,
    book: {
      revision: 1,
      inherited: 0,
      passed,
      trials: Object.fromEntries(
        ['bamboo', 'rhythm', 'return'].map((id, i) => [id, { steps: trials[i] ?? [], stage: 0 }]),
      ),
    },
  });
  const calling = (id) => (switches.includes('classes') ? { calling: id } : {});
  heroes.push(
    ['fist', 'Tùng Khê', places.dummy, ['shrine'], { ...calling('fist'), xp: 300 }],
    ['seal', 'Mai Khê', { x: -3, z: 75 }, quests.slice(0, 4), { ...calling('seal'), xp: 7000, ash: 900 }],
    ['gate', 'Trúc Khê', places.shrine, quests, { ...kit, ...calling('fist'), xp: 12700, journey: book(0, once) }],
    ['past', 'Hà Khê', places.forge, quests, { ...kit, ...calling('seal'), xp: 34000, journey: book(1, once, twice) }],
    [
      ...['top', 'Thu Khê', places.forge, quests],
      { ...kit, ...calling('sword'), xp: 130000, journey: book(3, ['field'], twice, ['lesson', ...twice]) },
    ],
  );
}
/** Opens every page a player reaches with the switches that are on, and keeps what is on it at each size. */
async function visit(label, options) {
  const pages = new Map();
  const f = await launch(options);
  try {
    const sql = (q, args) => f.db.connection.query(q, args);
    const look = async (p, name) => {
      // A page that closes itself after a choice fades out first, and a book has to come from the server.
      await p.page.waitForFunction(
        () => !document.querySelector('[data-leaving=true]') && !/Đang mở [^\n]*…/.test(document.body.innerText),
      );
      // It still lies where he pressed to go in, and lights up what is there now.
      await p.page.mouse.move(1, 1);
      for (const [width, height] of approved) {
        await p.page.setViewportSize({ width, height });
        await p.page.evaluate(() => {
          document.activeElement?.blur();
          for (const list of document.querySelectorAll('.settings__list')) list.scrollTop = 0;
          return new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
        });
        pages.set(name + '-' + width, await inventory(p.page, !!switches.length));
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
    for (const [who, name, place, quests, hero] of heroes) {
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
        for (const word of ['Việc kế', 'Võ cảnh', 'Lớp', 'Theo đuổi', 'Hồi tưởng', 'Tự săn', 'Cài đặt', 'Riêng tư']) {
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
      if (switches.includes('realm'))
        await open(who + '-merits', async () => {
          await p.page.locator('.rank__name').click();
          await press('Võ cảnh', panel);
          await press('Dấu ghi công', panel);
        });
      // Each calling has its own word for this book.
      await open(who + '-forge', () => p.page.getByRole('button', { name: /^(Kiếm|Quyền|Trận) phổ$/ }).first().click());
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
/** Without the signs that are drawn now, which used to look different on every device. */
const settled = (seen) =>
  seen
    .filter((e) => e.text !== '<svg world-mark>')
    .map((e) => ({ ...e, text: e.text.replace(/[◆◇✓→↑●]/g, '').replace(/\s+/g, ' ').trim() }))
    .filter((e) => e.text);
/** The same visit to both builds at once. When one of them fails, the other still puts its server away. */
async function twice(visit, build) {
  const both = await Promise.allSettled([visit('released', build), visit('current', {})]);
  for (const { reason } of both) if (reason) throw reason;
  return both.map(({ value }) => value);
}
/** Puts what is meant to be new aside, and gives back the pages on which there is more than that. */
function unexplained(found) {
  const seen = new Map();
  const rest = found.filter(({ page, was, is }) => {
    if (!Array.isArray(was)) return true;
    // A line that lost what it needs is the same line, now without it.
    const split = (e) => was.some((a) => a.text.startsWith(e.text + ' · Cần '));
    const here = [...opened, ...(switches.length ? meant : [])].filter(
      (m) => (!m.page || m.page.test(page)) && (!m.beside || is.some((e) => m.beside.test(e.text))),
    );
    const why = (e) => (split(e) ? meant[0] : here.find((m) => m.text.test(e.text)));
    const all = new Set([...was, ...is].map(why));
    if (all.has(undefined)) return true;
    for (const { what } of all) seen.set(what, [...(seen.get(what) ?? []), page]);
    return false;
  });
  result.meant = Object.fromEntries(seen);
  for (const [what, pages] of seen) console.log(pages.length + ' screens · ' + what);
  return rest;
}
/** The row of the six groups stands over every page now, in the place of its title or under it, and has the line that the
 * list below it had. This takes the row out again and lifts the list to where it was, so that all else has to be the same. */
function butForTheRow(name, gone, rest) {
  const list = (all) => all.find((e) => e.text === '<div settings__list>')?.at;
  const [old, now] = [list(gone), list(rest)];
  if (!old || !now || !rest.some((e) => e.text === '<div hub-groups>')) return [gone, rest];
  const down = now[1] - old[1],
    [, high] = approved.find(([width]) => name.endsWith('-' + width));
  const head = (top) => (e) =>
    /^<(div settings__list|section menu settings .*)>$/.test(e.text) ||
    (e.at[1] < top && (e.looks.includes('Hon Kiem Display') || /^(Nhân vật|Phổ|Bản đồ|Đồng hành|Ghi chép|Trình đơn|<div hub-groups>)$/.test(e.text)));
  const still = rest.filter((e) => !head(now[1])(e));
  const lost = gone.filter((e) => {
    if (head(old[1])(e)) return false;
    const i = still.findIndex(
      (b) => b.text === e.text && b.looks === e.looks && e.at.every((n, k) => Math.abs(n + (k === 1 ? down : 0) - b.at[k]) <= 1),
    );
    if (i >= 0) still.splice(i, 1);
    // What is lower than the screen now is no longer seen.
    return i < 0 && e.at[1] + down < high - 1;
  });
  return [lost, still.filter((e) => e.at[1] - down < high - 1)];
}
/** What the two builds do not have in common, page by page. */
function differences(before, after, far = () => 0) {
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
      const near = (b) => a.at.every((n, k) => Math.abs(n - b.at[k]) <= (k === 2 ? 3 : 1) + far(a, k));
      const i = rest.findIndex((b) => a.text === b.text && a.looks === b.looks && near(b));
      if (i >= 0) rest.splice(i, 1);
      return i < 0;
    });
    const [lost, more] = butForTheRow(name, gone, rest);
    if (lost.length + more.length) found.push({ page: name, was: lost, is: more });
  }
  return found;
}
const result = { date: new Date().toISOString(), sizes: approved.map((s) => s.join('x')), parts: {} };
/** Keeps what was found before it fails for it. */
function report(part, commit, after, found, least) {
  const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trim();
  result.commit = git('rev-parse', 'HEAD');
  // Not every change that was looked at has been committed yet.
  result.changed = git('status', '--porcelain', '--', 'src', 'server', 'scripts').split('\n').filter(Boolean).length;
  result.release = commit;
  if (switches.length) result.switches = switches;
  result.agreed = agreed;
  result.parts[part] = { screens: after.size, different: found.map((d) => d.page) };
  mkdirSync('artifacts/world-compare', { recursive: true });
  const file = switches.length ? 'result-live.json' : 'result.json';
  writeFileSync('artifacts/world-compare/' + file, JSON.stringify(result, null, 1) + '\n');
  writeFileSync(folder + '/' + part + '.json', JSON.stringify({ commit, pages: [...after.keys()], found }, null, 1));
  assert(after.size >= least, 'Only ' + after.size + ' screens were opened');
  for (const { page, was, is } of found.slice(0, 20)) console.log(page, JSON.stringify({ was, is }).slice(0, 600));
  assert.equal(found.length, 0, found.length + ' screens differ from the released version, see ' + part + '.json');
}
async function screens() {
  const { commit, ...build } = released();
  const [before, after] = await twice(visit, build);
  if (switches.length) {
    // A line more pushes the others down and makes the box around it higher, which is no change of theirs.
    const far = ({ text }, k) => (k === 1 || (k === 3 && text.startsWith('<')) ? Infinity : 0);
    const found = unexplained(differences(before, after, far));
    report('released', commit, after, found, 300);
  } else report('released', commit, after, unexplained(differences(before, after)), 150);
  const which = switches.length ? 'But for that, with ' + switches.join(' and ') + ',' : 'Without the new features';
  console.log(which + ' ' + after.size + ' screens are those of ' + commit.slice(0, 7));
}
// A live fight can cross the red-health threshold between two viewport changes.
// Keep one real combat tick per input device. Expand its delta so both clients
// can replay it after finishing their own live fight, death and return.
function combatTick(p) {
  assert(p.frame.combat && !p.frame.dead && p.self.hp > 0 && p.self.hp < p.self.max);
  return structuredClone({
    ...p.frame, full: true, removed: [], motion: [],
    slots: [...p.slots.keys()],
    actors: [...p.slots.values()].map((a) => pack(a, a.look)),
  });
}

/** No more input or gameplay on this page. Hold following server deltas until the tab closes. */
const hold = (p) =>
  p.page.evaluate(() => new Promise((resolve) => {
    const view = window.__HON_KIEM__.world;
    const draw = view.draw;
    view.draw = function (link, ...args) {
      view.draw = draw;
      const take = link.take.bind(link);
      link.take = (msg) => { if (msg.op !== 'frame') take(msg); };
      window.showCombat = (frame) => take(frame);
      window.atCombat = (tick) => link.frame.tick === tick && link.frame.combat && !link.frame.dead;
      resolve();
      return draw.call(this, link, ...args);
    };
  }));

async function compareHealth(p, look, sample) {
  const { tick, actors } = sample.frame;
  assert.equal(p.self.max, sample.max);
  // Only this client's final two pictures are replays.
  await hold(p);
  const index = actors.findIndex(([id]) => id === sample.self.id);
  assert(index >= 0);
  for (const [name, hp] of [['fight', Math.floor(sample.max * 2 / 3)], ['fight-low', Math.floor(sample.max / 6)]]) {
    const frame = structuredClone(sample.frame);
    frame.actors[index] = pack({ ...sample.self, id: p.me, hp }, sample.self.look);
    await p.page.evaluate((m) => window.showCombat(m), frame);
    const state = { tick, hp, max: sample.max };
    await p.page.waitForFunction(({ hp, max }) => {
      const vitals = document.querySelector('.world .vitals');
      return vitals?.querySelector('.hub-health strong')?.textContent === hp + ' / ' + max &&
        vitals.dataset.low === String(hp < max * 0.3);
    }, state);
    await look(name, () => p.page.evaluate((t) => window.atCombat(t), tick), state);
  }
  await p.context.close();
}

/** Which of the camp stands nearest to him, and that a blow is coming or has just landed, is chance in a live fight. */
const common = ['Xác đuối', 'Thạch quỷ', 'Ma đèn'];
const passing = /^(Đòn sắp tới|Trúng đòn|−\d+ HP)$/;
/** In a fight, before Thạch Vệ, at the gate, after death and back at the dock: what stands on the screen by then. */
async function battles(label, options, samples) {
  const pages = new Map();
  const f = await launch(options);
  let queue = Promise.resolve();
  const inTurn = (job) => (queue = queue.then(job, job));
  const quests = ['shrine', 'bridge', 'bamboo', 'gate', 'ferry', 'lake'];
  const hero = { xp: 2000, ash: 4000, seals: 5, rootKnown: true };
  const enter = async (name, place, touch) => {
    const guest = await inTurn(async () => {
      const guest = await f.server.create(name, place, quests);
      await f.db.connection.query('UPDATE world_character SET hero=hero || $1::jsonb WHERE id=$2', [hero, guest.id]);
      return guest;
    });
    const p = await f.play(guest, { prepare: watched, touch, width: touch ? 844 : 1100, height: touch ? 390 : 680 });
    await p.page.evaluate(() => document.fullscreenElement && document.exitFullscreen());
    await plain(p.page);
    // He stands and takes it, or the fight would be over before it was looked at.
    if (p.frame.auto) await p.page.keyboard.press('KeyF');
    await until(() => !p.frame.auto, 'The automatic cut goes on');
    const look = async (name, still, sample) => {
      for (const [width, height] of approved.filter(([w]) => w > 1000 !== touch)) {
        await p.page.setViewportSize({ width, height });
        await p.page.evaluate(() => {
          document.activeElement?.blur();
          return new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
        });
        let seen;
        await until(
          async () => (seen = await inventory(p.page)) && (sample || !seen.some(({ text }) => passing.test(text))),
          'He is struck without a pause',
          20000,
        );
        assert(await still(), label + ' · ' + name + ' was over before ' + width + 'x' + height);
        if (sample) {
          assert.equal(await p.page.locator('.world .vitals .hub-health strong').textContent(), sample.hp + ' / ' + sample.max);
          result.combat ??= {};
          result.combat[name + '-' + width] = sample;
        }
        pages.set(name + '-' + width, seen.map(steady).filter(Boolean));
        await p.page.screenshot({ path: folder + '/' + label + '-' + name + '-' + width + '.jpg', quality: 88 });
      }
    };
    return { p, look };
  };
  /** Notes come and go, the hint to turn a phone goes, and the numbers and gauges of a fight never stand still. */
  const steady = ({ text, at, looks }) =>
    /^<.*(meter__(fill|trail))/.test(text)
      ? { text, at: [0, at[1], 0, at[3]], looks }
      : { text: common.includes(text) ? 'a foe of the camp' : text.replace(/\d+(?:[.,]\d+)*/g, '#'), at, looks };
  const quiet = (p) =>
    until(async () => !(await p.page.locator('.world :is(.note, .rotate-tip)').count()), 'The notes never end', 12000);
  try {
    // Keep at most two WebGL pages open. Both input modes still complete
    // the gate visit and a real loss, recovery and return to the dock.
    await Promise.all(
      [true, false].map(async (touch) => {
        const place = offset(places.gate, touch ? 0.6 : -0.6, 9);
        const { p, look } = await enter(touch ? 'Mai Khê' : 'Mai Sơn', place, touch);
        await quiet(p);
        await look('gate', () => !p.frame.combat);
        await p.context.close();
      }),
    );
    await Promise.all(
      [true, false].map(async (touch) => {
        const camp = offset(marks('shore').camp0, touch ? 0 : Math.PI, 3);
        const { p, look } = await enter(touch ? 'Lam Khê' : 'Lam Sơn', camp, touch);
        await until(() => p.frame.combat && !p.frame.dead && p.self.hp < p.self.max, 'Nobody fights him', 25000);
        const frame = combatTick(p);
        if (!samples.has(touch)) samples.set(touch, { frame, self: { ...p.self }, max: p.self.max });
        await p.page.waitForFunction(() => {
          const [hp, max] = (document.querySelector('.world .vitals .hub-health strong')?.textContent ?? '').split(' / ').map(Number);
          return hp > 0 && hp < max;
        });
        await until(() => p.frame.dead > 1, 'Nobody defeats him', 60000);
        await look('fallen', () => p.frame.dead > 1);
        await until(() => p.frame.dead === 1, 'He may never rise again', 12000);
        await look('rise', () => p.frame.dead === 1);
        await p.page.getByRole('button', { name: 'Hồi sinh ở bến', exact: true }).click();
        await until(() => !p.frame.dead, 'He does not rise again');
        await quiet(p);
        await look('back', () => !p.frame.dead);
        await compareHealth(p, look, samples.get(touch));
      }),
    );
    // Both stand before the same boss, so they have to be there when he is called.
    const both = await Promise.all(
      [true, false].map((touch) => {
        const place = offset(places.boss, touch ? 0.7 : -0.7, 4);
        return enter(touch ? 'Trúc Khê' : 'Trúc Sơn', place, touch);
      }),
    );
    await Promise.all(both.map(({ p }) => quiet(p)));
    await both[1].p.page.keyboard.press('KeyC');
    const boss = (p) => [...p.slots.values()].some((m) => m.kind === 'warden');
    await Promise.all(both.map(({ p }) => until(() => boss(p), 'Thạch Vệ does not come')));
    // From here on the advice under his name and their health depend on whom he strikes first.
    await Promise.all(both.map(({ p }) => hold(p)));
    await Promise.all(both.map(({ p, look }) => look('boss', () => boss(p) && !p.frame.dead)));
  } finally {
    await f.stop();
  }
  return pages;
}
async function fight() {
  const { commit, ...build } = released();
  const samples = new Map();
  // Capture the reference first. This fixes which build supplies the replay
  // and avoids keeping both sets of WebGL contexts alive on a single Mac.
  const before = await battles('released', build, samples);
  const after = await battles('current', {}, samples);
  // A number may have two digits fewer than the other, which are as wide as it is high. Up and down nothing may move.
  const far = ({ text, at }, k) => (k % 2 || !text.includes('#') ? 0 : at[3]);
  report('fight', commit, after, unexplained(differences(before, after, far)), 42);
  console.log('In a fight and after it ' + after.size + ' screens are those of ' + commit.slice(0, 7));
}
// The first of them has to open every page there is.
const parts = switches.length ? { released: screens, fight } : { styles, released: screens, fight };
for (const name of process.env.HK_PARTS?.split(',') ?? Object.keys(parts)) await parts[name]();
