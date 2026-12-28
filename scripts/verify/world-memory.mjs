/** What the open world has the graphics card hold, by quality level and size of the window: at the dock, with the
 * figures of all three classes about. The other profiles open small windows, where there is room at every level. */
import { strict as assert } from 'node:assert';
import { graphics } from './memory.mjs';
import { launch, watched } from './world-browser.mjs';

/** Width, height and pixel ratio of phones, laptops and screens. A level caps the ratio by itself. */
const windows = {
  low: [[844, 390], [1280, 720], [1440, 900], [1920, 1080]],
  medium: [[1280, 720], [1920, 1080], [1440, 900, 2]],
  high: [[1280, 720], [1920, 1080], [1440, 900, 2], [1920, 1080, 2]],
};
const f = await launch({ features: 'realm,classes' }),
  bots = [],
  rows = [];
try {
  for (const [i, calling] of ['fist', 'seal'].entries()) {
    const other = await f.server.create('Khách ' + (i + 1), { x: 4 * i - 2, z: 79 });
    await f.db.connection.query('UPDATE world_character SET hero=hero || $1::jsonb WHERE id=$2', [{ calling }, other.id]);
    bots.push(await f.server.connect(other));
  }
  for (const [quality, sizes] of Object.entries(windows))
    for (const [width, height, scale = 1] of sizes) {
      const guest = await f.server.create('An ' + (rows.length + 1), { x: 0, z: 76 });
      const { page, context } = await f.play(guest, {
        ...{ width, height, scale },
        prepare: async (page) => {
          await watched(page);
          await page.addInitScript((quality) => {
            if (location.protocol !== 'http:') return;
            localStorage.setItem('hon-kiem.settings', JSON.stringify({ version: 1, chosen: { quality, adaptive: false } }));
          }, quality);
        },
      });
      await page.waitForFunction(() => {
        const about = new Set([...window.__HON_KIEM__.world.actors.values()].map((a) => a.actor.model));
        return ['ronin', 'vophu', 'transu'].every((model) => about.has(model));
      });
      await page.waitForTimeout(2500);
      const held = await page.evaluate(() => window.__HON_KIEM__.world.memory.report());
      assert(held.textures && held.targets && held.geometry);
      rows.push({ quality, window: width + 'x' + height + (scale > 1 ? '@' + scale : ''), ...graphics(quality, held) });
      await page.goto('about:blank');
      await context.close();
    }
  console.table(rows);
} finally {
  for (const bot of bots) bot.ws.terminate();
  await f.stop();
}
