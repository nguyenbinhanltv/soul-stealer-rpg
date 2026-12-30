/** The gate at Bến Đèn: somebody walks to the pagoda, goes into the Tower, and is back on the same spot, out of a run, from
 * the lobby and after a fall, on a computer and on a phone, in both languages. While he is in there the server has nobody in
 * his place. Then the same with the gate closed, before he comes and while he is in the Tower. Pictures go into
 * artifacts/world-play. Needs `pnpm build:world` and `pnpm build:world:web`. */
import assert from 'node:assert/strict';
import { allBut, serve, temporaryDatabase, until } from './world-fixture.mjs';
import { launch } from './world-browser.mjs';

const sizes = [
  ['desk', { width: 1280, height: 720 }],
  ['phone', { width: 844, height: 390, touch: true }],
];
const words = {
  vi: { enter: /^Vào Tháp/, back: 'Về Bến Đèn', backWhere: /^Về Bến Đèn/, begin: 'Vào Tháp', menu: 'Trình đơn', ends: 'Lượt này kết thúc.', tower: 'Tháp Vô Hạn', world: 'Thế Giới Mở', go: 'Vào thế giới', closed: 'Cổng Tháp đang đóng.' },
  en: { enter: /^Enter the Tower/, back: 'Back to Bến Đèn', backWhere: /^Back to Bến Đèn/, begin: 'Enter the Tower', menu: 'Menu', ends: 'This run ends here.', tower: 'Infinite Tower', world: 'Open World', go: 'Enter the world', closed: 'The gate of the Tower is closed.' },
};
const only = process.argv.includes('--language') ? [process.argv[process.argv.indexOf('--language') + 1]] : ['vi', 'en'];
const door = { x: -14.6, z: 68.8 };
const far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

/** Whatever lies outside the screen or on something else, and a button that something else keeps from a finger. */
const faults = (selector) => {
  // The title fills its row, and only its letters are in anybody's way.
  const boxOf = (e) => {
    if (e.tagName !== 'H1') return e.getBoundingClientRect();
    const letters = document.createRange();
    letters.selectNodeContents(e);
    return letters.getBoundingClientRect();
  };
  const out = [],
    all = [...document.querySelectorAll(selector)],
    parts = all.map((e) => [e.textContent.slice(0, 30), boxOf(e)]).filter(([, r]) => r.width);
  for (const e of all.filter((e) => e.tagName === 'BUTTON')) {
    const r = e.getBoundingClientRect(),
      hit = r.width && document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
    if (hit && !e.contains(hit) && !hit.contains(e)) out.push(e.textContent.slice(0, 30) + ' is under ' + hit.className);
  }
  for (const [name, r] of parts) if (r.left < -1 || r.right > innerWidth + 1 || r.top < -1 || r.bottom > innerHeight + 1) out.push(name + ' is off the screen');
  for (const [i, [name, x]] of parts.entries())
    for (const [other, y] of parts.slice(i + 1)) if (Math.min(x.right, y.right) - Math.max(x.left, y.left) > 1 && Math.min(x.bottom, y.bottom) - Math.max(x.top, y.top) > 1) out.push(name + ' over ' + other);
  return parts.length ? out : ['nothing is there'];
};

async function visit(f, guest, language, [size, screen]) {
  const w = words[language];
  const p = await f.play(guest, {
    ...screen,
    prepare: (page) =>
      page.addInitScript((language) => {
        if (location.protocol !== 'http:') return;
        localStorage.setItem('hon-kiem.settings', JSON.stringify({ version: 1, chosen: { language } }));
        sessionStorage.setItem('hon-kiem.try', 'hub,languages,clips,scenery,footwork');
      }, language),
  });
  const { page } = p;
  p.lobby = true;
  const tap = (button) => (screen.touch ? button.tap() : button.click());
  const named = (name, within) => page.locator(within).getByRole('button', { name, exact: typeof name === 'string' }).filter({ visible: true }).first();
  p.named = named;
  p.press = (name, within) => tap(named(name, within));
  p.picture = async (what, parts) => {
    await page.waitForTimeout(800);
    if (parts) assert.deepEqual(await page.evaluate(faults, parts), [], what + ' for ' + language + ' on ' + size);
    await p.shot(`tower-gate-${what}-${language}-${size}`);
  };
  /** Up and to the left, with two keys or a thumb, until he stands before the pagoda. */
  p.walks = async () => {
    const cdp = screen.touch && (await page.context().newCDPSession(page));
    const touch = (type, ...touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
    if (cdp) {
      const base = await page.locator('.stick__base').boundingBox(),
        [x, y] = [base.x + base.width / 2, base.y + base.height / 2];
      await touch('touchStart', { id: 1, x, y });
      await touch('touchMove', { id: 1, x: x - 40, y: y - 40 });
    } else for (const key of ['KeyA', 'KeyW']) await page.keyboard.down(key);
    try {
      await until(() => far(p.self, door) < 3.2, 'the way to the gate', 9000, 15);
    } finally {
      if (cdp) await touch('touchEnd');
      else for (const key of ['KeyA', 'KeyW']) await page.keyboard.up(key);
    }
    await page.waitForTimeout(600);
  };
  /** Through the gate. A list of all that can be done here comes between, where that is more than one thing. */
  p.through = async () => {
    await p.press(w.enter, '.world-actions');
    const listed = named(w.enter, '.hub-page');
    await listed.or(page.locator('.lobby')).first().waitFor();
    if (await listed.isVisible()) await tap(listed);
    await page.locator('.lobby .button--primary').waitFor();
    await until(async () => (await f.server.metrics()).population === 0, 'a seat that is free', 3000);
  };
  p.arrives = async (stood, how) => {
    delete p.self;
    await page.locator('.world .vitals').waitFor();
    await until(() => p.self, 'the fighter ' + how, 60000);
    assert(far(p.self, stood) < 0.3, `${how} he stands ${far(p.self, stood).toFixed(1)} m from where he stood`);
    p.lobby = true;
  };
  return p;
}

/** The lobby with the third way in it, and with arms to choose, at every size that the lobby is looked at. */
async function fits({ page }, language) {
  const wrong = [],
    usual = page.viewportSize(),
    arms = JSON.stringify(Object.fromEntries(['husk', 'wisp', 'kasa'].map((foe) => [foe, { time: 1, unscathed: true }])));
  await page.evaluate((arms) => localStorage.setItem('hon-kiem.duels', arms), arms);
  await page.reload();
  await page.locator('.lobby__arms').waitFor();
  for (const [width, height] of [[320, 568], [390, 844], [430, 932], [568, 320], [640, 360], [844, 390], [932, 430], [1100, 680], [1440, 900]]) {
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(250);
    const size = width + 'x' + height;
    if (width < 1000) await page.screenshot({ path: `artifacts/world-play/tower-gate-fits-${language}-${size}.jpg`, quality: 92 });
    wrong.push(...(await page.evaluate(faults, '.lobby h1, .lobby__corner button, .lobby__mode, .lobby__calling, .lobby__arms, .lobby__seasons, .lobby__acts > *, .lobby__groups button')).map((what) => size + ': ' + what));
  }
  assert.deepEqual(wrong, [], 'the lobby in ' + language);
  await page.evaluate(() => localStorage.removeItem('hon-kiem.duels'));
  await page.setViewportSize(usual);
  await page.reload();
  await page.locator('.lobby .button--primary').waitFor();
}

const db = await temporaryDatabase();
const place = { x: -7, z: 76, auto: false };
let f, away;
try {
  // Everybody who is needed, from the server that has the gate open.
  f = await launch({ features: 'all', database: { ...db, dispose: async () => {} } });
  for (const language of only)
    for (const [size, screen] of sizes) {
      const guest = await f.server.create((language === 'vi' ? 'Miên ' : 'Đỗ Lan ') + size, place);
      const p = await visit(f, guest, language, [size, screen]),
        { page } = p,
        w = words[language];
      await page.waitForTimeout(2500);
      await p.picture('near');
      await p.walks();
      const stood = { ...p.self };
      await p.picture('door');

      // Into the Tower and out of the middle of a run.
      await p.through();
      assert(!page.url().includes('world'), 'The page is still the open world');
      await p.named(w.backWhere, '.lobby__seasons').waitFor();
      await p.picture('lobby', '.lobby__mode, .lobby__acts > *, .lobby__seasons, .lobby__groups button');
      if (size === 'desk') await fits(p, language);
      await p.press(w.begin, '.lobby__acts');
      await page.locator('.hud').waitFor();
      await page.waitForTimeout(2500);
      if (screen.touch) await p.press(w.menu, '.hub-tools');
      else await page.keyboard.press('Escape');
      const row = page.locator('.page-ways button').filter({ hasText: w.back });
      await row.waitFor();
      assert((await row.innerText()).includes(w.ends), 'It does not say that the run ends');
      await row.scrollIntoViewIfNeeded();
      await p.picture('pause');
      await (screen.touch ? row.tap() : row.click());
      await p.arrives(stood, 'out of a run');
      await p.picture('back');

      // Through it once more, and back without having played.
      await p.through();
      await p.press(w.backWhere, '.lobby__seasons');
      await p.arrives(stood, 'from the lobby');
      // Whoever is back has not come by the gate any more.
      await page.goto(f.origin + '/');
      await page.locator('.lobby .button--primary').waitFor();
      await p.press(new RegExp('^' + w.tower), '.lobby__modes');
      assert.equal(await page.getByRole('button', { name: w.backWhere }).count(), 0, 'It offers a way back to somebody who was there');
      await page.goBack();

      // After a fall. The page is loaded again on the way, as a player may do.
      if (size === 'desk') {
        await page.goto(f.origin + '/?world');
        await page.locator('form .button--primary').click();
        // The page was away for a moment only, so he still stands there.
        await p.arrives(stood, 'after a moment');
        await p.through();
        await page.goto(f.origin + '/?automation');
        await page.locator('.lobby .button--primary').waitFor();
        await p.press(w.begin, '.lobby__acts');
        await page.waitForFunction(() => window.__HON_KIEM__.sim.state.phase === 'playing');
        await page.evaluate(() => {
          window.__HON_KIEM__.app.toggleAuto();
          window.__HON_KIEM__.sim.state.player.hp = 1;
        });
        await page.waitForFunction(() => window.__HON_KIEM__.hud.get().screen === 'dead', undefined, { timeout: 90000 });
        await page.waitForTimeout(1500);
        await p.picture('fallen', '.fallen .menu__actions button');
        await p.press(w.back, '.fallen');
        await p.arrives(stood, 'after a fall');
      } else if (language === only[0]) {
        // He is still in there when the gate is closed.
        await page.goto(f.origin + '/?world');
        await page.locator('form .button--primary').click();
        await p.arrives(stood, 'after a moment');
        await p.through();
        away = { guest, stood, language };
      }
      await page.context().close();
      await until(async () => (await f.server.metrics()).population === 0, 'an empty world', 40000);
    }
  await f.stop();

  // The same switches as before without that one, also where HK_FEATURES names them.
  const shut = process.env.HK_FEATURES?.split(',').filter((name) => name !== 'tower_gate').join(',') ?? allBut('tower_gate');
  if (process.env.HK_FEATURES) process.env.HK_FEATURES = shut;
  f = await launch({ features: shut, database: { ...db, dispose: async () => {} } });
  const { guest, stood, language } = away,
    w = words[language];
  const p = await visit(f, guest, language, sizes[0]);
  assert(far(p.self, stood) < 0.3, 'The spot was lost when the gate was closed');
  await p.page.waitForTimeout(2500);
  assert.equal(await p.page.getByRole('button', { name: w.enter }).count(), 0, 'The gate is offered though it is closed');
  await p.picture('closed');
  await p.page.context().close();
  await f.stop();
  f = undefined;
  // A page from before still knows the order.
  const server = await serve(db, { features: shut });
  try {
    const bot = await server.connect(guest);
    bot.act('tower:enter');
    await until(() => bot.message, 'an answer');
    assert.equal(bot.message, words.vi.closed);
    assert.equal((await server.metrics()).population, 1);
    bot.ws.terminate();
  } finally {
    await server.stop();
  }
  console.log('The gate of the Tower: through and back, in ' + only.join(' and '));
} finally {
  await f?.stop();
  await db.dispose();
}
