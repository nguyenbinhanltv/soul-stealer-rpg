/** Let go at several phases of the snapshot clock. Track both the client estimate and the avatar. */
import assert from 'node:assert/strict';
import { setTimeout as wait } from 'node:timers/promises';
import { launch } from './world-browser.mjs';
import { until } from './world-fixture.mjs';
import { distance, origin } from '../../src/world/shore.ts';

const off = process.argv.includes('--off');
const compact = process.argv.includes('--compact');
const f = await launch({ features: 'realm,classes', provider: { WORLD_AREA_PREVIEW: off ? '' : 'shore' } });

function prepare() {
  if (location.protocol !== 'http:') return;
  const replace = history.replaceState.bind(history);
  history.replaceState = (data, title, path) => replace(data, title, path === '?world' ? '?world&automation' : path);
  localStorage.setItem('hon-kiem.settings', JSON.stringify({ version: 1, chosen: { sound: 'off', quality: 'low' } }));
  const Native = window.WebSocket;
  window.WebSocket = class extends Native {
    set onmessage(handler) {
      super.onmessage = event => {
        if (typeof event.data !== 'string') window.heard = performance.now();
        setTimeout(() => handler.call(this, event), 50);
      };
    }
    send(data) {
      setTimeout(() => { if (this.readyState === Native.OPEN) super.send(data); }, 50);
    }
  };
}

function watch(id) {
  const view = window.__HON_KIEM__.world;
  const read = ({ x, z }) => ({ x, z });
  const avatar = () => read(view.actors.get(id).root.position);
  const estimate = () => read(view.motion.position);
  const delta = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  window.stops = [];
  // The longest wait for a picture and for word from the region, since the finger came down.
  let last = performance.now(), page = 0, region = 0;
  addEventListener('pointerdown', () => (page = region = 0), true);
  (function pace() {
    const now = performance.now();
    page = Math.max(page, now - last);
    region = Math.max(region, now - window.heard);
    last = now;
    requestAnimationFrame(pace);
  })();
  addEventListener('pointerup', () => {
    const start = performance.now(), a = avatar(), p = estimate();
    let body = 0, predicted = 0;
    function draw() {
      body = Math.max(body, delta(avatar(), a));
      predicted = Math.max(predicted, delta(estimate(), p));
      if (performance.now() - start < 800) requestAnimationFrame(draw);
      else window.stops.push({ body, predicted, final: estimate(), page: Math.round(page), region: Math.round(region) });
    }
    requestAnimationFrame(draw);
  }, true);
}

try {
  const guest = await f.server.create('Yên', { ...origin, auto: false });
  const p = await f.play(guest, {
    touch: true, width: compact ? 568 : 844, height: compact ? 320 : 390,
    prepare: page => page.addInitScript(prepare),
  });
  const { page } = p;
  assert.equal(!!p.frame.areaPreview, !off);
  await until(() => p.frame.transit >= 2, 'No latency estimate', 13000);
  await page.evaluate(watch, p.me);
  // WebKit has no CDP touch drag. Exercise the same stick and pointer capture with a mouse there.
  const webkit = page.context().browser().browserType().name() === 'webkit';
  const cdp = webkit ? undefined : await page.context().newCDPSession(page);
  const send = async (type, ...touchPoints) => {
    if (cdp) return cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
    if (type === 'touchEnd') return page.mouse.up();
    const [{ x, y }] = touchPoints;
    await page.mouse.move(x, y);
    if (type === 'touchStart') await page.mouse.down();
  };
  console.log(webkit ? 'WebKit · mouse pointer on the virtual stick' : 'Chromium · touch drag');
  const base = await page.locator('.stick__base').boundingBox();
  const finger = { id: 1, x: base.x + base.width / 2, y: base.y + base.height / 2 };
  const samples = [],
    late = [];
  // Word from the region comes every 50 ms and a picture every 16. Where either stayed away for much longer the machine had
  // no time for them, and how far he then runs on says nothing about the game. That drag is made again.
  const onTime = ({ page, region }) => page <= 100 && region <= 200;
  for (let i = 0; samples.length < 12; i++) {
    const before = { ...p.self };
    await send('touchStart', finger);
    try {
      await send('touchMove', { ...finger, x: finger.x + (i % 2 ? -54 : 54) });
      await wait(510 + 17 * Math.floor(samples.length / 2));
    } finally {
      await send('touchEnd');
    }
    await page.waitForFunction(n => window.stops.length > n, i, { timeout: 3000 });
    const sample = await page.evaluate(() => window.stops.at(-1));
    assert(distance(before, p.self) > 2, 'Stick did not move the server character');
    if (!onTime(sample)) {
      late.push(sample);
      assert(late.length < 12, 'The machine is too busy: every other drag came late');
      continue;
    }
    assert(distance(sample.final, p.self) < 0.02, 'Estimate did not converge on the server');
    samples.push(sample);
  }
  if (late.length) console.log('Made again, because the page or the region was late:', late.map(({ page, region }) => page + '/' + region + ' ms').join(', '));
  console.table(samples.map(({ final, ...s }) => s));
  for (const field of ['predicted', 'body']) {
    const metres = samples.map(s => +s[field].toFixed(4));
    console.log({ off, compact, field, metres, max: Math.max(...metres) });
  }
  if (!off) {
    assert(samples.every(s => s.predicted <= 0.15), 'Estimate drifted over 15 cm after releasing the stick');
    assert(samples.every(s => s.body <= 0.15), 'Avatar drifted over 15 cm after releasing the stick');
  }
} finally {
  await f.stop();
}
