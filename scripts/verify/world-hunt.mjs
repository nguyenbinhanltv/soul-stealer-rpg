import assert from 'node:assert/strict';
import { setTimeout as wait } from 'node:timers/promises';
import { launch } from './world-browser.mjs';
import { until } from './world-fixture.mjs';
/** A gamepad that lies still until the test moves it, as in world-resume.mjs. */
const prepare = (page) =>
  page.addInitScript(() => {
    window.pad = {
      index: 0,
      id: 'Xbox Controller',
      mapping: 'standard',
      connected: true,
      axes: [0, 0, 0, 0],
      buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })),
    };
    Object.defineProperty(navigator, 'getGamepads', { value: () => [window.pad] });
  });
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
  p = await f.play(a, { width: 844, height: 390, touch: true, prepare });
  const page = p.page;
  page.setDefaultTimeout(6500);
  const btn = (name) => page.getByRole('button', { name, exact: true });
  const tap = async (name) => btn(name).tap();
  const hud = page.locator('.world-track');
  await hud.tap();
  await tap('Tự săn');
  await page.locator('.world-options summary').tap();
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
  const start = async (why) => {
    await page.locator('.rank__name').tap();
    await tap('Tự săn');
    await tap('Bắt đầu tự săn');
    await until(() => p.frame.trip?.camp === 0, why);
  };
  await start('second trip');
  const { auto } = p.frame;
  // The window behind another one goes on hunting.
  await page.evaluate(() => window.dispatchEvent(new Event('blur')));
  await wait(850);
  assert.ok(p.frame.trip, 'A lost focus ended the trip');
  // A hidden page sends nothing. The trip stands still for these two seconds and then goes on.
  const hidden = (value) =>
    page.evaluate((value) => {
      Object.defineProperty(document, 'hidden', { configurable: true, value });
      document.dispatchEvent(new Event('visibilitychange'));
    }, value);
  await hidden(true);
  await until(() => p.frame.trip?.state === 'chờ', 'A hidden page did not pause the trip', 2000);
  await wait(250);
  const paused = { ...p.self, left: p.frame.trip.seconds };
  await wait(1500);
  assert.deepEqual([p.self.x, p.self.z, p.frame.trip?.seconds], [paused.x, paused.z, paused.left]);
  await hidden(false);
  await until(() => p.frame.trip && Math.hypot(p.self.x - paused.x, p.self.z - paused.z) > 0.5, 'did not go on', 4000);
  // One move of the stick takes over, and the switch of the automatic cut stays as it was.
  await page.evaluate(() => {
    window.pad.axes[0] = 1;
  });
  await until(() => !p.frame.trip && p.hero.journey.hunt.reports[0]?.reason, 'gamepad');
  await page.evaluate(() => {
    window.pad.axes[0] = 0;
  });
  await wait(500);
  assert.deepEqual([p.hero.journey.hunt.reports[0].reason, p.frame.trip, p.frame.auto], ['Chơi tay', undefined, auto]);
  await start('restart');
  await until(() => p.hero.journey.hunt.reports[0]?.xp > 0 || !p.frame.trip, 'first two kills', 30000);
  assert.ok(p.hero.journey.hunt.reports[0]?.xp > 0, 'Hunt ended before awarding XP');
  await p.shot('hunt-fight');
  await page.keyboard.down('a');
  await until(() => !p.frame.trip && p.hero.journey.hunt.reports[0]?.reason, 'manual');
  await page.keyboard.up('a');
  const after = await read();
  assert.equal(after.journey.hunt.reports[0].reason, 'Chơi tay');
  assert.equal(after.journey.hunt.reports.length, 3);
  assert.ok(after.xp > 0);
  assert.equal(after.journey.story.hunting, 0);
  console.log('Route, touch stop, focus, hidden page, gamepad, combat, takeover, database summary OK', after.xp);
} catch (e) {
  console.error('Trip and recent reports', p?.frame?.trip, p?.hero?.journey?.hunt?.reports.slice(0, 2));
  await p?.shot('hunt-stopped').catch(() => {});
  throw e;
} finally {
  await f.stop();
}
