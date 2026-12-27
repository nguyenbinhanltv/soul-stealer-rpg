import assert from 'node:assert/strict';
import { setTimeout as wait } from 'node:timers/promises';
import { launch } from './world-browser.mjs';
import { until } from './world-fixture.mjs';
import { places } from '../../src/world/shore.ts';
const stock = { reed: 'Đốt trúc', ore: 'Quặng', blank: 'Phôi' };
const none = { free: 0, bound: 0 };
const f = await launch({ features: 'all' });
let p;
try {
  const who = await f.server.create('Vũ Thường', places.forge, ['shrine']);
  const db = f.db.connection;
  const { rows } = await db.query('select hero from world_character where id=$1', [who.id]);
  const hero = rows[0].hero;
  Object.assign(hero, { xp: 20315, ash: 800, owned: ['sun', 'link', 'coal'], rootKnown: true });
  for (const set of hero.presets) {
    set.weapon = 'sun';
    set.charm = 'coal';
  }
  // Enough from the field for one blank of the player's own making.
  hero.journey.bench.supply = { reed: { free: 1, bound: 0 }, ore: { free: 2, bound: 0 } };
  await db.query('update world_character set hero=$1 where id=$2', [hero, who.id]);
  p = await f.play(who, { touch: true, width: 844, height: 390 });
  const { page } = p;
  page.setDefaultTimeout(6500);
  await page.evaluate(() => document.fullscreenElement && document.exitFullscreen());
  const panel = page.locator('.world-panel');
  const btn = (name) => panel.getByRole('button', { name, exact: true });
  const shot = async (label) => {
    for (const [width, height] of [
      [568, 320],
      [390, 844],
      [844, 390],
      [1280, 720],
    ]) {
      await page.setViewportSize({ width, height });
      await wait(250);
      const issues = await page.evaluate(() =>
        [...document.querySelectorAll('.world-panel,.settings__part,.settings__list,.world-row,.world-recipe')]
          .filter((e) => e.scrollWidth > e.clientWidth + 3)
          .map((e) => e.className),
      );
      assert.deepEqual(issues, [], label + ' ' + width);
      await p.shot('craft-' + label + '-' + width);
    }
  };
  /** Every line of the preview has to be what the server then saves, and nothing may change that it did not name. */
  const accept = async () => {
    const old = p.hero;
    const lines = await panel.locator('p').allTextContents();
    await btn('Xác nhận').tap();
    await until(() => p.hero.version > old.version, 'confirmation', 3000);
    const bench = p.hero.journey.bench,
      was = old.journey.bench;
    const stones = (b) => b.issued - b.spent;
    assert(
      lines.includes(`Tro ${old.ash} → ${p.hero.ash} · Tinh thạch ${stones(was)} → ${stones(bench)}`),
      'price in ' + lines.join(' | '),
    );
    const changes = [];
    for (const k of new Set([...Object.keys(was.supply), ...Object.keys(bench.supply)])) {
      const [a, b] = [was.supply[k] ?? none, bench.supply[k] ?? none];
      if (a.free + a.bound !== b.free + b.bound)
        changes.push(`${stock[k]} ${a.free + a.bound} → ${b.free + b.bound} (${b.bound} khóa)`);
    }
    assert.deepEqual(lines.filter((l) => l.endsWith(' khóa)')).sort(), changes.sort());
    // The forge page then shows the strength of the saved hero.
    const after = lines.find((l) => l.startsWith('Sau · '))?.slice(6);
    if (after) await panel.getByText(after + ' · ').waitFor();
    return after;
  };
  await page.getByRole('button', { name: 'Kiếm phổ', exact: true }).tap();
  await btn('Trang bị').tap();
  await btn('Cường hóa').tap();
  await btn('Vật liệu').tap();
  await btn('5').tap();
  await btn('Mua 5 Phôi · 75 tro').tap();
  await accept();
  assert.equal(p.hero.ash, 725);
  await btn('Rèn').tap();
  await shot('equipment');
  await btn('Cường hóa +1').tap();
  await shot('preview');
  assert(await accept(), 'no change of strength in the preview');
  assert.equal(p.hero.journey.bench.items[0].level, 1);
  await btn('Đóng').tap();
  await panel.getByRole('button', { name: 'Trang bị', pressed: true, exact: true }).first().waitFor();
  await btn('Sổ nghề').tap();
  await btn('Thợ rèn').tap();
  await shot('skills');
  await btn('1').tap();
  await btn('Làm 1 Phôi').tap();
  await accept();
  assert.deepEqual(p.hero.journey.bench.supply.blank, { free: 1, bound: 4 });
  const before = p.hero;
  await page.goto('about:blank');
  await p.context.close();
  await wait(500);
  p = await f.play(who);
  assert.deepEqual(p.hero, before);
  assert.equal(p.hero.ash, 701);
  assert.equal(p.hero.journey.bench.issued, 191);
  console.log('Crafting, four responsive sizes, preview equal to the saved result, focus and saved upgrade OK');
} catch (e) {
  await p?.shot('craft-stopped').catch(() => {});
  throw e;
} finally {
  await f.stop();
}
