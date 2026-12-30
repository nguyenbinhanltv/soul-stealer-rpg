/** Inspect the existing Web Audio graph without recording it or changing device volume. */
import assert from 'node:assert/strict';
import { setTimeout as wait } from 'node:timers/promises';
import { launch } from './world-browser.mjs';
import { until } from './world-fixture.mjs';
import { origin, places } from '../../src/world/shore.ts';

const off = process.argv.includes('--off');
const before = process.argv.includes('--before');
const battle = process.argv.includes('--battle');
const label = off ? 'off' : before ? 'before' : battle ? 'battle' : 'after';
const f = await launch({ features: 'realm,classes', provider: { WORLD_AREA_PREVIEW: off ? '' : 'shore' } });
try {
  const start = battle ? { ...places.boss, z: places.boss.z + 2 } : origin;
  const p = await f.play(await f.server.create('Cầm', { ...start, auto: false }, battle ? ['shrine', 'lake'] : []), {
    touch: true, width: 844, height: 390,
    prepare: page => page.addInitScript(() => {
      if (location.protocol !== 'http:') return;
      localStorage.setItem('hon-kiem.settings', JSON.stringify({
        version: 1, chosen: { quality: 'low', sound: 'full', effects: 75, fieldMusic: 50, music: 25 },
      }));
      // Only the score's dry fader feeds the low-pass filter directly.
      const buses = [];
      const wire = AudioNode.prototype.connect;
      AudioNode.prototype.connect = function (...args) {
        const [to] = args;
        if (this instanceof GainNode && to instanceof BiquadFilterNode && to.type === 'lowpass') {
          const analyser = this.context.createAnalyser();
          wire.call(this, analyser);
          buses.push({ node: this, analyser });
        }
        return wire.apply(this, args);
      };
      window.inspectScore = () => {
        const live = buses.filter(({ node }) => node.context.state !== 'closed');
        const { node, analyser } = live[0] ?? {};
        const samples = new Float32Array(256);
        analyser?.getFloatTimeDomainData(samples);
        return {
          count: live.length, gain: node?.gain.value, state: node?.context.state,
          peak: Math.max(...samples.map(Math.abs)),
        };
      };
    }),
  });
  assert.equal(!!p.frame.areaPreview, !off);
  const { page } = p;
  const state = () => page.evaluate(() => window.inspectScore());
  const expectBus = async (gain, audible) => {
    await page.waitForFunction(({ gain, audible }) => {
      const s = window.inspectScore();
      return s.count === 1 && s.state === 'running' && Math.abs(s.gain - gain) < 0.004 &&
        (audible ? s.peak > 0.00001 : s.peak < 0.00001);
    }, { gain, audible }, { timeout: 6200 }).catch(async e => { throw Error(e.message + JSON.stringify(await state())); });
    console.log(label, await state());
  };
  const button = name => page.getByRole('button', { name, exact: true });
  if (battle) {
    await expectBus(0.375, true);
    await button('Gọi Thạch Vệ').tap({ timeout: 4000 });
    await until(() => p.frame.warden?.joined, 'No admission', 5000);
    await page.waitForFunction(() => window.inspectScore().gain < 0.001, null, { timeout: 900 });
    await page.waitForFunction(() => window.inspectScore().gain > 0.14, null, { timeout: 3100 });
    assert.equal((await state()).count, 1);
    await until(() => p.frame.dead, 'No fall', 35000);
    const fall = performance.now();
    await expectBus(0, false);
    await button('Hồi sinh ở bến').tap({ timeout: 12000 });
    await until(() => !p.frame.dead, 'No return to the dock', 3500);
    await wait(Math.max(0, 16800 - (performance.now() - fall)));
    await expectBus(0, false);
    await expectBus(0.375, true);
    console.log('Bell entrance, music, death, rest and return at', Math.round(performance.now() - fall), 'ms after fall');
  } else {
    await button('Trình đơn').tap({ timeout: 4000 });
    await button('Cài đặt').tap({ timeout: 4000 });
    const row = page.getByRole('group', { name: 'Nhạc thế giới', exact: true });
    const controls = page.getByRole('group', { name: 'Tiếng người khác', exact: true });
    const target = off ? page.getByRole('group', { name: 'Kiếm và quái' }) : controls;
    await target.evaluate(node => node.scrollIntoView({ block: 'center' }));
    await wait(460);
    await p.shot('music-' + label);
    if (before || off) {
      assert.equal(await row.count(), 0);
      await expectBus(0, false);
    } else {
      await expectBus(0.375, true);
      const set = value => row.getByRole('button', { name: value, exact: true }).tap({ timeout: 4000 });
      await set('Tắt');
      await expectBus(0, false);
      await set('75%');
      await expectBus(0.5625, true);
      const chosen = await page.evaluate(() => JSON.parse(localStorage.getItem('hon-kiem.settings')).chosen);
      assert.deepEqual([chosen.fieldMusic, chosen.music, chosen.effects], [75, 25, 75]);
      await button('Đóng').tap({ timeout: 4000 });
      // Cài đặt was entered from Trình đơn, so the first close returns to that sheet.
      await button('Cài đặt').waitFor({ timeout: 3000 });
      // The switch of the sound is on that sheet, and says which way it stands.
      await button('Âm thanh · Bật').tap({ timeout: 4000 });
      await page.waitForFunction(() => window.inspectScore().state === 'suspended', null, { timeout: 2500 });
      await button('Âm thanh · Tắt').tap({ timeout: 4000 });
      await expectBus(0.5625, true);
      await button('Đóng').tap({ timeout: 4000 });
      await wait(400);
      await page.evaluate(() => window.dispatchEvent(new Event('blur')));
      await page.waitForFunction(() => window.inspectScore().state === 'suspended', null, { timeout: 2500 });
      await page.evaluate(() => window.dispatchEvent(new Event('focus')));
      await expectBus(0.5625, true);
      const initial = p.epochs;
      await page.evaluate(() => window.dispatchEvent(new Event('offline')));
      await until(() => p.epochs > initial && p.self, 'Did not reconnect', 13000);
      await expectBus(0.5625, true);
      console.log('One live music bus after volume, mute, simulated loss of focus and a real socket reconnection');
    }
  }
} finally {
  await f.stop();
}
