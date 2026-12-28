/** Disposable six-scene tour. Build the world and the web client first.
 * Run --check to exercise the same route without opening a visible window. */
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { setTimeout as wait } from 'node:timers/promises';
import { camps, offset, places } from '../../src/world/shore.ts';
import { launch } from './world-browser.mjs';
import { until } from './world-fixture.mjs';

const check = process.argv.includes('--check');
const compact = process.argv.includes('--compact');
const scenes = [
  ['Lò rèn', 'Thanh Trúc', places.forge, ['shrine', 'lake'], { xp: 480, ash: 60, rootKnown: true, owned: ['link'] }],
  ['Hình nhân', 'Lam Ảnh', { ...places.dummy, z: places.dummy.z + 2.52, hp: 18 }, []],
  ['Điện Vọng Chuông', 'Tây Phong', {}, ['warden', 'lake', 'kiln']],
  ['Bãi trúc · Võ phu', 'Hàn', { ...offset(camps[2], 0, 7), hp: 140 }, ['shrine'], { xp: 480, calling: 'fist' }],
  ['Thạch Vệ', 'Minh', { ...places.boss, z: places.boss.z + 2, auto: true }, ['shrine', 'lake']],
  ['Quỷ Môn · Trận sư', 'Hạ Vũ', { ...places.gate, x: places.gate.x + 1.6, hp: 105 },
    ['shrine', 'bridge', 'bamboo'], { xp: 480, calling: 'seal' }],
];

// Use the local builds and a fresh fixture database, regardless of inherited environment.
for (const key of ['HK_WORLD_WEB_IMAGE', 'HK_WORLD_IMAGE', 'HK_WORLD_BUNDLE', 'HK_WORLD_WEB_DIR',
  'HK_FEATURES', 'HK_STILL', 'HK_BROWSER']) delete process.env[key];
let stopped = false;
const stop = () => { stopped = true; };
process.on('SIGINT', stop);
process.on('SIGTERM', stop);

async function openScene(f, index) {
  const [title, name, at, quests, hero] = scenes[index];
  const guest = await f.server.create(name, { auto: false, ...at }, quests);
  const db = f.db.connection;
  if (hero)
    await db.query('UPDATE world_character SET hero=hero||$1::jsonb WHERE id=$2', [hero, guest.id]);
  if (index === 2) {
    const ticket = { id: randomUUID(), v: 1, kind: 'palace', hard: false, step: 1, seed: 1,
      members: [guest.id], expires: Date.now() + 3600000 };
    await db.query("UPDATE world_character SET hero=jsonb_set(hero,'{journey,runs,tickets,palace}',$1) WHERE id=$2",
      [ticket, guest.id]);
  }
  const p = await f.play(guest, {
    touch: true, width: compact ? 568 : 844, height: compact ? 320 : 390,
    prepare: page => page.addInitScript(() => {
      if (location.protocol === 'http:') localStorage.setItem('hon-kiem.settings', JSON.stringify({
        version: 1, chosen: { quality: 'low', sound: 'soft', effects: 75, fieldMusic: 50 },
      }));
    }),
  });
  assert.equal(p.frame.areaPreview, true);
  let next = false;
  await p.page.exposeFunction('nextScene', () => { next = true; });
  await p.page.evaluate(async title => {
    if (document.fullscreenElement) await document.exitFullscreen();
    document.title = 'Hồn Kiếm · ' + title + ' · F8 qua cảnh';
    window.addEventListener('keydown', e => {
      if (e.repeat || !(e.code === 'F8' || (e.shiftKey && e.code === 'Enter'))) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      window.nextScene();
    }, true);
  }, title);
  console.log((index + 1) + '/' + scenes.length + '  ' + title + ' · F8 hoặc Shift+Enter để đi tiếp. Đóng cửa sổ để dừng.');
  if (check) {
    await exercise(p, index, title);
    await p.page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
    await p.shot('tour-' + (compact ? 568 : 844) + '-' + (index + 1));
    await p.page.keyboard.press(index % 2 ? 'Shift+Enter' : 'F8');
    await until(() => next, 'Chưa tới cảnh kế tiếp', 2000);
  }
  const end = Date.now() + 20 * 60000;
  while (!next && !p.page.isClosed() && !stopped && Date.now() < end) await wait(200);
  if (!next) stopped = true;
  return p;
}

async function exercise(p, i, title) {
  const { page } = p;
  page.setDefaultTimeout(7500);
  const button = name => page.getByRole('button', { name, exact: true }).first();
  await until(() => p.frame.online >= 1, 'Chưa vào vùng');
  assert.equal(await page.locator('.touch__buttons button').count(), 4);
  if (i === 0) {
    await button('Kiếm phổ').tap();
    await button('Trang bị').tap();
    for (const weapon of ['Nhật kiếm', 'Vũ kiếm']) {
      await page.locator('.world-recipe').filter({ hasText: weapon }).getByRole('button', { name: '60 tro', exact: true }).tap();
      await page.getByRole('region', { name: 'So trang bị' }).waitFor();
      await button('Giữ đồ').tap();
    }
    assert.equal(p.hero.ash, 60);
  } else if (i === 1) {
    assert.equal(p.self.hp, 18);
    await page.locator('.world-actions button').filter({ hasText: 'Hình nhân' }).tap();
    await page.getByRole('button', { name: /Luyện đỡ đòn/ }).tap();
    await until(() => p.frame.held, 'Hình nhân chưa vào trận');
  } else if (i === 2) {
    await button('Đồng hành').tap();
    await button('Tìm nhóm').tap();
    await page.getByRole('radio', { name: title, exact: true }).or(button(title)).first().tap();
    await button('Tiếp tục một mình').tap();
    await until(() => p.frame.run?.step === 1, 'Chưa tới song vệ');
    await page.locator('.boss [role=meter]').nth(1).waitFor();
    await page.locator('.touch__buttons .thumb--volley').tap();
    await until(() => p.frame.cast > 0, 'Chưa phóng kiếm');
  } else if (i === 3) assert.equal(p.self.calling, 'fist');
  else if (i === 4) {
    await page.locator('.world-actions button').filter({ hasText: 'Gọi Thạch Vệ' }).tap();
    if (await button('Gọi Thạch Vệ').isVisible()) await button('Gọi Thạch Vệ').tap();
    await until(() => p.frame.warden?.phase === 1, 'Chưa mở trận chuông');
  } else {
    assert.equal(p.self.calling, 'seal');
    await until(() => p.frame.gate.phase === 'calling', 'Cổng chưa gọi');
  }
}

const f = await launch({ headless: check, features: 'all', provider: { WORLD_AREA_PREVIEW: 'shore,lake' } });
try {
  assert.equal(new URL(f.origin).hostname, '127.0.0.1');
  let previous;
  for (let i = 0; i < scenes.length && !stopped; i++) {
    // Keep a window open between scenes. On macOS closing the last window can end an interactive run.
    if (previous) await previous.page.goto('about:blank').catch(() => {});
    const current = openScene(f, i);
    if (previous) {
      const old = previous;
      await Promise.race([current, until(() => f.browser.contexts().length >= 2, 'Không mở được cửa sổ kế')]);
      await old.context.close();
    }
    previous = await current;
  }
  if (check) assert(!stopped, 'Đã dừng trước khi đi hết sáu cảnh');
} finally {
  await f.stop();
}
