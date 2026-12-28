/** A blade equipped by a stored class must survive an attempt to melt it.
 * Only fresh characters in the temporary fixture are used. */
import assert from 'node:assert/strict';
import { setTimeout as wait } from 'node:timers/promises';
import { createServer } from 'vite';
import { launch } from './world-browser.mjs';
import { until } from './world-fixture.mjs';
import { places } from '../../src/world/shore.ts';

const off = process.argv.includes('--off');
const before = process.argv.includes('--before');
const label = before ? 'before' : off ? 'off' : 'after';
const loader = await createServer({
  configFile: false, server: { middlewareMode: true, watch: null, hmr: false }, optimizeDeps: { noDiscovery: true },
});
const [{ freshHero, craft }, { unlock, features, journeyCommand }, { add, work }] =
  await Promise.all(['build', 'journey', 'workshop'].map(p => loader.ssrLoadModule('/src/world/' + p + '.ts')))
    .finally(() => loader.close());
const f = await launch({ features: 'all', provider: { WORLD_AREA_PREVIEW: off ? '' : 'shore' } });
const forge = { ...places.forge, area: 'shore' };
async function seed(name) {
  const guest = await f.server.create(name, { ...forge, auto: false });
  const h = freshHero(name, 'sword');
  h.xp = 1400;
  h.ash = 600;
  unlock(h, [...features], 0);
  for (const id of ['focus', 'link', 'sun']) craft(h, id);
  add(h.journey.bench, 'blank', 4, true);
  work(h, forge, 'copy:sun:0', 0);
  work(h, forge, 'equip:r1:0', 0);
  work(h, forge, 'raise:r1:1', 0);
  journeyCommand(h, { ...places.shrine, area: 'shore' }, 'class:seal', Date.now());
  work(h, forge, 'equip:sun:0', 0);
  await f.db.connection.query('UPDATE world_character SET hero=$2::jsonb WHERE id=$1', [guest.id, h]);
  return guest;
}

let bot;
try {
  const a = await f.play(await seed('Vân'), {
    touch: true, width: 568, height: 320,
    prepare: page => page.addInitScript(() => {
      if (location.protocol === 'http:') localStorage.setItem('hon-kiem.settings', JSON.stringify({
        version: 1, chosen: { quality: 'low', sound: 'off', largeText: true },
      }));
    }),
  });
  const { page } = a;
  assert.equal(!!a.frame.areaPreview, !off);
  assert.equal(a.self.calling, 'seal');
  page.setDefaultTimeout(6500);
  const button = name => page.getByRole('button', { name, exact: true });
  await page.keyboard.press('q');
  await page.locator('.world-panel .choice').first().getByText('Trang bị', { exact: true }).tap();
  await button('Cường hóa').tap();
  const spare = page.getByRole('group', { name: 'Chọn món' }).getByRole('button').filter({ hasText: '+1' });
  await spare.tap();
  await wait(380);
  // Since PR 239 the live rule also protects saved sets. Only an older --before build permits melting.
  const active = !before;
  assert.equal(await button('Tháo món này').count(), +!active);
  if (active) {
    const note = page.getByText(/Đang dùng ở bộ của Kiếm Sĩ/);
    await note.waitFor();
    await note.evaluate(n => n.scrollIntoView({ block: 'center' }));
  } else await button('Tháo món này').scrollIntoViewIfNeeded();
  await wait(300);
  await a.shot('shelves-' + label);
  if (active) {
    const guest = await seed('Tú');
    bot = await f.server.connect(guest);
    const read = async () => (await f.db.connection.query('SELECT hero FROM world_character WHERE id=$1', [guest.id])).rows[0].hero;
    const old = await read();
    bot.act('path:shop:melt:r1:2@1');
    await until(() => bot.message || bot.receipts, 'No response to the blocked melt', 5000);
    assert.match(bot.message ?? '', off ? /Lớp khác còn đeo món này/ : /Món đang dùng trong bộ đã lưu của Kiếm Sĩ/);
    assert.deepEqual(await read(), old);
  }
  console.log('Stored calling, copy and engraving', label, active ? 'protected on both page and server' : 'original option visible');
} finally {
  bot?.ws.terminate();
  await f.stop();
}
