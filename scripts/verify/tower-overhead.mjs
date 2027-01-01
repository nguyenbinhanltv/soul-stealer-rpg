/** Lightning has to be loudest in the ear when it comes down. Plays a storm of the Tower in the real page, notes what is heard of every bolt, and holds it against the moment it strikes. Needs `pnpm build:world:web`.
 *   node scripts/verify/tower-overhead.mjs [--seconds 20] [--try=-overhead] [--web artifacts/world-web] */
import assert from 'node:assert/strict';
import { parseArgs } from 'node:util';
import { chromium } from 'playwright';
import { preview } from 'vite';

const { values } = parseArgs({ options: { seconds: { type: 'string', default: '20' }, try: { type: 'string', default: '' }, web: { type: 'string', default: 'artifacts/world-web' } } });
process.env.BOARD_FILE = ':memory:';
const server = await preview({ configFile: false, logLevel: 'error', build: { outDir: values.web }, preview: { host: '127.0.0.1', port: 0 } });
const browser = await chromium.launch({ channel: 'chromium', args: ['--enable-gpu', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required', '--mute-audio'] });
const page = await (await browser.newContext({ viewport: { width: 844, height: 390 } })).newPage(), broken = [];
page.setDefaultTimeout(60000);
page.on('pageerror', (e) => broken.push(e.message));
await page.addInitScript(() => localStorage.setItem('hon-kiem.settings', JSON.stringify({ version: 1, chosen: { quality: 'low', sound: 'full', looks: false } })));
await page.route('**/api/**', (route) => route.abort());
await page.goto(server.resolvedUrls.local[0] + '?automation&try=' + ['hub', 'languages', values.try].filter(Boolean));
await page.waitForFunction(() => window.__HON_KIEM__?.app.complete);
await page.mouse.click(400, 200);
const { bolts, heard, others } = await page.evaluate(async (seconds) => {
  const { app, sim } = window.__HON_KIEM__, { sound } = app, bolts = [], heard = [], others = {};
  const now = () => sound.mixer.context.currentTime, effect = sound.effect.bind(sound), onEvent = sound.onEvent.bind(sound);
  sound.effect = (cue, ...more) => {
    if (cue.sound === 'charge') heard.push({ loudest: now() + (more[2] ?? 0) + 0.9 / cue.rate, gain: cue.gain });
    else others[cue.sound] = (others[cue.sound] ?? 0) + 1;
    return effect(cue, ...more);
  };
  sound.onEvent = (event, ...more) => {
    if (event.type === 'skyfall') bolts.push(now() + (more[2] ?? 0));
    return onEvent(event, ...more);
  };
  app.start();
  sim.debug.gotoWave(12);
  sim.debug.setInvulnerable(true);
  const end = performance.now() + seconds * 1000;
  while (performance.now() < end) {
    if (sim.state.omen?.id !== 'storm') sim.state.omen = { id: 'storm', ownerId: 987654, left: 0.5, strikes: 0, lantern: -1, lit: false };
    await new Promise((done) => setTimeout(done, 50));
  }
  return { bolts, heard, others };
}, +values.seconds);
const off = bolts.map((at) => Math.min(...heard.map(({ loudest }) => Math.abs(loudest - at)), 9)).sort((a, b) => a - b);
console.log(`${bolts.length} bolts, ${heard.length} hums; loudest this far from the strike: half of them within ${(off[off.length >> 1] * 1000).toFixed(0)} ms, the worst ${(off.at(-1) * 1000).toFixed(0)} ms`);
console.log('beside them:', Object.entries(others).sort(([, a], [, b]) => b - a).slice(0, 10).map(([name, n]) => `${name} ${n}`).join(', '));
if (!values.try) {
  assert.ok(bolts.length >= 4, 'the storm was seen');
  assert.ok(off[off.length >> 1] < 0.1, 'a bolt is loudest as it strikes');
}
assert.deepEqual(broken, []);
await browser.close();
await new Promise((done) => server.httpServer.close(done));
