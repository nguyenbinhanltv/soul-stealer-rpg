/** A real camp kill closes a short goal. Follow it across the journal, a reload and a change of plan. */
import assert from 'node:assert/strict';
import { setTimeout as wait } from 'node:timers/promises';
import { camps, distance, offset } from '../../src/world/shore.ts';
import { launch } from './world-browser.mjs';
import { until } from './world-fixture.mjs';
import { has } from './world-sets.mjs';

const f = await launch({ features: 'realm,classes' });
try {
  // Just short of the next rank. The usual fifteen tu vi per minute must not overshoot that threshold.
  // He reads his plan out of sight of the camp, or he could be dead before the page is closed.
  const guest = await f.server.create('Thanh Lộ', { ...offset(camps[0], 0, 18), auto: false }, ['shrine', 'bamboo', 'bridge']);
  await f.db.connection.query('UPDATE world_character SET hero=hero || $1::jsonb WHERE id=$2', [
    { xp: 2878, rootKnown: true }, guest.id,
  ]);
  // As long as a chapter waits, ten minutes are for that and not for a hunt.
  if (has('story', 'realm,classes'))
    await f.db.connection.query("UPDATE world_character SET hero=jsonb_set(hero, '{journey,story,choices}', '[0,0,0,0,0,0]') WHERE id=$1", [guest.id]);
  const p = await f.play(guest, { width: 844, height: 390, touch: true });
  const { page } = p;
  page.setDefaultTimeout(8000);
  const panel = page.locator('.world-panel');
  const choose = (name) => panel.getByRole('button', { name, exact: true }).click();
  const journal = () => page.locator('.rank__name').click();
  // The key goes back the way he came: first to the journal, then to the camp.
  const close = async () => {
    await page.keyboard.press('Escape');
    await panel.getByRole('button', { name: 'Việc kế', exact: true }).waitFor();
    await page.keyboard.press('Escape');
    await panel.waitFor({ state: 'hidden' });
  };
  const done = 'Đã xong · Tích 2 tu vi theo kế hoạch 10 phút';
  // The pages he came through are kept as they were, but hidden.
  const completed = panel.getByText(done, { exact: true }).filter({ visible: true });
  assert.equal(p.hero.xp, 2878);
  await journal();
  await choose('Việc kế');
  await choose('10 phút');
  await panel.getByText('Chuyến này · Đã tích 0 / 2 tu vi', { exact: true }).waitFor();
  await p.shot('visit-before');
  await close();
  await page.keyboard.down('KeyW');
  await until(() => distance(p.self, camps[0]) < 6, 'He does not reach the camp', 15000);
  await page.keyboard.up('KeyW');
  await until(async () => {
    assert(!p.frame.dead, 'Died at the first camp');
    if (p.hero.xp >= 2880) return true;
    await page.keyboard.press(p.frame.cast ? 'KeyJ' : 'KeyE', { delay: 48 });
    return false;
  }, 'No camp receipt', 20000, 250);
  await journal();
  await completed.waitFor();
  await p.shot('visit-journal');
  const xp = p.hero.xp;
  const epochs = p.epochs;
  await page.reload();
  // A page that is loaded anew asks first whether he wants to go on.
  await page.getByRole('button', { name: 'Tiếp tục', exact: true }).tap();
  await until(() => p.epochs > epochs, 'No welcome after reload', 12000);
  assert.equal(p.hero.xp, xp);
  await journal();
  await completed.waitFor();
  await choose('Việc kế');
  await panel.locator('.menu__title').getByText('Việc kế', { exact: true }).waitFor();
  await completed.waitFor();
  // A finger on Tiếp tục opens the full screen, whose size cannot be changed.
  await page.evaluate(() => document.fullscreenElement && document.exitFullscreen());
  await page.setViewportSize({ width: 568, height: 320 });
  await wait(350);
  await p.shot('visit-complete');
  await choose('20 phút');
  await completed.waitFor({ state: 'hidden' });
  await close();
  await journal();
  await panel.getByText('Chuyến này', { exact: true }).waitFor();
  assert.equal(await completed.count(), 0);
  assert.equal(p.hero.xp, xp);
  console.log('Two tu vi earned in play, kept on reload, hidden on a longer plan.', { xp, epochs: p.epochs });
} finally {
  await f.stop();
}
