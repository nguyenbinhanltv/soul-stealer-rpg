/** Three stops along the bamboo route. Run --before against the build before T11. */
import assert from 'node:assert/strict';
import { setTimeout as wait } from 'node:timers/promises';
import { launch } from './world-browser.mjs';
import { until } from './world-fixture.mjs';
import { camps, offset, distance } from '../../src/world/shore.ts';

const before = process.argv.includes('--before');
const compact = process.argv.includes('--compact');
const f = await launch({ features: 'realm,classes', provider: { WORLD_AREA_PREVIEW: 'shore' } });
try {
  const touch = {
    touch: true, width: compact ? 568 : 844, height: compact ? 320 : 390,
    prepare: page => page.addInitScript(() => {
      if (location.protocol === 'http:') localStorage.setItem('hon-kiem.settings', JSON.stringify({
        version: 1, chosen: { quality: 'low', sound: 'off' },
      }));
    }),
  };
  const enter = async (name, at) => {
    const actor = await f.play(await f.server.create(name, { ...at, auto: false }), touch);
    assert(actor.frame.areaPreview);
    await wait(360);
    return actor;
  };
  const shot = (a, name) => a.shot('trail-' + (before ? 'before-' : 'after-') + (compact ? '568-' : '') + name);
  const leader = await enter('Hàn', offset(camps[2], 0, 7));
  const actors = [...leader.slots.values()];
  if (!before) {
    assert.equal(actors.filter(a => a.style === 'leader').length, 1);
    assert(actors.some(a => a.style === 'covered'));
  }
  await shot(leader, 'leader');
  await leader.context.close();

  const ambush = await enter('An', offset(camps[3], 0, before ? 10 : 13));
  const pack = () => [...ambush.slots.values()].filter(a => a.kind !== 'ronin' && distance(a, camps[3]) < 13);
  if (!before) {
    assert(ambush.frame.ambushes?.includes(3));
    assert.equal(pack().length, 2);
    await shot(ambush, 'approach');
    await ambush.page.keyboard.down('w');
    await until(() => distance(ambush.self, camps[3]) < 10.3, 'Cannot approach the camp', 3000, 10);
    await ambush.page.keyboard.up('w');
    await wait(360);
    assert(ambush.frame.ambushes?.includes(3));
  }
  await shot(ambush, 'skirt');
  await ambush.page.keyboard.down('w');
  await until(() => distance(ambush.self, camps[3]) < 6.5, 'Cannot cross the boundary', 4000, 10);
  await ambush.page.keyboard.up('w');
  if (!before) {
    await until(() => pack().filter(a => a.anim === 'spawn').length === 2, 'No warning for the pair', 1000, 10);
    assert(!ambush.frame.ambushes?.includes(3));
  }
  await wait(260);
  await shot(ambush, 'spring');
  await ambush.context.close();

  const stone = await enter('Ngọc', { x: -60, z: before ? 17 : 22 });
  if (!before) {
    await shot(stone, 'stone');
    assert(!stone.frame.blessing);
    await stone.page.keyboard.down('w');
    await until(() => stone.self.z < 17.3, 'Cannot reach the stone', 4000, 10);
    await stone.page.keyboard.up('w');
  }
  if (!before) await until(() => stone.frame.blessing > 45, 'No blessing from the stone', 3500);
  else await wait(1000);
  await wait(400);
  await shot(stone, 'blessing');
  await stone.page.locator('.quick [aria-label="Bản đồ"]').tap({ timeout: 4000 });
  await wait(370);
  await shot(stone, 'map');
  const list = stone.page.locator('details.world-camps');
  await list.locator('summary').tap({ timeout: 4000 });
  await list.getByRole('button').nth(3).scrollIntoViewIfNeeded();
  await wait(420);
  if (!before) {
    for (const hint of ['Hộ Hồn', 'Bia phước', 'phục kích'])
      assert.equal(await list.getByRole('button').filter({ hasText: hint }).count(), 2);
  }
  await shot(stone, 'camps');
  console.log(before ? 'Captured earlier camps' : 'Leader, covered pack, bypass, two spawns, blessing and both trails OK');
} finally {
  await f.stop();
}
