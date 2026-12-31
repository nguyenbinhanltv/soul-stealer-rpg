/** The lobby and the Tower in both languages and in every size of a window: all pages from the lobby and from a run that waits,
 * both ends of a run, and the screen in a fight. Fails on a word that is not in the language of the page, on what is cut off,
 * covered, outside or too small for a thumb, on parts of the screen that lie on each other, and on a screen in a fight that
 * takes more of the picture than agreed. The open world has `world-words.mjs` and `world-layout.mjs` for it.
 * Needs `pnpm build:world:web`, for a page without the open world has a lobby with one way less.
 * A window as small as a phone is one, unless `+mouse` stands behind its size: a computer at twice the size.
 *   node scripts/verify/tower-words.mjs [--sizes 1280x720,568x320+mouse] [--languages vi,en] [--scenes lobby,run,fallen,duel,fight] [--set warning=yellow] [--still] [--pictures]
 * With the lines a third longer, which only a build for developers has:
 *   NODE_ENV=development VITE_WORLD=1 pnpm exec vite build --mode development --outDir artifacts/pseudo
 *   node scripts/verify/tower-words.mjs --web artifacts/pseudo --try pseudo --sizes 375x812,1280x720 */
import assert from 'node:assert/strict';
import { mkdirSync, readFileSync, readdirSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { chromium } from 'playwright';
import { preview } from 'vite';
import { foreign } from '../../tests/names.ts';

const { values } = parseArgs({
  options: {
    web: { type: 'string', default: 'artifacts/world-web' },
    sizes: { type: 'string', default: '1280x720,1440x900,1100x680,640x360+mouse,568x320+mouse,667x375,844x390,932x430,568x320,320x568,360x640,390x664,375x812,390x844,430x932' },
    languages: { type: 'string', default: 'vi,en' },
    scenes: { type: 'string', default: 'lobby,run,fallen,duel,fight' },
    set: { type: 'string', default: '' },
    try: { type: 'string', default: '' },
    port: { type: 'string', default: '0' },
    still: { type: 'boolean', default: false },
    pictures: { type: 'boolean', default: false },
  },
});
/** What of the picture may be covered in a fight, in per cent: against a wave, and against a lord. */
const SHARES = { '1280x720': { wave: 11, lord: 14 }, '667x375': { wave: 28, lord: 31 } };
/** What foes, blades, gifts, ranks and seasons are called in the rules is the same in every language, and so is a key. */
const names = readdirSync('src/game', { recursive: true })
  .filter((file) => file.endsWith('.ts'))
  .flatMap((file) => [...readFileSync('src/game/' + file, 'utf8').matchAll(/'((?:\p{Lu}\p{L}*)(?: \p{L}+)*)'/gu)].map(([, name]) => name))
  .filter((name) => /[À-ỹ]/.test(name) || name.includes(' '))
  .concat('Thủy Thi', 'Ma Trơi', 'Ô Quỷ', 'Boss Rush', 'III', 'Enter', 'Esc', 'Space', 'Shift', 'English', 'Google', 'Huyền Sương', 'Lý Thanh Phong', 'Aoki', 'Red Heron')
  .sort((a, b) => b.length - a.length);
const named = new RegExp(`(?<!\\p{L})(${names.join('|')})(?!\\p{L})`, 'gu');
const PAGES = ['menu', 'settings', 'character', 'arts', 'map', 'records', 'practice', 'saves'];
const out = 'artifacts/tower-words';
mkdirSync(out, { recursive: true });

process.env.BOARD_FILE = ':memory:';
const server = await preview({ configFile: false, logLevel: 'error', build: { outDir: values.web }, preview: { host: '127.0.0.1', port: Number(values.port) } });
const browser = await chromium.launch({ channel: 'chromium', args: ['--enable-gpu', '--ignore-gpu-blocklist'] });
const faults = new Map(),
  /** Which words were read in which language on the same page. */
  read = new Map();
const note = (where, all) => all.forEach((fault) => faults.set(fault, [...(faults.get(fault) ?? []), where]));

/** In the page: the words inside `scope`, and what of them cannot be read or reached. */
const look = ([scope, touch]) => {
  const root = document.querySelector(scope);
  if (!root) return { words: [], bad: ['Nothing at ' + scope] };
  const bad = [],
    words = new Set(),
    box = (e) => e.getBoundingClientRect(),
    name = (e) => '"' + (e.getAttribute('aria-label') || e.textContent).trim().replace(/\s+/g, ' ').slice(0, 40) + '"';
  const shown = (e) => {
    if (!e.checkVisibility({ visibilityProperty: true }) || e.closest('[data-leaving=true], [inert]')) return false;
    // A line that a low window has no room for is given none by its style, and is no line that is cut off.
    for (let n = e; n; n = n.parentElement) if (Number(getComputedStyle(n).opacity) < 0.05 || getComputedStyle(n).maxHeight === '0px') return false;
    return true;
  };
  const list = root.querySelector('.settings__list');
  if (list && list.scrollWidth > list.clientWidth + 1) bad.push('The page is wider than its room');
  if (document.documentElement.scrollWidth > innerWidth + 1) bad.push('The page scrolls sideways');
  // Where a screen is higher than the window, what lies under the row that stays in sight is reached by scrolling as well.
  const stays = root.scrollHeight > root.clientHeight + 1 && [...root.children].find((e) => getComputedStyle(e).position === 'sticky');
  const lines = [];
  for (const e of root.querySelectorAll('*')) {
    if (e.closest('svg, script, style') || !shown(e)) continue;
    for (const what of ['aria-label', 'title', 'placeholder']) if (e.getAttribute(what)) words.add(e.getAttribute(what).trim());
    const own = [...e.childNodes].filter((n) => n.nodeType === 3 && n.data.trim());
    // The name of the game, and that of whoever plays.
    if (!e.closest('.lobby__name, .lobby__self')) for (const n of own) words.add(n.data.trim());
    if (e.closest('.sr-only, .hub-sr')) continue;
    const at = box(e);
    if (touch && e.matches('button, summary, input, select, a[href]') && at.width && (at.width < 43.5 || at.height < 43.5))
      bad.push(name(e) + ' is only ' + Math.round(at.width) + 'x' + Math.round(at.height) + ' to touch');
    if (!own.length) continue;
    const range = document.createRange();
    range.selectNodeContents(e);
    const r = range.getBoundingClientRect(),
      // What is scrolled out of a list, or out of the row of groups, is reached by scrolling.
      within = e.closest('.settings__list, .lobby__side, .hub-groups'),
      room = within ? box(within) : { left: 0, top: 0, right: innerWidth, bottom: stays && !stays.contains(e) ? box(stays).top : innerHeight };
    if (!r.width || r.bottom < room.top + 8 || r.top > room.bottom - 8) continue;
    const row = e.closest('.hub-groups');
    if (!row && (r.left < -0.5 || r.right > innerWidth + 0.5)) bad.push(name(e) + ' leaves the screen');
    if (!within && !e.closest('.menu, .menu__title') && (r.top < -0.5 || r.bottom > innerHeight + 0.5)) bad.push(name(e) + ' is above or below the screen');
    for (let p = e; p && p !== document.body; p = p.parentElement) {
      const s = getComputedStyle(p),
        b = box(p);
      if (/auto|scroll/.test(s.overflowX + s.overflowY) || e.closest('.menu__title')) break;
      if (/hidden|clip/.test(s.overflowX) && (r.right > b.right + 1 || r.left < b.left - 1)) bad.push(name(e) + ' is cut off');
      if (/hidden|clip/.test(s.overflowY) && (r.bottom > b.bottom + 3 || r.top < b.top - 3)) bad.push(name(e) + ' is cut off below');
    }
    const button = e.closest('button');
    if (button && (r.left < box(button).left - 3 || r.right > box(button).right + 3)) bad.push(name(e) + ' stands over its button');
    // A sentence with a part in another colour is one block, and does not cover itself.
    let block = e;
    while (getComputedStyle(block).display.startsWith('inline')) block = block.parentElement;
    const cut = { left: Math.max(r.left, room.left), right: Math.min(r.right, room.right), top: Math.max(r.top, room.top), bottom: Math.min(r.bottom, room.bottom) };
    if (root.matches('.menu'))
      for (const o of lines)
        if (!o.block.contains(e) && !block.contains(o.e) && Math.min(o.cut.right, cut.right) - Math.max(o.cut.left, cut.left) > 2 && Math.min(o.cut.bottom, cut.bottom) - Math.max(o.cut.top, cut.top) > 5)
          bad.push(name(e) + ' and ' + name(o.e) + ' lie on each other');
    lines.push({ e, block, cut });
  }
  return { words: [...words], bad: [...new Set(bad)] };
};
/** In the page: how much of the picture the parts of the screen take, and which of them lie on each other. */
const measure = () => {
  const visible = (e) => {
    for (let n = e; n; n = n.parentElement) if (Number(getComputedStyle(n).opacity) < 0.05) return false;
    return e.checkVisibility({ visibilityProperty: true });
  };
  const parts = ['.vitals', '.hub-map button', '.tower-news > *', '.hub-tools button', '.hub-keys', '.tower-fan', '.tower-call', '.thumb', '.stick__base', '.boss', '.hud__fight > .notes'].flatMap((q) =>
    [...document.querySelectorAll(q)].filter(visible).map((e) => ({ q, e, r: e.getBoundingClientRect() })).filter(({ r }) => r.width && r.height),
  );
  const bad = [];
  for (const [i, a] of parts.entries()) {
    if (a.r.left < -0.5 || a.r.top < -0.5 || a.r.right > innerWidth + 0.5 || a.r.bottom > innerHeight + 0.5) bad.push(a.q + ' leaves the screen');
    for (const b of parts.slice(i + 1)) {
      const w = Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left),
        h = Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top);
      if (w > 3 && h > 3 && !a.e.contains(b.e) && !b.e.contains(a.e)) bad.push(`${a.q} covers ${b.q} by ${Math.round(w)}x${Math.round(h)}`);
    }
  }
  let taken = 0;
  for (let y = 1; y < innerHeight; y += 2)
    for (let x = 1; x < innerWidth; x += 2) if (parts.some(({ r }) => x > r.left && x < r.right && y > r.top && y < r.bottom)) taken++;
  return { share: (taken * 400) / innerWidth / innerHeight, bad };
};

/** In the page: how far the button that goes on lies out of the picture. Nobody should have to look for it after a run. */
const beyond = (scope) => {
  const { top, bottom } = document.querySelector(scope + ' .button--primary').getBoundingClientRect();
  return Math.round(Math.max(0, -top, bottom - innerHeight));
};

/** Somebody who has seen a good part of the game, and a board and an account that answer. */
const deeds = { bosses: 2, blades: [['slash', 5], ['pierce', 3], ['crush', 2]], blessings: { gale: 2, thunder: 2 }, season: 'winter', omen: null };
const kept = {
  'hon-kiem.record': { wave: 17, points: 4120, time: 900 },
  'hon-kiem.souls': { foes: { husk: 340, wisp: 311, kasa: 282, toad: 253, spider: 224, warden: 137, dragon: 108 }, blades: { slash: 5, pierce: 3, crush: 2 } },
  'hon-kiem.duels': { husk: { time: 14.21, unscathed: true }, wisp: { time: 9, unscathed: true }, warden: { time: 61.4, unscathed: false } },
  'hon-kiem.history.v1': {
    mastery: { slash: 312, pierce: 88, crush: 12 },
    entries: [21, 18, 15].map((wave, i) => ({ at: Date.UTC(2026, 11, 28 - i), seed: 5, rules: 'x', ticks: 50000, taken: 210, wave, kills: 240 - i, points: 15400 - i * 2600, time: 1100 - i * 130, downfall: { by: 'dragon', worst: 'kasa', share: 0.4 }, details: deeds })),
  },
};
const line = (place) => ({ place, name: ['Lý Thanh Phong', 'Aoki', 'Red Heron'][place % 3], at: Date.UTC(2026, 11, 28), wave: 30 - place, points: 41250 - place * 731, time: 1900 - place * 21, kills: 300 - place, details: deeds, you: place === 7 });
const answers = {
  '**/api/scores**': (url) => {
    const span = url.searchParams.get('span'),
      rows = Array.from({ length: 14 }, (_, i) => line(i + 1));
    return { span, week: span === 'week' ? '2026-12-28' : null, day: span?.startsWith('day') ? '2026-12-29' : null, earlier: null, later: null, total: 14, rows, you: rows[6] };
  },
  '**/world/session': () => ({ v: 2, invite: false, callings: ['sword', 'fist', 'seal'], provider: 'Google', name: 'Huyền Sương', arena: true, linked: true, fighter: { name: 'Huyền Sương', xp: 14860, area: 'shore', calling: 'sword', passed: 1 } }),
  '**/world/friends': () => ({ might: 1054, friends: [] }),
};

async function visit(language, size, scene) {
  const [width, height] = size.split(/\D+/).map(Number),
    touch = !size.endsWith('+mouse') && (height < 500 || width < 500);
  const context = await browser.newContext({ viewport: { width, height }, hasTouch: touch, isMobile: touch, locale: 'en-GB', reducedMotion: values.still ? 'reduce' : null });
  const page = await context.newPage();
  page.setDefaultTimeout(90000);
  page.on('pageerror', (e) => note(size, ['The page broke: ' + e.message]));
  const chosen = { language, quality: 'low', sound: 'off', looks: false, ...Object.fromEntries(values.set.split(',').filter(Boolean).map((one) => one.split('='))) };
  await page.addInitScript((all) => Object.entries(all).forEach(([key, value]) => localStorage.setItem(key, JSON.stringify(value))), { ...kept, 'hon-kiem.settings': { version: 1, chosen } });
  for (const [path, answer] of Object.entries(answers)) await page.route(path, (route) => route.fulfill({ json: answer(new URL(route.request().url())) }));
  await page.goto(server.resolvedUrls.local[0] + '?automation&try=' + ['hub', 'languages', values.try].filter(Boolean));
  await page.waitForFunction(() => window.__HON_KIEM__?.app.complete);

  const examine = async (name, scope) => {
    const { words, bad } = await page.evaluate(look, [scope, touch]);
    note(`${size} ${language} ${name}`, bad);
    const seen = read.get(name) ?? read.set(name, { vi: new Set(), en: new Set() }).get(name);
    for (const text of words) seen[language].add(text);
    if (values.pictures) await page.screenshot({ path: `${out}/${name.replace(/\W+/g, '-')}-${size}-${language}.jpg`, quality: 85 });
  };
  const pages = async (from) => {
    const sheet = page.locator('.hub-page:not([inert])');
    for (const name of PAGES) {
      await page.evaluate((name) => window.__HON_KIEM__.app.openPage(name), name);
      await page.waitForTimeout(500);
      const tabs = sheet.locator('.page-tabs button');
      for (let i = 0; i < Math.max(1, await tabs.count()); i++) {
        if (await tabs.count()) await tabs.nth(i).click();
        await page.waitForTimeout(500);
        await sheet.evaluate((e) => e.querySelectorAll('details').forEach((fold) => (fold.open = true)));
        await examine(`${from} ${name} ${i + 1}`, '.hub-page:not([inert])');
      }
    }
  };
  /** Far into a run, with all that takes room. */
  const far = (wave) =>
    page.evaluate((wave) => {
      const { app, sim } = window.__HON_KIEM__;
      app.start();
      sim.debug.setInvulnerable(true);
      sim.debug.gotoWave(wave);
      sim.debug.omen('eclipse');
      for (const [family, tier] of [['slash', 5], ['pierce', 2], ['crush', 1], ['slash', 1], ['pierce', 5], ['crush', 2]]) sim.debug.grantBlade(family, tier);
      for (const lord of ['warden', 'dragon', 'fox']) sim.debug.takeLord(lord);
      for (const gift of ['gale', 'gale', 'thunder']) sim.debug.bless(gift);
    }, wave);
  const end = '.fading:not([data-leaving=true]) > .menu';
  const over = async (name) => {
    const px = await page.evaluate(beyond, end);
    if (px) note(`${size} ${language} ${name}`, [`The way on lies ${px} px out of the picture`]);
    await examine(name, end);
  };

  if (scene === 'lobby') {
    const modes = page.locator('.lobby__mode');
    await modes.nth(2).waitFor();
    for (let i = 0; i < 3; i++) {
      await modes.nth(i).click();
      await page.waitForTimeout(400);
      await examine('lobby ' + (i + 1), '.lobby');
    }
    await modes.first().click();
    await pages('lobby');
  } else if (scene === 'run') {
    await far(13);
    await page.waitForTimeout(2000);
    await page.evaluate(() => window.__HON_KIEM__.app.pause());
    await pages('run');
  } else if (scene === 'fallen') {
    await far(14);
    await page.waitForFunction(
      () => {
        const { hud, sim } = window.__HON_KIEM__;
        sim.debug.setInvulnerable(false);
        Object.assign(sim.state.player, { hp: Math.min(1, sim.state.player.hp), mail: 0 });
        return hud.get().screen === 'dead';
      },
      undefined,
      { polling: 100 },
    );
    await page.waitForTimeout(3300);
    await over('fallen');
  } else if (scene === 'duel') {
    await page.evaluate(() => (window.__HON_KIEM__.app.duel('husk'), window.__HON_KIEM__.sim.debug.setInvulnerable(true)));
    await page.waitForFunction(
      () => {
        for (const foe of window.__HON_KIEM__.sim.state.enemies) foe.hp = Math.min(foe.hp, 1);
        return window.__HON_KIEM__.hud.get().screen === 'verdict';
      },
      undefined,
      { polling: 100 },
    );
    await page.waitForTimeout(1800);
    await over('duel');
  } else {
    for (const against of ['wave', 'lord']) {
      if (against === 'wave') await far(18);
      else {
        await page.evaluate(() => window.__HON_KIEM__.sim.debug.gotoWave(20));
        await page.waitForFunction(() => window.__HON_KIEM__.sim.state.boss);
      }
      await page.waitForTimeout(against === 'wave' ? 3500 : 5000);
      // Every bar has something in it.
      await page.evaluate(() => {
        const { soul, intent, player, rank } = window.__HON_KIEM__.sim.state;
        Object.assign(soul, { fervor: 0.9, need: 56, gauge: 48 });
        Object.assign(intent, { charge: 1, ready: true });
        Object.assign(player, { mail: 32, hp: player.maxHp * 0.8 });
        rank.index = 7;
      });
      await page.waitForTimeout(150);
      const { share, bad } = await page.evaluate(measure),
        most = SHARES[size]?.[against];
      note(`${size} ${language} against a ${against}`, bad);
      if (most) console.log(`${size} ${language}: ${share.toFixed(1)} % of the picture against a ${against}, at most ${most}`);
      if (share > most && !values.try) note(size + ' ' + language, [`The screen takes ${share.toFixed(1)} % against a ${against}, and may take ${most}`]);
      await examine('against a ' + against, '.hud');
      if (touch) await examine('thumbs against a ' + against, '.touch');
    }
  }
  await context.close();
}

try {
  const jobs = values.languages.split(',').flatMap((language) => values.sizes.split(',').flatMap((size) => values.scenes.split(',').map((scene) => [language, size, scene])));
  const work = async () => {
    for (let job; (job = jobs.shift()); ) await visit(...job).catch((e) => note(job.join(' '), ['It stopped: ' + e.message.split('\n')[0]]));
  };
  await Promise.all([work(), work(), work()]);
} finally {
  await browser.close();
  await server.close();
}
// The longer lines are in no language, so there only their room is judged.
for (const [name, { vi, en }] of values.try.includes('pseudo') ? [] : read) {
  for (const text of en) for (const word of foreign(text.replace(named, ''))) note(name + ' in English', [word + ' in "' + text.slice(0, 80) + '"']);
  // What stands there in both languages is a name, or nobody has translated it.
  for (const text of vi) if (en.has(text) && /\p{L}{3}/u.test(text.replace(named, '')) && !/[À-ỹ]/.test(text)) note(name + ' in Vietnamese', ['"' + text.slice(0, 80) + '" is the same in English']);
}
console.log([...read.values()].reduce((sum, { vi, en }) => sum + vi.size + en.size, 0) + ' texts on ' + read.size + ' pages');
assert.deepEqual([...faults].map(([fault, at]) => fault + ' · ' + [...new Set(at)].slice(0, 4).join(', ') + (at.length > 4 ? ' and ' + (at.length - 4) + ' more' : '')), []);
