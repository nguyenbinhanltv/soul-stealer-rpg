/** Each calling of the Tower from the choice in the lobby to the board and the replay (switch `tower_classes`), with the keyboard, a gamepad
 * and a finger, in both languages. Needs a build (`pnpm build`), and for the title in `title` and `room` another one in which nobody has
 * the lobby: `VITE_DESKTOP=1 pnpm exec vite build --outDir artifacts/title-web`, or the folder that `--title` names.
 *   node scripts/verify/tower-choice.mjs [--callings sword,fist,seal] [--ways keyboard,gamepad,touch] [--langs en,vi] [--parts room,walk,title,trial,first] [--port 4394]
 * `walk` is all of that, one browser of its own for each. `trial` is the trial of the day with each: the same for all three, and a board of the
 * day for each beside that of everybody. `first` measures how long it takes from the choice to the first floor on a slow
 * line, and that the page says how far the download is. `title` is the walk as far as the boards on the page that stands there without the
 * lobby, which has English around the Vietnamese names. `room` measures whether all of it has its place on a desktop and on phones: the
 * title under a notice and while somebody is fetched, the board of many lines with his own far down, the book of souls, and the arms in
 * the lobby. Pictures are left in artifacts/tower-choice.
 * The board is one in memory, and its clock is put forward by whatever a fight has left out. */
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { chromium } from 'playwright';
import { preview } from 'vite';

const { values } = parseArgs({
  options: {
    callings: { type: 'string', default: 'sword,fist,seal' }, ways: { type: 'string', default: 'keyboard,gamepad,touch' }, langs: { type: 'string', default: 'en,vi' },
    parts: { type: 'string', default: 'room,walk,title,trial,first' }, port: { type: 'string', default: '4394' },
    title: { type: 'string', default: 'artifacts/title-web' },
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
/** Where he chooses. Without the lobby the title has the choice, and there is no page of his runs. */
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
const serve = (more) => preview({ logLevel: 'error', preview: { host: '127.0.0.1', port: Number(values.port) }, ...more });
const servers = { lobby: await serve() };
if (parts.some((part) => ['room', 'title'].includes(part))) servers.title = await serve({ build: { outDir: values.title } });
const troubles = [];
let browser;

async function open({ way = 'keyboard', lang = 'en', kept = {}, place = 'lobby', size = SIZE[way] } = {}) {
  const [width, height] = size;
  const context = await browser.newContext({ viewport: { width, height }, locale: lang, ...(way === 'touch' && { hasTouch: true, isMobile: true, deviceScaleFactor: 1 }) });
  const page = await context.newPage();
  page.setDefaultTimeout(30000);
  page.on('pageerror', (e) => troubles.push('Page: ' + e.message));
  page.on('console', (m) => ['error', 'warning'].includes(m.type()) && !/GPU stall|swiftshader/i.test(m.text()) && troubles.push(m.text().slice(0, 300)));
  await page.addInitScript((all) => {
    for (const [key, value] of Object.entries(all)) if (localStorage.getItem(key) === null) localStorage.setItem(key, value);
  }, { 'hon-kiem.settings': JSON.stringify({ version: 1, chosen: { quality: 'low' } }), ...kept });
  await page.goto(`${servers[place].resolvedUrls.local[0]}?automation&try=${PLACES[place].tries}`);
  await page.waitForFunction(() => window.__HON_KIEM__?.hud.get().screen === 'title');
  await page.locator(PLACES[place].page).waitFor();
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
/** Whoever was chosen stands there. That he is still on his way the game says with the next frame. */
async function stands(page, calling) {
  await until(page, (id) => window.__HON_KIEM__.sim.state.calling === id, calling);
  await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
  await until(page, () => !window.__HON_KIEM__.hud.get().awaits);
}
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

/** Marks from duels with everybody, which open all the arms there are, and a page of the book for everybody he has met. */
const FOES = ['husk', 'wisp', 'kasa', 'brute', 'gate', 'warden', 'toad', 'spider', 'mada', 'rival', 'dragon', 'giant', 'fox'];
const RICH = {
  'hon-kiem.duels': JSON.stringify(Object.fromEntries(FOES.map((kind) => [kind, { time: 9.5, unscathed: true }]))),
  'hon-kiem.souls': JSON.stringify({ foes: Object.fromEntries(FOES.map((kind) => [kind, 9])), blades: { slash: 5, pierce: 5, crush: 5 } }),
};
const PHONES = [[844, 390], [568, 320], [390, 844], [360, 640]];
const wayOf = ([width]) => (width < 1000 ? 'touch' : 'keyboard');

async function room() {
  for (const size of [[1280, 720], [1024, 768], ...PHONES]) {
    await titleHasRoom(size);
    await boardHasRoom(size);
  }
  for (const size of [[1280, 720], ...PHONES]) await bookHasRoom(size);
  for (const lang of langs) await armsHaveRoom(lang);
}

/** Every button of the title is on the page and none lies over another, whatever notice stands there. On a desktop none of them moves with
 * the choice, and nowhere does while somebody is on his way, of whom the row of the choice tells. */
async function titleHasRoom(size) {
  const at = size.join('x');
  for (const kept of [{}, RICH]) {
    const page = await open({ way: wayOf(size), place: 'title', size, kept });
    await until(page, () => window.__HON_KIEM__.app.complete);
    const places = () =>
      page.locator('.title button').evaluateAll((all) =>
        all.filter((button) => button.checkVisibility()).map((button) => {
          const { left, top, right, bottom } = button.getBoundingClientRect();
          return { name: (button.getAttribute('aria-label') ?? button.innerText).replace(/\s+/g, ' ').trim(), box: [left, top, right, bottom].map(Math.round) };
        }));
    const fits = (buttons, when) => {
      for (const { name, box: [left, top, right, bottom] } of buttons) {
        assert.ok(left >= 0 && top >= 0 && right <= size[0] && bottom <= size[1], `${at} ${when}: "${name}" is off the page, ${[left, top, right, bottom]}`);
        // The targets of a row may touch, and a little of the air around the words may be shared.
        for (const { name: other, box } of buttons) if (other !== name) assert.ok(Math.min(right, box[2]) - Math.max(left, box[0]) < 14 || Math.min(bottom, box[3]) - Math.max(top, box[1]) < 14, `${at} ${when}: "${name}" lies over "${other}"`);
      }
    };
    /** Whatever all three have: neither the arms nor the notice. */
    const steady = (buttons) => JSON.stringify(buttons.filter(({ name }) => /^(Infinite|Open|Swords|Brawl|Seal|Xuân|Hạ|Thu|Đông)/.test(name)));
    const first = {};
    for (const calling of Object.keys(WORDS.en).slice(0, 3)) {
      await page.evaluate((id) => window.__HON_KIEM__.app.setCalling(id), calling);
      await stands(page, calling);
      for (const notice of ['none', 'renewed', 'outdated']) {
        await page.evaluate((notice) => window.__HON_KIEM__.hud.set({ renewed: notice === 'renewed', outdated: notice === 'outdated' }), notice);
        await page.waitForTimeout(400);
        const told = notice === 'outdated' || (notice === 'renewed' && calling !== 'sword');
        const buttons = await places();
        assert.equal(buttons.some(({ name }) => name.startsWith('Load the')), told, `${at} ${calling} ${notice}`);
        fits(buttons, `${calling} ${notice}`);
        if (size[0] > 1000) assert.equal(steady(buttons), (first[notice] ??= steady(buttons)), `${at} ${notice}: the title moves with ${calling}`);
        if (calling === 'seal' || (kept === RICH && calling === 'sword')) await page.screenshot({ path: `${out}/room-title-${at}-${calling}-${notice}.png` });
      }
    }
    await page.context().close();
  }

  // Somebody whose files take their time.
  const page = await open({ way: wayOf(size), place: 'title', size });
  await until(page, () => window.__HON_KIEM__.app.complete);
  let come;
  const held = new Promise((done) => (come = done));
  await page.route(/\.glb/, async (route) => (await held, route.continue()));
  // The line may grow to the right with what it says. What he presses stays, and so does all that is below it.
  const place = async () => {
    const lines = await Promise.all(['.title__calling [role=status]', '.title__calling'].map((each) => page.locator(each).boundingBox()));
    const buttons = await page.locator('.title__start button:visible').evaluateAll((all) => all.map((one) => JSON.stringify(one.getBoundingClientRect())));
    assert.ok(buttons.length > 3, `${at}: nothing to press on the title`);
    return JSON.stringify([lines.map(({ x, y, height }) => [x, y, height]), buttons]);
  };
  const before = await place();
  await named(page.locator('.title'), WORDS.en.fist).click();
  await page.locator('.calling__comes').waitFor();
  await page.waitForTimeout(900);
  // Held upright the list of controls stands below it, and is longer for the swordsman. Only the desktop build has this title, and no phone has that.
  if (size[0] > size[1]) assert.equal(await place(), before, `${at}: the choice moves while somebody is on his way`);
  assert.ok(!(await page.locator('.awaits').isVisible()), `${at}: how far he is stands on the title twice`);
  await page.screenshot({ path: `${out}/room-await-${at}.png` });
  await named(page.locator('.title'), /^Infinite Tower/).click();
  await page.locator('.awaits').waitFor();
  come();
  await until(page, () => !window.__HON_KIEM__.hud.get().awaits && window.__HON_KIEM__.sim.state.tick > 10);
  await page.context().close();
}

/** A board of sixty with him in the middle: it opens on his line, and the tabs of the callings are in sight all the same. */
async function boardHasRoom(size) {
  const at = size.join('x');
  const page = await open({ way: wayOf(size), place: 'title', size });
  await page.route('**/api/scores?**', async (route) => {
    const asked = new URL(route.request().url()).searchParams, span = asked.get('span'), calling = asked.get('calling');
    const rows = Array.from({ length: 50 }, (_, i) => ({
      place: i + 1, name: `Player ${i + 1}`, wave: 40 - (i >> 1), points: 9000 - i * 50, kills: 300, time: 900 + i, at: now(), you: i === 24,
      details: { calling: calling ?? ['sword', 'fist', 'seal'][i % 3], season: 'spring', omen: null, bosses: 3, blades: [], blessings: {} },
    }));
    const week = span === 'week' ? '2026-12-28' : null, day = span === 'day' ? '2026-12-30' : null;
    await route.fulfill({ json: { span, calling, week, day, earlier: week && '2026-12-21', later: null, callings: ['sword', 'fist', 'seal'], total: 60, rows, you: rows[24] } });
  });
  await until(page, () => window.__HON_KIEM__.hud.get().taken);
  for (const span of ['all', 'week', 'day']) {
    await page.evaluate((span) => window.__HON_KIEM__.app.openLadder(span), span);
    await page.locator('.ladder__row--you').first().waitFor();
    await page.waitForTimeout(700);
    const [tabs, list, mine] = await Promise.all(['.ladder__callings', '.ladder__list', '.ladder__row--you'].map((of) => page.locator(of).first().boundingBox()));
    const when = `${at} ${span}: ${JSON.stringify({ tabs, list, mine })}`;
    assert.ok(tabs.y >= 0 && tabs.y + tabs.height <= size[1], `The tabs are out of sight at ${when}`);
    assert.ok(tabs.y + tabs.height <= list.y + 1, `The tabs lie over the list at ${when}`);
    assert.ok(mine.y >= list.y - 1 && mine.y + mine.height <= list.y + list.height + 1, `His own line is out of sight at ${when}`);
    await page.screenshot({ path: `${out}/room-board-${at}-${span}.png` });
  }
  await named(page.locator('.ladder__callings'), WORDS.en.fist).click();
  await until(page, () => window.__HON_KIEM__.hud.get().ladder.board?.calling === 'fist');
  await page.context().close();
}

/** Whoever has no blades reads that he crosses swords as the swordsman, and no page of the book is higher for that. */
async function bookHasRoom(size) {
  const at = size.join('x');
  const page = await open({ way: wayOf(size), place: 'title', size, kept: RICH });
  const tops = {};
  for (const calling of ['sword', 'fist']) {
    // In the book the foes have the pond, so he chooses outside.
    await page.evaluate((id) => {
      const { app, hud } = window.__HON_KIEM__;
      if (hud.get().screen === 'record') app.closeRecord();
      app.setCalling(id);
    }, calling);
    await stands(page, calling);
    for (const kind of FOES) {
      await page.evaluate((kind) => {
        const { app } = window.__HON_KIEM__;
        app.openRecord({ sort: 'foe', kind });
        app.readPage({ sort: 'foe', kind });
      }, kind);
      await page.waitForTimeout(120);
      const sheet = page.locator('.record__page');
      assert.equal(await sheet.locator('.settings__hint').count(), calling === 'sword' ? 0 : 1);
      const { y } = await sheet.locator('.record__title').boundingBox();
      const end = await sheet.locator('p, dd, button').evaluateAll((all) => Math.max(...all.filter((one) => one.checkVisibility()).map((one) => one.getBoundingClientRect().bottom)));
      if (calling === 'sword') tops[kind] = [y, end];
      // The arms ahead of him are not there for the others, so theirs may also be lower.
      else assert.ok(y >= Math.min(tops[kind][0], 0) - 1 && end <= Math.max(tops[kind][1], size[1]) + 1, `${at}: the page of ${kind} goes from ${y} to ${end}, that of the swordsman from ${tops[kind]}`);
    }
    await page.screenshot({ path: `${out}/room-book-${at}-${calling}.png` });
  }
  await page.context().close();
}

/** In the lobby all of the words beside the arms can be read, and not only what a row of the choice leaves of them. */
async function armsHaveRoom(lang) {
  for (const size of [[1280, 720], [1100, 680], [1440, 900]]) {
    const page = await open({ size, lang, kept: RICH });
    const label = page.locator('.lobby__arms .lobby__label');
    await label.waitFor();
    const { width, wants, height, high } = await label.evaluate((node) => ({ width: node.clientWidth, wants: node.scrollWidth, height: node.clientHeight, high: node.scrollHeight }));
    assert.ok(wants <= width && high <= height, `${size} ${lang}: the arms want ${wants} x ${high} and have ${width} x ${height}`);
    await page.screenshot({ path: `${out}/room-arms-${size.join('x')}-${lang}.png` });
    await page.context().close();
  }
}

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
  await stands(page, calling);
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
      await stands(page, calling);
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
  const all = { room, walk: () => walk('lobby'), title: () => walk('title'), trial, first };
  for (const part of parts) {
    const from = now();
    await all[part]();
    console.log(`${part} ${((now() - from) / 1000).toFixed(1)} s`);
  }
  assert.deepEqual([...new Set(troubles)], []);
} finally {
  await browser?.close();
  for (const server of Object.values(servers)) await server.close();
}
