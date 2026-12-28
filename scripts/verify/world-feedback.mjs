/** Local Chromium checks for T01 and T13. Run normally, --off, --muted, --party or --gate. */
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { setTimeout as wait } from 'node:timers/promises';
import { places } from '../../src/world/shore.ts';
import { launch } from './world-browser.mjs';
import { until } from './world-fixture.mjs';

const off = process.argv.includes('--off');
const muted = process.argv.includes('--muted');
const tag = off ? 'off' : muted ? 'muted' : 'after';
const field = process.argv.includes('--gate');
const f = await launch({ features: field ? 'realm,classes' : 'all', provider: { WORLD_AREA_PREVIEW: off ? '' : 'shore' } });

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
async function prepare(page, quiet = muted) {
  if (quiet) {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Emulation.setEmulatedVisionDeficiency', { type: 'achromatopsia' });
  }
  await page.addInitScript(observe, quiet);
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
  // Starting 2.52 m in front of the dummy, the dash covers 25/60 m per tick.
  // On tick seven we are behind the cone. That avoids the hit without earning a perfect dodge.
  await until(() => left() > 0 && left() <= 6, 'No dodge window', 3500, 4);
  const input = { pressedAfter: p.frame.tick, impact: p.frame.tick + left(), acknowledgements: [] };
  p.onFrame = ({ tick, events }) => {
    for (const e of events) {
      if (['dash', 'hit', 'parry'].includes(e.type))
        input.acknowledgements.push({ tick, type: e.type, evaded: e.evaded, hurt: e.hurt });
    }
  };
  await page.keyboard.press('Space');
  try {
    await page.waitForFunction(() => window.answers.words.some((w) => w === 'NÉ' || w === 'ĐỠ'), null, { timeout: 1200 });
    assert(input.acknowledgements.some((e) => e.type === 'dash'), 'Server did not receive the dash');
    assert(input.acknowledgements.some((e) => e.type === 'parry' && !!e.evaded === !off), 'Server missed the dodge');
  } finally {
    p.onFrame = undefined;
    console.log('Dodge sample by server frame', JSON.stringify(input));
  }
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
    const turn = page.locator('.rotate-tip');
    await turn.waitFor({ timeout: 2600 });
    await wait(300);
    const overlaps = await turn.evaluate(tip => {
      const a = tip.getBoundingClientRect();
      return [...document.querySelectorAll('.boss, .note, .vitals')].filter(el => {
        const b = el.getBoundingClientRect();
        return b.width && b.height && b.left < a.right && b.right > a.left && b.top < a.bottom && b.bottom > a.top;
      }).map(el => el.className);
    });
    await snap(p, 'rotate');
    assert.deepEqual(overlaps, [], 'The rotation hint covers the fight or the health bar');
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

// No simulated loss or jitter. Delay game delivery 50 ms each way in all four tabs.
function latency() {
  const Native = window.WebSocket;
  window.WebSocket = class extends Native {
    set onmessage(handler) {
      super.onmessage = event => setTimeout(() => handler.call(this, event), 50);
    }
    send(data) {
      setTimeout(() => { if (this.readyState === Native.OPEN) super.send(data); }, 50);
    }
  };
}
const handset = i => ({
  touch: true, width: i ? 844 : 568, height: i ? 390 : 320,
  prepare: async page => {
    await prepare(page, i === 0);
    await page.addInitScript(latency);
  },
});

async function clearReceipt(player) {
  const covered = await player.page.evaluate(() => {
    const note = document.querySelector('.notes .note')?.getBoundingClientRect();
    if (!note) return [];
    return ['.stick__base', '.vitals', '.boss', '.touch__buttons'].filter(selector => {
      const rect = document.querySelector(selector).getBoundingClientRect();
      return note.bottom > rect.top && note.top < rect.bottom && note.right > rect.left && note.left < rect.right;
    });
  });
  assert.deepEqual(covered, [], 'receipt covers controls or health');
}

async function party() {
  const members = [];
  const callings = ['seal', 'sword', 'fist', 'sword'];
  for (const [index, calling] of callings.entries()) {
    const g = await f.server.create(['Bích Lan', 'Mưa', 'Tử Trúc', 'An Bình'][index], { auto: false }, ['warden', 'lake', 'kiln']);
    const ticket = { id: randomUUID(), v: 1, kind: 'palace', hard: false, step: 1, seed: 1, members: [g.id], expires: Date.now() + 3600000 };
    await f.db.connection.query(
      "UPDATE world_character SET hero=jsonb_set(hero,'{journey,runs,tickets,palace}',$1)||$2::jsonb WHERE id=$3",
      [ticket, { calling, xp: 12000 }, g.id],
    );
    members.push(g);
  }
  const players = await Promise.all(members.map(async (g, i) => {
    const p = await f.play(g, handset(i));
    p.shields = 0;
    p.onFrame = m => { p.shields += m.events.filter(e => e.type === 'shield').length; };
    p.tap = name => p.page.getByRole('button', { name, exact: true }).tap({ timeout: 8000 });
    await p.tap('Đồng hành');
    await p.tap('Tìm nhóm');
    const choice = { name: 'Điện Vọng Chuông', exact: true };
    await p.page.getByRole('radio', choice).or(p.page.getByRole('button', choice)).first().tap({ timeout: 5000 });
    await p.tap('Tìm người cùng ải');
    return p;
  }));
  await Promise.all(players.map(p => p.tap('Sẵn sàng')));
  await until(() => players.every(p => p.frame.run?.step === 1 && p.frame.online === 4), 'Missing players', 9000);
  const [caster, neighbour] = players;
  await wait(820);
  assert(players.every(p => p.frame.areaPreview && p.frame.run.shield));
  await caster.page.locator('.touch__buttons .thumb--volley').tap({ timeout: 4000 });
  await caster.page.waitForFunction(() => window.answers.words.includes('KHIÊN'), null, { timeout: 3000 });
  await Promise.all([caster.shot('party-muted-seal-100'), neighbour.shot('party-hearing-sword-100')]);
  await clearReceipt(caster);
  await wait(260);
  for (const [i, p] of players.entries()) {
    assert.equal(p.self.calling ?? 'sword', callings[i]);
    assert.equal(await p.page.getByText(/Mở Đồng hành để xác nhận/).count(), 0, 'ready check still on screen after entry');
    assert.equal(await p.page.locator('.world .boss [role=meter]').count(), 2);
    assert.equal(await p.page.locator('.touch__buttons button').count(), 4);
    assert(!(await p.page.locator('.rotate-tip').isVisible()));
    const answer = await p.page.evaluate(() => window.answers);
    assert.equal(answer.rings, 0);
    assert.equal(answer.words.includes('KHIÊN'), i === 0);
    assert.equal(p.shields, i === 0 ? 1 : 0);
    assert(!answer.overlap);
    assert([...p.slots.values()].filter(a => a.kind !== 'ronin').every(a => a.hp === a.max));
  }
  console.log('Four landscape clients at simulated 100ms RTT, muted grayscale touch at 568x320, shield private, two meters, no damage');
}

// Four strangers. Only the first phone uses monochrome, muted sound, reduced
// motion and the alternate warning. The party and every strike use the HUD.
async function gate() {
  const names = ['Hạ', 'Trúc', 'Bình', 'Tuyết'];
  const classes = ['seal', 'sword', 'fist', 'sword'];
  const fall = process.argv.includes('--fall');
  // Changing the fixture's calling after creation would otherwise leave a fist at 120/140.
  const health = [105, fall ? 12 : 120, 140, 120];
  const members = [];
  for (const [i, name] of names.entries()) {
    const angle = Math.PI * i / 2;
    const g = await f.server.create(name, {
      x: places.gate.x + Math.cos(angle) * 1.6,
      z: places.gate.z + Math.sin(angle) * 1.6,
      hp: health[i],
      auto: false,
    }, ['shrine', 'bridge', 'bamboo']);
    await f.db.connection.query('UPDATE world_character SET hero=hero||$1::jsonb WHERE id=$2',
      [{ calling: classes[i], xp: 480 }, g.id]);
    members.push(g);
  }
  const players = await Promise.all(members.map((g, i) => f.play(g, handset(i))));
  const [leader, other] = players;
  const tap = (p, name) => p.page.getByRole('button', { name, exact: true }).tap({ timeout: 5000 });
  await until(() => players.every(p => p.frame.online === 4 && p.frame.gate.phase === 'calling'));
  assert.deepEqual(players.map(p => p.self.hp), health);
  assert.deepEqual(players.map(p => p.self.max), [105, 120, 140, 120]);
  await tap(leader, 'Đồng hành');
  for (const [i, p] of players.entries()) {
    if (!i) continue;
    await leader.page.locator('.world-recipe').filter({ hasText: names[i] })
      .getByRole('button', { name: 'Mời', exact: true }).tap({ timeout: 4000 });
    await until(() => p.team?.invite);
    await tap(p, 'Đồng hành');
    await tap(p, 'Đồng ý');
    await until(() => leader.team?.members.length === i + 1);
    await tap(p, 'Đóng');
  }
  await tap(leader, 'Đóng');
  await leader.page.locator('.world-panel').waitFor({ state: 'hidden', timeout: 3000 });
  await leader.page.locator('.hub-team button').nth(2).waitFor({ timeout: 4000 });
  await leader.shot(fall ? 'group-100-risk' : 'group-100-call');
  if (fall) {
    await until(() => other.frame.dead, 'The sweep missed', 43000);
    const at = performance.now();
    await other.page.getByText('Quỷ Môn quét dọc · Lướt ngang qua mép', { exact: true }).waitFor({ timeout: 2000 });
    const elapsed = Math.round(performance.now() - at);
    await leader.page.locator('.hub-team button[data-danger=true]').filter({ hasText: 'Gục' }).waitFor({ timeout: 2000 });
    await wait(350);
    await Promise.all([leader.shot('group-100-fallen'), other.shot('group-100-cause')]);
    console.log('The sword fell, the seal saw it. Cause and escape tip after observing the death frame in ms', elapsed);
    return;
  }
  // Step out of the three-metre sweep lane before it strikes. A guard cannot block this.
  const box = await other.page.locator('.stick__base').boundingBox();
  const touch = await other.page.context().newCDPSession(other.page);
  const move = (type, dx = 0) => touch.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] :
    [{ id: 1, x: box.x + box.width / 2 + dx, y: box.y + box.height / 2 }] });
  await move('touchStart');
  try {
    await move('touchMove', 54);
    await until(() => other.self.x > places.gate.x + 1.75, 'Did not leave the lane', 3000, 10);
  } finally {
    await move('touchEnd');
    await touch.detach();
  }
  const attacks = players.map(p => ['slash', 'volley'].map(k => p.page.locator('.touch__buttons .thumb--' + k)));
  const layers = new Set();
  const credit = players.map(() => 0);
  await until(() => players.every(p => p.frame.gate.phase === 'fight'), 'Gate never opened', 36000);
  const start = leader.frame.tick;
  while (leader.frame.gate.phase === 'fight' && leader.frame.tick - start <= 242 * 60) {
    const { layer, max } = leader.frame.gate;
    if (!layers.has(layer)) {
      layers.add(layer);
      console.log('Layer', layer, max, 'HP', players.map(p => p.self.hp), 'credit', credit);
      // The call already has layer 1. Wait for both delayed clients to actually show the fight.
      const showing = '.world-gate[data-phase="fight"][data-layer="' + layer + '"]';
      await Promise.all([leader, other].map(async p => {
        const row = p.page.locator(showing);
        await row.waitFor({ timeout: 3000 });
        assert.equal(await row.locator('.boss__health [data-of="full"]').count(), layer);
        assert.equal(await row.locator('.boss__health [data-of="hollow"]').count(), 3 - layer);
        const clear = await row.evaluate(el => {
          const bar = el.querySelector('[role=meter]').getBoundingClientRect();
          const hint = el.querySelector('.boss__line');
          const bounds = el.getBoundingClientRect();
          return hint.scrollWidth <= hint.clientWidth + 1 && [...el.querySelectorAll('.boss__health svg')].every(m => {
            const b = m.getBoundingClientRect();
            return b.width > 0 && b.left >= bounds.left && b.right <= bounds.right &&
              (b.left >= bar.right || b.right <= bar.left || b.top >= bar.bottom || b.bottom <= bar.top);
          });
        });
        assert(clear, 'The seals must stay clear of the ivory boss meter, even when it is full');
      }));
      if (layer === 1) {
        await leader.page.getByText('Chưa góp công', { exact: true }).waitFor({ timeout: 1500 });
        await wait(160);
      }
      await Promise.all([leader.shot('group-100-mono-' + layer), other.shot('group-100-color-' + layer)]);
    }
    await Promise.all(players.map(async (p, i) => {
      if (p.frame.dead) {
        await p.shot('group-100-unexpected-fall-' + i);
        throw new Error(names[i] + ' fell · ' + p.frame.fallen);
      }
      credit[i] = Math.max(credit[i], p.frame.gate.credit);
      const warn = [...p.slots.values()].some(a => a.warn > p.frame.tick && a.warn <= p.frame.tick + 23);
      try {
        await attacks[i][warn || p.frame.cast ? 0 : 1].tap({ timeout: 2000 });
      } catch (error) {
        console.error(names[i], p.frame.tick, p.self.hp, p.frame.gate.phase, p.frame.fallen);
        await p.shot('group-100-button-' + i);
        throw error;
      }
    }));
    await wait(185);
  }
  await until(() => players.every(p => p.frame.gate.phase === 'rest'), 'Gate did not settle');
  console.log('End', leader.frame.gate.result, players.map(p => [p.self.hp, p.frame.gate.share]), credit);
  await leader.page.locator('.notes').getByText(/Quỷ Môn.*12 tro/).waitFor({ timeout: 3000 });
  await wait(320);
  await Promise.all([leader.shot('group-100-mono-end'), other.shot('group-100-color-end')]);
  await Promise.all(players.map(clearReceipt));
  assert.deepEqual([...layers], [1, 2, 3]);
  for (const [i, p] of players.entries()) {
    assert.equal(p.self.calling ?? 'sword', classes[i]);
    assert.equal(p.frame.gate.result, 'won');
    assert.equal(p.frame.gate.share, 'full');
    assert(credit[i] >= 3);
    await until(() => p.hero.quests.includes('gate'), 'No gate receipt', 6000);
    assert.deepEqual([p.hero.xp, p.hero.ash], [540, 12]);
    assert.equal(await p.page.locator('.hub-team button').count(), 3);
    assert.equal(await p.page.locator('.touch__buttons button').count(), 4);
  }
  console.log('Four touch clients, 100ms, three classes, all three seals and four contributions');
}

try {
  if (field) await gate();
  else if (process.argv.includes('--party')) await party();
  else {
    await twins();
    await training();
  }
} finally {
  await f.stop();
}
