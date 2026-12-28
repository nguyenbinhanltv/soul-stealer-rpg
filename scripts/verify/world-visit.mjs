/** A real camp kill closes a short goal. Follow it across the journal, a reload and a change of plan. */
import assert from 'node:assert/strict';
import { setTimeout as wait } from 'node:timers/promises';
import { camps } from '../../src/world/shore.ts';
import { launch } from './world-browser.mjs';
import { until } from './world-fixture.mjs';

const f = await launch({ features: 'realm,classes' });
try {
  // Just short of the next rank. The usual fifteen tu vi per minute must not overshoot that threshold.
  const guest = await f.server.create('Thanh Lộ', { ...camps[0], auto: false }, ['shrine', 'bamboo', 'bridge']);
  await f.db.connection.query('UPDATE world_character SET hero=hero || $1::jsonb WHERE id=$2', [
    { xp: 2878, rootKnown: true }, guest.id,
  ]);
  const p = await f.play(guest, { width: 844, height: 390, touch: true });
  const { page } = p;
  page.setDefaultTimeout(8000);
  const panel = page.locator('.world-panel');
  const choose = (name) => panel.getByRole('button', { name, exact: true }).click();
  const journal = () => page.locator('.rank__name').click();
  const close = async () => {
    await page.keyboard.press('Escape');
    await panel.waitFor({ state: 'hidden' });
  };
  const done = 'Đã xong · Tích 2 tu vi theo kế hoạch 10 phút';
  const completed = panel.getByText(done, { exact: true });
  assert.equal(p.hero.xp, 2878);
  await journal();
  await choose('Việc kế');
  await choose('10 phút');
  await panel.getByText('Chuyến này · Đã tích 0 / 2 tu vi', { exact: true }).waitFor();
  await p.shot('visit-before');
  await close();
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
  await until(() => p.epochs > epochs, 'No welcome after reload', 12000);
  assert.equal(p.hero.xp, xp);
  await journal();
  await completed.waitFor();
  await choose('Việc kế');
  await completed.waitFor();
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
