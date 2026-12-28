/** Local Chromium check for T01. Run normally, with --off, and with --muted after building both world bundles. */
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { setTimeout as wait } from 'node:timers/promises';
import { places } from '../../src/world/shore.ts';
import { launch } from './world-browser.mjs';
import { until } from './world-fixture.mjs';

const off = process.argv.includes('--off');
const muted = process.argv.includes('--muted');
const tag = off ? 'off' : muted ? 'muted' : 'after';
const f = await launch({ features: 'all', provider: { WORLD_AREA_PREVIEW: off ? '' : 'shore' } });

// Observe the actual text, sound starts and post-processing uniform without changing the game.
function observe(quiet) {
  if (location.protocol !== 'http:') return;
  const chosen = quiet
    ? { sound: 'off', quality: 'low', warning: 'yellow', flashes: 'off', shake: 'off' }
    : { sound: 'full', quality: 'medium', effects: 100 };
  localStorage.setItem('hon-kiem.settings', JSON.stringify({ version: 1, chosen }));
  const state = (window.answers = { words: [], rings: 0, drain: -1 });
  const canvas = CanvasRenderingContext2D.prototype, write = canvas.fillText;
  canvas.fillText = function (word, ...args) {
    if (/^(ĐỠ|NÉ|KHIÊN|PHẢN|−)/.test(word) && !state.words.includes(word)) state.words.push(word);
    if (word === 'KHIÊN') {
      const [x, y] = args;
      const half = this.measureText(word).width / 2;
      const b = document.querySelector('.world .boss')?.getBoundingClientRect();
      if (b && x + half > b.left && x - half < b.right && y > b.top && y - 16 < b.bottom) state.overlap = true;
    }
    return write.call(this, word, ...args);
  };
  const sound = AudioBufferSourceNode.prototype, play = sound.start;
  sound.start = function (...args) {
    // The pierce recipe is 400 ms long and varies its rate by up to eight percent.
    if (this.buffer && Math.abs(this.buffer.duration - 0.4) < 0.001 && Math.abs(this.playbackRate.value - 0.72) < 0.06)
      state.rings++;
    return play.apply(this, args);
  };
  const gl = WebGL2RenderingContext.prototype, loc = gl.getUniformLocation, set = gl.uniform1f;
  const drains = new WeakSet();
  gl.getUniformLocation = function (program, name) {
    const u = loc.call(this, program, name);
    if (name === 'uDrain' && u) drains.add(u);
    return u;
  };
  gl.uniform1f = function (u, value) {
    if (drains.has(u)) state.drain = value;
    return set.call(this, u, value);
  };
}
async function prepare(page) {
  if (muted) {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Emulation.setEmulatedVisionDeficiency', { type: 'achromatopsia' });
  }
  await page.addInitScript(observe, muted);
}
const snap = (p, name) => p.shot('answer-' + tag + '-' + name);

async function training() {
  const g = await f.server.create('Lam Ảnh', { x: places.dummy.x, z: places.dummy.z + 2.52, auto: false, hp: 18 });
  const p = await f.play(g, { prepare });
  const { page } = p;
  const left = () => [...p.slots.values()].find((a) => a.kind === 'dummy').warn - p.frame.tick;
  assert.equal(!!p.frame.areaPreview, !off);
  assert.equal(p.self.hp / p.self.max, 0.15);
  await page.waitForFunction((target) => Math.abs(window.answers.drain - target) < 0.01, off ? 0 : 0.21, { timeout: 4000 });
  const low = await page.evaluate(() => window.answers.drain);
  await snap(p, 'health');
  await page.locator('.world-actions button').filter({ hasText: 'Hình nhân' }).click();
  await page.getByRole('button', { name: /Luyện đỡ đòn/ }).click();
  await until(() => p.frame.held, 'No training');
  await until(() => p.self.hp < 90, 'No incoming hit', 5000, 8);
  await wait(610);
  await page.evaluate(() => { window.answers.words.length = 0; });
  await page.keyboard.press('j', { delay: 26 });
  await page.waitForFunction(() => window.answers.words.some((w) => w.startsWith('−')), null, { timeout: 1500 });
  await snap(p, 'hit');
  await until(() => left() > 0 && left() <= 7, 'No dodge window', 3500, 4);
  await page.keyboard.press('Space');
  await page.waitForFunction(() => window.answers.words.some((w) => w === 'NÉ' || w === 'ĐỠ'), null, { timeout: 1200 });
  await snap(p, 'dodge');
  const { words, drain } = await page.evaluate(() => window.answers);
  assert(p.frame.still > 0, 'Expected a perfect dodge');
  assert.equal(words.includes('NÉ'), !off);
  assert.equal(words.includes('ĐỠ'), off);
  assert(drain >= 0 && drain < 0.01);
  console.log(tag, { words, low, restored: drain });
}

async function twins() {
  const g = await f.server.create('Tây Phong', { auto: false }, ['warden', 'lake', 'kiln']);
  const door = { id: randomUUID(), v: 1, kind: 'palace', hard: false, step: 1, seed: 1, members: [g.id], expires: Date.now() + 3600000 };
  await f.db.connection.query("UPDATE world_character SET hero=jsonb_set(hero,'{journey,runs,tickets,palace}',$1) WHERE id=$2", [door, g.id]);
  const p = await f.play(g, { prepare, ...(muted && { touch: true, width: 844, height: 390 }) });
  const { page } = p;
  const click = (name) => page.getByRole('button', { name, exact: true }).click({ timeout: 5000 });
  await click('Đồng hành');
  await click('Tìm nhóm');
  const choice = { name: 'Điện Vọng Chuông', exact: true };
  await page.getByRole('radio', choice).or(page.getByRole('button', choice)).first().click();
  await click('Tiếp tục một mình');
  await until(() => p.frame.run?.step === 1, 'No twins');
  if (muted) {
    // Playwright can resize a window only out of fullscreen.
    await page.evaluate(async () => { if (document.fullscreenElement) await document.exitFullscreen(); });
    await page.setViewportSize({ width: 568, height: 320 });
  }
  await wait(680);
  assert.equal(!!p.frame.areaPreview, !off);
  const meters = page.locator('.world .boss [role=meter]');
  const names = off ? ['Đôi hộ đăng'] : ['Hộ đăng tây', 'Hộ đăng đông'];
  assert.deepEqual(await meters.evaluateAll((es) => es.map((e) => e.getAttribute('aria-label'))), names);
  await snap(p, 'twins');
  if (muted) await page.locator('.touch__buttons .thumb--volley').tap({ timeout: 4000 });
  else await page.keyboard.press('e', { delay: 42 });
  if (off) await wait(270);
  else await page.waitForFunction(() => window.answers.words.includes('KHIÊN'), null, { timeout: 2000 });
  await snap(p, 'shield');
  await wait(410); // Allow the slower blade to reach the same guardian as well.
  const { words, rings, overlap } = await page.evaluate(() => window.answers);
  assert.equal(words.includes('KHIÊN'), !off);
  assert(!(await page.locator('.rotate-tip').isVisible()), 'Rotation hint present in landscape');
  assert(!overlap, 'Shield answer obscured by guardian names or health');
  assert.equal(rings, off || muted ? 0 : 1);
  assert(p.frame.run?.shield);
  assert([...p.slots.values()].filter((a) => a.kind !== 'ronin').every((a) => a.hp === a.max));
  console.log(tag, { names, words, rings });
  if (muted) {
    // Portrait is a transition back to landscape, never a gameplay target.
    await page.setViewportSize({ width: 320, height: 568 });
    await page.locator('.rotate-tip').waitFor({ timeout: 2600 });
    await snap(p, 'rotate');
  }
  for (const [width, height] of [[568, 320], [844, 390]]) {
    await page.setViewportSize({ width, height });
    await wait(120);
    assert(!(await page.locator('.rotate-tip').isVisible()));
    assert.equal(p.frame.run?.step, 1);
    const labels = await page.locator('.world .boss__name').evaluateAll((es) => es.map((e) => {
      const b = e.getBoundingClientRect();
      return b.left >= 0 && b.right <= innerWidth && e.clientWidth >= e.scrollWidth && b.height > 0 ? e.textContent : null;
    }));
    assert.deepEqual(labels, names, 'Clipped name at width ' + width);
    await snap(p, 'twins-' + width);
  }
  await page.goto('about:blank');
}

try {
  await twins();
  await training();
} finally {
  await f.stop();
}
