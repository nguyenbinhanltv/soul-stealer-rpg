import assert from 'node:assert/strict';
import { launch } from './world-browser.mjs';
import { until } from './world-fixture.mjs';
const f = await launch({ features: 'all' });
let p;
try {
  const a = await f.server.create('Lạc Diệp');
  const read = async () =>
    (await f.db.connection.query('select hero from world_character where id=$1', [a.id])).rows[0].hero;
  const h = await read();
  h.linked = true;
  h.journey.story.choices = [0];
  h.journey.hunt.known = [0, 1, 2, 3, 4, 6, 7, 8];
  await f.db.connection.query('update world_character set hero=$1 where id=$2', [h, a.id]);
  p = await f.play(a, { width: 844, height: 390, touch: true });
  const page = p.page;
  page.setDefaultTimeout(6500);
  const btn = (name) => page.getByRole('button', { name, exact: true });
  const tap = async (name) => btn(name).tap();
  const hud = page.locator('.world-track');
  await hud.tap();
  await tap('Tự săn');
  await tap('10 phút');
  await tap('Bãi trúc 2');
  await tap('Đi tiếp');
  await p.shot('hunt-route');
  await tap('Bắt đầu tự săn');
  await until(() => p.frame.trip?.camp === 0, 'start');
  await p.shot('hunt-active');
  await hud.tap();
  await until(() => !p.frame.trip && p.hero.journey.hunt.reports[0]?.reason, 'stop');
  assert.equal(p.hero.journey.hunt.reports[0].xp, 0);
  await page.locator('.rank__name').tap();
  await tap('Tự săn');
  await tap('Bắt đầu tự săn');
  await until(() => p.frame.trip?.camp === 0, 'restart');
  await until(() => p.hero.journey.hunt.reports[0]?.xp > 0 || !p.frame.trip, 'first two kills', 30000);
  assert.ok(p.hero.journey.hunt.reports[0]?.xp > 0, 'Hunt ended before awarding XP');
  await p.shot('hunt-fight');
  await page.keyboard.down('a');
  await until(() => !p.frame.trip && p.hero.journey.hunt.reports[0]?.reason, 'manual');
  await page.keyboard.up('a');
  const after = await read();
  assert.equal(after.journey.hunt.reports[0].reason, 'Chơi tay');
  assert.equal(after.journey.hunt.reports.length, 2);
  assert.ok(after.xp > 0);
  assert.equal(after.journey.story.hunting, 0);
  console.log('Route, touch stop, combat, takeover, database summary OK', after.xp);
} catch (e) {
  console.error('Trip and recent reports', p?.frame?.trip, p?.hero?.journey?.hunt?.reports.slice(0, 2));
  await p?.shot('hunt-stopped').catch(() => {});
  throw e;
} finally {
  await f.stop();
}
