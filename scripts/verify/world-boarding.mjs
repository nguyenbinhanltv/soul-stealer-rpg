/** Check the same ferry instructions in a desktop and a touch viewport, using real party transfers. */
import { strict as assert } from 'node:assert';
import { setTimeout as wait } from 'node:timers/promises';
import { launch } from './world-browser.mjs';
import { until } from './world-fixture.mjs';
import { distance, lakePlaces, origin, places } from '../../src/world/shore.ts';

const f = await launch();
let captain, guest;
try {
  const prerequisites = ['shrine', 'bridge', 'bamboo', 'gate'];
  const a = await f.server.create('Lâm', { x: places.ferry.x - 2, z: places.ferry.z }, [...prerequisites, 'ferry']);
  const b = await f.server.create('Thư', origin, prerequisites);
  await f.db.connection.query(`UPDATE world_character SET hero=hero||'{"xp":180,"rootKnown":true,"owned":["link"]}'::jsonb`);
  captain = await f.play(a);
  guest = await f.play(b, { touch: true, width: 390, height: 844 });
  const crew = [captain, guest];
  const button = (p, name) => p.page.getByRole('button', { name, exact: true });
  const action = (p, label) => p.page.locator('.world-actions button').filter({ hasText: label });
  for (const p of crew) p.page.setDefaultTimeout(10000);
  await captain.page.keyboard.press('x');
  await button(captain, 'Mời').click();
  await button(guest, 'Đồng hành').tap();
  await button(guest, 'Đồng ý').tap();
  await until(() => crew.every((p) => p.team?.members.length === 2));
  await captain.page.getByText('Chưa đủ ba đèn').waitFor();
  await guest.page.getByText(/Thuyền · 1\/2 sẵn sàng/).waitFor();
  await captain.shot('boat-wait');
  await guest.shot('boat-touch');
  await button(guest, 'Ghim thuyền · ' + Math.ceil(distance(origin, places.ferry)) + ' m').tap();
  await guest.page.locator('.world-track').filter({ hasText: 'Vong Thuyền' }).waitFor();
  await guest.page.keyboard.down('d');
  try {
    await until(() => guest.self.x >= places.ferry.x - 2);
  } finally {
    await guest.page.keyboard.up('d');
  }
  await action(guest, 'Cắt đèn thuyền').tap();
  await until(() => guest.hero.quests.includes('ferry'));
  await action(guest, 'Tập hợp nhóm').tap();
  await guest.page.getByText(/Thuyền · 2\/2 sẵn sàng/).waitFor();
  await captain.page.getByText(/Thuyền · 2\/2 sẵn sàng/).waitFor();
  await guest.shot('boat-ready');
  await button(guest, 'Đóng').tap();
  await captain.page.keyboard.press('Escape');
  const cross = async (label, area, owner) => {
    await action(captain, label).click();
    await until(() => crew.every((p) => p.self && p.frame.area === area), 'Party transfer failed');
    await until(() => crew.every((p) => p.frame.online === 2 && p.team.members.length === 2));
    const { rows } = await f.db.connection.query('SELECT place FROM world_character');
    assert.equal(rows.length, 2);
    for (const { place } of rows) {
      assert.equal(place.area, area);
      assert.equal(place.owner, owner);
    }
    for (const p of crew) assert.equal(p.epochs, owner);
    console.log('Both swordsmen arrived in', area, 'with generation', owner);
  };
  await cross('Sang Băng Hồ', 'lake', 2);
  await wait(500);
  await captain.shot('boat-lake');
  for (const p of crew) {
    if (distance(p.self, lakePlaces.ferry) < 5) continue;
    await p.page.keyboard.down('d');
    try {
      await until(() => p.self.x >= lakePlaces.ferry.x - 1.2);
    } finally {
      await p.page.keyboard.up('d');
    }
    if (p.self.z > lakePlaces.ferry.z + 4) {
      await p.page.keyboard.down('w');
      try {
        await until(() => p.self.z <= lakePlaces.ferry.z + 1.5);
      } finally {
        await p.page.keyboard.up('w');
      }
    }
  }
  await cross('Về bến', 'shore', 3);
  const trips = await f.db.connection.query('SELECT status FROM world_crossing ORDER BY expires');
  assert.deepEqual(
    trips.rows.map((r) => r.status),
    ['committed', 'committed'],
  );
  assert.equal(guest.hero.xp, 180);
  assert.equal(captain.hero.xp, 180);
} catch (e) {
  await captain?.shot('boat-captain-failed').catch(() => {});
  await guest?.shot('boat-guest-failed').catch(() => {});
  throw e;
} finally {
  await f.stop();
}
