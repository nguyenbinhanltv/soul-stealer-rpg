/** Frame times with a slowed processor on an emulated phone: the same places with the expansion off and on, and pages
 * left open. The graphics chip is not slowed, so this finds work for the processor only and says nothing about heat or
 * a real phone. Run it alone on a quiet computer. */
import { strict as assert } from 'node:assert';
import { mkdirSync, writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { setTimeout as wait } from 'node:timers/promises';
import { launch } from './world-browser.mjs';

const { values } = parseArgs({
  options: { rate: { type: 'string', default: '4' }, seconds: { type: 'string', default: '6' } },
});
const rate = Number(values.rate),
  seconds = Number(values.seconds);
assert(rate >= 1 && rate <= 20 && seconds >= 2 && seconds <= 60);
const at = (a, p) => Math.round(10 * ([...a].sort((x, y) => x - y)[Math.ceil(a.length * p) - 1] ?? 0)) / 10;
const rows = [];

async function measure(page, label) {
  await wait(1500);
  const { gaps, busy, draws } = await page.evaluate(async (ms) => {
    const gaps = [];
    let busy = 0,
      last = performance.now();
    const start = last;
    window.__draws = 0;
    const watch = new PerformanceObserver((list) => list.getEntries().forEach((e) => (busy += e.duration)));
    watch.observe({ type: 'longtask' });
    await new Promise((done) => {
      const tick = () => {
        const now = performance.now();
        gaps.push(now - last);
        last = now;
        if (now - start < ms) requestAnimationFrame(tick);
        else done();
      };
      requestAnimationFrame(tick);
    });
    watch.disconnect();
    return { gaps, busy: busy / (last - start), draws: window.__draws / gaps.length };
  }, seconds * 1000);
  rows.push({
    scene: label,
    fps: Math.round((gaps.length * 1000) / gaps.reduce((a, b) => a + b, 0)),
    p50: at(gaps, 0.5),
    p95: at(gaps, 0.95),
    over50: Math.round((100 * gaps.filter((g) => g > 50).length) / gaps.length) + '%',
    longTasks: Math.round(busy * 100) + '%',
    draws: Math.round(draws),
  });
  console.log(rows.at(-1));
}

for (const features of ['', 'all']) {
  const f = await launch({ features });
  const kind = features ? 'mở rộng' : 'gốc';
  try {
    const quests = ['shrine', 'bridge', 'bamboo', 'gate', 'ferry', 'lake', 'warden'];
    const guest = await f.server.create('Máy yếu', { x: -3, z: 75 }, quests);
    const db = f.db.connection;
    if (features) {
      const h = (await db.query('SELECT hero FROM world_character WHERE id=$1', [guest.id])).rows[0].hero;
      Object.assign(h, { xp: 60000, linked: true, rootKnown: true });
      h.journey.book.passed = 3;
      Object.assign(h.journey.stable, { owned: ['horse', 'deer', 'bird', 'fox'], mount: 'horse', pet: 'bird' });
      Object.assign(h.journey.heritage, { keeps: [0, 1, 2, 3], display: 1 });
      h.journey.story.choices = [0, 0, 0, 0, 0, 0];
      await db.query('UPDATE world_character SET hero=$1 WHERE id=$2', [h, guest.id]);
    }
    const p = await f.play(guest, {
      touch: true,
      width: 844,
      height: 390,
      prepare: async (page) => {
        await page.addInitScript(() => {
          // The empty page that ends the check has no storage.
          if (location.origin === 'null') return;
          localStorage.setItem(
            'hon-kiem.settings',
            JSON.stringify({ version: 1, chosen: { quality: 'low', adaptive: true } }),
          );
          const gl = WebGL2RenderingContext.prototype;
          for (const k of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced']) {
            const call = gl[k];
            gl[k] = function (...args) {
              window.__draws++;
              return call.apply(this, args);
            };
          }
        });
      },
    });
    const cdp = await p.page.context().newCDPSession(p.page);
    await cdp.send('Emulation.setDeviceMetricsOverride', {
      width: 844,
      height: 390,
      deviceScaleFactor: 3,
      mobile: true,
    });
    await cdp.send('Emulation.setCPUThrottlingRate', { rate });
    await measure(p.page, kind + ' · Bến Đèn');
    const panel = p.page.locator('.world-panel');
    for (const [name, open] of [
      ['Bản đồ', () => p.page.getByRole('button', { name: 'Bản đồ', exact: true }).first().click()],
      ['Kiếm phổ', () => p.page.getByRole('button', { name: 'Kiếm phổ', exact: true }).click()],
    ]) {
      await open();
      await panel.waitFor();
      await measure(p.page, kind + ' · ' + name + ' mở');
      await panel.locator('.settings__foot button').click();
      await panel.waitFor({ state: 'detached' });
    }
    // Walk inland with the stick held, so animals, mobs and scenery stream past.
    await p.page.keyboard.down('w');
    await measure(p.page, kind + ' · Đang đi');
    await p.page.keyboard.up('w');
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
  } finally {
    await f.stop();
  }
}
mkdirSync('artifacts/world-play', { recursive: true });
writeFileSync('artifacts/world-play/weak-' + rate + '.json', JSON.stringify({ rate, seconds, rows }, null, 1));
console.table(rows);
console.log('Processor slowed ' + rate + ' times on this computer. No phone was measured.');
