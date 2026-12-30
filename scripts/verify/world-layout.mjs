/** Production UI at the project's narrowest supported viewports. Requires the VITE_WORLD build. */
import { strict as assert } from 'node:assert';
import { setTimeout as wait } from 'node:timers/promises';
import { launch } from './world-browser.mjs';
import { until } from './world-fixture.mjs';
const invite = process.env.HK_INVITED || process.env.HK_WORLD_WEB_IMAGE ? 'lantern-layout-fixture' : undefined;
const f = await launch({ invite });
const problems = [];
let player;
async function check(name, selectors) {
  const { page } = player;
  await wait(600);
  await player.shot('layout-' + name);
  const issues = await page.evaluate((s) => {
    const errors = [];
    for (const node of document.querySelectorAll(s)) {
      const { x, y, width: w, height: h } = node.getBoundingClientRect();
      if (w * h === 0 || node.inert || node.closest('[inert]') || node.disabled) continue;
      const item = (node.getAttribute('aria-label') || node.textContent || node.className).trim().slice(0, 28);
      if (x < -1 || x + w > innerWidth + 1 || y < -1 || y + h > innerHeight + 1) errors.push([item, 'clipped', x, y, w, h]);
      if (!node.contains(document.elementFromPoint(x + w / 2, y + h / 2)))
        errors.push([item, 'covered', document.elementFromPoint(x + w / 2, y + h / 2)?.className]);
    }
    for (const node of document.querySelectorAll('.settings__part,.settings__list,.world-entry')) {
      if (node.scrollWidth > node.clientWidth + 2)
        errors.push([node.className, 'x overflow', node.scrollWidth - node.clientWidth]);
    }
    return errors;
  }, selectors);
  if (issues.length) {
    console.log(name, issues);
    problems.push({ name, issues });
  }
}
const sizes = [
  [320, 568],
  [568, 320],
  [390, 844],
  [844, 390],
];
const title = '.world-entry button,.world-entry input';
const panel = '.world-panel .settings__foot button';
const hud = '.world .hud button,.world .touch button';
try {
  player = await f.play(null, { touch: true, width: 320, height: 568, lobby: true });
  const { page } = player;
  for (const [width, height] of sizes) {
    await page.setViewportSize({ width, height });
    await check(width + '-lobby', '.lobby button');
  }
  await page.locator('.lobby__modes').getByRole('button', { name: /^(Thế Giới Mở|Open World)/ }).tap();
  await page.locator('.lobby').getByRole('button', { name: /^(Đã có nhân vật|I have a character)$/ }).tap();
  await page.locator('form .button--primary').waitFor();
  for (const [width, height] of sizes) {
    await page.setViewportSize({ width, height });
    await check(width + (invite ? '-invited' : '-entry'), title);
    if (width === 320 || width === 568) {
      await page.locator('.world-restore').tap();
      await check(width + '-code', title);
      await page.locator('.world-restore').tap();
    }
  }
  // Where there are classes, one is chosen before the name, and both screens have to fit as well.
  if (await page.getByRole('button', { name: 'Chọn lớp' }).count()) {
    await page.getByRole('button', { name: 'Chọn lớp' }).tap();
    await page.getByRole('button', { name: /^Kiếm Sĩ/ }).tap();
    await page.evaluate(() => document.fullscreenElement && document.exitFullscreen());
    for (const [width, height] of sizes) {
      await page.setViewportSize({ width, height });
      await check(width + '-class', '.world-callings button');
    }
    await page.getByRole('button', { name: 'Làm Kiếm Sĩ' }).tap();
    for (const [width, height] of sizes) {
      await page.setViewportSize({ width, height });
      await check(width + '-naming', title);
    }
  }
  await page.locator('input[name=name]').fill('Nguyệt Trúc Thanh');
  if (invite) {
    const field = page.getByLabel('Mã mời');
    await field.fill('invalid-fixture');
    await page.locator('form .button--primary').tap();
    await page.getByText(/Mã mời không đúng/).waitFor({ timeout: 5000 });
    assert.equal((await f.db.connection.query('SELECT count(*)::int AS count FROM world_character')).rows[0].count, 0);
    await check('invitation-retry', title);
    await field.fill(invite);
  }
  await page.locator('form .button--primary').tap();
  await page.locator('.world .vitals').waitFor();
  await until(() => player.self, 'Missing actor');
  await page.evaluate(() => document.fullscreenElement && document.exitFullscreen());
  for (const [width, height] of sizes) {
    await page.setViewportSize({ width, height });
    await check(width + '-hud', hud);
    const auto = page.getByRole('button', { name: 'Tự đánh', exact: true });
    assert.equal((await auto.innerText()).trim(), 'Auto');
    if (width === 320) {
      for (const enabled of [false, true]) {
        await auto.tap();
        await until(() => player.frame.auto === enabled, 'Auto-slash did not switch');
        await page.getByRole('button', { name: 'Tự đánh', pressed: enabled }).waitFor({ timeout: 3000 });
      }
    }
    await page.locator('.quick [aria-label="Bản đồ"]').tap();
    await page.locator('.world-atlas').waitFor();
    await check(width + '-map', panel);
    if (width === 320 || width === 568) {
      await page.locator('.world-camps summary').tap();
      const sites = page.locator('.world-camps button');
      assert.equal(await sites.count(), 9);
      await sites.nth(7).scrollIntoViewIfNeeded();
      await check(width + '-hunting', panel);
      await sites.nth(7).tap();
      await page.locator('.world-track').getByText('Bờ chuông 2').waitFor({ timeout: 3500 });
      await page.locator('.quick [aria-label="Bản đồ"]').tap();
      await page.getByRole('button', { name: 'Gỡ ghim' }).tap();
      await page.locator('.world-track').getByText('Bia đá').waitFor({ timeout: 3500 });
    } else {
      await page.getByRole('button', { name: 'Đóng' }).tap();
    }
    await page.getByRole('button', { name: 'Lò rèn', exact: true }).tap();
    await check(width + '-forge', panel);
    await page.locator('.world-panel .choice').first().getByText('Phi kiếm', { exact: true }).tap();
    const first = page.getByRole('group', { name: 'Kiếm I', exact: true }),
      second = page.getByRole('group', { name: 'Kiếm II', exact: true });
    await first.waitFor();
    if (width === 320) {
      assert.equal(await first.locator('[aria-pressed=true]').innerText(), 'Nguyệt Đao');
      assert.equal(await second.locator('[aria-pressed=true]').innerText(), 'Phá Sơn');
      const pair = () => player.hero.presets[player.hero.active].pair.join('/');
      await first.getByText('Phá Sơn').tap();
      await until(() => pair() === 'crush/slash', 'Weapons did not swap');
      await second.getByRole('button', { name: 'Nguyệt Đao', pressed: true }).waitFor({ timeout: 3000 });
      await second.getByText('Kinh Lôi').tap();
      await until(() => pair() === 'crush/pierce', 'Second weapon did not change');
      await second.getByRole('button', { name: 'Kinh Lôi', pressed: true }).waitFor({ timeout: 3000 });
    }
    await second.scrollIntoViewIfNeeded();
    await check(width + '-swords', panel);
    await page.getByRole('button', { name: 'Đóng' }).tap();
  }
  await page.locator('.quick [aria-label="Bản đồ"]').tap();
  await page.locator('.world-atlas text').filter({ hasText: 'Quỷ Môn' }).tap();
  await page.locator('.world-track').getByText('Quỷ Môn').waitFor();
  await page.goto('about:blank');
  await player.context.close();
  const lake = await f.server.create('Linh', { x: 0, z: 78, area: 'lake' }, ['bamboo', 'gate', 'ferry']);
  player = await f.play(lake);
  await player.page.keyboard.press('r');
  await player.page.locator('.world-atlas').waitFor();
  await check('lake', panel);
  await player.page.setViewportSize({ width: 390, height: 844 });
  await check('lake-mobile', panel);
  assert.deepEqual(problems, []);
  console.log('All entry, HUD and menu checks passed');
} catch (e) {
  await player?.shot('layout-stopped').catch(() => {});
  throw e;
} finally {
  await f.stop();
}
