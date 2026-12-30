/** Enter from the lobby, fail a request, retry, leave and play an ordinary run. */
import { strict as assert } from 'node:assert';
import { setTimeout as wait } from 'node:timers/promises';
import { pressed } from './finger.mjs';
import { launch } from './world-browser.mjs';
import reference from '../../tests/fixtures/world/ordinary.json' with { type: 'json' };

const count = Number(process.env.HK_TITLE_LOOPS ?? '2');
assert(Number.isSafeInteger(count) && count > 0);
const f = await launch();
// Whoever has chosen no language reads in that of the browser. While nobody can choose, the title is English all the same.
const context = await f.browser.newContext({ viewport: { width: 1280, height: 720 }, locale: 'vi-VN' });
const page = await context.newPage();
page.setDefaultTimeout(40000);
const errors = [],
  board = [],
  heap = [];
const shot = (name) => page.screenshot({ path: 'artifacts/world-play/title-' + name + '.jpg', quality: 90 });
const title = (of) => of.locator('.lobby:not([inert]) .lobby__modes').getByRole('button', { name: /^(Thế Giới Mở|Open World)/ });
const original = () => title(page);
/** What leads on from the mode he has chosen. */
const lead = (of) => of.locator('.lobby:not([inert]) .button--primary');
const go = async (of) => {
  await title(of).click();
  await lead(of).click();
};
const save = () =>
  page.evaluate(() =>
    Object.fromEntries(
      ['record', 'school', 'arms', 'souls', 'duels'].map((s) => [s, localStorage.getItem('hon-kiem.' + s)]),
    ),
  );
const trace = () =>
  page.evaluate(() => {
    const files = performance
      .getEntriesByType('resource')
      .map((r) => r.name)
      .filter((x) => x.includes('.glb?'));
    return { models: files.length, repeats: files.filter((x, i) => files.indexOf(x) !== i).map((u) => u.split('/').at(-1)) };
  });
page.on('pageerror', (e) => errors.push(e.message));
page.on('request', (req) => {
  if (req.url().includes('/api/') && req.method() === 'POST' && req.url().includes('scores')) board.push(req.url());
});
try {
  const cdp = await context.newCDPSession(page);
  let offline = true,
    incompatible = false;
  await page.route('**/world/session', async (route) => {
    if (offline) return route.fulfill({ status: 503, json: {} });
    if (incompatible) return route.fulfill({ json: { name: null, v: 0, invite: false } });
    await route.continue();
  });
  await page.goto(f.origin);
  await original().waitFor();
  await wait(500);
  await shot('original');
  const before = await save();
  await original().click();
  await page.getByText(/Máy chủ đang bảo trì\. Tự thử lại sau|The server is being serviced\. Trying again in/).waitFor();
  await shot('offline');
  offline = false;
  incompatible = true;
  await lead(page).click();
  await page.getByText(/^(Trò chơi đã có bản mới|The game has changed)/).waitFor();
  incompatible = false;
  await lead(page).click();
  await go(page);
  await page
    .locator('input[name=name]')
    .or(page.getByRole('button', { name: 'Chọn lớp' }))
    .waitFor();
  if (await page.getByRole('button', { name: 'Chọn lớp' }).count()) {
    await page.getByRole('button', { name: 'Chọn lớp' }).click();
    await page.getByRole('button', { name: /^Kiếm Sĩ/ }).click();
    await page.getByRole('button', { name: 'Làm Kiếm Sĩ' }).click();
  }
  await page.locator('input[name=name]').fill('Huyền Sương');
  await wait(300);
  await shot('entry');
  await page.unroute('**/world/session');
  for (let i = 1; i <= count; i++) {
    if (i > 1) await go(page);
    else await page.locator('form .button--primary').click();
    await page.locator('.world .vitals').waitFor();
    await page.getByRole('button', { name: 'Nhân vật · Huyền Sương' }).waitFor();
    await wait(500);
    assert.deepEqual(await save(), before);
    assert.deepEqual(board, []);
    const models = await trace();
    if (i === 1) await shot('joined');
    assert.equal(await page.locator('.stage canvas').count(), 2);
    await cdp.send('HeapProfiler.collectGarbage');
    const usage = await cdp.send('Runtime.getHeapUsage');
    const row = {
      loop: i,
      jsMiB: Math.round(usage.usedSize / 1048576),
      backingMiB: Math.round(usage.backingStorageSize / 1048576),
      ...models,
    };
    console.log(row);
    heap.push(row.jsMiB);
    assert.deepEqual(models.repeats, []);
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: 'Về sảnh', exact: true }).click();
    await original().waitFor();
    assert.equal(await page.locator('.world-stage').count(), 0);
  }
  assert.deepEqual(await save(), before);
  assert.deepEqual(board, []);
  await page.locator('.lobby__modes').getByRole('button', { name: /^(Tháp Vô Hạn|Infinite Tower)/ }).click();
  await lead(page).click();
  await page.locator('.hud .vitals').waitFor();
  await wait(900);
  await shot('classic');
  const replays = await page.evaluate(async ({ base64, seed, ticks }) => {
    const { replay } = await import('/rules.js');
    const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
    return Array.from({ length: 3 }, () => replay(bytes, seed, ticks));
  }, reference);
  // It was recorded before anybody could choose a calling.
  const outcome = { ...reference.outcome, details: { calling: 'sword', ...reference.outcome.details } };
  for (const result of replays) assert.deepEqual(result, outcome);
  console.log('Chromium replayed the original arena tape three times', reference.commit, reference.ticks, reference.rules);
  // A tab from before a release asks for files that are gone. It has to say so, not go blank. The words of the open world are
  // in such a file as well, so they are gone together with the page, or alone.
  for (const [file, direct, files = file] of [
    ['WorldEntry', false, 'WorldEntry|openWorld'],
    ['words', false, 'openWorld'],
    ['World', true],
  ]) {
    const old = await context.newPage();
    await old.route(new RegExp('/(' + files + ')-[^/]*\\.js'), (route) => route.fulfill({ status: 404, body: '' }));
    await old.goto(f.origin + (direct ? '/?world' : ''));
    if (direct) await old.locator('form .button--primary').click();
    else await go(old);
    await old.getByRole('heading', { name: 'Chưa vào được Thế Giới Mở' }).waitFor();
    assert.equal(await old.locator('.failure').getAttribute('lang'), 'vi');
    await old.screenshot({ path: 'artifacts/world-play/title-stale-' + file + '.jpg', quality: 90 });
    await old.unrouteAll();
    await old.getByRole('button', { name: 'Tải lại' }).click();
    // The address says already where he was going.
    await old.locator('form .button--primary').waitFor();
    await old.close();
  }
  // The connection drops once the script is there. Neither the engine nor the words arrive, and it still says so.
  const cut = await context.newPage();
  await cut.route(/\/(GameApp|en|vi)-[^/]*\.js/, (route) => route.abort());
  await cut.goto(f.origin);
  await cut.getByRole('heading', { name: /^(Đã có lỗi xảy ra|Something went wrong)$/ }).waitFor();
  await cut.screenshot({ path: 'artifacts/world-play/title-cut.jpg', quality: 90 });
  await cut.unrouteAll();
  await cut.getByRole('button', { name: /^(Tải lại|Reload)$/ }).click();
  await title(cut).waitFor();
  await cut.close();
  // A phone in a gamepad: the first touch of the entry lands on what he sees, and only then the page moves.
  const { cookies } = await context.storageState();
  for (const [width, height] of [[844, 390], [390, 844]]) {
    const own = await f.browser.newContext({ viewport: { width, height }, hasTouch: true, isMobile: true, locale: 'vi-VN' });
    await own.addCookies(cookies);
    const phone = await own.newPage();
    await phone.addInitScript(() => {
      const buttons = Array.from({ length: 17 }, () => ({ pressed: false, value: 0 }));
      window.pad = { index: 0, id: 'Xbox Controller', mapping: 'standard', connected: true, axes: [0, 0, 0, 0], buttons };
      Object.defineProperty(navigator, 'getGamepads', { value: () => [window.pad] });
    });
    await phone.goto(f.origin + '/?world');
    await phone.locator('form .button--primary').waitFor();
    await wait(800);
    const lean = (x) => phone.evaluate((x) => void (window.pad.axes[2] = x), x);
    const { count, changed, moved } = await pressed(phone, '.menu:not([inert])', lean);
    await phone.screenshot({ path: 'artifacts/world-play/title-finger-' + width + '.jpg', quality: 90 });
    assert.deepEqual(moved, [], 'What he touches moves under his finger at ' + width);
    assert(count > 2 && changed > 0, 'Nothing on the entry stands elsewhere without the gamepad');
    await own.close();
  }
  assert.deepEqual(errors, []);
  console.log('Fallback, version check, retry, entry, exit, unchanged saves, original run OK', heap);
} catch (e) {
  console.log('Page errors', errors);
  await shot('stop').catch(() => {});
  throw e;
} finally {
  await f.stop();
}
