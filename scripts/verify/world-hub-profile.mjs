/** A fixed view and quality for comparing two World web builds. Run each in isolation. */
import assert from 'node:assert/strict';
import { graphics } from './memory.mjs';
import { launch, watched } from './world-browser.mjs';
import { read, radius } from './world-bots.mjs';
import { places } from '../../src/world/shore.ts';

function monitor(quality) {
  if (location.protocol !== 'http:') return;
  localStorage.setItem(
    'hon-kiem.settings',
    JSON.stringify({ version: 1, chosen: { quality, adaptive: false, looks: false } }),
  );
  const gl = WebGL2RenderingContext.prototype;
  let calls = 0;
  for (const k of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) {
    const draw = gl[k];
    gl[k] = function (...args) {
      calls++;
      return draw.apply(this, args);
    };
  }
  window.sample = () =>
    new Promise((resolve) => {
      const timings = [],
        draws = [];
      let last, start;
      function tick(t) {
        if (calls) {
          if (last) {
            timings.push(t - last);
            draws.push(calls);
          }
          start ??= t;
          last = t;
          calls = 0;
        }
        if (last - start >= 10000) {
          const pct = (values, p) => +values.sort((a, b) => a - b)[Math.ceil(values.length * p) - 1].toFixed(2);
          resolve({
            frames: timings.length,
            p50: pct(timings, 0.5),
            p95: pct(timings, 0.95),
            draws50: pct(draws, 0.5),
            draws95: pct(draws, 0.95),
          });
        } else requestAnimationFrame(tick);
      }
      requestAnimationFrame(tick);
    });
}
for (const quality of ['high', 'low']) {
  const f = await launch({ features: 'realm,classes' }),
    bots = [];
  try {
    const guest = await f.server.create('An Bình', places.dock, []);
    const p = await f.play(guest, {
      width: 1280,
      height: 720,
      prepare: async (page) => {
        await watched(page);
        await page.addInitScript(monitor, quality);
      },
    });
    for (let i = 1; i <= 11; i++) {
      const other = await f.server.create('Đồng đội ' + i, radius(places.dock, i * 2.4, 2 + (i % 4)), []);
      bots.push(await f.server.connect(other, read));
    }
    await p.page.waitForTimeout(2300);
    assert.equal(p.frame.online, 12);
    const reading = await p.page.evaluate(() => window.sample());
    assert.equal(p.frame.online, 12);
    assert.equal(p.epochs, 1);
    const held = await p.page.evaluate(() => window.__HON_KIEM__.world.memory.report());
    console.log(JSON.stringify({ quality, online: p.frame.online, ...reading, graphics: graphics(quality, held) }));
  } finally {
    for (const b of bots) b.ws.terminate();
    await f.stop();
  }
}
