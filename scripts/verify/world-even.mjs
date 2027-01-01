/** Nothing but an account, through the pages a player sees: from the lobby to the provider, a class and a name without an
 * invitation, three matches with equal numbers as three classes, the way back to the lobby, and an invitation later that opens the
 * rest for the same fighter. The server is a disposable build that brings a machine sooner. Needs the bundle of `build:world:web`. */
import assert from 'node:assert/strict';
import { launch } from './world-browser.mjs';
import { startProvider } from './world-provider.mjs';
import { shortServer } from './world-short.mjs';

const serverBundle = await shortServer('world-even'),
  provider = await startProvider();
const words = {
  vi: {
    locale: 'vi-VN', arena: 'Võ Đài', world: 'Thế Giới Mở', only: 'Chỉ cần một tài khoản', signIn: 'Đăng nhập bằng', open: 'Đăng nhập', saved: 'Đã lưu, tiếp tục', make: 'Tạo nhân vật', fist: 'Võ phu',
    enter: 'Vào Võ Đài', seek: 'Tìm trận', even: 'Cân bằng', needs: 'Cần mã mời', give: 'Nhập mã mời', wrong: 'Mã mời không đúng', go: 'Vào thế giới', leave: 'Rời Võ Đài', erase: 'Xóa', out: 'Đăng xuất',
    classes: ['Kiếm Sĩ', 'Trận sư', 'Võ phu'], arms: ['Họ kiếm', 'Hệ trận', 'Hệ quyền'], as: 'Bạn vào trận là ', match: 'Trận này', concede: 'Bỏ cuộc', sure: 'Xác nhận bỏ cuộc', lost: 'Bạn đã rời trận.', against: 'đấu',
  },
  en: {
    locale: 'en-US', arena: 'Arena', world: 'Open World', only: 'All you need is an account', signIn: 'Sign in with', open: 'Sign in', saved: 'Saved, continue', make: 'Make a character', fist: 'Brawler',
    enter: 'Enter the Arena', seek: 'Find a match', even: 'Balanced', needs: 'Needs an invite code', give: 'Enter an invite code', wrong: 'This invitation code is wrong.', go: 'Enter the world', leave: 'Leave the Arena', erase: 'Delete', out: 'Sign out',
    classes: ['Swordsman', 'Seal Master', 'Brawler'], arms: ['Blade', 'Formation', 'Style'], as: 'You fight as a ', match: 'This match', concede: 'Give up', sure: 'Yes, give up', lost: 'You left the match.', against: 'against',
  },
};
/** What is cut off to the side or outside the screen. */
const faults = (selector) => {
  const out = [];
  for (const e of document.querySelectorAll(selector + ' :is(button, input, p, h1, h2, h3, li)')) {
    const r = e.getBoundingClientRect();
    if (r.width && r.height && (r.left < -2 || r.right > innerWidth + 2)) out.push('outside: ' + e.textContent.slice(0, 40));
  }
  if (document.documentElement.scrollWidth > innerWidth + 1) out.push('the page moves sideways');
  return out;
};
const f = await launch({ features: 'all,account', serverBundle, invite: 'lantern', provider: provider.settings });
let page, name;
try {
  for (const [language, w] of Object.entries(words)) {
    const touch = language === 'en',
      context = await f.browser.newContext({ viewport: touch ? { width: 844, height: 390 } : { width: 1280, height: 720 }, hasTouch: touch, isMobile: touch, locale: w.locale }),
      errors = [];
    page = await context.newPage();
    page.setDefaultTimeout(40000);
    page.on('pageerror', (e) => errors.push(e.message));
    provider.sub = 'even-' + language;
    const button = (label) => page.getByRole('button', { name: label, exact: typeof label === 'string' }).filter({ visible: true }).first(),
      starts = (label) => button(new RegExp('^' + label)),
      press = (b) => (touch ? b.tap() : b.click()),
      mode = (label) => page.locator('.lobby__modes').getByRole('button', { name: new RegExp('^' + label) }),
      shot = async (what, selector) => {
        await page.waitForTimeout(500);
        await page.screenshot({ path: `artifacts/world-play/even-${what}-${language}.jpg`, quality: 92 });
        if (selector) assert.deepEqual(await page.evaluate(faults, selector), [], what + ' in ' + language);
      },
      session = () => page.evaluate(() => fetch('/world/session').then((r) => r.json()));
    name = language;

    // --- From the lobby to the provider, and back with an account that has nothing on it ---------------------------
    await page.goto(f.origin + '/?try=hub,languages');
    await mode(w.arena).waitFor();
    assert.match(await mode(w.arena).innerText(), new RegExp(w.only));
    assert.equal(await mode(w.arena).getAttribute('data-shut'), null);
    await press(mode(w.arena));
    await shot('guest', '.lobby');
    await press(starts(w.signIn));
    await page.locator('.world-entry').waitFor();
    await press(starts(w.open));
    await page.locator('.world-codes li').first().waitFor();
    await press(button(w.saved));
    await button(w.arena).waitFor();
    await shot('account', '.world-entry');

    // --- The lobby opens where they wanted to go. A class and a name are all it asks for ----------------------------
    await page.goto(f.origin + '/?try=hub,languages');
    await page.locator('.lobby__mode[aria-pressed=true]', { hasText: w.arena }).waitFor();
    await press(starts(w.make));
    await press(starts(w.fist));
    await shot('class', '.world-callings');
    await press(page.locator('.world-callings__next .button--primary'));
    await page.locator('input[name=name]').fill(touch ? 'Pebble' : 'Hòn Sỏi');
    assert.equal(await page.locator('input[name=invite]').count(), 0, 'It asks for an invitation');
    await shot('name', '.world-callings');
    await press(starts(w.enter));
    await button(w.seek).waitFor();
    await shot('arena', '.world-panel');
    assert.deepEqual((({ arenaOnly, linked, calling }) => ({ arenaOnly, linked, calling }))(await session()), { arenaOnly: true, linked: true, calling: 'fist' });

    // --- Each match as another class. The page says which before it, in it and after it ------------------------------
    await press(button(w.even));
    await shot('choice', '.world-panel');
    for (const [i, label] of w.classes.entries()) {
      await press(button(label));
      await page.locator('.hub-arms', { hasText: w.arms[i] }).waitFor();
      await press(button(w.seek));
      await page.getByText(w.as + label).waitFor();
      const own = page.locator('.bout__side:not([data-foe=true]) .bout__line');
      await own.waitFor();
      assert.match(await own.innerText(), new RegExp('^' + label));
      assert.match(await page.locator('.vitals').textContent(), new RegExp(['Nguyệt Đao', 'Phong Trận', 'Liên Kình'][i]), 'The arms beside the health are of another class');
      await shot('match-' + i, '.bout');
      // Once the round has begun it can be given up, and then it has a result.
      await page.locator('.bout-banner').waitFor({ state: 'detached' });
      await page.keyboard.press('Escape');
      await press(button(w.match));
      await press(button(w.concede));
      await press(button(w.sure));
      await page.locator('.result').getByText(w.lost).waitFor();
      assert.match(await page.locator('.result header').innerText(), new RegExp(`${label} ${w.against} `));
      await shot('result-' + i, '.result');
      await press(button(w.arena));
      await button(w.seek).waitFor();
    }
    assert.equal((await session()).calling, 'fist', 'A match has changed the fighter');

    // --- The way out of it leads to the lobby, and by no address into the open world --------------------------------
    await press(button(w.leave));
    await mode(w.world).waitFor();
    assert.match(await mode(w.world).innerText(), new RegExp(w.needs));
    await press(mode(w.world));
    await shot('lobby', '.lobby');
    await press(button(w.give));
    await page.locator('input[name=invite]').waitFor();
    for (const label of [w.out, w.erase]) await starts(label).waitFor();
    await shot('invite', '.world-entry');
    await page.locator('input[name=invite]').fill('candle');
    await press(starts(w.go));
    await page.getByText(w.wrong).waitFor();
    await page.locator('input[name=invite]').fill('lantern');
    await press(starts(w.go));
    await page.locator('.world .vitals').waitFor();
    assert.equal((await session()).arenaOnly, undefined);
    const { rows } = await f.db.connection.query("SELECT count(*)::int AS n FROM world_character WHERE hero->>'name'=$1", [touch ? 'Pebble' : 'Hòn Sỏi']);
    assert.deepEqual(rows, [{ n: 1 }], 'It is not the same fighter');
    await shot('world');
    assert.deepEqual(errors, []);
    await context.close();
    console.log(language + ': from nothing but an account into the arena, and with an invitation into the open world');
  }
} catch (e) {
  await page?.screenshot({ path: 'artifacts/world-play/even-stopped.jpg' }).catch(() => {});
  console.error('Stopped in', name, await page?.locator('body').innerText().catch(() => ''));
  throw e;
} finally {
  try {
    await f.stop();
  } finally {
    provider.close();
  }
}
