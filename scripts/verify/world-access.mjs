/** The open world for whoever plays it another way: with keys of his own, with a gamepad, with less motion. And what
 * may stand in front of the warning of Thạch Vệ. HK_PARTS picks some of `keys`, `pad`, `glass`,
 * `groups`, `calm` and `warning`. */
import assert from 'node:assert/strict';
import { setTimeout as wait } from 'node:timers/promises';
import { orphaned } from './finger.mjs';
import { approved, launch, watched } from './world-browser.mjs';
import { until } from './world-fixture.mjs';
import { read } from './world-bots.mjs';
import { key, slotKeys } from '../../src/world/protocol.ts';
import { offset, places } from '../../src/world/shore.ts';

const f = await launch({ features: 'all' }),
  players = [];
/** The parts share one connection to the database, and that takes one question at a time. */
let queue = Promise.resolve();
const inTurn = (job) => (queue = queue.then(job, job));
const quests = ['shrine', 'bridge', 'bamboo', 'gate', 'ferry', 'lake'];
const create = (name, place, change = {}) =>
  inTurn(async () => {
    const guest = await f.server.create(name, place, quests);
    const strong = { xp: 60000, ash: 4000, linked: true, rootKnown: true, ...change };
    await f.db.connection.query('UPDATE world_character SET hero=hero || $1::jsonb WHERE id=$2', [strong, guest.id]);
    return guest;
  });
/** What the page asks the server for, and what the server lets him do. */
const heard = (page, to) =>
  page.on('websocket', (ws) =>
    ws.on('framesent', ({ payload }) => {
      const sent = JSON.parse(payload);
      if (sent.op === 'input') to.push(sent.data);
    }),
  );
async function enter(guest, { prepare, on = f, ...options } = {}) {
  const sent = [];
  const p = await on.play(guest, {
    ...options,
    prepare: async (page) => {
      heard(page, sent);
      await watched(page);
      await prepare?.(page);
    },
  });
  p.sent = sent;
  p.panel = p.page.locator('.world-panel');
  p.page.setDefaultTimeout(8000);
  players.push(p);
  return p;
}
const names = (name) => ({ name, exact: true });
const gone = (panel) => panel.waitFor({ state: 'detached', timeout: 4000 });
const titled = (p, title) => p.panel.locator('.menu__title').getByText(title, { exact: true }).waitFor();
/** A button is read once in every picture, so one that is let go before the next picture was never down. */
const drawn = (page) => page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
/** What the page asks for when he does it. The blades fly from the second of the four slots, wherever its key lies. */
const bits = { ...key, cast: slotKeys.e };
/** Everything a swordsman can do with one button, by what the server or the page makes of it. */
const moves = (p) => ({
  slash: () => /^(slash_|guard)/.test(p.self.anim),
  dash: () => p.frame.dash > 0,
});

const parts = {
  /** Chosen in the settings of the lake game, which are the same here, and played with in the open world. Somebody who comes back
   * when the switch `keys` has been opened still has all of them. Then changed and taken back on the page of the open world. */
  async keys() {
    const guest = await create('Khải Phím', { x: places.dummy.x, z: places.dummy.z + 1.5 });
    const TRY = 'hon-kiem.try';
    const shut = (page) => page.addInitScript((kept) => location.protocol === 'http:' && (sessionStorage.getItem(kept) ?? sessionStorage.setItem(kept, '-keys')), TRY);
    const p = await enter(guest, { lobby: true, width: 1100, height: 680, prepare: shut });
    const { page, panel, sent } = p;
    await page.locator('.lobby__groups').getByRole('button', { name: /Trình đơn|Menu/ }).click();
    await page.locator('.page-ways').getByRole('button', { name: /^(Cài đặt|Settings)/ }).click();
    const list = page.locator('.keys__one');
    const choose = async (name, code) => {
      await list.filter({ hasText: new RegExp('^(' + name + ')') }).click();
      await page.keyboard.press(code);
      await page.locator('.keys__ask').waitFor({ state: 'detached' });
    };
    await choose('Chém|Slash', 'KeyH');
    await choose('Đi lên|Forward', 'KeyT');
    await choose('Lướt|Dash', 'KeyG');
    await choose('Kiếm Luân|Blade wheel', 'KeyZ');
    // This one is taken, so the two change places.
    await choose('Phi kiếm|Volley', 'KeyF');
    await page.getByText(/^(Bật, tắt tự đánh giờ ở phím E|Auto attack on, off is on E now)/).waitFor();
    for (let i = 0; i < 2; i++) await page.keyboard.press('Escape');
    await page.locator('.lobby:not([inert]) .lobby__modes').getByRole('button', { name: /^(Thế Giới Mở|Open World)/ }).click();
    await page.locator('.lobby .button--primary').click();
    const arrived = async () => {
      // From the lobby he brings the Tower along, which takes its time beside three other pages.
      await page.locator('.world .vitals').waitFor({ timeout: 30000 });
      await page.locator('.lobby').waitFor({ state: 'detached' });
      await until(() => p.self && p.frame, 'No controlled actor');
    };
    await arrived();
    const hints = () => page.locator('.arsenal').innerText();
    const told = async () => {
      const said = (await hints()).replace(/\s+/g, ' ');
      for (const [word, letter] of [['Lướt', 'G'], ['Phi kiếm', 'F'], ['Chém / Đỡ', 'H']])
        assert(said.includes(letter + ' ' + word) || said.includes(word + ' ' + letter), word + ' in ' + said);
    };
    /** What this key asks the server for. Beside three other pages the answer can take longer than half a second. */
    const press = async (code) => {
      sent.length = 0;
      await page.keyboard.press(code, { delay: 60 });
      await wait(500);
      for (let i = 0; i < 15 && !sent.some(({ keys }) => keys); i++) await wait(100);
      return sent.reduce((all, { keys }) => all | keys, 0);
    };
    /** How far north holding it leads. */
    const walk = async (code) => {
      const { z } = p.self;
      await page.keyboard.down(code);
      await wait(450);
      await page.keyboard.up(code);
      await wait(250);
      return z - p.self.z;
    };
    const play = async () => {
      await told();
      const { auto } = p.frame;
      assert.equal(await press('KeyE'), key.auto, 'The key that changed places does nothing');
      await until(() => p.frame.auto !== auto, 'The automatic cut did not switch');
      // From here on only his own cuts are seen.
      if (p.frame.auto) {
        await press('KeyE');
        await until(() => !p.frame.auto, 'The automatic cut goes on');
      }
      for (const [name, own, old] of [['slash', 'KeyH', 'KeyJ'], ['dash', 'KeyG', 'Space'], ['cast', 'KeyF', 'KeyK']]) {
        // The second key of the volley stays where it is. The first of each other action is free now, or opens the page
        // that has changed places with it.
        if (name !== 'cast') assert.equal(await press(old), 0, old + ' still means ' + name);
        if (await panel.count()) {
          await page.keyboard.press('Escape');
          await gone(panel);
        }
        const acted = moves(p)[name];
        let seen = false;
        const watch = acted && setInterval(() => (seen ||= acted()), 5);
        const asked = await press(own);
        clearInterval(watch);
        assert.equal(asked, bits[name], own + ' does not mean ' + name);
        if (acted) assert(seen, own + ' reaches the server, but he does not ' + name);
        await wait(900);
      }
      assert(Math.abs(await walk('KeyW')) < 0.05, 'W still leads forward');
      assert((await walk('KeyT')) > 1, 'T does not lead forward');
      assert((await walk('KeyS')) < -1, 'S does not lead back');
      assert((await walk('ArrowUp')) > 1, 'The second key of an action is lost');
      assert((await walk('ArrowDown')) < -1);
      await page.keyboard.press('KeyR');
      await wait(300);
      assert.equal(await panel.count(), 0, 'R still opens the map');
      await page.keyboard.press('KeyZ');
      await titled(p, 'Bến Đèn');
      await page.keyboard.press('Escape');
      await gone(panel);
    };
    await play();
    await p.shot('access-keys-1100');
    // The list of controls names the same keys.
    await page.keyboard.press('Escape');
    await titled(p, 'Thế Giới Mở');
    const rows = await panel.locator('.controls__row').evaluateAll((all) =>
      Object.fromEntries(
        all.map((row) => [
          row.querySelector('dt').textContent,
          [...row.querySelectorAll('kbd')].map((k) => k.textContent),
        ]),
      ),
    );
    assert.deepEqual(rows['Di chuyển'].slice(0, 4), ['T', 'A', 'S', 'D']);
    const first = ['Chém và đỡ', 'Lướt', 'Bản đồ', 'Tự đánh'].map((name) => rows[name][0]);
    assert.deepEqual(first, ['H', 'G', 'Z', 'E']);
    await wait(450);
    await p.shot('access-controls-1100');
    const again = async (layout) => {
      await page.evaluate(([kept, layout]) => sessionStorage.setItem(kept, layout), [TRY, layout]);
      await page.reload();
      await page.locator('form .button--primary').click();
      await arrived();
      assert.equal(await page.locator('.world').getAttribute('data-keys'), layout === 'keys' ? 'true' : null);
      await play();
    };
    await again('keys');
    await p.shot('access-keys-kept-1100');
    await again('-keys');
    await page.keyboard.press('Escape');
    await titled(p, 'Thế Giới Mở');
    await panel.getByRole('button', names('Cài đặt')).click();
    await titled(p, 'Cài đặt');
    const here = panel.locator('.keys__one');
    const cap = (name) => here.filter({ hasText: new RegExp('^' + name) }).locator('.key').innerText();
    const back = async () => {
      await page.locator('.hub-return').click();
      await gone(panel);
    };
    await here.filter({ hasText: /^Lướt/ }).click();
    await page.keyboard.press('KeyB');
    await page.locator('.keys__ask').waitFor({ state: 'detached' });
    assert.equal(await cap('Lướt'), 'B');
    await p.shot('access-keys-page-1100');
    // What becomes of a key is said above the list, and he has to see it beside the last one too.
    await page.setViewportSize({ width: 1280, height: 720 });
    const lowest = here.filter({ hasText: /^Bật, tắt/ });
    const inSight = async (words) => {
      const said = panel.locator('.keys__said').getByText(words);
      await said.waitFor();
      const [text, list, row] = [await said.boundingBox(), await panel.locator('.settings__list').boundingBox(), await lowest.boundingBox()];
      assert(text.y >= list.y - 1 && text.y + text.height <= row.y, 'Out of sight: ' + words);
    };
    await lowest.click();
    await page.keyboard.press('KeyM');
    await inSight('Phím này đã dùng cho việc khác');
    await p.shot('access-keys-taken-1280');
    await page.keyboard.press('KeyB');
    await inSight('Lướt giờ ở phím E.');
    await lowest.click();
    await page.keyboard.press('KeyE');
    await inSight('Lướt giờ ở phím B.');
    await page.setViewportSize({ width: 1100, height: 680 });
    await back();
    assert.equal(await press('KeyG'), 0, 'G still dashes');
    assert.equal(await press('KeyB'), key.dash, 'A key chosen in the open world does nothing there');
    await page.keyboard.press('Escape');
    await titled(p, 'Thế Giới Mở');
    await panel.getByRole('button', names('Cài đặt')).click();
    await panel.getByRole('button', names('Đặt lại tất cả')).click();
    assert.deepEqual([await cap('Lướt'), await cap('Chém'), await cap('Đi lên')], ['Space', 'J', 'W']);
    await back();
    assert.equal(await press('KeyB'), 0, 'B still dashes');
    assert.equal(await press('KeyJ'), key.slash, 'J does not cut again');
    console.log('Keys chosen in either mode act in the open world, the old ones do not, also after a reload');
  },

  /** A gamepad reaches what the keys and the glass reach, and tells its own buttons. */
  async pad() {
    const guest = await create('Khải Tay', { x: places.dummy.x, z: places.dummy.z + 1.5 });
    const p = await enter(guest, { width: 844, height: 390, prepare: gamepad });
    const { page, panel, sent } = p;
    const button = {
      ...{ south: 0, east: 1, west: 2, north: 3, l1: 4, r1: 5, l2: 6, select: 8, start: 9, r3: 11 },
      ...{ up: 12, down: 13, left: 14, right: 15 },
    };
    const hold = (name, on) =>
      page.evaluate(([i, on]) => Object.assign(window.pad.buttons[i], { pressed: on, value: +on }), [button[name], on]);
    const press = async (name, after = 420) => {
      await hold(name, true);
      await Promise.all([wait(90), drawn(page)]);
      await hold(name, false);
      await Promise.all([wait(after), drawn(page)]);
    };
    const lean = (x, z) => page.evaluate((to) => window.pad.axes.splice(0, 2, ...to), [x, z]);
    const asks = async (name) => {
      sent.length = 0;
      await press(name);
      return sent.reduce((all, { keys }) => all | keys, 0);
    };
    if (p.frame.auto) assert.equal(await asks('r3'), key.auto);
    await until(() => !p.frame.auto, 'The automatic cut goes on');
    assert.equal(await page.locator('.ui.world').getAttribute('data-pad'), 'xbox');
    const { x } = p.self;
    await lean(1, 0);
    await wait(500);
    await lean(0, 0);
    await until(() => p.self.x - x > 1, 'The stick does not lead', 1000);
    for (const [name, move] of [['west', 'slash'], ['south', 'dash'], ['r1', 'cast']]) {
      const acted = moves(p)[move];
      let seen = !acted;
      const watch = setInterval(() => (seen ||= acted()), 5);
      assert.equal(await asks(name), bits[move], name + ' does not mean ' + move);
      clearInterval(watch);
      assert(seen, name + ' reaches the server, but he does not ' + move);
      await wait(700);
    }
    // With four skills on it the gamepad has one button for the last page and one for the menu, and he goes on from there.
    const four = (await page.locator('.ui.world').getAttribute('data-keys')) !== null;
    const pages = four ? { select: 'Nhân vật', start: 'Thế Giới Mở' } : { north: 'Bến Đèn', l1: 'Kiếm phổ', l2: 'Đồng hành', start: 'Thế Giới Mở' };
    for (const [name, title] of Object.entries(pages)) {
      await press(name, 200);
      await titled(p, title);
      await wait(450);
      await press('east');
      await gone(panel);
    }
    await p.shot('access-pad-844');
    // By the cross to the settings, another colour for the warnings, and all the way out again.
    const on = () => page.evaluate(() => document.activeElement?.textContent.trim());
    const walkTo = async (step, words, most = 40) => {
      for (let i = 0; i < most && !words.includes(await on()); i++) await press(step, 60);
      assert(words.includes(await on()), step + ' never comes to ' + words.join(' or ') + ', but to ' + (await on()));
    };
    await press('start');
    await titled(p, 'Thế Giới Mở');
    await walkTo('down', ['Cài đặt', 'Riêng tư', 'Về sảnh']);
    await walkTo('left', ['Cài đặt'], 4);
    await press('south');
    await titled(p, 'Cài đặt');
    const warned = () => page.locator('.ui.world').getAttribute('data-warning');
    assert.equal(await warned(), 'vermilion');
    await walkTo('down', ['Đỏ', 'Vàng']);
    await walkTo('right', ['Vàng'], 3);
    await press('south');
    assert.equal(await warned(), 'yellow', 'The gamepad changes no setting');
    await p.shot('access-pad-settings-844');
    await press('east');
    await titled(p, 'Thế Giới Mở');
    await press('east');
    await gone(panel);
    // At the dummy the same button does what stands above it.
    await until(
      async () => {
        const [dx, dz] = [places.dummy.x - p.self.x, places.dummy.z + 1.5 - p.self.z],
          far = Math.hypot(dx, dz);
        await lean(...(far > 0.6 ? [dx / far, dz / far] : [0, 0]));
        return far <= 0.6;
      },
      'The stick does not lead back',
      8000,
      40,
    );
    await press('east', 200);
    await panel.waitFor();
    assert.equal(await panel.count(), 1, 'Nothing opens at the dummy');
    await wait(450);
    await press('east');
    await gone(panel);
    // Back on the keyboard, the page tells keys again.
    await page.keyboard.press('KeyM');
    await until(async () => (await page.locator('.ui.world').getAttribute('data-pad')) === null, 'Still a gamepad');
    console.log('A gamepad walks, cuts, dashes, throws, opens each page, changes a setting and comes back');
  },

  /** Behind the switch `hub`: the six groups on every page, by hand and by gamepad. The fight goes on beside them. */
  async groups() {
    const options = {
      width: 1280,
      height: 720,
      prepare: async (page) => {
        await gamepad(page);
        await page.addInitScript(() => location.protocol === 'http:' && sessionStorage.setItem('hon-kiem.try', 'hub'));
      },
    };
    const inTurnOf = ['Nhân vật', 'Phổ', 'Bản đồ', 'Đồng hành', 'Ghi chép', 'Trình đơn'];
    /** Neither they nor the way out may move from page to page, nor while something is said there. */
    const keepTheirPlaces = async ({ page, panel }) => {
      const row = panel.locator('.hub-groups button');
      const places = (words) =>
        page.evaluate((words) => {
          const said = document.querySelector('.hub-said [role="status"]:not(.world-watch *)');
          const before = said.textContent;
          if (words) said.textContent = words;
          const all = [...document.querySelectorAll('.hub-groups button, .hub-page .settings__foot button')];
          const boxes = all.map((button) => ['x', 'y', 'width', 'height'].map((side) => Math.round(button.getBoundingClientRect()[side])).join());
          said.textContent = before;
          return boxes;
        }, words);
      const first = await places();
      for (const name of inTurnOf) {
        await row.getByText(name, { exact: true }).click();
        await until(async () => (await panel.locator('.hub-groups [aria-current]').innerText()) === name, name + ' does not open');
        for (const words of ['', 'Đang gửi…', 'Phải ở bến và không trong trận mới đổi được. '.repeat(3)])
          assert.deepEqual(await places(words), first, 'The groups move on ' + name + ' · ' + words);
        assert.equal(await page.evaluate(() => document.activeElement.textContent), name);
      }
      assert.equal(await panel.locator('.hub-groups[data-beyond]').count(), 0, 'Not all six fit on a desk');
    };
    // In the preview his health stands on every page as well.
    const shore = await launch({ features: 'all', provider: { WORLD_AREA_PREVIEW: 'shore' } });
    try {
      const guest = await shore.server.create('Khải Bến', offset(places.dock, 6, 2), ['shrine', 'bridge']);
      const p = await enter(guest, { ...options, on: shore });
      await p.page.keyboard.press('Escape');
      await titled(p, 'Thế Giới Mở');
      await p.panel.locator('.hub-said .world-watch').waitFor();
      await keepTheirPlaces(p);
      // Larger letters take more room than there is. The open group stays in sight, and the row says that there are more.
      await p.panel.getByRole('button', names('Cài đặt')).click();
      await p.panel.getByRole('group', names('Chữ lớn')).getByRole('button').nth(1).click();
      await p.panel.locator('.hub-groups[data-beyond="left"]').waitFor();
      const cut = await p.panel.locator('.hub-groups').evaluate((row) => row.querySelector('[aria-current]').getBoundingClientRect().right - row.getBoundingClientRect().right);
      assert(cut < 1, 'The open group is cut off by ' + cut);
      await p.shot('access-groups-large-1280');
      await p.context.close();
    } finally {
      await shore.stop();
    }
    const guest = await create('Khải Nhóm', { x: places.dummy.x, z: places.dummy.z + 6 });
    const p = await enter(guest, options);
    const { page, panel } = p;
    const row = panel.locator('.hub-groups button');
    const at = () => panel.locator('.hub-groups [aria-current]').innerText();
    await page.keyboard.press('Escape');
    await titled(p, 'Thế Giới Mở');
    assert.deepEqual(await row.allInnerTexts(), inTurnOf);
    // What stands in the row is not on the page as well.
    assert.equal(await panel.getByRole('button', names('Bản đồ')).count(), 1);
    await keepTheirPlaces(p);
    await page.setViewportSize({ width: 320, height: 568 });
    for (const [name, sides] of [['Nhân vật', 'right'], ['Trình đơn', 'left']]) {
      await row.getByText(name, { exact: true }).click();
      await panel.locator(`.hub-groups[data-beyond="${sides}"]`).waitFor();
    }
    await page.setViewportSize({ width: 1280, height: 720 });
    // They stood side by side, so one step back is the fight.
    const { frames } = p;
    await wait(300);
    assert(p.frames > frames, 'The fight stands still under the page');
    await page.keyboard.press('Escape');
    await gone(panel);
    const press = async (i) => {
      for (const on of [true, false]) {
        await page.evaluate(([i, on]) => Object.assign(window.pad.buttons[i], { pressed: on, value: +on }), [i, on]);
        await Promise.all([wait(120), drawn(page)]);
      }
    };
    const [l1, r1, select, east] = [4, 5, 8, 1];
    // A page that has just come up does not listen to the gamepad yet.
    const openLast = async (name) => {
      await press(select);
      await until(async () => (await panel.count()) && (await at()) === name, 'Select does not open ' + name);
      await wait(450);
    };
    await openLast('Trình đơn');
    await press(r1);
    await until(async () => (await at()) === 'Nhân vật', 'R1 does not go on to the first group');
    await press(l1);
    await press(l1);
    await until(async () => (await at()) === 'Ghi chép', 'L1 does not go back');
    await p.shot('access-groups-1280');
    await press(east);
    await gone(panel);
    await openLast('Ghi chép');
    await press(east);
    await gone(panel);
    console.log('The six groups keep their places, and the gamepad walks them and finds the last page again');
  },

  /** A phone in a gamepad: a button goes with all others while the thumb is still on it, because the map has opened. */
  async glass() {
    const guest = await create('Khải Kính', { x: places.dummy.x, z: places.dummy.z + 1.5 });
    const p = await enter(guest, { touch: true, width: 844, height: 390, prepare: gamepad });
    const { page, panel } = p;
    await page.evaluate(() => document.fullscreenElement && document.exitFullscreen());
    const lean = (x) => page.evaluate((x) => void (window.pad.axes[2] = x), x);
    // Where the circle at the top opens the map, no button under a thumb does, and the finger is on another one meanwhile.
    const thumb = page.locator('.touch__buttons .thumb--formation');
    const open = async () => {
      if (!(await thumb.count())) await page.evaluate(() => document.querySelector('.hub-map button')?.click());
      await titled(p, 'Bến Đèn');
    };
    const back = await orphaned(page, '.touch__buttons :is(.thumb--formation, .thumb--slash)', open, lean);
    assert(back, 'The page is not laid out for the gamepad again');
    await page.evaluate(() => Object.assign(window.pad.buttons[1], { pressed: true, value: 1 }));
    await gone(panel);
    await page.evaluate(() => Object.assign(window.pad.buttons[1], { pressed: false, value: 0 }));
    assert.equal(await page.locator('.touch').count(), 0, 'The controls for the thumbs lie over the picture');
    await p.shot('access-glass-844');
    console.log('Whoever leaves the glass for the gamepad gets its layout, also when the button under his thumb has gone');
  },

  /** Whoever asked for less motion: words and pages fade in where they stand. */
  async calm() {
    const guest = await create('Khải Tĩnh', offset(places.boss, 1.2, 3.5), { xp: 219315 });
    const p = await enter(guest, {
      width: 844,
      height: 390,
      prepare: async (page) => {
        await page.emulateMedia({ reducedMotion: 'reduce' });
        await page.addInitScript(moving);
      },
    });
    const { page, panel } = p;
    assert(await page.evaluate(() => window.__HON_KIEM__.world.calm.matches), 'The picture did not hear of it');
    // Also check the idle gauge. In a fight an unchanging value can hide a transition.
    const blade = page.locator('.world .hub-poise .meter__fill');
    await blade.waitFor({ state: 'attached' });
    assert.equal(await blade.evaluate((e) => getComputedStyle(e).transitionDuration), '0s');
    for (const open of ['map', 'book', 'party', 'menu']) {
      await (open === 'menu' ? page.keyboard.press('Escape') : p.ask(open));
      await panel.waitFor();
      await wait(350);
      await page.keyboard.press('Escape');
      await gone(panel);
    }
    await page.keyboard.press('KeyJ');
    await page.keyboard.press('Space');
    await page.keyboard.press('KeyE');
    await wait(700);
    const { moved, seen } = await page.evaluate(() => window.motions);
    assert(seen.length > 2, 'The counter sees no animation at all');
    assert.deepEqual(moved, [], 'These still move');
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    assert.equal(await page.evaluate(() => window.__HON_KIEM__.world.calm.matches), false);
    assert.equal(await blade.evaluate((e) => getComputedStyle(e).transitionProperty), 'transform');
    console.log('With less motion ' + seen.length + ' kinds of fading and nothing that moves: ' + seen.join(', '));
  },

  /** What is told in a fight stays off the swordsman and off the ground that is about to be hit. */
  async warning() {
    const at = (angle) => offset(places.boss, angle, 3.6);
    const strong = { xp: 219315 };
    const small = await enter(await create('Khải Chạm', at(0), strong), {
      ...{ touch: true, width: 844, height: 390, prepare: (page) => page.addInitScript(covering) },
    });
    const large = await enter(await create('Khải Bàn', at(0.9), strong), {
      ...{ width: 1100, height: 680 },
      // He asked for less motion, and what a fight tells holds to that as well.
      prepare: async (page) => {
        await page.emulateMedia({ reducedMotion: 'reduce' });
        await page.addInitScript(moving);
        await page.addInitScript(covering);
      },
    });
    await small.page.evaluate(() => document.fullscreenElement && document.exitFullscreen());
    // The longest name there is room for, so his words are the longest that a party can send. At first he calls from where
    // Thạch Vệ does not see him, and every blow is for the two who are measured.
    const mate = await f.server.connect(await create('Nguyễn Thượng Uyển', offset(places.boss, Math.PI / 2, 30), strong), read);
    for (const p of [small, large]) {
      mate.act('team:invite-' + p.me);
      await until(() => p.team?.invite, 'No invitation');
      await p.ask('party');
      await p.panel.getByRole('button', names('Đồng ý')).click();
      await until(() => p.team?.members.length > 1, 'No party');
      await p.page.keyboard.press('Escape');
      await gone(p.panel);
    }
    await large.page.keyboard.press('KeyC');
    // Where there is more to do than this, the key opens a list.
    const boss = (p) => [...p.slots.values()].find((m) => m.kind === 'warden');
    await until(async () => boss(large) || (await large.panel.count()), 'The key does nothing at Thạch Vệ');
    if (!boss(large)) await large.panel.getByRole('button', names('Gọi Thạch Vệ')).click();
    await until(() => boss(large) && boss(small), 'Thạch Vệ does not come');
    let over = false,
      quiet = false,
      called = 0;
    /** Whom the blow that is coming is for: within 90 degrees of where he strikes. */
    const meant = (m, { x, z }) => Math.cos(Math.atan2(x - m.x, z - m.z) - m.face) > 0;
    // Each of them turns the blows aside by himself, or the page would tell of his death instead.
    const guard = async (p) => {
      while (!over) {
        await wait(7);
        const left = (boss(p)?.warn ?? 0) - p.frame.tick;
        // A note stands for 3.5 seconds. The same words sent sooner do not bring it back.
        if (!quiet && left > 25 && performance.now() - called > 3700) {
          called = performance.now();
          mate.act('team:Nguy hiểm');
        }
        // A press turns the blow aside up to 16 ticks before it falls. The earlier it comes, the later it may arrive.
        if (left <= 3 || left > 14 || !meant(boss(p), p.self)) continue;
        await p.page.keyboard.press('KeyJ');
        await wait(420);
      }
    };
    const guards = [small, large].map(guard);
    /** Where the friend stands: at this angle and nearer to Thạch Vệ than the others, so the blows are for him. */
    let post,
      cut = 0;
    const friend = setInterval(() => {
      const m = boss(mate),
        own = mate.mePose;
      if (post === undefined || !m || !own || !mate.frame) return;
      const way = Math.atan2(own.x - m.x, own.z - m.z),
        left = Math.atan2(Math.sin(post - way), Math.cos(post - way)),
        to = offset(m, way + Math.max(-0.7, Math.min(0.7, left)), 2.6);
      const [x, z] = [to.x - own.x, to.z - own.z],
        far = Math.hypot(x, z),
        due = m.warn - mate.frame.tick,
        now = performance.now();
      // He only turns them aside.
      const cuts = now - cut > 450 && due > 3 && due < 14;
      if (cuts) cut = now;
      mate.send({ op: 'input', data: { ...(far > 0.4 ? { x: x / far, z: z / far } : { x: 0, z: 0 }), keys: cuts ? key.slash : 0 } });
    }, 30);
    // If he cut by himself as well, Thạch Vệ would fall before all of them are measured.
    mate.send({ op: 'input', data: { x: 0, z: 0, keys: key.auto } });
    await until(() => !mate.frame.auto, 'The friend goes on cutting by himself');
    const table = [];
    const go = async ([p, walk], turn) => {
      for (let near = false; !near; await wait(60)) {
        const m = boss(p),
          way = Math.atan2(p.self.x - m.x, p.self.z - m.z),
          left = Math.atan2(Math.sin(turn - way), Math.cos(turn - way));
        near = Math.abs(left) < 0.3;
        await walk(near ? p.self : offset(m, way + Math.max(-0.7, Math.min(0.7, left)), 3.6), 0.4);
      }
    };
    /** `whom`: the blow is for `him`, or for the `friend` across. */
    const measure = async ([p, , sizes], side, whom) => {
      for (const [width, height] of sizes) {
        await p.page.setViewportSize({ width, height });
        await wait(500);
        await p.page.evaluate((whom) => window.fresh(whom), whom);
        await p.page.waitForFunction(() => window.cover.frames >= 20, null, { timeout: 30000 });
        await p.page.waitForFunction(() => window.cover.now, null, { timeout: 30000 });
        await p.shot('access-warning-' + whom + '-' + side + '-' + width);
        const { now, ...c } = await p.page.evaluate(() => window.cover);
        table.push({ side, size: width + 'x' + height, ...c, clash: c.clash.join(' · ') });
      }
    };
    try {
      const wide = ([w]) => w > 1000;
      const both = [
        [small, walker(small), approved.filter((s) => !wide(s))],
        [large, walker(large), approved.filter(wide)],
      ];
      // They go round him together, so that every blow comes at whoever is measured. Then the friend fights across from
      // them, and what is meant for him marks the ground behind Thạch Vệ, which on a small screen reaches up under his name.
      for (const whom of ['him', 'friend'])
        for (const [side, turn] of [['south', 0], ['east', Math.PI / 2], ['north', Math.PI], ['west', -Math.PI / 2]]) {
          if (whom === 'friend') post = turn + Math.PI;
          await Promise.all(both.map((one) => go(one, turn)));
          await Promise.all(both.map((one) => measure(one, side, whom)));
        }
      // A mark that is reached in the middle of a warning waits until the blow has fallen.
      quiet = true;
      const { page } = large;
      const reach = (xp) => ({ op: 'hero', hero: { ...large.hero, xp }, message: '+2 tu vi' });
      await page.evaluate((m) => window.feed(m), reach(179));
      await wait(300);
      await until(() => page.evaluate(() => !document.querySelector('.world .note')), 'The notes never end');
      await page.evaluate((m) => ([window.told, window.due] = [[], m]), reach(181));
      // It is sent with the next sweep. Below half his health a quake and 3.3 seconds of rest come between two of them.
      await until(() => page.evaluate(() => 'warned' in (window.told[0] ?? {})), 'The mark was never told', 20000);
      const [first] = await page.evaluate(() => window.told);
      assert.match(first.text, /^Đã tới /);
      assert.equal(first.warned, false, 'The mark was told in the middle of the warning');
      await wait(300);
      await large.shot('access-mark-1440');
    } finally {
      console.table(table);
      over = true;
      clearInterval(friend);
      await Promise.all(guards);
      mate.ws.terminate();
    }
    assert.equal(table.length, 2 * 4 * approved.length);
    for (const { side, size, whom, ...c } of table) {
      const where = ' at ' + size + ', he stands ' + side + ', and the blow is for ' + whom;
      assert.equal(c.hero, 0, 'The note covers the swordsman' + where);
      assert.equal(c.clash, '', 'One thing lies over another' + where);
      // Count the entire note rectangle, including transparent margins.
      assert.equal(c.box, false, 'The note hides what is under it' + where);
      assert.equal(c.mute, false, 'The note takes away what to do about the blow' + where);
      // The longest name takes a second line on the narrowest phone. That stands above his name without a ground of its own,
      // where the rim of what is meant for a friend may just be seen through it.
      const most = whom === 'friend' && size === '320x568' ? 1 : 0;
      assert(c.ground === 0 || c.share < most, 'The note stands on ' + c.share + '% of the marked ground that is free of his name' + where);
    }
    const { moved } = await large.page.evaluate(() => window.motions);
    assert.deepEqual(moved, [], 'These still move in a fight');
    const [share, named] = ['share', 'named'].map((what) => Math.max(...table.map((c) => c[what])));
    console.log(
      'In ' + table.length + ' warnings of Thạch Vệ, half of them for a friend across from him, no note lies on the swordsman, ' +
        'on another part of the screen or on the marked ground. On a phone the name of Thạch Vệ covers up to ' + named +
        '% of that, and a note takes its place. Letters of a second line stand on ' + share + '% more. And a mark waits',
    );
  },
};

/** Holds the keys that lead there, and none once he is as near as this. */
function walker(p) {
  let held = [];
  return async (to, stop) => {
    const [x, z] = [to.x - p.self.x, to.z - p.self.z];
    const way = [x > 0.3 && 'KeyD', x < -0.3 && 'KeyA', z > 0.3 && 'KeyS', z < -0.3 && 'KeyW'];
    const keys = Math.hypot(x, z) > stop ? way.filter(Boolean) : [];
    for (const k of held.filter((k) => !keys.includes(k))) await p.page.keyboard.up(k);
    for (const k of keys.filter((k) => !held.includes(k))) await p.page.keyboard.down(k);
    held = keys;
  };
}
/** A gamepad that lies still until the test moves it, as in world-hunt.mjs. */
const gamepad = (page) =>
  page.addInitScript(() => {
    window.pad = {
      index: 0,
      id: 'Xbox Controller',
      mapping: 'standard',
      connected: true,
      axes: [0, 0, 0, 0],
      buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })),
    };
    Object.defineProperty(navigator, 'getGamepads', { value: () => [window.pad] });
  });
/** Runs in the page: every animation there was, and those that move or turn something. */
function moving() {
  window.motions = { seen: [], moved: [] };
  const still = ['offset', 'computedOffset', 'easing', 'composite', 'opacity', 'visibility', 'color'];
  // A gauge that fills up tells a number, and stays where it is.
  const gauge = /__(fill|trail)$/;
  const look = () => {
    for (const a of document.getAnimations()) {
      const name = a.animationName ?? a.transitionProperty ?? 'script';
      const at = a.effect.target?.className?.baseVal ?? a.effect.target?.className;
      const label = name + ' of ' + String(at).split(' ')[0];
      const { seen, moved } = window.motions;
      if (seen.includes(label)) continue;
      seen.push(label);
      if (gauge.test(label)) continue;
      if (a.effect.getKeyframes().some((k) => Object.keys(k).some((p) => !still.includes(p)))) moved.push(label);
    }
    requestAnimationFrame(look);
  };
  requestAnimationFrame(look);
}
/** Runs in the page. In every picture in which Thạch Vệ warns and a note stands: how much of either lies under it. */
function covering() {
  const area = (points) =>
    Math.abs(points.reduce((sum, [x, y], i) => {
      const [u, v] = points[(i + 1) % points.length];
      return sum + x * v - u * y;
    }, 0)) / 2;
  /** The part of this shape that lies in the box. */
  const cut = (points, { left, top, right, bottom }) => {
    for (const [axis, edge, sign] of [[0, left, 1], [0, right, -1], [1, top, 1], [1, bottom, -1]]) {
      const inside = (p) => (p[axis] - edge) * sign >= 0;
      points = points.flatMap((p, i) => {
        const q = points[(i + 1) % points.length],
          k = (edge - p[axis]) / (q[axis] - p[axis]);
        const cross = [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k];
        return [...(inside(p) ? [p] : []), ...(inside(p) !== inside(q) ? [cross] : [])];
      });
      if (!points.length) return 0;
    }
    return area(points);
  };
  const Native = window.WebSocket;
  window.WebSocket = class extends Native {
    set onmessage(handler) {
      super.onmessage = handler;
      if (this.url.includes('/world/live')) window.feed = (m) => handler.call(this, { data: JSON.stringify(m) });
    }
  };
  /** What two boxes have in common. */
  const meet = (a, b) => ({
    ...{ left: Math.max(a.left, b.left), top: Math.max(a.top, b.top) },
    ...{ right: Math.min(a.right, b.right), bottom: Math.min(a.bottom, b.bottom) },
  });
  // What holds another of them is not in its way, so what a boss tells of himself is named too.
  const parts =
    '.hud__status, .boss, .boss .meter, .boss__line, .quick, .note, .vitals, .hub-tools, .hub-team, .hub-keys, .hub-alert, .world-actions button, .touch__buttons, .rotate-tip';
  const clashes = () => {
    const all = [...document.querySelectorAll('.world :is(' + parts + ')')].map((e) => [
      e.className.split(' ')[0] || e.tagName,
      e.getBoundingClientRect(),
      e,
    ]);
    return all.flatMap(([a, x, outer], i) =>
      all.slice(i + 1).flatMap(([b, y, inner]) => {
        const { left, top, right, bottom } = meet(x, y),
          [w, h] = [right - left, bottom - top];
        return w > 3 && h > 3 && !outer.contains(inner) ? [a + ' × ' + b + ' ' + Math.round(w) + '×' + Math.round(h)] : [];
      }),
    );
  };
  window.told = [];
  window.fresh = (whom) =>
    (window.cover = { whom, frames: 0, ground: 0, share: 0, named: 0, hero: 0, note: '', box: false, mute: false, clash: [], now: false });
  window.fresh();
  const look = () => {
    requestAnimationFrame(look);
    const world = window.__HON_KIEM__?.world,
      note = document.querySelector('.world .hud .note'),
      cover = window.cover;
    cover.now = false;
    const threat = world?.threats.list.find((t) => t.shape === 'sector' && t.radius === 5);
    if (window.due && threat && threat.time > threat.duration * 0.2 && threat.time < threat.duration * 0.6) {
      window.feed(window.due);
      window.due = undefined;
    }
    // The page hears of the end one picture before the ground is wiped, so a new note is judged by the picture after.
    const last = window.told.at(-1);
    if (last && last.warned === undefined) last.warned = !!threat;
    if (note && last?.text !== note.textContent) window.told.push({ text: note.textContent });
    if (!threat || !note || getComputedStyle(note).opacity < 0.5) return;
    const box = note.getBoundingClientRect(),
      at = (x, z, y = 0.05) => world.project({ x, z }, y);
    const rim = Array.from({ length: 41 }, (_, i) => {
      const turn = threat.facing + threat.halfAngle * (i / 20 - 1);
      return at(threat.x + Math.sin(turn) * threat.radius, threat.z + Math.cos(turn) * threat.radius);
    });
    const ground = [at(threat.x, threat.z), ...rim];
    const { x, z } = world.predicted;
    const whom = Math.cos(Math.atan2(x - threat.x, z - threat.z) - threat.facing) > Math.cos(threat.halfAngle) ? 'him' : 'friend';
    if (whom !== cover.whom) return;
    // His name has a ground of its own, so a note in its place covers nothing more.
    const name = document.querySelector('.world .boss__name').getBoundingClientRect(),
      shared = meet(box, name),
      free = cut(ground, box) - (shared.right > shared.left && shared.bottom > shared.top ? cut(ground, shared) : 0);
    const [[left, feet], [right], [, head]] = [at(x - 0.5, z), at(x + 0.5, z), at(x, z, 2)];
    const hero = [[left, head], [right, head], [right, feet], [left, feet]];
    cover.now = threat.time < threat.duration * 0.6;
    cover.frames++;
    cover.note = [box.left, box.top, box.width, box.height].map(Math.round).join(' ');
    cover.ground = Math.max(cover.ground, Math.round(free));
    cover.share = Math.max(cover.share, Math.round((free / area(ground)) * 1000) / 10);
    cover.named = Math.max(cover.named, Math.round((cut(ground, name) / area(ground)) * 1000) / 10);
    cover.hero = Math.max(cover.hero, Math.round(cut(hero, box)));
    const { backgroundImage, backgroundColor } = getComputedStyle(note);
    cover.box ||= backgroundImage !== 'none' || backgroundColor !== 'rgba(0, 0, 0, 0)';
    const advice = document.querySelector('.world .boss__line');
    cover.mute ||= !advice.textContent || !advice.checkVisibility({ opacityProperty: true, visibilityProperty: true });
    for (const c of clashes()) if (!cover.clash.includes(c)) cover.clash.push(c);
  };
  requestAnimationFrame(look);
}

const chosen = process.env.HK_PARTS?.split(',') ?? Object.keys(parts);
const started = performance.now();
try {
  const failed = [];
  const play = async (name) => {
    try {
      await parts[name]();
      console.log('Done with ' + name + ' after ' + Math.round((performance.now() - started) / 1000) + ' s');
    } catch (e) {
      failed.push(name);
      console.error('Part ' + name + ' failed', e);
    }
  };
  await Promise.all(chosen.filter((name) => name !== 'warning').map(play));
  // Its two players have a quarter of a second to turn a blow aside. Beside four other windows they come too late and fall.
  if (chosen.includes('warning')) await play('warning');
  if (failed.length)
    for (const p of players) {
      if (p.page.isClosed()) continue;
      console.log(p.hero?.name, p.messages.slice(-4), p.self);
      await p.shot('access-stopped-' + players.indexOf(p)).catch(() => {});
    }
  assert.deepEqual(failed, []);
} finally {
  await f.stop();
}
