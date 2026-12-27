/** A level-eight character and a fresh observer share an isolated dock. */
import { strict as assert } from 'node:assert';
import { setTimeout as wait } from 'node:timers/promises';
import { launch } from './world-browser.mjs';
import { until } from './world-fixture.mjs';
import { greetingClip } from '../../src/world/protocol.ts';
import { origin } from '../../src/world/shore.ts';

const f = await launch();
try {
  const guest = await f.server.create('Nhật Minh', { x: -0.5, z: origin.z - 2 }, [
    'shrine',
    'bridge',
    'bamboo',
    'gate',
    'ferry',
    'lake',
    'warden',
    'warden-clean',
  ]);
  const novice = await f.server.create('Hà', { x: 0.5, z: origin.z + 1 });
  await f.db.connection.query(
    `UPDATE world_character SET hero=hero || '{"xp":12000,"rootKnown":true,"ash":980,"owned":["link","anchor","form"]}'::jsonb WHERE id=$1`,
    [guest.id],
  );
  const a = await f.play(guest);
  const b = await f.play(novice, { touch: true, width: 390, height: 844 });
  const observed = () => [...b.slots.values()].find((p) => p.id === a.me);
  await until(observed, 'Veteran not visible at the dock');
  const before = a.hero;
  await b.page.getByRole('button', { name: 'Đồng hành', exact: true }).tap();
  await b.page.getByText('Thành viên · 1/4').waitFor();
  assert.equal(await b.page.getByRole('button', { name: 'Thi lễ' }).count(), 0);
  await b.page.getByRole('button', { name: 'Đóng' }).tap();
  await a.page.keyboard.press('x');
  await a.page.getByRole('button', { name: 'Thi lễ', exact: true }).click();
  await until(() => a.self.anim === greetingClip && observed()?.anim === greetingClip, 'Greeting not replicated', 3000);
  await wait(860);
  await Promise.all([a.shot('salute'), b.shot('salute-observer')]);
  await until(() => a.self.anim === 'idle' && observed()?.anim === 'idle', 'Greeting did not finish', 3500);
  await a.page.keyboard.down('a');
  await until(() => observed()?.x < -2, 'Could not walk after greeting');
  await a.page.keyboard.up('a');
  await a.page.getByRole('button', { name: 'Nhân vật · Nhật Minh' }).click();
  await a.page.getByText('Đã mở Thi lễ trong bảng Đồng hành.').waitFor();
  await a.page.getByText(/Thành tích · Hạ Thạch Vệ/).waitFor();
  await wait(400);
  await a.shot('salute-journal');
  assert.deepEqual(a.hero, before);
  assert.equal(b.hero.xp, 0);
  assert.equal((await f.db.connection.query('SELECT count(*)::int AS n FROM world_receipt')).rows[0].n, 0);
  console.log('Greeting visible to both players, control restored, neither awarded a receipt');
} finally {
  await f.stop();
}
