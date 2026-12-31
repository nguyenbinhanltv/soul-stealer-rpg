/** What somebody who falls in the open world is told: he is struck by each foe in turn, without a guard, and the sheet that follows has to
 * say whose blow it was and the way out of it, at once and in two lines at most. Needs `pnpm build:world:web`, and no database.
 *   node scripts/verify/world-fell.mjs [--by husk,wisp,brute,warden,bamboo] [--size 1280x720] [--lang vi] [--look] [--name …] [--port 5930]
 * writes a picture for each to artifacts/world-fell. `--look` only takes the pictures. */
import { strict as assert } from 'node:assert';
import { mkdirSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { chromium } from 'playwright';
import { alone } from './world-alone.mjs';
import { until } from './world-fixture.mjs';

const { values } = parseArgs({
  options: {
    by: { type: 'string', default: 'husk,wisp,brute,warden,bamboo' }, size: { type: 'string', default: '1280x720' }, lang: { type: 'string', default: 'vi' },
    look: { type: 'boolean', default: false }, name: { type: 'string', default: '' }, port: { type: 'string', default: '5930' },
  },
});
const out = 'artifacts/world-fell',
  [width, height] = values.size.split('x').map(Number);
mkdirSync(out, { recursive: true });
const world = await alone({ port: Number(values.port), folder: out });
const [{ camps, trees, offset, places }, { load, loadOpenWorld, speakers }, { reader }] = await Promise.all(['src/world/shore', 'src/i18n/index', 'src/ui/words'].map(world.load));
await Promise.all([load(values.lang), loadOpenWorld(values.lang)]);
const read = reader(speakers[values.lang], world.hero);
const browser = await chromium.launch({ args: ['--enable-gpu', '--ignore-gpu-blocklist'] });
const broken = [];
let failed;
try {
  const context = await browser.newContext({ viewport: { width, height }, locale: values.lang === 'vi' ? 'vi-VN' : 'en-US', hasTouch: height < 500 });
  context.on('weberror', (e) => broken.push(e.error().message));
  if (process.env.HK_LOUD) context.on('console', (m) => console.log(m.type(), m.text().slice(0, 300)));
  const page = await world.enter(context);
  const { zone } = world.region,
    me = () => zone.people.get(world.me);
  await until(() => me()?.session, 'Nobody came in');
  /** Puts him before a foe of this kind, with next to no health left. */
  const meet = (kind) => {
    const p = me();
    p.auto = false;
    p.immune = p.truce = 0;
    p.hp = 1;
    // Nobody else may be quicker.
    zone.mobs.clear();
    if (kind === 'bamboo') {
      Object.assign(p, offset(trees[0], 0, 3));
      zone.fell(0, '', 0);
    } else if (kind === 'warden') {
      Object.assign(p, offset(places.boss, 0, 2));
      assert(zone.summon(p.id), 'The warden did not come');
    } else {
      Object.assign(p, offset(camps[0], 0, 2));
      zone.spawn(kind, camps[0]);
    }
  };
  for (const kind of values.by.split(',')) {
    meet(kind);
    await until(() => me().dead, kind + ' did not strike', 20000);
    const began = performance.now(),
      sheet = page.locator('.world-panel'),
      cause = sheet.locator('.world-alert');
    await sheet.waitFor();
    if (!values.look) await cause.waitFor({ timeout: 3000 });
    const ms = Math.round(performance.now() - began);
    // The sheet comes in before it stands.
    await page.waitForTimeout(700);
    await page.screenshot({ path: `${out}/${values.name}${kind}-${values.size}-${values.lang}.jpg`, quality: 88 });
    if (values.look) console.log(kind + ':', JSON.stringify(await sheet.innerText()));
    else {
      const said = await cause.innerText(),
        lines = await cause.evaluate((p) => Math.round(p.getBoundingClientRect().height / parseFloat(getComputedStyle(p).lineHeight)));
      console.log(`${kind}: "${said}" after ${ms} ms, ${lines} line${lines > 1 ? 's' : ''}`);
      assert.equal(said, read(me().fallen));
      assert(JSON.stringify(me().fallen).toLowerCase().includes(kind), 'Somebody else was meant');
      assert(lines <= 2, 'Too long for this page');
    }
    me().dead = zone.t;
    await sheet.locator('.button--primary').click();
    await until(() => me().hp && !me().dead, 'He did not rise');
    await sheet.waitFor({ state: 'detached' });
  }
  assert.deepEqual(broken, []);
} catch (error) {
  failed = error;
} finally {
  await browser.close();
  await world.close();
}
if (failed) console.error(failed);
process.exit(failed ? 1 : 0);
