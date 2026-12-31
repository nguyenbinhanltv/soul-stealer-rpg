/** The Q of each calling that keeps their feet where they are (`skills_still`), over the real server with what the public one has open:
 * they do not move, whoever stands there is struck, and what is left out there does its part. Needs `pnpm build:world:web`, and no
 * database.
 *   node scripts/verify/world-still.mjs [--calling sword,fist,seal] [--size 1280x720] [--port 5940]
 * writes pictures of each to artifacts/world-still. */
import { strict as assert } from 'node:assert';
import { mkdirSync, readFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { chromium } from 'playwright';
import { alone } from './world-alone.mjs';
import { until } from './world-fixture.mjs';

const { values } = parseArgs({
  options: { calling: { type: 'string', default: 'sword,fist,seal' }, size: { type: 'string', default: '1280x720' }, port: { type: 'string', default: '5940' } },
});
const out = 'artifacts/world-still',
  [width, height] = values.size.split('x').map(Number);
mkdirSync(out, { recursive: true });
const features = readFileSync('deploy/k3s/app.yaml', 'utf8').match(/name: WORLD_FEATURES, value: "([^"]*)"/)[1];
assert(features.split(',').includes('skills_still'), 'The public server does not have it open');

const browser = await chromium.launch({ args: ['--enable-gpu', '--ignore-gpu-blocklist'] });
let failed;
/** One after the other, each with a server of their own. */
async function play(calling) {
  const world = await alone({ port: Number(values.port), folder: out, features, hero: (h) => Object.assign(h, { calling, quests: [...h.quests, 'shrine', 'bridge'] }) });
  const broken = [];
  try {
    const { camps, distance, offset } = await world.load('src/world/shore');
    const context = await browser.newContext({ viewport: { width, height }, locale: 'vi-VN' });
    context.on('weberror', (e) => broken.push(e.error().message));
    const page = await world.enter(context);
    const { zone } = world.region,
      me = () => zone.people.get(world.me);
    await until(() => me()?.session, 'Nobody came in');
    zone.mobs.clear();
    const home = offset(camps[0], 0, 6),
      p = me();
    Object.assign(p, home, { face: 0, auto: false });
    // They stand in front of him and do nothing but stand. The second one is out of reach of a circle.
    const foes = [3, 7.5].map((far) => Object.assign(zone.spawn('husk', offset(home, 0, far)), { hp: 9999, max: 9999, next: Infinity }));
    const spots = foes.map(({ x, z }) => ({ x, z }));
    const still = setInterval(() => foes.forEach((m, i) => Object.assign(m, spots[i], { next: zone.t + 9999, warn: 0 })), 5);
    const lost = () => foes.map((m) => m.max - m.hp);
    const shot = (name) => page.screenshot({ path: `${out}/${calling}-${name}.jpg`, quality: 88 });
    await page.waitForTimeout(1200);
    try {
      if (calling === 'seal') {
        await page.keyboard.press('e');
        await until(() => p.craft.circles.length, 'No circle', 5000);
        // Its first beats, which have nothing to do with the star.
        await page.waitForTimeout(600);
      }
      const from = { x: p.x, z: p.z },
        before = lost();
      await page.keyboard.press('q');
      if (calling === 'sword') {
        await until(() => lost()[0] > before[0], 'The moon struck nobody', 3000);
        assert(p.craft.moon, 'It does not hang there');
        await shot('moon');
        const once = lost()[0];
        await page.keyboard.press('q');
        await until(() => !p.craft.moon, 'It did not shut', 3000);
        assert(lost()[0] > once, 'It shut on nobody');
        await shot('shut');
      } else if (calling === 'fist') {
        await until(() => lost()[0] > before[0], 'The blow struck nobody', 3000);
        const once = lost()[0];
        assert(p.craft.link, 'It does not open the chain');
        await shot('blow');
        await until(() => lost()[0] > once, 'No thunder', 3000);
        await shot('thunder');
      } else {
        await until(() => p.craft.star, 'No star', 3000);
        assert(distance(p.craft.star.at, foes[1]) < 1, 'It did not fall on whom the circle does not reach');
        const once = lost()[1];
        assert(once > before[1], 'It fell on nobody');
        await shot('star');
        await until(() => lost()[1] > once, 'No beat went along the line', 6000);
        await shot('line');
      }
      assert(distance(p, from) < 0.05, calling + ' was carried away: ' + distance(p, from));
      await page.waitForTimeout(400);
      assert(await page.locator('.world .vitals').isVisible(), 'The page is gone');
      console.log(`${calling}: stays where they are, and the two foes have lost ${lost().map(Math.round).join(' and ')}`);
    } finally {
      clearInterval(still);
    }
    assert.deepEqual(broken, []);
    await context.close();
  } finally {
    await world.close();
  }
}
try {
  for (const calling of values.calling.split(',')) await play(calling);
} catch (error) {
  failed = error;
} finally {
  await browser.close();
}
if (failed) console.error(failed);
process.exit(failed ? 1 : 0);
