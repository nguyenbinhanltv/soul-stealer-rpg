/** A diagnostic on game canvases, not an accessibility certification. No DOM, physical display or human observations.
 * A reversal traverses at least 0.1 of linear luminance with the darker end below 0.8.
 * See https://www.w3.org/WAI/WCAG22/Understanding/three-flashes-or-below-threshold.html
 * Saturated-red occupancy is a separate indicator, not a CIE colour-distance test.
 */
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { setTimeout as wait } from 'node:timers/promises';
import { launch, watched } from './world-browser.mjs';
import { until } from './world-fixture.mjs';
import { places } from '../../src/world/shore.ts';

function meter(pixels) {
  const linear = Array.from({ length: 256 }, (_, i) => {
    const v = i / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  const low = new Float32Array(pixels),
    high = new Float32Array(pixels);
  const direction = new Int8Array(pixels),
    red = new Uint8Array(pixels);
  function history() {
    const ticks = new Float64Array(8 * pixels).fill(-Infinity);
    const head = new Uint8Array(pixels);
    return (i, now, changed) => {
      let k = head[i];
      if (changed) {
        ticks[8 * i + k] = now;
        k = head[i] = (k + 1) % 8;
      }
      return now - ticks[8 * i + k] <= 1000;
    };
  }
  const brightChanges = history(),
    redChanges = history();
  const result = { frames: 0, maxChanges: 0, repeatedLight: 0, repeatedRed: 0, maxRed: 0, peak: 0, maxGapMs: 0 };
  let start = 0,
    last = 0;
  function observe(now, bytes) {
    if (bytes.length !== pixels * 4) throw Error('Unexpected sample size');
    if (!result.frames) start = last = now;
    let changed = 0,
      lit = 0,
      saturated = 0,
      redCount = 0;
    for (let i = 0, j = 0; i < pixels; i++, j += 4) {
      const r = linear[bytes[j]],
        g = linear[bytes[j + 1]],
        b = linear[bytes[j + 2]];
      const value = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      const isRed = Number(r > 0 && r >= 0.8 * (r + g + b));
      if (!result.frames) {
        low[i] = high[i] = value;
        red[i] = isRed;
      }
      const prior = direction[i];
      if (value < low[i]) low[i] = value;
      if (value > high[i]) high[i] = value;
      if (prior <= 0 && low[i] < 0.8 && value - low[i] >= 0.1) {
        direction[i] = 1;
        high[i] = value;
      } else if (prior >= 0 && value < 0.8 && high[i] - value >= 0.1) {
        direction[i] = -1;
        low[i] = value;
      }
      changed += Number(direction[i] !== prior);
      if (brightChanges(i, now, direction[i] !== prior)) lit++;
      if (redChanges(i, now, red[i] !== isRed)) saturated++;
      red[i] = isRed;
      redCount += isRed;
    }
    if (lit > result.repeatedLight) result.peak = Math.round(now - start);
    result.maxChanges = Math.max(result.maxChanges, changed);
    result.repeatedLight = Math.max(result.repeatedLight, lit);
    result.repeatedRed = Math.max(result.repeatedRed, saturated);
    result.maxRed = Math.max(result.maxRed, redCount);
    result.maxGapMs = Math.max(result.maxGapMs, now - last);
    last = now;
    result.frames++;
  }
  return { observe, report: () => ({ pixels, ...result, duration: last - start }) };
}

// Check the sliding one-second window with numbers only. Never display a flashing test stimulus.
for (const [steps, gap, expected] of [
  [6, 100, 0],
  [8, 100, 1],
  [8, 160, 0],
]) {
  const probe = meter(1);
  for (let i = 0; i <= steps; i++) probe.observe(i * gap, [i % 2 ? 255 : 0, 0, 0, 255]);
  assert.equal(probe.report().repeatedLight, expected);
  assert.equal(probe.report().repeatedRed, expected);
}
const off = process.argv.includes('--off');
const gate = process.argv.includes('--gate');
const tag = (gate ? 'gate' : 'dummy') + (off ? '-off' : '-area');
const rows = [];
for (const flashes of ['full', 'soft', 'off']) {
  const f = await launch({ features: 'realm,classes', provider: { WORLD_AREA_PREVIEW: off ? '' : 'shore' } });
  try {
    const place = gate ? { ...places.gate, x: places.gate.x + 1.6 } : { ...places.dummy, z: places.dummy.z + 2.52 };
    const guest = await f.server.create('Lam Ảnh', { ...place, auto: true }, ['shrine', 'bridge', 'bamboo']);
    const p = await f.play(guest, {
      width: 568,
      height: 320,
      touch: true,
      prepare: async (page) => {
        await watched(page);
        await page.addInitScript((flashes) => {
          if (location.protocol !== 'http:') return;
          const chosen = { flashes, sound: 'off', quality: 'low', shake: 'off' };
          localStorage.setItem('hon-kiem.settings', JSON.stringify({ version: 1, chosen }));
        }, flashes);
        await page.addInitScript({ content: 'window.measureLight = ' + meter.toString() });
      },
    });
    const { page } = p;
    assert.equal(!!p.frame.areaPreview, !off);
    if (gate) await until(() => p.frame.gate.phase === 'fight', 'Gate did not open', 46000);
    else {
      await page.locator('.world-actions button').filter({ hasText: 'Hình nhân' }).tap();
      await page.getByRole('button', { name: /Luyện đỡ đòn/ }).tap();
      await until(() => p.frame.held, 'No training');
    }
    const events = { hit: 0, swing: 0, shield: 0, parry: 0 };
    p.onFrame = (frame) => {
      for (const e of frame.events) if (Object.hasOwn(events, e.type)) events[e.type]++;
    };
    const setting = await page.evaluate(() => {
      const view = window.__HON_KIEM__.world;
      const capture = document.createElement('canvas');
      capture.width = 284;
      capture.height = 160;
      const ctx = capture.getContext('2d', { willReadFrequently: true });
      const probe = window.measureLight(capture.width * capture.height);
      const draw = view.draw;
      view.draw = function (...args) {
        const result = draw.apply(this, args);
        ctx.drawImage(this.canvas.domElement, 0, 0, capture.width, capture.height);
        ctx.drawImage(this.hud, 0, 0, capture.width, capture.height);
        probe.observe(performance.now(), ctx.getImageData(0, 0, capture.width, capture.height).data);
        return result;
      };
      window.probeResult = () => {
        view.draw = draw;
        return probe.report();
      };
      return view.settings.flashes;
    });
    assert.equal(setting, flashes);
    await wait(12000);
    const row = { tag, flashes, events, ...(await page.evaluate(() => window.probeResult())) };
    console.log(JSON.stringify(row));
    assert(row.frames > 0 && row.duration > 10000 && row.maxChanges > 0 && events.hit + events.shield > 0);
    assert.equal(p.epochs, 1);
    await p.shot('light-' + tag + '-' + flashes);
    rows.push(row);
  } finally {
    await f.stop();
  }
}
writeFileSync('artifacts/world-play/light-' + tag + '.json', JSON.stringify(rows, null, 2));
