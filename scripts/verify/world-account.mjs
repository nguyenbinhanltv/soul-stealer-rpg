/** Accounts of their own, through the screens a player sees. Needs the bundles of `build:world` and `build:world:web`. */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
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
  /** A window that fills the screen cannot be made smaller. */
  const resize = async (width, height) => {
    await p.page.evaluate(() => document.fullscreenElement && document.exitFullscreen());
    await p.page.setViewportSize({ width, height });
    await wait(450);
  };
  /** Pictures at every size, and nothing cut off or lying over something else. */
  const look = async (name, target = '.world-entry form, .world-entry__codes') => {
    const { page } = p,
      size = page.viewportSize();
    for (const [width, height] of sizes) {
      await resize(width, height);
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
    await resize(size.width, size.height);
  };
  const button = (name) => p.page.getByRole('button', { name, exact: true });
  const shownCodes = async () => {
    await p.page.locator('.world-codes li').first().waitFor();
    return p.page.locator('.world-codes li').allTextContents();
  };
  const says = (words) => p.page.getByText(words).first().waitFor();
  /** The page before the world says this on every device whose game was ended by a move. */
  const cutOff = /vừa đổi chủ nên phiên này đã kết thúc/;
  /** What the operator runs beside the world, as the guide has it. */
  const operator = (...args) =>
    execFileSync(process.execPath, ['artifacts/world/main.mjs', ...args], {
      encoding: 'utf8',
      env: { ...process.env, WORLD_DB: db.url },
    }).trim();
  /** As if the account had changed hands that much earlier. */
  const earlier = async (days) => {
    await db.connection.query("UPDATE world_account_ousted SET ousted_at=ousted_at-$1*interval '1 day'", [days]);
    await db.connection.query("UPDATE world_account SET moved=moved-$1*interval '1 day'", [days]);
    await db.connection.query("UPDATE world_identity SET created=created-$1*interval '1 day'", [days]);
  };
  /** The next request with this action is handled by the server, and its answer never comes back. */
  const lose = async (action) => {
    let lost = false;
    await p.page.route('**/world/session', async (route) => {
      const body = route.request().method() === 'POST' ? route.request().postDataJSON() : {};
      if (lost || body.action !== action) return route.continue();
      lost = true;
      const cookie = (await p.context.cookies(f.origin + '/world')).map((c) => c.name + '=' + c.value).join('; ');
      assert.equal((await server.session(body, cookie)).status, 200);
      await route.abort();
    });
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
  // Another set is a question first. The one on paper stays good until the new one is kept.
  await button('Tạo bộ mã mới').tap();
  await says(/Bộ cũ còn 8 mã sẽ hết hiệu lực/);
  await look('bare-renew');
  await button('Để sau').tap();
  await button('Chọn lớp').waitFor();
  await button('Tạo bộ mã mới').tap();
  await lose('codes');
  await button('Tạo bộ mã mới').tap();
  await says('Chưa tạo được mã. Hãy thử lại sau.');
  assert.equal(await count('world_account_code WHERE kept'), 8);
  await button('Để sau').tap();
  // That set is good for an hour, and nobody has it. The page says that it is there, and ends it.
  await p.page.reload();
  await says(/Bộ mã tạo lúc .+ chưa được xác nhận, sẽ tự hủy sau một giờ/);
  assert.equal(await count('world_account_code'), 16);
  await look('waiting');
  await button('Hủy bộ mã đang chờ').tap();
  await says('Đã hủy bộ mã đang chờ.');
  await button('Hủy bộ mã đang chờ').waitFor({ state: 'detached' });
  assert.equal(await count('world_account_code'), 8);

  // Now a fighter, and with them the invitation.
  await button('Chọn lớp').tap();
  await p.page.getByRole('button', { name: /^Kiếm Sĩ/ }).tap();
  await button('Làm Kiếm Sĩ').tap();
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
  // A fight can close the page at any moment. The codes wait for whoever comes back.
  await p.page.keyboard.press('Escape');
  await p.page.locator('.world-codes').waitFor({ state: 'detached' });
  await journal();
  assert.deepEqual(await shownCodes(), second);
  await p.page.locator('.world-codes').scrollIntoViewIfNeeded();
  await p.shot('account-journal-codes');
  for (const [width, height] of sizes) {
    await resize(width, height);
    await p.page.locator('.world-codes').evaluate((e) => e.scrollIntoView({ block: 'center' }));
    await p.shot('account-journal-' + width);
    assert(await p.page.locator('.world-codes').evaluate((e) => e.scrollWidth <= e.clientWidth + 1), 'Codes cut off at ' + width);
  }
  await resize(844, 390);
  await button('Đã lưu mã').tap();
  await says(/Còn 8 mã, tạo ngày/);
  assert.equal(await count('world_account_code'), 8);

  // One that was drawn and then forgotten is in the journal too.
  await button('Tạo bộ mã mới').tap();
  await button('Tạo mã').tap();
  await shownCodes();
  await p.page.goto(f.origin + '/?world');
  await button('Tiếp tục').tap();
  await p.page.locator('.rank__name').waitFor();
  await journal();
  await says(/Bộ mã tạo lúc/);
  for (const [width, height] of sizes) {
    await resize(width, height);
    await button('Hủy bộ mã đang chờ').evaluate((e) => e.scrollIntoView({ block: 'center' }));
    await p.shot('account-journal-waiting-' + width);
  }
  await resize(844, 390);
  await button('Hủy bộ mã đang chờ').tap();
  await button('Hủy bộ mã đang chờ').waitFor({ state: 'detached' });
  await says(/Còn 8 mã, tạo ngày/);
  assert.equal(await count('world_account_code'), 8);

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
  // Whoever has it now reads until when it can be undone, here and in the journal.
  await says(/tài khoản Làng Trúc trước đó hoặc mã khôi phục khác vẫn lấy lại được/);
  await look('recovered');
  await button('Tiếp tục').tap();
  await p.page.locator('.rank__name').waitFor();
  await until(() => p.hero?.name === 'Miên', 'not the same fighter');
  await journal();
  await says(/vẫn lấy lại được/);
  await says(/Xóa được sau/);
  assert.equal(await button('Tạo bộ mã mới').count(), 0);
  for (const [width, height] of [[844, 390], [1280, 720]]) {
    await resize(width, height);
    await p.page.getByText(/vẫn lấy lại được/).scrollIntoViewIfNeeded();
    await p.shot('account-journal-settling-' + width);
  }
  await resize(844, 390);
  const taker = p;

  // The owner was in the world meanwhile. The page says what happened, and signing in as before undoes it.
  p = old;
  await says(cutOff);
  await p.shot('account-put-out');
  await button('Vào lại').tap();
  await says(/có người dùng mã khôi phục để chuyển tài khoản này/);
  await look('moved');
  provider.sub = 'river';
  await button('Đăng nhập · Làng Trúc').tap();
  await says(/Bạn lấy lại được đến/);
  await look('undo');
  await button('Hủy đăng nhập').tap();
  await button('Đăng nhập · Làng Trúc').tap();
  await button('Lấy lại tài khoản').tap();
  // That settles it: no code of the stolen set is good any more, and the owner reads when to make new ones.
  await says('Đã lấy lại tài khoản.');
  await says(/mọi mã khôi phục cũ đã bị hủy. Hãy tạo bộ mã mới ngay sau/);
  assert.equal(await count('world_account_code'), 0);
  await look('undone');
  await button('Tiếp tục').tap();
  await p.page.locator('.rank__name').waitFor();
  await until(() => p.hero?.name === 'Miên', 'not the same fighter');
  await journal();
  await says(/Hãy tạo bộ mã mới ngay sau/);
  assert.equal(await button('Tạo mã khôi phục').count(), 0);
  for (const [width, height] of [[320, 568], [844, 390]]) {
    await resize(width, height);
    await p.page.getByText(/Hãy tạo bộ mã mới ngay sau/).evaluate((e) => e.scrollIntoView({ block: 'center' }));
    await p.shot('account-journal-undone-' + width);
  }
  p = taker;
  await button('Vào lại').tap();
  // The other side reads what happened, and what to tell the operator.
  const [{ ref }] = (await db.connection.query('SELECT left(id::text,8) AS ref FROM world_account')).rows;
  const lost = new RegExp('đã sang tay người khác và mã khôi phục của bạn không còn dùng được.+báo ngay người vận hành số ' + ref.toUpperCase());
  await says(lost);
  await look('beaten');
  await button('Dùng mã khôi phục').tap();
  provider.sub = 'brook';
  await button('Mất tài khoản Làng Trúc').tap();
  await button('Lấy lại tài khoản').waitFor();
  await p.page.locator('input[name=code]').fill(third[1]);
  await button('Lấy lại tài khoản').tap();
  await says('Mã đã dùng, đã thay hoặc không đúng.');
  await button('Hủy đăng nhập').tap();

  // Had it been the owner who lost out, the operator hands the account over, beside the running world.
  const log = operator('--account', ref.toUpperCase());
  assert.match(log, /  recover\n(.*\n)*.*  undo\n/);
  const [, signs] = /0 codes, closed until \S+\ncan be handed over to ([0-9a-f]{8}), put out \S+$/.exec(log);
  // The other side is playing. Nothing tells the running world, and it ends that game all the same.
  assert.equal(await old.page.getByText(cutOff).count(), 0);
  const from = performance.now();
  const done = operator('--hand-over', ref, signs);
  assert.match(done, new RegExp('^handed over to ' + signs + '.+\n.+ends within 10 seconds$'));
  const [, beaten] = /([0-9a-f]{8}) had it until now/.exec(done);
  await old.page.getByText(cutOff).waitFor({ timeout: 15000 });
  console.log('An open game ended', Math.round(performance.now() - from), 'ms after the order');
  await old.shot('account-handed-over');
  // Whoever has it now is not asked to report anything, and an order given twice does nothing.
  assert.throws(() => operator('--hand-over', ref, signs), /nobody with this number/);
  await p.page.reload();
  await says(/Tài khoản đã về lại với bạn lúc .+ Hãy đăng nhập lại/);
  await look('back');
  await button('Đăng nhập · Làng Trúc').tap();
  await button('Chọn nhân vật này').tap();
  await p.page.locator('.rank__name').waitFor();
  await until(() => p.hero?.name === 'Miên', 'not handed over');
  await p.context.close();
  // The owner is told at once. Signed in, there is an empty account, which still says the number.
  p = old;
  await p.page.goto(f.origin + '/?world');
  await says(lost);
  provider.sub = 'river';
  await button('Đăng nhập · Làng Trúc').tap();
  await button('Đăng nhập').tap();
  await shownCodes();
  await button('Đã lưu, tiếp tục').tap();
  await p.page.getByText('Làng Trúc · Chưa có nhân vật').waitFor();
  await says(lost);
  await look('bare-beaten');
  // The other number brings a mistake back.
  assert.match(operator('--hand-over', ref, beaten), /^handed over/);
  await p.page.reload();
  await says(/Tài khoản đã về lại với bạn/);
  await button('Đăng nhập · Làng Trúc').tap();
  await button('Chọn nhân vật này').tap();
  await p.page.locator('.rank__name').waitFor();
  // After three days the page asks for new codes.
  await earlier(3);
  await p.page.goto(f.origin + '/?world');
  await says('Ba ngày chờ đã hết. Tài khoản chưa có mã khôi phục nào, hãy tạo bộ mã mới.');
  await look('due');
  await button('Tạo mã khôi phục').tap();
  const [kept, spare] = await shownCodes();
  await button('Đã lưu, tiếp tục').tap();
  await button('Tiếp tục').waitFor();
  assert.equal(await p.page.getByText(/Ba ngày chờ đã hết/).count(), 0);
  await p.context.close();

  // Once more, and the answer is lost on the way back. The account chosen for it opens the door by itself then.
  provider.sub = 'reed';
  p = await f.play(null, { touch: true, width: 844, height: 390 });
  await button('Dùng mã khôi phục').tap();
  await button('Mất tài khoản Làng Trúc').tap();
  await button('Lấy lại tài khoản').waitFor();
  await p.page.locator('input[name=code]').fill(kept);
  await lose('recover');
  await button('Lấy lại tài khoản').tap();
  await p.page.getByText(/Chưa nhận được trả lời/).waitFor();
  await button('Đăng nhập · Làng Trúc').waitFor();
  await look('unanswered');
  await button('Đăng nhập · Làng Trúc').tap();
  await button('Chọn nhân vật này').tap();
  await p.page.locator('.rank__name').waitFor();
  await p.context.close();

  // Whoever signs in with a new account first and gets an empty one still finds the way back to the old one.
  provider.sub = 'moss';
  p = await f.play(null, { touch: true, width: 844, height: 390 });
  await button('Đăng nhập · Làng Trúc').tap();
  await button('Đăng nhập').tap();
  await shownCodes();
  await button('Đã lưu, tiếp tục').tap();
  await button('Lấy lại tài khoản cũ').tap();
  const typed = p.page.locator('input[name=code]');
  await typed.fill(spare);
  for (const [width, height] of sizes) {
    await resize(width, height);
    assert(await typed.evaluate((e) => e.scrollWidth <= e.clientWidth + 1), 'The typed code is cut off at ' + width);
  }
  await look('typed');
  await button('Lấy lại tài khoản').tap();
  await says('Đã lấy lại tài khoản. Còn 6 mã.');
  await p.context.close();

  // An account without a fighter can be deleted at once.
  provider.sub = 'stone';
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
  await lose('codes');
  await button('Xác nhận liên kết').tap();
  // Nobody goes into the world believing in codes that never came. The way in stays open.
  await says('Chưa tạo được mã. Hãy thử lại sau.');
  await button('Tiếp tục').waitFor();
  await p.page.reload();
  await button('Tạo mã khôi phục').tap();
  assert.equal((await shownCodes()).length, 8);
  await lose('saved');
  await button('Đã lưu, tiếp tục').tap();
  await says('Chưa nhận được trả lời. Hãy bấm lại.');
  await button('Đã lưu, tiếp tục').tap();
  await button('Tiếp tục').tap();
  await p.page.locator('.rank__name').waitFor();
  await p.context.close();
  // Another one has them on the way in.
  provider.sub = 'pond';
  p = await f.play(await server.create('Vân'), { touch: true, width: 844, height: 390 });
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
      'provider, a set nobody kept, a lost account brought back, taken back and handed over, lost answers, deleting, ' +
      'linking a guest and a keyboard OK',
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
