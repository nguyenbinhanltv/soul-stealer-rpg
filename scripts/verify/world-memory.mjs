/** What the open world has the graphics card hold, by quality level and size of the window: at the dock, with the
 * figures of all three classes about and the great sword called. The other profiles open small windows, where there is
 * room at every level. In the window of its budget, and in all smaller ones, a level stays within it. In a larger one
 * only what is drawn into may grow. A class that has gone is let go of. Then the same for the lords of the Tower, each of them
 * with four people of all three classes in the window of its budget: he is fetched at his door and let go of after it.
 * `--lords=dragon,fox` looks at these only, and at nothing else. */
import { strict as assert } from 'node:assert';
import { parseArgs } from 'node:util';
import { BUDGET_WINDOW } from '../../src/render/gpuMemory.ts';
import { graphics } from './memory.mjs';
import { launch, watched } from './world-browser.mjs';
import { until } from './world-fixture.mjs';
import { lordKinds, visit } from './world-lord-room.mjs';

/** Width, height and pixel ratio of phones, laptops and screens. A level caps the ratio by itself. */
const windows = {
  low: [[844, 390], [1280, 720], [1440, 900], [1920, 1080]],
  medium: [[1280, 720], [1440, 900, 2], [1920, 1080]],
  high: [[1280, 720], [1920, 1080], [1440, 900, 2], [1920, 1080, 2]],
};
const { values } = parseArgs({ options: { lords: { type: 'string', default: '' } } });
const rows = [];
const about = (page, ...models) =>
  page.waitForFunction((models) => {
    const seen = new Set([...window.__HON_KIEM__.world.actors.values()].map((a) => a.actor.model));
    return models.every((model) => seen.has(model));
  }, models);
const report = (page) => page.evaluate(() => window.__HON_KIEM__.world.memory.report());
async function guest(f, quality, [width, height, scale = 1]) {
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
async function dock() {
  const f = await launch({ features: 'realm,classes' }),
    bots = [];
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
        const { page } = (last = await guest(f, quality, size)),
          [width, height, scale = 1] = size;
        await about(page, ...usual);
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
    await page.waitForFunction(() => ![...window.__HON_KIEM__.world.actors.values()].some((a) => !a.actor.model.startsWith('sword') && a.target.kind === 'ronin'), null, { timeout: 60000 });
    await page.evaluate(() => {
      const { metAt } = window.__HON_KIEM__.world;
      for (const figure of metAt.keys()) metAt.set(figure, -Infinity);
    });
    await page.waitForFunction(() => !['fist-m', 'seal-f'].some((name) => window.__HON_KIEM__.world.assets.has(name)));
    await page.waitForTimeout(500);
    const left = await report(page);
    // Two of the new figures have pictures of 6 MB each.
    assert(left.textures < full.textures - 10 * 2 ** 20 && left.geometry < full.geometry);
    console.table(rows);
    console.log('Without the other classes', Math.round(left.total / 2 ** 20), 'MB instead of', Math.round(full.total / 2 ** 20));
  } finally {
    for (const bot of bots) bot.ws.terminate();
    await f.stop();
  }
}
/** Whoever has never chosen between man and woman. */
const usual = ['sword-m', 'fist-m', 'seal-f'];
/** Seconds of his fight that are looked at. */
const looks = 40;
/** Bytes of the shapes in his model. It has no pictures of its own. */
const weight = (page, kind) =>
  page.evaluate((kind) => {
    const all = new Set();
    window.__HON_KIEM__.world.assets.gltfs.get(kind).scene.traverse(({ geometry }) => {
      if (geometry) for (const { array } of [geometry.index, ...Object.values(geometry.attributes)].filter(Boolean)) all.add(array.buffer);
    });
    return [...all].reduce((sum, { byteLength }) => sum + byteLength, 0);
  }, kind);
async function lord(kind) {
  const [width, height] = BUDGET_WINDOW.low,
    f = await launch({ features: 'all' });
  let guests;
  try {
    const holds = (page) => page.evaluate((kind) => window.__HON_KIEM__.world.assets.has(kind), kind);
    guests = await visit(f, {
      ...{ kind, level: 'low', party: true, size: { width, height } },
      // He is on his way as soon as his door is open on the page, and not before.
      look: (name, { page }) => name === 'door' && page.waitForFunction((kind) => window.__HON_KIEM__.world.assets.has(kind), kind),
    });
    const { p, step } = guests,
      { page } = p;
    await about(page, ...usual);
    let most;
    for (const end = Date.now() + looks * 1000; Date.now() < end && p.frame.run; ) {
      for (let i = 0; i < 20; i++) await step();
      const held = await report(page);
      if (!most || held.total > most.total) most = held;
    }
    assert(p.frame.run, 'He fell before he was weighed');
    rows.push({ quality: 'low', window: width + 'x' + height + ' ' + kind, ...graphics('low', most) });
    assert(!rows.at(-1).over, 'low with ' + kind + ' and four people holds more than its budget');
    // Everybody goes home, and a while later so does he.
    await guests.leave();
    await until(() => !p.frame.run, 'no way home');
    assert(await holds(page), 'He is gone before anybody could go back to him');
    const full = await report(page),
      own = await weight(page, kind);
    // As long as the page of his door is open he stays, so it is closed first.
    await page.keyboard.press('Escape');
    await page.waitForFunction(() => !window.__HON_KIEM__.world.lords.door);
    await page.evaluate(() => (window.__HON_KIEM__.world.lords.met = -Infinity));
    await page.waitForFunction((kind) => !window.__HON_KIEM__.world.assets.has(kind), kind);
    await page.waitForTimeout(500);
    const left = await report(page),
      went = full.textures + full.geometry - left.textures - left.geometry,
      kb = (bytes) => Math.round(bytes / 1024);
    console.log(kind, 'takes', kb(went), 'KB with him, of which his model is', kb(own));
    assert(own > 0 && went >= own * 0.95, kind + ' leaves too much behind');
  } finally {
    await guests?.stop();
    await f.stop();
  }
}
const asked = values.lords.split(',').filter(Boolean);
assert(asked.every((kind) => lordKinds.includes(kind)), 'No such lord');
if (!asked.length) await dock();
for (const kind of asked.length ? asked : lordKinds) await lord(kind);
console.table(rows.filter((r) => r.window.includes(' ')));
