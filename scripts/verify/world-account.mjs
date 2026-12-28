/** Accounts of their own, through the screens a player sees. Needs the bundles of `build:world` and `build:world:web`. */
import assert from 'node:assert/strict';
import { setTimeout as wait } from 'node:timers/promises';
import { randomUUID } from 'node:crypto';
import { launch } from './world-browser.mjs';
import { startProvider } from './world-provider.mjs';
import { until } from './world-fixture.mjs';

const provider = await startProvider(),
  invite = randomUUID(),
  sizes = [
    [320, 568],
    [568, 320],
    [844, 390],
    [1280, 720],
  ];
let f, p;
try {
  f = await launch({ features: 'all,account', invite, provider: provider.settings });
  const { db, server } = f;
  const count = async (table) => (await db.connection.query('SELECT count(*)::int AS n FROM ' + table)).rows[0].n;
  /** Pictures at every size, and nothing cut off or lying over something else. */
  const look = async (name, target = '.world-entry form, .world-entry__codes') => {
    const { page } = p,
      size = page.viewportSize();
    await page.evaluate(() => document.fullscreenElement && document.exitFullscreen());
    for (const [width, height] of sizes) {
      await page.setViewportSize({ width, height });
      await wait(450);
      await page.locator(target).first().evaluate((e) => e.scrollIntoView({ block: 'nearest' }));
      await p.shot('account-' + name + '-' + width);
      const bad = await page.locator(target).first().evaluate((box) => {
        const r = box.getBoundingClientRect(),
          out = [];
        if (box.scrollWidth > box.clientWidth + 3) out.push('too wide');
        if (r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1) out.push('off the screen');
        const parts = [...document.querySelectorAll('.world-entry :is(.title__name, .title__sub, .world-entry__note, .title__start)')];
        const rects = parts.map((e) => [e.className, e.getBoundingClientRect()]).filter(([, r]) => r.width && r.height);
        for (const [i, [a, x]] of rects.entries())
          for (const [b, y] of rects.slice(i + 1))
            if (Math.min(x.right, y.right) - Math.max(x.left, y.left) > 2 && Math.min(x.bottom, y.bottom) - Math.max(x.top, y.top) > 2)
              out.push(a + ' over ' + b);
        return out;
      });
      assert.deepEqual(bad, [], name + ' at ' + width);
    }
    await page.setViewportSize(size);
    await wait(300);
  };
  const button = (name) => p.page.getByRole('button', { name, exact: true });
  const shownCodes = async () => {
    await p.page.locator('.world-codes li').first().waitFor();
    return p.page.locator('.world-codes li').allTextContents();
  };

  // Signing in asks for no invitation and makes no fighter.
  p = await f.play(null, { touch: true, width: 844, height: 390 });
  await look('out');
  await button('Dùng mã khôi phục').tap();
  await look('restore');
  // The code of an account does not belong here, and the page says where it does.
  await p.page.locator('input[name=code]').fill('0123-4567-89AB-CDEF-GHJK');
  await button('Khôi phục').tap();
  await p.page.getByText(/Mã này thuộc về tài khoản/).waitFor();
  await button('Tạo nhân vật').tap();
  await button('Đăng nhập · Làng Trúc').tap();
  await button('Đăng nhập').waitFor();
  await look('signing');
  await button('Đăng nhập').tap();
  const first = await shownCodes();
  assert.equal(new Set(first).size, 8);
  await p.page.keyboard.press('Escape');
  await p.page.keyboard.press('Enter');
  await wait(300);
  assert.deepEqual(await shownCodes(), first, 'A key took the codes away');
  await look('codes');
  await button('Đã lưu, tiếp tục').tap();
  await p.page.getByText('Làng Trúc · Chưa có nhân vật').waitFor();
  assert.deepEqual([await count('world_character'), await count('world_account')], [0, 1]);
  await look('bare');
  await p.page.reload();
  await p.page.getByText('Làng Trúc · Chưa có nhân vật').waitFor();
  assert.equal(await p.page.locator('.world-codes').count(), 0, 'The codes came back after a reload');

  // Now a fighter, and with them the invitation.
  await button('Chọn lớp').tap();
  await p.page.getByRole('button', { name: /^Kiếm tu/ }).tap();
  await button('Làm Kiếm tu').tap();
  await p.page.locator('input[name=name]').fill('Miên');
  await p.page.locator('input[name=invite]').fill('sai');
  await p.page.locator('form .button--primary').tap();
  await p.page.getByText('Mã mời không đúng').waitFor();
  await p.page.locator('input[name=invite]').fill(invite);
  await p.page.locator('form .button--primary').tap();
  await p.page.locator('.rank__name').waitFor();
  await until(() => p.hero?.name === 'Miên', 'not in the world');

  // The journal of the open world makes a new set. Moments after signing in it needs nothing more.
  const panel = '.world-panel .settings__part';
  const journal = async () => {
    await p.page.locator('.rank__name').tap();
    await button('Khôi phục').tap();
    await p.page.getByText('Mã khôi phục tài khoản').waitFor();
  };
  await journal();
  await p.page.getByText(/Còn 8 mã, tạo ngày/).waitFor();
  await button('Tạo bộ mã mới').tap();
  await p.page.getByText(/Bộ cũ còn 8 mã sẽ hết hiệu lực/).scrollIntoViewIfNeeded();
  await p.shot('account-journal-ask');
  await button('Tạo mã').tap();
  const second = await shownCodes();
  assert(!second.some((c) => first.includes(c)));
  await p.page.locator('.world-codes').scrollIntoViewIfNeeded();
  await p.shot('account-journal-codes');
  for (const [width, height] of sizes) {
    await p.page.evaluate(() => document.fullscreenElement && document.exitFullscreen());
    await p.page.setViewportSize({ width, height });
    await wait(450);
    await p.page.locator('.world-codes').evaluate((e) => e.scrollIntoView({ block: 'center' }));
    await p.shot('account-journal-' + width);
    assert(await p.page.locator('.world-codes').evaluate((e) => e.scrollWidth <= e.clientWidth + 1), 'Codes cut off at ' + width);
  }
  await p.page.setViewportSize({ width: 844, height: 390 });

  // Later the way leads through the provider and back to the entry.
  await db.connection.query("UPDATE world_device SET created=now()-interval '1 hour'");
  await p.page.goto(f.origin + '/?world');
  await button('Tiếp tục').tap();
  await p.page.locator('.rank__name').waitFor();
  await journal();
  await button('Tạo bộ mã mới').tap();
  await button('Tạo mã').tap();
  await button('Để sau').waitFor();
  await look('renew');
  await button('Tạo bộ mã mới').tap();
  const third = await shownCodes();
  await button('Đã lưu, tiếp tục').tap();
  await button('Tiếp tục').tap();
  await p.page.locator('.rank__name').waitFor();
  const old = p;

  // Somebody without that account at the provider, on another device.
  provider.sub = 'brook';
  p = await f.play(null, { touch: true, width: 844, height: 390 });
  await button('Dùng mã khôi phục').tap();
  await button('Mất tài khoản Làng Trúc').tap();
  await button('Lấy lại tài khoản').waitFor();
  await look('recover');
  await p.page.locator('input[name=code]').fill(first[0]);
  await button('Lấy lại tài khoản').tap();
  await p.page.getByText('Mã đã dùng, đã thay hoặc không đúng.').waitFor();
  await p.page.locator('input[name=code]').fill(third[0].toLowerCase().replaceAll('-', ' '));
  await button('Lấy lại tài khoản').tap();
  await p.page.getByText('Đã lấy lại tài khoản. Còn 7 mã.').waitFor();
  const [, kept] = third;
  await look('recovered');
  await old.page.getByText(/Phiên|phiên/).first().waitFor();
  await old.shot('account-put-out');
  await old.context.close();
  await button('Tiếp tục').tap();
  await p.page.locator('.rank__name').waitFor();
  await until(() => p.hero?.name === 'Miên', 'not the same fighter');
  await p.context.close();

  // Once more, and the answer is lost on the way back. The account chosen for it opens the door by itself then.
  provider.sub = 'reed';
  p = await f.play(null, { touch: true, width: 844, height: 390 });
  await button('Dùng mã khôi phục').tap();
  await button('Mất tài khoản Làng Trúc').tap();
  await button('Lấy lại tài khoản').waitFor();
  await p.page.locator('input[name=code]').fill(kept);
  let lost = false;
  await p.page.route('**/world/session', async (route) => {
    if (lost || route.request().method() !== 'POST') return route.continue();
    lost = true;
    const cookie = (await p.context.cookies(f.origin + '/world')).map((c) => c.name + '=' + c.value).join('; ');
    assert.equal((await server.session(route.request().postDataJSON(), cookie)).status, 200);
    await route.abort();
  });
  await button('Lấy lại tài khoản').tap();
  await p.page.getByText(/Chưa nhận được trả lời/).waitFor();
  await button('Đăng nhập · Làng Trúc').waitFor();
  await look('unanswered');
  await button('Đăng nhập · Làng Trúc').tap();
  await button('Chọn nhân vật này').tap();
  await p.page.locator('.rank__name').waitFor();
  await p.context.close();

  // The account that was lost is a new one now, and can be deleted at once.
  provider.sub = 'river';
  p = await f.play(null, { touch: true, width: 844, height: 390 });
  await button('Đăng nhập · Làng Trúc').tap();
  await button('Đăng nhập').tap();
  await shownCodes();
  await button('Đã lưu, tiếp tục').tap();
  await button('Xóa tài khoản').tap();
  await button('Giữ tài khoản').waitFor();
  await look('erase');
  await button('Giữ tài khoản').tap();
  await p.page.getByText('Làng Trúc · Chưa có nhân vật').waitFor();
  await button('Xóa tài khoản').tap();
  await button('Giữ tài khoản').waitFor();
  await button('Xóa tài khoản').tap();
  await p.page.getByText('Đã xóa tài khoản.').waitFor();
  assert.equal(await count('world_account'), 1);
  await p.context.close();

  // A guest is linked, sees the codes once and goes on into the world.
  const guest = await server.create('Lam');
  provider.sub = 'lake';
  p = await f.play(guest, { touch: true, width: 844, height: 390 });
  await p.page.goto(f.origin + '/?world');
  await button('Đổi tài khoản').tap();
  await button('Xác nhận liên kết').tap();
  assert.equal((await shownCodes()).length, 8);
  await button('Đã lưu, tiếp tục').tap();
  await p.page.locator('.rank__name').waitFor();
  // Somebody linked before there were codes is told that they have none.
  await db.connection.query('DELETE FROM world_account_code');
  await p.page.goto(f.origin + '/?world');
  await button('Tạo mã khôi phục').waitFor();
  await look('none');
  await button('Tạo mã khôi phục').tap();
  assert.equal((await shownCodes()).length, 8);

  // With a mouse and a keyboard.
  await p.context.close();
  provider.sub = 'hill';
  p = await f.play(null);
  await button('Đăng nhập · Làng Trúc').click();
  await button('Đăng nhập Enter').or(button('Đăng nhập')).first().waitFor();
  await p.page.keyboard.press('Enter');
  await shownCodes();
  await p.shot('account-desktop-codes');
  await button('Đã lưu, tiếp tục').click();
  await p.page.getByText('Làng Trúc · Chưa có nhân vật').waitFor();
  await p.shot('account-desktop-bare');
  await button('Đăng xuất').click();
  await button('Đăng nhập · Làng Trúc').waitFor();
  console.log(
    'Signing in without an invitation, codes shown once, a fighter later, new codes from the journal and through the ' +
      'provider, a lost account brought back, deleting, linking a guest and a keyboard OK',
  );
} catch (e) {
  await p?.shot('account-stopped').catch(() => {});
  throw e;
} finally {
  try {
    if (f) await f.stop();
  } finally {
    provider.close();
  }
}
