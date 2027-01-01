/** The lobby: a guest, a character, an account and a server that is gone, each through the screens a
 * player sees. Then what it says at every size. Needs the bundles of `build:world` and `build:world:web`. */
import assert from 'node:assert/strict';
import { setTimeout as wait } from 'node:timers/promises';
import { launch } from './world-browser.mjs';
import { startProvider } from './world-provider.mjs';

const sizes = [
  [320, 568],
  [390, 844],
  [430, 932],
  [568, 320],
  [640, 360],
  [844, 390],
  [932, 430],
  [1100, 680],
  [1280, 720],
  [1440, 900],
];
const provider = await startProvider();
let f, last;

/** Everything on the lobby that is cut off, too small for a finger, or lies over something else. */
const faults = () => {
  const out = [];
  const within = (selector) => [...document.querySelectorAll('.lobby :is(' + selector + ')')].map((e) => [e.textContent.slice(0, 30), e.getBoundingClientRect()]).filter(([, r]) => r.width);
  const over = ([, x], [, y]) => Math.min(x.right, y.right) - Math.max(x.left, y.left) > 1 && Math.min(x.bottom, y.bottom) - Math.max(x.top, y.top) > 1;
  const side = document.querySelector('.lobby__side');
  if (side.scrollHeight > side.clientHeight + 1) out.push('it scrolls by ' + (side.scrollHeight - side.clientHeight));
  if (side.scrollWidth > side.clientWidth + 1) out.push('it is wider than its place by ' + (side.scrollWidth - side.clientWidth));
  const parts = within('.lobby__stream, h1, .lobby__language, .lobby__who, .lobby__mode, .lobby__calling, .lobby__arms, .lobby__seasons, .lobby__about, .lobby__told, .lobby__acts > *, .lobby__groups button, .lobby__invite header > *, .lobby__invite > p, .lobby__even, .lobby__invite li:first-child');
  for (const [name, r] of parts) if (r.left < 0 || r.top < 0 || r.right > innerWidth || r.bottom > innerHeight) out.push(name + ' is off the screen');
  for (const [i, part] of parts.entries()) for (const other of parts.slice(i + 1)) if (over(part, other)) out.push(part[0] + ' over ' + other[0]);
  for (const [name, r] of within('button')) if (r.width < 43.5 || r.height < 43.5) out.push(name + ' is too small');
  return out;
};

async function visit({ width = 1280, height = 720, touch = false, session, kept = {}, locale = 'vi-VN', still = false, more = '' } = {}) {
  const context = await f.browser.newContext({ viewport: { width, height }, hasTouch: touch, isMobile: touch, locale, reducedMotion: still ? 'reduce' : 'no-preference' });
  const page = await context.newPage();
  page.setDefaultTimeout(40000);
  const [errors, files] = [[], []];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('request', (r) => files.push(new URL(r.url()).pathname));
  await page.addInitScript((kept) => Object.entries(kept).forEach(([key, value]) => localStorage.getItem(key) ?? localStorage.setItem(key, value)), kept);
  if (session) await page.route('**/world/session', (route) => route.fulfill({ json: session }));
  if (session?.even) await page.route('**/world/waiting', (route) => route.fulfill({ json: { own: 12, even: 34 } }));
  await page.goto(f.origin + '/?try=hub,languages' + more);
  await page.locator('.lobby .button--primary').waitFor();
  const button = (name) => page.locator('.lobby').getByRole('button', { name, exact: true });
  return (last = {
    page,
    context,
    errors,
    files,
    button,
    mode: (name) => page.locator('.lobby__modes').getByRole('button', { name: new RegExp('^' + name) }),
    who: () => page.locator('.lobby__corner').innerText(),
    primary: page.locator('.lobby .button--primary'),
    focused: () => page.evaluate(() => document.activeElement?.className ?? ''),
    shot: (name) => page.screenshot({ path: 'artifacts/world-play/lobby-' + name + '.jpg', quality: 92 }),
  });
}
const inTheWorld = (page) => page.locator('.world .vitals').waitFor();

try {
  f = await launch({ features: 'all,account', provider: provider.settings });

  // --- A guest, with a mouse and the keyboard ----------------------------------------------------------------------
  const guest = await visit();
  await guest.page.getByText('Khách', { exact: true }).waitFor();
  assert.deepEqual(guest.files.filter((path) => /World|\/words-/.test(path)), [], 'The open world was loaded for nothing');
  // With every switch open an account is enough for the arena. What it says without `arena_even` is in tests/lobby.test.ts.
  assert.match(await guest.mode('Võ Đài').innerText(), /Chỉ cần một tài khoản/);
  assert.equal(await guest.mode('Võ Đài').getAttribute('data-shut'), null, 'Shut to somebody who needs no more than an account');
  assert.match(await guest.focused(), /button--primary/);
  await guest.mode('Thế Giới Mở').click();
  assert.deepEqual(guest.files.filter((path) => /World/.test(path)), []);
  assert.match(await guest.mode('Thế Giới Mở').innerText(), /Đăng nhập để dùng nhân vật trên mọi máy/);
  assert.equal(await guest.mode('Thế Giới Mở').getAttribute('data-shut'), null, 'Shut to somebody who may play as a guest');
  await guest.shot('guest');
  await guest.button('Dùng mã khôi phục').click();
  await guest.page.locator('input[name=code]').waitFor();
  await guest.page.keyboard.press('Escape');
  await guest.page.locator('.lobby').waitFor();
  await guest.mode('Thế Giới Mở').click();
  await guest.button('Chơi không cần tài khoản').click();
  await guest.page.getByRole('button', { name: /^Võ phu/ }).click();
  await guest.page.locator('.button--primary').click();
  await guest.page.locator('input[name=name]').fill('Mộc Lan');
  await guest.page.locator('form .button--primary').click();
  await inTheWorld(guest.page);

  // --- The same browser again: a character without an account ------------------------------------------------------
  await guest.page.goto(f.origin + '/');
  await guest.page.getByText('Mộc Lan', { exact: true }).waitFor();
  assert.equal(await guest.mode('Thế Giới Mở').getAttribute('aria-pressed'), 'true', 'It opens on the mode played last');
  await guest.page.locator('.lobby__standing').waitFor();
  assert.match(await guest.who(), /Đăng nhập để giữ nhân vật này/);
  assert(guest.files.some((path) => /fist-[^/]*\.webp/.test(path)) && !guest.files.some((path) => /seal-[^/]*\.webp/.test(path)));
  await guest.shot('own');
  await guest.page.keyboard.press('Enter');
  await inTheWorld(guest.page);

  // --- They sign in, and it is theirs ------------------------------------------------------------------------------
  await guest.page.goto(f.origin + '/');
  await guest.button('Đăng nhập để giữ nhân vật này').click();
  await guest.page.waitForURL(/world/);
  await guest.page.locator('.world-entry').waitFor();
  await guest.page.getByRole('button', { name: /^Xác nhận liên kết/ }).click();
  await guest.page.locator('.world-codes li').first().waitFor();
  await guest.page.getByRole('button', { name: 'Đã lưu, tiếp tục' }).click();
  await guest.page.goto(f.origin + '/');
  await guest.page.locator('button.lobby__who').waitFor();
  assert.match(await guest.who(), /Mộc Lan\s+Võ phu, /);
  assert.equal(await guest.button('Đăng nhập để giữ nhân vật này').count(), 0);
  await guest.shot('account');

  // --- Straight into the arena, and back to it the next time -------------------------------------------------------
  await guest.mode('Võ Đài').click();
  await guest.shot('arena');
  await guest.primary.click();
  await guest.page.getByRole('button', { name: 'Tìm trận', exact: true }).waitFor();
  await guest.page.goto(f.origin + '/');
  await guest.page.locator('.lobby__mode[aria-pressed=true]', { hasText: 'Võ Đài' }).waitFor();

  // --- An answer that comes after he has gone into the tower -------------------------------------------------------
  let answered = 0;
  const slowly = async (route) => {
    if (route.request().method() !== 'POST') return route.continue();
    await wait(4000);
    await route.continue().catch(() => {});
    answered++;
  };
  await guest.page.route('**/world/session', slowly);
  await guest.mode('Thế Giới Mở').click();
  await guest.primary.click();
  await guest.mode('Tháp Vô Hạn').click();
  await guest.primary.click();
  await guest.page.locator('.hud .vitals').waitFor();
  while (!answered) await wait(200);
  await wait(1500);
  assert(await guest.page.locator('.hud .vitals').isVisible(), 'The answer took him out of the tower');
  assert.doesNotMatch(guest.page.url(), /world/);
  await guest.page.unroute('**/world/session', slowly);

  // --- A run that does not begin with the button of the tower ------------------------------------------------------
  await guest.page.evaluate(() => localStorage.setItem('hk-world-mode', 'world'));
  await guest.page.goto(f.origin + '/');
  await guest.page.locator('.lobby__standing').waitFor();
  await guest.page.locator('.lobby__groups').getByRole('button', { name: 'Ghi chép' }).click();
  await guest.page.locator('.page-tabs').getByRole('button', { name: 'Lượt chơi' }).click();
  await guest.page.getByRole('button', { name: 'Lượt ngoại tuyến mới' }).click();
  await guest.page.locator('.hud .vitals').waitFor();
  await guest.page.locator('.lobby').waitFor({ state: 'detached' });
  await guest.page.keyboard.press('Escape');
  await guest.page.locator('.page-ways').getByRole('button', { name: /^Về sảnh/ }).click();
  await guest.page.locator('.lobby:not([inert])').waitFor();
  assert.equal(await guest.mode('Tháp Vô Hạn').getAttribute('aria-pressed'), 'true', 'The tower was played last');

  // --- From the pause of the tower to another mode -----------------------------------------------------------------
  await guest.primary.click();
  await guest.page.locator('.lobby').waitFor({ state: 'detached' });
  await guest.page.keyboard.press('Escape');
  await guest.page.locator('.page-ways').getByRole('button', { name: /^Thế Giới Mở/ }).waitFor();
  await guest.shot('pause');
  await guest.page.locator('.page-ways').getByRole('button', { name: /^Thế Giới Mở/ }).click();
  await guest.page.locator('.lobby:not([inert])').waitFor();
  assert.equal(await guest.mode('Thế Giới Mở').getAttribute('aria-pressed'), 'true', 'The lobby does not open on the mode he asked for');

  // --- The server goes away ----------------------------------------------------------------------------------------
  await guest.page.route('**/world/session', (route) => route.abort('internetdisconnected'));
  await guest.primary.click();
  await guest.page.getByText(/Tự thử lại sau \d+ giây/).waitFor();
  assert.equal(await guest.mode('Thế Giới Mở').getAttribute('data-shut'), 'true');
  await guest.shot('away');
  await guest.context.setOffline(true);
  await guest.mode('Tháp Vô Hạn').click();
  assert.doesNotMatch(await guest.page.locator('.lobby__side').innerText(), /tài khoản/);
  await guest.page.keyboard.press('Enter');
  await guest.page.locator('.hud .vitals').waitFor();
  assert.deepEqual(guest.errors, []);
  await guest.context.close();
  console.log('Guest, character, account, no server: OK');

  // --- Every size --------------------------------------------------------------------------------------------------
  const base = { v: 2, invite: false, callings: ['sword', 'fist', 'seal'], provider: 'Google', name: null, arena: true };
  const fighter = { name: 'Huyền Sương', xp: 14860, area: 'shore', calling: 'sword', passed: 1 };
  const people = {
    own: { ...base, name: 'Huyền Sương', linked: true, account: { codes: 8 }, fighter },
    guest: { ...base, account: null },
    unlinked: { ...base, name: 'Huyền Sương', linked: false, account: null, fighter },
    leaving: { ...base, name: 'Huyền Sương', linked: true, account: { codes: 8 }, fighter, leaving: Date.UTC(2027, 0, 20) },
    closed: { ...base, closed: true },
  };
  // Two ways into the arena, a card for each. They say most with a title on both, and with a fighter for one of them only.
  const place = { rating: 1362, played: 9, costs: 2, term: null },
    two = { ...people.own, even: true, ranked: place, fair: place };
  for (const locale of ['vi-VN', 'en-GB'])
    for (const [name, session] of Object.entries({ two, only: { ...two, arenaOnly: true, invite: true, ranked: undefined }, new: { ...base, even: true, invite: true, account: { codes: 8 } }, stranger: { ...people.guest, even: true } })) {
      const seen = await visit({ session, kept: { 'hk-world-mode': 'arena' }, locale, still: true });
      await seen.page.locator('.lobby__looking').nth(1).waitFor();
      for (const [width, height] of sizes) {
        await seen.page.setViewportSize({ width, height });
        for (const i of [0, 1]) {
          await seen.page.locator('.lobby__stream').nth(i).click();
          await wait(80);
          assert.deepEqual(await seen.page.evaluate(faults), [], `${name} in ${locale}, card ${i} at ${width}x${height}`);
        }
        await seen.shot(`cards-${name}-${locale.slice(0, 2)}-${width}`);
      }
      assert.deepEqual(seen.errors, []);
      await seen.context.close();
    }
  console.log('Two ways into the arena at', sizes.length, 'sizes: OK');
  // In English the names of the stages are the longest, and these two realms have the longest of them.
  const early = { ...people.own, fighter: { ...fighter, xp: 500, passed: 0 } };
  const visits = [...Object.entries(people).map(([name, session]) => [name, session, 'vi-VN']), ['early', early, 'en-GB'], ['guest', people.guest, 'en-GB']];
  // The way to Tầng Kiếp stands in a row that is full already. Shut it says most. Once each without it.
  for (const locale of ['vi-VN', 'en-GB']) visits.push(['without', early, locale, ',-ordeal']);
  const arms = JSON.stringify(Object.fromEntries(['husk', 'wisp', 'kasa'].map((foe) => [foe, { time: 1, unscathed: true }])));
  const kept = { 'hon-kiem.duels': arms, 'hon-kiem.record': JSON.stringify({ wave: 17, points: 4120, time: 900 }) };
  const friends = [
    { id: 'a', name: 'Nguyễn Hoàng Phượng', calling: 'seal', might: 1186, parts: [] },
    { id: 'b', name: 'Đông', calling: 'fist', might: 940, parts: [], busy: true },
  ];
  for (const [name, session, locale, more = ',ordeal'] of visits) {
    // Nothing moves there, so nothing has to be waited for either.
    const seen = await visit({ session, kept, locale, still: true, more });
    await seen.page.route('**/world/friends', (route) => route.fulfill({ json: { might: 1054, friends } }));
    const modes = seen.page.locator('.lobby__mode');
    await modes.nth(2).waitFor();
    assert.equal(await seen.page.locator('.lobby__seasons .vows-button[data-shut] small').count(), more === ',ordeal' ? 1 : 0);
    const presses = { tower: modes.nth(0), world: modes.nth(1), arena: modes.nth(2), company: seen.page.locator('.lobby__groups button').nth(3) };
    for (const [width, height] of sizes) {
      await seen.page.setViewportSize({ width, height });
      for (const [press, button] of Object.entries(presses)) {
        await button.click();
        await wait(80);
        assert.deepEqual(await seen.page.evaluate(faults), [], `${name} in ${locale}, ${press} at ${width}x${height}`);
      }
      if (name === 'own' || name === 'guest' || name === 'early') await seen.shot(`${name}-${locale.slice(0, 2)}-${width}`);
      if (name !== 'own' && name !== 'early') continue;
      await presses.arena.click();
      await seen.button(locale === 'vi-VN' ? 'Mời bạn' : 'Invite a friend').click();
      await seen.page.locator('.lobby__invite li').nth(1).waitFor();
      // Many friends are scrolled through. What comes before them and the first one are in sight.
      const wrong = (await seen.page.evaluate(faults)).filter((fault) => !fault.startsWith('it scrolls'));
      assert.deepEqual(wrong, [], `the friends in ${locale} at ${width}x${height}`);
      await seen.shot(`friends-${locale.slice(0, 2)}-${width}`);
      await seen.page.keyboard.press('Escape');
      await seen.page.locator('.lobby__invite').waitFor({ state: 'detached' });
    }
    assert.deepEqual(seen.errors, []);
    await seen.context.close();
  }
  console.log('Nothing is cut off or lies over anything at', sizes.length, 'sizes for', visits.map(([name, , locale]) => `${name} (${locale.slice(0, 2)})`).join(', '));

  // --- Back from the arena, which the page only knows of once the server has answered --------------------------------
  const back = await visit({ session: people.own, kept: { 'hk-world-mode': 'arena' } });
  await back.page.locator('.lobby__mode[aria-pressed=true]', { hasText: 'Võ Đài' }).waitFor();
  assert.match(await back.focused(), /button--primary/);

  // --- And into it from the pause of the tower, which only leads where the server has one ----------------------------
  const pauseInTower = async (seen) => {
    await seen.mode('Tháp Vô Hạn').click();
    await seen.primary.click();
    await seen.page.locator('.lobby').waitFor({ state: 'detached' });
    await seen.page.keyboard.press('Escape');
    await seen.page.locator('.page-ways').getByRole('button', { name: /^Thế Giới Mở/ }).waitFor();
    return seen.page.locator('.page-ways').getByRole('button', { name: /^Võ Đài/ });
  };
  await (await pauseInTower(back)).click();
  await back.page.locator('.lobby:not([inert])').waitFor();
  assert.equal(await back.mode('Võ Đài').getAttribute('aria-pressed'), 'true', 'The lobby does not open on the arena');
  assert.deepEqual(back.errors, []);
  await back.context.close();
  const without = await visit({ session: { ...people.own, arena: undefined }, kept: { 'hk-world-mode': 'arena' } });
  await without.page.getByText('Huyền Sương', { exact: true }).first().waitFor();
  assert.equal(await without.mode('Võ Đài').count(), 0, 'An arena that this server does not have');
  assert.equal(await (await pauseInTower(without)).count(), 0, 'The pause leads to an arena that this server does not have');
  await without.context.close();
} catch (e) {
  await last?.shot('stopped').catch(() => {});
  throw e;
} finally {
  try {
    await f?.stop();
  } finally {
    provider.close();
  }
}
