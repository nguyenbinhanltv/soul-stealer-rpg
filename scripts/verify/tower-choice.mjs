/** Each calling of the Tower from the choice in the lobby to the board and the replay (switch `tower_classes`), with the keyboard, a gamepad
 * and a finger, in both languages. Needs a build (`pnpm build`).
 *   node scripts/verify/tower-choice.mjs [--callings sword,fist,seal] [--ways keyboard,gamepad,touch] [--langs en,vi] [--parts walk,title,trial,first] [--port 4394]
 * `walk` is all of that, one browser of its own for each. `trial` is the trial of the day with each: the same for all three, and a board of the
 * day for each beside that of everybody. `first` measures how long it takes from the choice to the first floor on a slow
 * line, and that the page says how far the download is. `title` is the walk as far as the boards on the page that stands there without the
 * lobby, which has English around the Vietnamese names. Pictures are left in artifacts/tower-choice.
 * The board is one in memory, and its clock is put forward by whatever a fight has left out. */
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { chromium } from 'playwright';
import { preview } from 'vite';

const { values } = parseArgs({
  options: {
    callings: { type: 'string', default: 'sword,fist,seal' }, ways: { type: 'string', default: 'keyboard,gamepad,touch' }, langs: { type: 'string', default: 'en,vi' },
    parts: { type: 'string', default: 'walk,title,trial,first' }, port: { type: 'string', default: '4394' },
  },
});
const [callings, ways, langs, parts] = [values.callings, values.ways, values.langs, values.parts].map((list) => list.split(','));
const out = 'artifacts/tower-choice';
mkdirSync(out, { recursive: true });
const WORDS = {
  en: { sword: 'Swordsman', fist: 'Brawler', seal: 'Seal Master', enter: /^Enter the Tower/, trial: /^Trial of the day/, take: 'Take the trial', all: 'Everybody', board: 'Leaderboard', watch: 'Watch replay' },
  vi: { sword: 'Kiếm Sĩ', fist: 'Võ phu', seal: 'Trận sư', enter: /^Vào Tháp/, trial: /^Nhật Luyện/, take: 'Vào thử thách', all: 'Tất cả', board: 'Bảng xếp hạng', watch: 'Xem lại lượt này' },
};
const SIZE = { keyboard: [1280, 720], gamepad: [1280, 720], touch: [844, 390] };
/** Where he chooses. Without the switch `hub` the title has the choice, and there is no page of his runs. */
const PLACES = {
  lobby: { tries: 'tower_classes,hub,languages', page: '.lobby', how: '.lobby__calling' },
  title: { tries: 'tower_classes', page: '.title', how: '.title__calling' },
};
/** Bytes a second and milliseconds of a telephone on a poor day. */
const POOR = { speed: 200_000, latency: 150 };

process.env.BOARD_FILE = ':memory:';
let ahead = 0;
const { now } = Date;
Date.now = () => now() + ahead;
const server = await preview({ logLevel: 'error', preview: { host: '127.0.0.1', port: Number(values.port) } });
const troubles = [];
let browser;

async function open({ way = 'keyboard', lang = 'en', kept = {}, place = 'lobby' } = {}) {
  const [width, height] = SIZE[way];
  const context = await browser.newContext({ viewport: { width, height }, locale: lang, ...(way === 'touch' && { hasTouch: true, isMobile: true, deviceScaleFactor: 1 }) });
  const page = await context.newPage();
  page.setDefaultTimeout(30000);
  page.on('pageerror', (e) => troubles.push('Page: ' + e.message));
  page.on('console', (m) => ['error', 'warning'].includes(m.type()) && !/GPU stall|swiftshader/i.test(m.text()) && troubles.push(m.text().slice(0, 300)));
  await page.addInitScript((all) => {
    for (const [key, value] of Object.entries(all)) if (localStorage.getItem(key) === null) localStorage.setItem(key, value);
  }, { 'hon-kiem.settings': JSON.stringify({ version: 1, chosen: { quality: 'low' } }), ...kept });
  await page.goto(`${server.resolvedUrls.local[0]}?automation&try=${PLACES[place].tries}`);
  await page.waitForFunction(() => window.__HON_KIEM__?.hud.get().screen === 'title');
  return page;
}

const PAD = { south: 0, west: 2, up: 12, down: 13, left: 14, right: 15 };
/** How each of them presses a button that is in sight. The keyboard and a gamepad have to walk there first. */
async function handsOf(page, way) {
  if (way === 'touch') return { press: (button) => button.tap() };
  if (way === 'keyboard') return { press: (button) => walkTo(page, button, () => page.keyboard.press('Tab')).then(() => page.keyboard.press('Enter')) };
  await page.evaluate(() => {
    window.__PAD__ = { id: 'Xbox Wireless Controller (STANDARD GAMEPAD)', index: 0, connected: true, mapping: 'standard', timestamp: 0, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 })) };
    navigator.getGamepads = () => [window.__PAD__, null, null, null];
  });
  const hold = (name, pressed) => page.evaluate(([at, pressed]) => void Object.assign(window.__PAD__.buttons[at], { pressed, value: Number(pressed) }), [PAD[name], pressed]);
  const drawn = () => page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
  const push = async (name) => {
    await hold(name, true);
    await drawn();
    await hold(name, false);
    await drawn();
    await page.waitForTimeout(120);
  };
  /** The way to a button as `walk` in src/ui/screens/Menu.tsx has it: to the sides within a group, and up and down from row to row. */
  const towards = (button) =>
    button.evaluate((node) => {
      const at = document.activeElement;
      const after = !!(at.compareDocumentPosition(node) & Node.DOCUMENT_POSITION_FOLLOWING);
      const group = at.closest('[role="group"]');
      return group && group === node.closest('[role="group"]') ? (after ? 'right' : 'left') : after ? 'down' : 'up';
    });
  return { hold, push, press: (button) => walkTo(page, button, async () => push(await towards(button))).then(() => push('south')) };
}
async function walkTo(page, button, step) {
  await button.waitFor();
  for (let i = 0; i < 90; i++) {
    if (await button.evaluate((node) => node === document.activeElement)) return;
    await step();
  }
  assert.fail(`"${await button.innerText()}" cannot be reached`);
}

const state = (page) =>
  page.evaluate(() => {
    const { hud, sim } = window.__HON_KIEM__;
    const { entry, best } = hud.get();
    return { entry, best, fights: sim.state.calling, wave: sim.state.wave.number };
  });
const until = (page, test, given) => page.waitForFunction(test, given, { timeout: 60000 });
const named = (within, name) => within.getByRole('button', { name, exact: typeof name === 'string' }).first();

/** Some steps and blows of a real hand, and what has come of them. */
async function fight(page, way, { hold, push }) {
  await page.evaluate(() => {
    const { app } = window.__HON_KIEM__;
    window.told = [];
    const react = app.react.bind(app);
    app.react = (event) => (window.told.push(event.type), react(event));
  });
  const from = await page.evaluate(() => window.__HON_KIEM__.sim.state.player.x);
  if (way === 'keyboard') {
    await page.keyboard.down('KeyD');
    await page.keyboard.down('KeyJ');
    await page.waitForTimeout(1500);
    await page.keyboard.up('KeyD');
    await page.keyboard.up('KeyJ');
    await page.keyboard.press('Space');
  } else if (way === 'gamepad') {
    const lean = (x) => page.evaluate((x) => void (window.__PAD__.axes = [x, 0, 0, 0]), x);
    await lean(1);
    await hold('west', true);
    await page.waitForTimeout(1500);
    await lean(0);
    await hold('west', false);
    await push('south');
  } else {
    const cdp = await page.context().newCDPSession(page);
    const y = SIZE.touch[1] - 110;
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 150, y }] });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 210, y }] });
    await page.waitForTimeout(1500);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  }
  await page.waitForTimeout(500);
  return page.evaluate((from) => ({ moved: Math.abs(window.__HON_KIEM__.sim.state.player.x - from), told: [...new Set(window.told)] }), from);
}

/** He stands there until he falls, as fast as the page can work it out, and the clock of the board goes with it. */
async function falls(page) {
  for (let i = 0; i < 300; i++) {
    const { left, over } = await page.evaluate(() => {
      const { app, sim } = window.__HON_KIEM__;
      const from = sim.state.time,
        began = performance.now();
      for (let i = 0; i < 300 && sim.state.phase === 'playing'; i++) app.frame(1 / 60, false);
      return { left: sim.state.time - from - (performance.now() - began) / 1000, over: sim.state.phase !== 'playing' };
    });
    ahead += Math.max(0, left * 1000);
    if (over) return until(page, () => window.__HON_KIEM__.hud.get().screen === 'dead');
  }
  assert.fail('He does not fall');
}

/** Lines that reach beyond the screen on either side. */
const cut = (page) =>
  page.evaluate(() =>
    [...document.querySelectorAll('body *')]
      .filter((node) => !node.children.length && node.textContent.trim() && !node.closest('[inert], .sr-only') && node.checkVisibility({ opacityProperty: true, visibilityProperty: true }))
      .filter((node) => {
        const { left, right } = node.getBoundingClientRect();
        return left < -1 || right > innerWidth + 1;
      })
      .map((node) => node.textContent.trim().slice(0, 40)),
  );

async function walkThrough(calling, way, lang, place) {
  const says = place === 'title' ? { ...WORDS.en, enter: /^Infinite Tower/ } : WORDS[lang];
  const page = await open({ way, lang, place });
  const hands = await handsOf(page, way);
  const shot = (name) => page.screenshot({ path: `${out}/${name}-${calling}-${way}-${place === 'title' ? place : lang}.png` });
  const look = async (name) => {
    await page.waitForTimeout(500);
    await shot(name);
    assert.deepEqual(await cut(page), [], name);
  };

  // --- Choosing: one press, and a line that says how he plays ---
  const lobby = page.locator(PLACES[place].page);
  if (calling !== 'sword') await hands.press(named(lobby, says[calling]));
  await until(page, (id) => window.__HON_KIEM__.sim.state.calling === id && !window.__HON_KIEM__.hud.get().awaits, calling);
  const line = await lobby.locator(`${PLACES[place].how} [role=status]`).innerText();
  assert.ok(line.length > 20 && line.length < 140, line);
  await page.waitForTimeout(700);
  await look(`1-${place}`);
  await hands.press(named(lobby, says.enter));
  await until(page, () => window.__HON_KIEM__.hud.get().screen === 'playing' && window.__HON_KIEM__.sim.state.tick > 10);
  assert.equal((await state(page)).fights, calling);

  // --- Playing and falling ---
  const { moved, told } = await fight(page, way, hands);
  assert.ok(moved > 0.5, `${calling} ${way}: went ${moved} m`);
  await shot('2-fight');
  await falls(page);
  // The buttons wait until the last blow has been seen.
  await page.waitForTimeout(1300);
  const menu = page.locator('.fallen');
  await menu.locator('.line__field').fill(`${says[calling].slice(0, 4)} ${way} ${place === 'title' ? place : lang}`.slice(0, 16));
  await (way === 'keyboard' ? page.keyboard.press('Enter') : hands.press(menu.locator('.line button')));
  await until(page, () => ['placed', 'refused'].includes(window.__HON_KIEM__.hud.get().entry.state));
  const { entry, wave } = await state(page);
  assert.equal(entry.state, 'placed', JSON.stringify(entry));
  assert.equal(entry.standing.own.calling, calling);
  await look('3-fallen');

  // --- The board of everybody, and the one of his own ---
  await hands.press(named(menu, says.board));
  const mine = page.locator('.ladder__row--you').first();
  await mine.waitFor();
  assert.equal(await mine.locator('.calling-sign').getAttribute('data-of'), calling);
  await look('4-board');
  await hands.press(named(page.locator('.ladder__callings'), says[calling]));
  await until(page, (id) => window.__HON_KIEM__.hud.get().ladder.calling === id, calling);
  await mine.waitFor();
  await page.waitForTimeout(400);
  const signs = await page.locator('.ladder__row .calling-sign').evaluateAll((all) => [...new Set(all.map((sign) => sign.dataset.of))]);
  assert.deepEqual(signs, [calling]);
  await look('5-own-board');

  // --- The replay ---
  await page.evaluate(() => window.__HON_KIEM__.app.toTitle());
  await until(page, () => window.__HON_KIEM__.hud.get().screen === 'title');
  assert.equal((await state(page)).best?.wave, wave);
  if (place === 'title') await look('6-title');
  else await replays();
  await page.context().close();
  const { all, own } = entry.standing;
  return { place, calling, way, lang, floor: wave, all: `${all.place}/${all.total}`, own: `${own.all.place}/${own.all.total}`, events: told.length };

  async function replays() {
    await page.evaluate(() => window.__HON_KIEM__.app.openPage('records', 'runs'));
    const sheet = page.locator('.hub-page:not([inert])');
    await hands.press(sheet.locator('summary').filter({ has: page.locator('.calling-sign') }).first());
    await look('6-journal');
    await hands.press(named(sheet, says.watch));
    await until(page, () => window.__HON_KIEM__.hud.get().screen === 'replay' && window.__HON_KIEM__.sim.state.tick > 60);
    assert.equal((await state(page)).fights, calling);
    await page.waitForTimeout(600);
    await shot('7-replay');
  }
}

async function walk(place) {
  const rows = [];
  for (const lang of place === 'title' ? ['en'] : langs) for (const calling of callings) for (const way of ways) rows.push(await walkThrough(calling, way, lang, place));
  console.table(rows);
}

/** The trial of the day, taken by all three on one day: what they meet is the same, and each has a board of the day of its own. */
async function trial() {
  const rows = [];
  for (const lang of langs) {
    const says = WORDS[lang];
    for (const calling of callings) {
      const page = await open({ way: 'touch', lang });
      const lobby = page.locator('.lobby');
      if (calling !== 'sword') await named(lobby, says[calling]).tap();
      await until(page, (id) => window.__HON_KIEM__.sim.state.calling === id && !window.__HON_KIEM__.hud.get().awaits, calling);
      await named(lobby, says.trial).tap();
      const take = named(page.locator('.daily'), says.take);
      await take.waitFor();
      await page.waitForTimeout(500);
      await page.screenshot({ path: `${out}/trial-1-terms-${calling}-${lang}.png` });
      await take.scrollIntoViewIfNeeded();
      await take.tap();
      await until(page, () => window.__HON_KIEM__.hud.get().screen === 'playing' && window.__HON_KIEM__.sim.state.tick > 10);
      const met = await page.evaluate(() => {
        const { hud, sim } = window.__HON_KIEM__;
        return { trial: hud.get().onTrial, seed: hud.get().daily.seed, calling: sim.state.calling, biome: sim.state.biome, omen: sim.state.omen?.id ?? null };
      });
      assert.ok(met.trial);
      assert.equal(met.calling, calling);
      await falls(page);
      await page.waitForTimeout(1300);
      const menu = page.locator('.fallen');
      await menu.locator('.line__field').fill(`Day ${says[calling].slice(0, 4)} ${lang}`);
      await menu.locator('.line button').tap();
      await until(page, () => ['placed', 'refused'].includes(window.__HON_KIEM__.hud.get().entry.state));
      assert.equal((await state(page)).entry.state, 'placed');
      await named(menu, says.board).tap();
      await page.locator('.ladder__row--you').first().waitFor();
      const signs = () => page.locator('.ladder__row .calling-sign').evaluateAll((all) => all.map((sign) => sign.dataset.of));
      const everybody = await signs();
      await page.waitForTimeout(400);
      await page.screenshot({ path: `${out}/trial-2-board-${calling}-${lang}.png` });
      await named(page.locator('.ladder__callings'), says[calling]).tap();
      await until(page, (id) => window.__HON_KIEM__.hud.get().ladder.board?.calling === id, calling);
      const own = await signs();
      assert.ok(own.length && own.every((of) => of === calling), `${own}`);
      const span = await page.evaluate(() => window.__HON_KIEM__.hud.get().ladder.span);
      await page.waitForTimeout(400);
      await page.screenshot({ path: `${out}/trial-3-own-board-${calling}-${lang}.png` });
      rows.push({ calling, lang, seed: met.seed, biome: met.biome, omen: met.omen, span, everybody: everybody.length, own: own.length });
      await page.context().close();
    }
  }
  console.table(rows);
  assert.equal(new Set(rows.map(({ seed, biome, omen }) => `${seed} ${biome} ${omen}`)).size, 1, 'Not the same trial for all');
  assert.equal(rows.at(-1).everybody, rows.length);
}

/** From the choice to the first floor on a poor line, once the title is there and everything for the swordsman with it. */
async function first() {
  const rows = [];
  for (const calling of callings) {
    const page = await open({ way: 'touch' });
    await until(page, () => window.__HON_KIEM__.app.complete);
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Network.enable');
    await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: POOR.latency, downloadThroughput: POOR.speed, uploadThroughput: POOR.speed });
    await page.evaluate(() => {
      const { hud } = window.__HON_KIEM__;
      window.shown = [];
      hud.subscribe(() => {
        const { awaits, preparing } = hud.get();
        if (awaits && preparing !== window.shown.at(-1)) window.shown.push(preparing);
      });
      performance.clearResourceTimings();
    });
    const from = now();
    await named(page.locator('.lobby'), WORDS.en[calling]).tap();
    await named(page.locator('.lobby'), WORDS.en.enter).tap();
    if (calling !== 'sword') {
      await page.waitForTimeout(1500);
      await page.screenshot({ path: `${out}/first-${calling}.png` });
    }
    await until(page, () => window.__HON_KIEM__.hud.get().screen === 'playing' && !window.__HON_KIEM__.hud.get().awaits && window.__HON_KIEM__.sim.state.tick > 10);
    const seconds = (now() - from) / 1000;
    const { shown, bytes } = await page.evaluate(() => ({ shown: window.shown, bytes: performance.getEntriesByType('resource').reduce((sum, r) => sum + r.encodedBodySize, 0) }));
    rows.push({ calling, seconds: +seconds.toFixed(1), kB: Math.round(bytes / 1000), line: +(bytes / POOR.speed).toFixed(1), shown: shown.length });
    if (calling !== 'sword') assert.ok(shown.some((text) => /\d+%/.test(text)), `Nothing says how far the download of ${calling} is: ${shown}`);
    await page.context().close();
  }
  console.table(rows);
  const [sword] = rows;
  for (const { calling, seconds, line } of rows) assert.ok(seconds < sword.seconds + line + 3, `${calling} takes ${seconds} s, of which ${line} s are the download`);
}

try {
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM, args: ['--enable-gpu', '--ignore-gpu-blocklist'] });
  const all = { walk: () => walk('lobby'), title: () => walk('title'), trial, first };
  for (const part of parts) {
    const from = now();
    await all[part]();
    console.log(`${part} ${((now() - from) / 1000).toFixed(1)} s`);
  }
  assert.deepEqual([...new Set(troubles)], []);
} finally {
  await browser?.close();
  await server.close();
}
