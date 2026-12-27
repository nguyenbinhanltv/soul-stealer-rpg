/** A late-game forge session through the actual buttons, then a fresh browser using the same cookie. */
import { strict as assert } from 'node:assert';
import { setTimeout as wait } from 'node:timers/promises';
import { launch } from './world-browser.mjs';
import { until } from './world-fixture.mjs';
import { places } from '../../src/world/shore.ts';

const f = await launch();
let p;
try {
  const guest = await f.server.create('Thanh Mai', places.forge, ['shrine']);
  const piece = (pattern) => ({ pattern, source: 'fixture/' + pattern });
  const bag = { pouch: Array.from({ length: 24 }, (_, i) => piece(i)), waiting: [piece(24)], petals: 5 };
  const seed = { xp: 12000, ash: 3000, seals: 1, mastery: { slash: 240, pierce: 0, crush: 48 }, bag };
  await f.db.connection.query('UPDATE world_character SET hero = hero || $1::jsonb WHERE id=$2', [seed, guest.id]);
  p = await f.play(guest, { width: 1280, height: 720 });
  const { page } = p;
  page.setDefaultTimeout(5500);
  const panel = page.locator('.world-panel');
  const at = (name, scope = panel) => scope.getByRole('button', { name, exact: true });
  const tab = (label) => panel.locator('.choice').first().getByText(label, { exact: true }).click();
  const row = (label) => panel.locator('.world-recipe').filter({ hasText: label });
  const preset = () => p.hero.presets[p.hero.active];
  let revision = p.hero.version;
  const act = async (name, cost = 0, scope = panel) => {
    const ash = p.hero.ash;
    await at(name, scope).click();
    await until(() => p.hero.version > revision, 'No receipt for ' + name, 4000);
    assert.equal(p.hero.version, ++revision, name);
    assert.equal(p.hero.ash, ash - cost, name);
    assert.equal(p.hero.xp, seed.xp);
    // Stay below the three-commands-per-second server budget.
    await wait(360);
  };
  await page.keyboard.press('q');
  await act('Lướt Kiếm · Pursuit');
  await act('36 tro', 36);
  await act('240 tro', 240);
  await act('480 tro', 480);
  await act('Ô III · Đổi sang nhánh phụ');
  await act('Đổi sang quét');
  assert.equal(preset().root, 'pursuit');
  assert(preset().third && preset().sweep);
  await panel.getByText('Lướt Kiếm → Lưu Thủy → Phản Kiếm', { exact: true }).waitFor();
  await tab('Trang bị');
  await act('60 tro', 60, row('Nhật kiếm'));
  await act('120 tro', 120, row('Bùa lửa'));
  await panel.getByText('Bình Minh', { exact: true }).waitFor();
  await tab('Phi kiếm');
  await act('Chia mục tiêu');
  assert(preset().spread);
  const first = page.getByRole('group', { name: 'Kiếm I', exact: true });
  const second = page.getByRole('group', { name: 'Kiếm II', exact: true });
  await act('Phá Sơn', 0, first);
  assert.deepEqual(preset().pair, ['crush', 'slash']);
  assert(preset().spread);
  await act('Kinh Lôi', 0, second);
  assert(!preset().spread);
  assert(await at('Chia mục tiêu').isDisabled());
  await act('Nguyệt Đao', 0, first);
  await act('Chia mục tiêu');
  const equipped = structuredClone(preset());
  await p.shot('loadout-split');
  await act('Bộ 2');
  await tab('Trang bị');
  await act('60 tro', 60, row('Vũ kiếm'));
  await act('120 tro', 120, row('Ngọc trai'));
  await panel.getByText('Sương Mai', { exact: true }).waitFor();
  assert.equal(preset().root, 'focus');
  const mist = structuredClone(preset());
  await p.shot('loadout-mist');
  await act('Bộ 3');
  assert.equal(preset().weapon, 'reed');
  await act('Trang bị', 0, row('Nhật kiếm'));
  await act('Trang bị', 0, row('Ngọc trai'));
  await panel.getByText('Chưa cộng hưởng', { exact: true }).waitFor();
  await act('Bộ 1');
  assert.deepEqual(preset(), equipped);
  assert.deepEqual(p.hero.presets[1], mist);
  assert.equal(p.hero.presets[2].charm, 'pearl');
  await tab('Nét mực');
  await act('Khắc vân đào · 1 ấn');
  assert.equal(p.hero.seals, 0);
  assert.equal(p.hero.style, 'seal');
  await act('120 tro', 120);
  await act('960 tro', 960);
  await act('300 tro', 300);
  assert.equal(p.hero.style, 'ink');
  assert(p.hero.owned.includes('shrine'));
  await tab('Kho bến');
  assert(await at('Túi đầy', row('Tuyết lục')).isDisabled());
  await act('Khắc', 0, row('Nguyệt bạch'));
  assert.equal(p.hero.style, 'mark-0');
  await act('Cất', 0, row('Nguyệt bạch'));
  assert.equal(p.hero.style, '');
  await act('Nhận', 0, row('Tuyết lục'));
  await act('Khắc', 0, row('Tuyết lục'));
  await act('Vân bạch');
  assert.equal(p.hero.bag.petals, 0);
  assert.deepEqual(
    p.hero.bag.waiting.map((i) => i.pattern),
    [0, 25],
  );
  assert.equal(p.hero.bag.pouch.length, 24);
  assert.equal(p.hero.style, 'mark-24');
  assert.equal(p.hero.ash, 504);
  const saved = p.hero;
  await page.goto('about:blank');
  await p.context.close();
  await wait(800);
  p = await f.play(guest, { touch: true, width: 390, height: 844 });
  assert.deepEqual(p.hero, saved);
  await until(() => p.self?.style === 'mark-24', 'Equipped pattern missing after reconnect');
  await wait(1200);
  await p.shot('loadout-restored');
  await p.page.getByRole('button', { name: 'Kiếm phổ', exact: true }).tap();
  await p.page.locator('.world-panel .choice').first().getByText('Phi kiếm', { exact: true }).tap();
  await p.page.getByRole('button', { name: 'Gom mục tiêu', pressed: true }).waitFor();
  const { rows } = await f.db.connection.query(
    'SELECT revision,xp,ash FROM world_receipt WHERE character_id=$1 ORDER BY revision',
    [guest.id],
  );
  assert.equal(rows.length, revision);
  assert.deepEqual(
    rows.map((r) => Number(r.revision)),
    Array.from({ length: revision }, (_, i) => i + 1),
  );
  assert.equal(rows.at(-1).ash, saved.ash);
  assert.equal(rows.at(-1).xp, saved.xp);
  console.log('Three presets restored, split targeting, both sets, ink, full pouch and storage OK', { revision, ash: saved.ash });
} catch (error) {
  console.error('Last notices', p?.messages.slice(-3));
  await p?.shot('loadout-failure').catch(() => {});
  throw error;
} finally {
  await f.stop();
}
