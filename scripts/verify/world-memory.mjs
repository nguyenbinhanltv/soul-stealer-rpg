/** What the open world has the graphics card hold, by quality level and size of the window: at the dock, with the
 * figures of all three classes about and the great sword called. The other profiles open small windows, where there is
 * room at every level. In the window of its budget, and in all smaller ones, a level stays within it. In a larger one
 * only what is drawn into may grow. A class that has gone is let go of. */
import { strict as assert } from 'node:assert';
import { BUDGET_WINDOW } from '../../src/render/gpuMemory.ts';
import { graphics } from './memory.mjs';
import { launch, watched } from './world-browser.mjs';

/** Width, height and pixel ratio of phones, laptops and screens. A level caps the ratio by itself. */
const windows = {
  low: [[844, 390], [1280, 720], [1440, 900], [1920, 1080]],
  medium: [[1280, 720], [1440, 900, 2], [1920, 1080]],
  high: [[1280, 720], [1920, 1080], [1440, 900, 2], [1920, 1080, 2]],
};
const f = await launch({ features: 'realm,classes' }),
  bots = [],
  rows = [];
const about = (page, ...models) =>
  page.waitForFunction((models) => {
    const seen = new Set([...window.__HON_KIEM__.world.actors.values()].map((a) => a.actor.model));
    return models.every((model) => seen.has(model));
  }, models);
const report = (page) => page.evaluate(() => window.__HON_KIEM__.world.memory.report());
async function guest(quality, [width, height, scale = 1]) {
  const hero = await f.server.create('An ' + (rows.length + 1), { x: 0, z: 76 });
  return f.play(hero, {
    ...{ width, height, scale },
    prepare: async (page) => {
      await watched(page);
      await page.addInitScript((quality) => {
        if (location.protocol !== 'http:') return;
        localStorage.setItem('hon-kiem.settings', JSON.stringify({ version: 1, chosen: { quality, adaptive: false } }));
      }, quality);
    },
  });
}
try {
  for (const [i, calling] of ['fist', 'seal'].entries()) {
    const other = await f.server.create('Khách ' + (i + 1), { x: 4 * i - 2, z: 79 });
    await f.db.connection.query('UPDATE world_character SET hero=hero || $1::jsonb WHERE id=$2', [{ calling }, other.id]);
    bots.push(await f.server.connect(other));
  }
  let last;
  for (const [quality, sizes] of Object.entries(windows)) {
    let fixed = 0;
    for (const size of sizes) {
      if (last) {
        await last.page.goto('about:blank');
        await last.context.close();
      }
      const { page } = (last = await guest(quality, size)),
        [width, height, scale = 1] = size;
      await about(page, 'ronin', 'vophu', 'transu');
      // Its picture goes to the card when somebody first calls it, and stays there.
      await page.evaluate(() => {
        const { assets, canvas } = window.__HON_KIEM__.world;
        canvas.initTexture(assets.parts('onesword', 'blade_one')[0].material.map);
      });
      await page.waitForTimeout(2500);
      const held = await report(page);
      assert(held.textures && held.targets && held.geometry);
      const window = width + 'x' + height + (scale > 1 ? '@' + scale : ''),
        row = graphics(quality, held);
      rows.push({ quality, window, ...row });
      assert(!row.over, quality + ' at ' + window + ' holds more than its budget');
      const [w, h, ratio] = BUDGET_WINDOW[quality];
      if (held.pixels <= w * h * ratio * ratio) fixed = Math.max(fixed, held.textures + held.geometry);
      else assert(held.textures + held.geometry < fixed * 1.05, 'More than what is drawn into grows at ' + window);
    }
  }
  // They leave, and a while later their figures do as well.
  const { page } = last,
    full = await report(page);
  for (const bot of bots.splice(0)) bot.ws.terminate();
  // The region keeps a place for them for half a minute.
  await page.waitForFunction(() => ![...window.__HON_KIEM__.world.actors.values()].some((a) => a.actor.model !== 'ronin' && a.target.kind === 'ronin'), null, { timeout: 60000 });
  await page.evaluate(() => {
    const { metAt } = window.__HON_KIEM__.world;
    for (const figure of metAt.keys()) metAt.set(figure, -Infinity);
  });
  await page.waitForFunction(() => !['vophu', 'transu'].some((name) => window.__HON_KIEM__.world.assets.has(name)));
  await page.waitForTimeout(500);
  const left = await report(page);
  assert(left.textures < full.textures - 40 * 2 ** 20 && left.geometry < full.geometry);
  console.table(rows);
  console.log('Without the other classes', Math.round(left.total / 2 ** 20), 'MB instead of', Math.round(full.total / 2 ** 20));
} finally {
  for (const bot of bots) bot.ws.terminate();
  await f.stop();
}
