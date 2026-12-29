/** Rotation contract and real touch layout on a disposable database. Browser APIs are instrumented. */
import assert from 'node:assert/strict';
import { launch } from './world-browser.mjs';
import { places } from '../../src/world/shore.ts';
import { until } from './world-fixture.mjs';
import { setTimeout as delay } from 'node:timers/promises';
const f = await launch({ features: 'all' });
function instrument(mode) {
  return (page) =>
    page.addInitScript((mode) => {
      window.rotation = [];
      // A keyboard on the glass lies over the page: only the visual viewport gets lower.
      let covered = 0;
      Object.defineProperty(VisualViewport.prototype, 'height', { get: () => innerHeight - covered });
      window.keyboard = (px) => {
        covered = px;
        visualViewport.dispatchEvent(new Event('resize'));
      };
      // WebKit can default to standalone. Exercise both installation modes explicitly.
      const nativeMatch = window.matchMedia.bind(window);
      window.matchMedia = (query) =>
        query === '(display-mode: standalone)' ? nativeMatch(mode === 'standalone' ? 'all' : 'not all') : nativeMatch(query);
      let element = null;
      Object.defineProperties(document, {
        fullscreenEnabled: { value: true },
        fullscreenElement: { get: () => element },
        exitFullscreen: {
          value: async () => {
            window.rotation.push('exit');
            element = null;
            document.dispatchEvent(new Event('fullscreenchange'));
          },
        },
      });
      Object.defineProperty(HTMLElement.prototype, 'requestFullscreen', {
        value: async () => {
          window.rotation.push('enter');
          if (mode === 'denied') throw new Error('denied');
          element = document.documentElement;
          document.dispatchEvent(new Event('fullscreenchange'));
        },
      });
      Object.defineProperty(screen, 'orientation', {
        value: {
          lock:
            mode === 'missing'
              ? undefined
              : async (kind) => {
                  window.rotation.push(kind);
                  if (mode === 'denied') throw new Error('denied');
                },
          unlock() {
            window.rotation.push('unlock');
          },
        },
      });
    }, mode);
}
const calls = (page) => page.evaluate(() => window.rotation);
/** Whether what is typed and the button that sends it can be seen above the keyboard and touched. */
const above = (page, px, selectors) =>
  page.evaluate(
    ([px, selectors]) =>
      selectors.flatMap((selector) => {
        const e = [...document.querySelectorAll(selector)].find((e) => e.getClientRects().length);
        if (!e) return [selector + ' is missing'];
        const b = e.getBoundingClientRect();
        const hit = document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2);
        return b.top >= -0.5 && b.bottom <= innerHeight - px + 0.5 && e.contains(hit)
          ? []
          : [selector + ' lies at ' + Math.round(b.top) + '–' + Math.round(b.bottom) + ' of ' + (innerHeight - px)];
      }),
    [px, selectors],
  );
/** Controls that leave the screen or lie under something else. */
const reach = (page) =>
  page.evaluate(() => {
    const bad = [];
    for (const el of document.querySelectorAll(
      '.stick__base, .touch__buttons button, .rank__name, .world-actions button, .hud .tool',
    )) {
      const r = el.getBoundingClientRect();
      if (!r.width) continue;
      const hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
      if (
        r.x < 0 ||
        r.y < 0 ||
        r.right > innerWidth + 0.1 ||
        r.bottom > innerHeight + 0.1 ||
        !(el.closest('.stick') || el).contains(hit)
      )
        bad.push([el.className, el.textContent, hit?.className]);
    }
    return bad;
  });
/** Types in a field with the keyboard over the page: what is typed stays in sight, and its button can be reached. */
async function typing(p, field, button, text) {
  for (const [width, height, px] of [
    [568, 320, 170],
    [390, 844, 336],
  ]) {
    await p.page.setViewportSize({ width, height });
    await delay(400);
    await p.page.locator(field).fill(text);
    await p.page.locator(field).focus();
    await p.page.evaluate((px) => window.keyboard(px), px);
    await delay(300);
    assert.deepEqual(await above(p.page, px, [field]), [], 'The keyboard covers ' + field + ' at ' + width);
    await p.shot('keyboard-' + /(?:name=|")([^"\]]+)/.exec(field)[1].replaceAll(' ', '-') + '-' + width);
    await p.page.locator(button).scrollIntoViewIfNeeded();
    const b = await p.page.locator(button).boundingBox();
    assert(b.y >= 0 && b.y + b.height <= height - px + 1, 'The keyboard covers ' + button + ' at ' + width);
    await p.page.evaluate(() => window.keyboard(0));
    await delay(300);
    assert.equal(await p.page.locator(field).inputValue(), text);
  }
}
/** The parts share one connection to the database, and that takes one question at a time. */
let queue = Promise.resolve();
const inTurn = (job) => (queue = queue.then(job, job));
const create = (...who) => inTurn(() => f.server.create(...who));
/** A linked swordsman who may trade and found a guild. */
const linked = (name, place) => inTurn(() => trader(name, place));
async function trader(name, place) {
  const guest = await f.server.create(name, place, ['shrine', 'lake']);
  const db = f.db.connection;
  await db.query(
    `UPDATE world_character SET hero=jsonb_set(hero || $1::jsonb,'{journey,wallet,coins}','100') WHERE id=$2`,
    [{ xp: 12000, ash: 3000, linked: true }, guest.id],
  );
  // The market stops when a single coin is not accounted for.
  await db.query(
    `UPDATE world_hall SET state=jsonb_set(state,'{exchange}',$1::jsonb || jsonb_build_object('issued',
      coalesce((state#>>'{exchange,issued}')::bigint,0) + 100))`,
    [{ fees: 0, deals: [], sales: [] }],
  );
  await db.query(
    "INSERT INTO world_identity(issuer,subject,owner,created) VALUES('fixture',$1,$2,now()-interval '9 days')",
    [guest.id, guest.id],
  );
  return guest;
}
/** Somebody new says what to be before he is asked for a name. */
async function become(page, calling) {
  await page.getByRole('button', { name: 'Chọn lớp' }).tap();
  await page.getByRole('button', { name: new RegExp('^' + calling) }).tap();
  await page.getByRole('button', { name: 'Làm ' + calling }).tap();
}
/** Independent of each other, so they run side by side, each in a window of its own. HK_PARTS picks some. */
const parts = {
  async turned() {
    const guest = await create('Khánh An', { x: 7, z: 74 });
    const p = await f.play(guest, { touch: true, width: 390, height: 844, prepare: instrument('denied') });
    const { page } = p;
    assert.deepEqual(await calls(page), ['enter', 'landscape']);
    await page.locator('.rotate-tip').waitFor({ timeout: 10000 });
    await p.shot('rotate-portrait');
    const session = p.epochs;
    await page.mouse.move(65, 760);
    await page.mouse.down();
    await page.mouse.move(96, 700);
    await page.locator('.stick[data-held=true]').waitFor({ timeout: 2000 });
    for (const [width, height] of [
      [844, 390],
      [568, 320],
      [667, 375],
      [932, 430],
    ]) {
      await page.setViewportSize({ width, height });
      await page.locator('.stick[data-held=false]').waitFor({ timeout: 2000 });
      await page.mouse.up();
      await delay(500);
      assert.equal(await page.locator('.rotate-tip').count(), 0);
      const problems = await reach(page);
      assert.deepEqual(problems, [], width + ' ' + JSON.stringify(problems));
      await p.shot('rotate-' + width);
    }
    // A notch on each side, and the bar at the foot. Playwright's WebKit has no way to say so.
    if (process.env.HK_BROWSER !== 'webkit') {
      const cdp = await p.context.newCDPSession(page);
      const upright = [
          [390, 844],
          [320, 568],
        ],
        flat = [
          [844, 390],
          [568, 320],
        ];
      for (const [side, notch, screens] of [
        ['left', 47, flat],
        ['right', 47, flat],
        ['top', 47, upright],
        ['bottom', 34, upright],
        ['bottom', 21, flat],
      ]) {
        await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: { [side]: notch, [side + 'Max']: notch } });
        for (const [width, height] of screens) {
          await page.setViewportSize({ width, height });
          for (const open of [false, true]) {
            if (open) await page.getByRole('button', { name: 'Kiếm phổ', exact: true }).tap();
            await delay(500);
            const hidden = await page.evaluate(
              ([side, notch, open]) => {
                const parts = open
                  ? '.world-panel :is(.menu__title, .settings__list, .settings__foot button, .hub-return, .hub-vital)'
                  : '.world :is(.stick__base, .touch__buttons button, .wave__title, .world-track, .rank__name, ' +
                    '.rank__goal, .world-actions button, .quick .icon, .vitals, .hub-tools, .hub-team, .hub-keys, .hub-alert)';
                const found = [...document.querySelectorAll(parts)].filter((e) => e.getClientRects().length);
                if (found.length < 3) return ['only ' + found.length + ' parts found'];
                return found.flatMap((e) => {
                  const b = e.getBoundingClientRect();
                  const { [side]: under } = {
                    left: notch - b.left,
                    right: b.right - (innerWidth - notch),
                    top: notch - b.top,
                    bottom: b.bottom - (innerHeight - notch),
                  };
                  return under > 1 ? [(e.textContent.trim() || e.className) + ' by ' + Math.round(under)] : [];
                });
              },
              [side, notch, open],
            );
            assert.deepEqual(hidden, [], 'Under the notch at the ' + side + ' at ' + width);
            await p.shot('notch-' + side + '-' + width + (open ? '-panel' : ''));
          }
          await page.locator('.settings__foot button').tap();
          await page.locator('.world-panel').waitFor({ state: 'detached', timeout: 4000 });
        }
      }
      await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: {} });
      await cdp.detach();
    }
    await page.locator('.rank__name').tap();
    await page.getByRole('button', { name: 'Võ cảnh', exact: true }).tap();
    for (const [width, height] of [
      [320, 568],
      [568, 320],
      [390, 844],
      [844, 390],
    ]) {
      await page.setViewportSize({ width, height });
      await delay(300);
      assert.equal(await page.locator('.world-panel').isVisible(), true);
      assert.equal(p.epochs, session);
    }
    await p.context.close();
  },
  async trading() {
    // Someone who can trade and forge turns the phone over a scrolled list, during a purchase and while typing.
    const smith = await linked('Vân Khê', places.forge);
    const db = f.db.connection;
    const q = await f.play(smith, { touch: true, width: 844, height: 390, prepare: instrument('denied') });
    const turn = (width, height) => q.page.setViewportSize({ width, height }).then(() => delay(400));
    const button = (name) => q.page.getByRole('button', { name, exact: true }).first();
    const list = q.page.locator('.world-panel .settings__list');
    await turn(568, 320);
    await button('Kiếm phổ').tap();
    await button('Trang bị').tap();
    // A narrow page is longer, so the browser moves the list to keep what was being read.
    const reading = () =>
      list.evaluate((e) => {
        const top = e.getBoundingClientRect().top;
        const line = [...e.querySelectorAll('p, h3, b')].find((x) => x.getBoundingClientRect().bottom > top + 4);
        return [e.scrollTop > 0, line?.textContent];
      });
    await list.evaluate((e) => (e.scrollTop = 160));
    const read = await reading();
    for (const [width, height] of [
      [320, 568],
      [568, 320],
    ]) {
      await turn(width, height);
      assert.deepEqual(await reading(), read, 'The list moved when the phone was turned to ' + width);
    }
    const receipts = async () =>
      (await db.query('SELECT count(*)::int AS n FROM world_receipt WHERE character_id=$1', [smith.id])).rows[0].n;
    const [bought, epochs, ash] = [await receipts(), q.epochs, q.hero.ash];
    const sunOffer = q.page
      .locator('.world-recipe')
      .filter({ hasText: 'Nhật kiếm' })
      .getByRole('button', { name: '60 tro', exact: true });
    const twice = (e) => {
      e.click();
      e.click();
    };
    // On the preview shore, or with a robe and a jade, the price opens a comparison, even when tapped twice.
    const carded = q.frame.areaPreview || q.hero.journey.features.includes('relics');
    if (carded) {
      await sunOffer.evaluate(twice);
      const card = q.page.getByRole('region', { name: 'So trang bị' });
      await card.waitFor({ timeout: 3000 });
      const quote = await card.innerText();
      assert.match(quote, /Nhật kiếm/);
      assert.match(quote, /60 tro/);
      await turn(320, 568);
      await turn(568, 320);
      assert.equal(await card.innerText(), quote);
      assert.equal(await receipts(), bought);
      assert.equal(q.hero.ash, ash);
      assert(!q.hero.owned.includes('sun'));
      await q.shot('mobile-preview-return');
    }
    // Two taps faster than any answer, and the phone is turned before it comes.
    await (carded ? button('Xác nhận') : sunOffer).evaluate(twice);
    await q.page.setViewportSize({ width: 320, height: 568 });
    await until(() => q.hero.owned.includes('sun'), 'The purchase was lost when the phone was turned');
    await turn(568, 320);
    await delay(900);
    assert.equal(q.hero.ash, ash - 60);
    assert.equal(await receipts(), bought + 1);
    assert.equal(q.epochs, epochs);
    await button('Đóng').tap();
    await button('Đồng hành').tap();
    await button('Chợ bến').tap();
    await button('Bán').tap();
    const price = '.world-panel input[aria-label="Giá cả lô"]',
      offer = '.world-panel button:text-is("Đăng 1 Quặng · 100 đồng")';
    await typing(q, price, offer, '100');
    assert.equal(await q.page.locator('.world-panel .menu__title').isVisible(), true);
    await q.context.close();
  },
  async naming() {
    const p = await f.play(await linked('Vân Hà', { x: -3, z: 75 }), { touch: true, prepare: instrument('denied') });
    const button = (name) => p.page.getByRole('button', { name, exact: true }).first();
    await button('Đồng hành').tap();
    await button('Nhà đèn').tap();
    const panel = '.world-panel ';
    await typing(p, panel + 'input[aria-label="Tìm tên bang"]', panel + 'button:text-is("Tìm")', 'Trúc');
    await typing(p, panel + 'input[aria-label="Tên bang"]', panel + 'button:text-is("Lập bang")', 'Hội Trúc');
    await p.context.close();
  },
  /** The phone grants the lock: it is asked once, turns by itself and is free again when the screen is left. */
  async locked() {
    const guest = await create('Khánh Hòa', { x: -3, z: 75 });
    const p = await f.play(guest, { touch: true, width: 390, height: 844, prepare: instrument('ok') });
    const { page } = p;
    await page.setViewportSize({ width: 844, height: 390 });
    await delay(500);
    assert.deepEqual(await calls(page), ['enter', 'landscape']);
    assert.equal(await page.locator('.rotate-tip').count(), 0);
    assert.deepEqual(await reach(page), []);
    // Laid on its other side the phone keeps its size and only says that it was turned.
    const session = p.epochs;
    if (process.env.HK_BROWSER !== 'webkit') {
      const cdp = await p.context.newCDPSession(page);
      for (const [type, angle] of [
        ['landscapeSecondary', 270],
        ['landscapePrimary', 90],
      ]) {
        await cdp.send('Emulation.setDeviceMetricsOverride', {
          ...{ width: 844, height: 390, deviceScaleFactor: 1, mobile: true, screenOrientation: { type, angle } },
        });
        await delay(400);
        // The page sees the stand-in from above. What the browser itself says lies under it.
        const native = () => Object.getOwnPropertyDescriptor(Screen.prototype, 'orientation').get.call(screen).angle;
        assert.equal(await page.evaluate(native), angle);
        assert.deepEqual(await reach(page), [], 'Turned to ' + type);
      }
      await cdp.detach();
    }
    await page.getByRole('button', { name: 'Kiếm phổ', exact: true }).tap();
    await page.locator('.settings__foot button').tap();
    await page.locator('.world-panel').waitFor({ state: 'detached', timeout: 4000 });
    assert.deepEqual(await calls(page), ['enter', 'landscape'], 'The lock was asked for again');
    assert.equal(p.epochs, session);
    await p.shot('locked-844');
    await page.evaluate(() => document.exitFullscreen());
    assert.deepEqual(await calls(page), ['enter', 'landscape', 'exit', 'unlock']);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.locator('.rotate-tip').waitFor({ timeout: 10000 });
    await p.context.close();
  },
  async entering() {
    const door = await f.play(null, { touch: true, width: 568, height: 320, prepare: instrument('denied') });
    await door.page.locator('.world-restore').tap();
    await typing(door, 'input[name=code]', 'form .button--primary', '7b61-f2d2-baa3-d6a9');
    await door.page.locator('.world-restore').tap();
    await become(door.page, 'Võ phu');
    for (const [width, height, px] of [
      [568, 320, 170],
      [390, 844, 336],
    ]) {
      await door.page.setViewportSize({ width, height });
      await door.page.locator('input[name=name]').focus();
      await door.page.evaluate((px) => window.keyboard(px), px);
      await delay(300);
      await door.shot('keyboard-name-' + width);
      const covered = await above(door.page, px, ['input[name=name]', 'form .button--primary']);
      assert.deepEqual(covered, [], 'The keyboard covers the way in at ' + width);
      await door.page.evaluate(() => window.keyboard(0));
      await delay(300);
      assert.equal(await door.page.locator('#calling-name').isVisible(), true);
    }
    await door.context.close();
    // Behind an invitation. The server of the fixture asks for none, so its answer is changed on the way.
    const invited = await f.play(null, {
      ...{ touch: true, width: 568, height: 320 },
      async prepare(page) {
        await instrument('denied')(page);
        await page.route('**/world/session', async (route) => {
          if (route.request().method() !== 'GET') return route.continue();
          const answer = await route.fetch();
          await route.fulfill({ json: { ...(await answer.json()), invite: true } });
        });
      },
    });
    await become(invited.page, 'Trận sư');
    await invited.page.locator('input[name=name]').fill('Vân Trà');
    await typing(invited, 'input[name=invite]', 'form .button--primary', 'dem-ram-thang-gieng');
    await invited.context.close();
  },
  async lake() {
    for (const mode of ['ok', 'standalone', 'missing', 'desktop']) {
      const lobby = await f.play(null, {
        touch: mode !== 'desktop',
        lobby: true,
        width: mode === 'desktop' ? 1200 : 667,
        height: mode === 'desktop' ? 720 : 375,
        prepare: instrument(mode),
      });
      const page = lobby.page;
      assert.deepEqual(await calls(page), []);
      await page.locator('.title__start .button--primary').click();
      await page.locator('.hud').first().waitFor();
      await delay(400);
      if (mode === 'ok') {
        // The stick of the lake game lets go as well when the phone is turned under the thumb.
        await page.mouse.move(65, 300);
        await page.mouse.down();
        await page.mouse.move(96, 260);
        await page.locator('.stick[data-held=true]').waitFor({ timeout: 2000 });
        await page.setViewportSize({ width: 375, height: 667 });
        await page.locator('.stick[data-held=false]').waitFor({ timeout: 2000 });
        await page.mouse.up();
        await page.setViewportSize({ width: 667, height: 375 });
        assert.deepEqual(await calls(page), ['enter', 'landscape']);
        await page.evaluate(() => document.exitFullscreen());
        assert.deepEqual(await calls(page), ['enter', 'landscape', 'exit', 'unlock']);
      } else if (mode === 'standalone') assert.deepEqual(await calls(page), ['landscape']);
      else assert.deepEqual(await calls(page), []);
      await lobby.context.close();
    }
  },
};
const chosen = process.env.HK_PARTS?.split(',') ?? Object.keys(parts);
try {
  const failed = [];
  await Promise.all(
    chosen.map((name) =>
      parts[name]().catch((e) => {
        failed.push(name);
        console.error('Part ' + name + ' failed', e);
      }),
    ),
  );
  assert.deepEqual(failed, []);
  if (process.env.HK_PARTS) console.log('Only ' + chosen.join(', ') + ' of:');
  console.log('Mobile entry, denial, unsupported API, desktop, joystick release and eight orientations OK');
  console.log('Notch on all four sides, a granted lock in the world, on-screen keyboard over six fields OK');
  console.log('Turning with a scrolled list and during a purchase OK');
} finally {
  await f.stop();
}
