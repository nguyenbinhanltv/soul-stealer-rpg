// Exercise the offline view in isolation. The returned commands are recorded, never submitted.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { chromium } from 'playwright';

const baseline = process.argv[2] ? JSON.parse(readFileSync(process.argv[2])) : null;
if (baseline) assert.equal(baseline.ref, JSON.parse(readFileSync('docs/ue5/ordinary-12345.json')).revision);
const build = execFileSync(process.execPath, ['scripts/ue5/interface.mjs'], { encoding: 'utf8' });
const file = build.split(' ')[0];
const html = readFileSync(file, 'utf8');
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM });
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.setDefaultTimeout(6000);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.route('**/*', route => {
    if (route.request().url() === 'https://hon-kiem.invalid/') {
      return route.fulfill({ contentType: 'text/html;charset=utf-8', body: html });
    }
    errors.push('External request ' + route.request().url());
    return route.abort();
  });
  await page.addInitScript(() => {
    window.commands = [];
    window.webkit = { messageHandlers: { honkiem: { postMessage: s => window.commands.push(JSON.parse(s)) } } };
  });
  await page.goto('https://hon-kiem.invalid/');
  await page.waitForFunction(() => window.commands.some(c => c.action === 'ready'));
  const button = name => page.getByRole('button', { name, exact: true });
  const commands = () => page.evaluate(() => window.commands.splice(0));
  const update = patch => page.evaluate(p => window.honkiem.update(p), patch);
  const key = name => page.keyboard.press(name);

  async function compare(name) {
    await page.waitForTimeout(name === 'title' ? 1760 : 980);
    const buttons = await page.evaluate(() => {
      const selector = '.ui h1,.ui h2,.ui button,.ui .controls,.ui .title__sub,.ui [role=group],.picture__bar .picture__said,.picture__bar .picture__hints';
      return [...document.querySelectorAll(selector)].filter(e => e.offsetWidth).map(e => {
        const r = e.getBoundingClientRect(), s = getComputedStyle(e);
        return { name: e.getAttribute('aria-label') || e.innerText, tag: e.tagName, classes: e.className,
          rect: [r.x, r.y, r.width, r.height], font: s.fontFamily, size: s.fontSize, color: s.color };
      });
    });
    if (name.startsWith('title')) {
      assert.deepEqual(buttons.filter(b => b.tag === 'BUTTON').map(b => b.name.replace(/\s+/g, ' ')),
        ['Infinite Tower Enter', 'Leaderboard', 'Book of souls', 'Trial of the day', 'Xuân, Spring',
         'Hạ, Summer', 'Thu, Autumn', 'Đông, Winter', 'Sandbox', 'Sound', 'Settings']);
    }
    await page.screenshot({ path: join(dirname(file), name + '.png'), omitBackground: true });
    let max = 0;
    if (baseline) {
      const expected = baseline.screens[name].buttons;
      assert.equal(buttons.length, expected.length, name);
      for (const [i, { rect, ...b }] of buttons.entries()) {
        const { rect: target, ...other } = expected[i];
        assert.deepEqual(b, other, name + ' #' + i + ' ' + b.name);
        const d = Math.max(...rect.map((x, j) => Math.abs(x - target[j])));
        assert(d <= 1, name + ' ' + b.name + ' ' + d + 'px ' + rect + ' vs ' + target);
        max = Math.max(max, d);
      }
    }
    console.log(name, buttons.length, baseline ? 'max CSS delta ' + max : 'elements');
  }
  await compare('title');
  assert.deepEqual((await commands()).map(c => c.action), ['settings', 'ready']);
  await key('KeyM');
  await key('KeyM');
  const sound = (await commands()).map(c => c.value.sound);
  assert.equal(sound[0], 'off');
  assert.notEqual(sound[1], 'off');
  // The mouse takes over from a gamepad. What it presses waits for the click before the rows are laid out anew.
  await page.evaluate(() => window.honkiem.device('xbox'));
  await page.locator('.ui[data-pad]').waitFor();
  const before = await button('Leaderboard').boundingBox();
  await page.mouse.move(before.x + before.width / 2, before.y + before.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(300);
  assert.deepEqual(await button('Leaderboard').boundingBox(), before, 'It moves under the mouse');
  assert.deepEqual((await commands()).map(c => c.action), ['keyboard']);
  await page.mouse.move(5, 5);
  await page.mouse.up();
  await page.locator('.ui:not([data-pad])').waitFor();
  assert.deepEqual(await commands(), []);
  // The engine tells of the same press, which must not take the wait away.
  await page.evaluate(() => window.honkiem.device('xbox'));
  await page.mouse.down();
  await page.evaluate(() => window.honkiem.device(null));
  await page.waitForTimeout(100);
  assert.equal(await page.locator('.ui[data-pad]').count(), 1, 'It moves under the mouse when the engine speaks');
  // And whoever goes back to the gamepad before he lets go keeps its layout.
  await page.evaluate(() => window.honkiem.device('xbox'));
  await page.mouse.up();
  await page.waitForTimeout(700);
  assert.equal(await page.locator('.ui[data-pad]').count(), 1, 'The mouse button takes the gamepad away again');
  await commands();
  await page.mouse.down();
  await page.mouse.up();
  await page.locator('.ui:not([data-pad])').waitFor();
  assert.deepEqual((await commands()).map(c => c.action), ['keyboard']);
  await button('Settings').click();
  await compare('settings');
  await key('Escape');
  await page.waitForTimeout(750);
  await button('Sandbox').click();
  await compare('sandbox');
  await key('Escape');
  await page.waitForTimeout(750);
  await key('Enter');
  assert.deepEqual((await commands()).map(c => c.action), ['begin']);
  await update({ screen: 'playing', wave: 1, time: 2.5, wavePhase: 'fighting', remaining: 32 });
  await compare('playing');
  await page.evaluate(() => {
    window.honkiem.signal('wave', 1);
    window.honkiem.signal('toll');
    window.honkiem.signal('toll');
  });
  await page.locator('.note[data-kind="toll"]').waitFor();
  assert.equal(await page.locator('.note[data-kind="toll"]').count(), 1);
  await update({ wave: 3, wavePhase: 'intermission', bolts: 3 });
  await page.evaluate(() => window.honkiem.signal('ordeal', 3, 1));
  const storm = page.locator('.headline[data-kind="ordeal"]');
  await storm.waitFor();
  assert.equal(await storm.locator('.headline__title').textContent(), 'Độ Kiếp');
  assert.equal(await storm.locator('.headline__sub').textContent(), 'Heaven tries you. Dash clear, or slash as it falls');
  const goal = page.locator('.wave__detail span:last-child');
  assert.equal(await goal.textContent(), '3 bolts to come');
  await update({ bolts: 1 });
  await page.getByText('The last bolt', { exact: true }).waitFor();
  await update({ laden: 8 });
  await page.evaluate(() => window.honkiem.signal('caught'));
  const charge = page.locator('[data-omen="levin"]');
  await charge.waitFor();
  assert.equal(await charge.locator('.wave__sign').textContent(), 'Lôi Kiếm');
  assert.equal(await charge.locator('span:last-child').textContent(), '8 blows left');
  await update({ laden: 1 });
  await page.getByText('1 blow left', { exact: true }).waitFor();
  await update({ bolts: 0, laden: 0 });
  await charge.waitFor({ state: 'detached' });
  await page.evaluate(() => window.honkiem.signal('passed', 0, 3));
  await page.getByText('Vượt Kiếp', { exact: true }).first().waitFor();
  assert.equal(await goal.textContent(), 'Next floor is near');
  await update({ wave: 1, wavePhase: 'fighting' });
  const levels = Array(8).fill(0);
  await page.evaluate(() => window.honkiem.place([[-1, 1], [0, .4], [1, -1]]));
  await update({ flowers: [0, 1, 2], near: 1, levels });
  const pins = page.locator('.offer__pin');
  await pins.first().waitFor({ state: 'attached' });
  assert.deepEqual(await pins.locator('.offer__name').allTextContents(), ['Phong Bộ', 'Lôi Ấn', 'Tam Nguyệt']);
  assert.deepEqual(await pins.evaluateAll(list => list.map(node => [node.style.transform, node.dataset.near])), [
    ['translate(8%, 20%)', 'false'], ['translate(50%, 30%)', 'true'], ['translate(92%, 78%)', 'false'],
  ]);
  await page.evaluate(() => window.honkiem.place([[-.4, .2], [0, .1], [.4, .2]]));
  assert.equal(await pins.last().evaluate(n => n.style.transform), 'translate(70%, 40%)');
  await update({ flowers: [0, 1, 2], near: 0, levels });
  await page.locator('.offer__pin:first-child[data-near=true]').waitFor({ state: 'attached' });
  levels[0] = 1;
  await update({ flowers: [], near: -1, levels });
  await page.locator('.offer[data-leaving=true]').waitFor({ state: 'attached' });
  await pins.first().waitFor({ state: 'detached' });
  await update({ flowers: [], near: -1, levels: Array(8).fill(0) });
  await page.mouse.move(1094, 42);
  await page.mouse.down();
  await page.mouse.move(913, 152);
  await page.mouse.up();
  assert.deepEqual((await commands()).map(c => c.action).filter(a => a === 'pointer'), []);
  await button('Auto attack').click();
  assert.deepEqual((await commands()).map(c => c.action), ['auto']);
  await page.mouse.click(400, 270);
  await page.mouse.click(400, 270, { button: 'right' });
  assert.deepEqual(await commands(), [1, 0, 2, 0].map(value => ({ action: 'pointer', value })));
  await key('Escape');
  assert.equal((await commands())[0]?.action, 'pause');
  await update({ screen: 'paused' });
  await compare('paused');
  await button('Paint this moment').click();
  assert.deepEqual(await commands(), [{ action: 'picture', value: 'ink' }]);
  await update({ screen: 'picture' });
  const bar = page.locator('.picture__bar');
  await bar.waitFor();
  // Older eight-screen baselines predate Picture. Still exercise its controls below.
  const withPictures = !baseline || !!baseline.screens.picture;
  if (withPictures) await compare('picture');
  for (const [brand, keys] of [['xbox', ['RT', 'LT']], ['playstation', ['R2', 'L2']]]) {
    await page.evaluate(b => window.honkiem.device(b), brand);
    const caps = bar.locator('.picture__hints .key--pad');
    await bar.getByText(keys[0], { exact: true }).waitFor();
    assert.deepEqual(await caps.allTextContents(), keys);
  }
  await key('Shift');
  assert.deepEqual(await commands(), [{ action: 'keyboard', value: null }]);
  assert.equal(await bar.locator('.picture__hints .key--pad').count(), 0);
  await bar.getByLabel('Woodblock print', { exact: true }).click();
  assert.deepEqual(await commands(), [{ action: 'paint', value: 'print' }]);
  if (withPictures) await compare('print');
  for (const [press, kind] of [['left', 'turn'], ['right', 'drift']]) {
    await page.mouse.move(500, 240);
    await page.mouse.down({ button: press });
    await page.mouse.move(628, 312);
    await page.mouse.up({ button: press });
    const [move, ...other] = await commands();
    assert.equal(other.length, 0);
    assert.equal(move.action, kind);
    assert.ok(Object.values(move.value).every(Number.isFinite));
  }
  await page.mouse.wheel(0, -140);
  await page.waitForFunction(() => window.commands.some(c => c.action === 'approach'));
  assert.ok(Math.abs((await commands())[0].value - Math.exp(-.154)) < 1e-8);
  await key('w');
  assert.deepEqual(await commands(), [{ action: 'drift', value: { right: 0, up: .06 } }]);
  await button('Save picture').click();
  await page.waitForFunction(() => window.commands.some(c => c.action === 'inscription'));
  const [shot] = await commands();
  const png = Buffer.from(shot.value, 'base64');
  assert.equal(png.subarray(1, 4).toString(), 'PNG');
  assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [2560,1440]);
  assert.ok(shot.value.length <= 1048576);
  assert.equal(await bar.getByRole('status').textContent(), '');
  await page.evaluate(i => window.honkiem.printed(i + 1, true), shot.ticket);
  assert.equal(await bar.getByRole('status').textContent(), '');
  await page.evaluate(i => window.honkiem.printed(i, true), shot.ticket);
  await bar.getByText('Saved', { exact: true }).waitFor();
  if (withPictures) await compare('picture-saved');
  await bar.getByLabel('As it is', { exact: true }).click();
  assert.deepEqual(await commands(), [{ action: 'paint', value: 'plain' }]);
  await key('Escape');
  assert.deepEqual(await commands(), [{ action: 'unframe', value: null }]);
  await update({ screen: 'paused' });
  await key('v');
  assert.deepEqual(await commands(), [{ action: 'picture', value: 'plain' }]);
  await update({ screen: 'picture' });
  await button('Back').click();
  assert.deepEqual(await commands(), [{ action: 'unframe', value: null }]);
  await update({ screen: 'paused' });
  await page.getByRole('button', { name: 'Back to title' }).click();
  assert.equal((await commands())[0]?.action, 'title');
  await update({ screen: 'title' });
  for (const [width, height] of [[960,720], [1680,720], [1920,1080]]) {
    await page.setViewportSize({ width, height });
    await compare('title-' + width);
  }
  await page.evaluate(() => window.honkiem.pad('Accept'));
  assert.deepEqual((await commands()).map(c => c.action), ['begin']);
  await page.evaluate(() => {
    window.honkiem.frame(72);
    window.honkiem.auto(false);
  });
  const [settings] = await commands();
  assert.equal(settings.value.autoSlash, false);
  assert.deepEqual(settings.value.bindings.formation, ['KeyC', 'KeyI']);
  assert.deepEqual(settings.value.bindings.myriad, ['KeyX', 'KeyO']);
  const practice = { wave: 1, biome: 'spring', blade: 'standard', safe: false };
  const frame = ms => ({ ms, discarded: 0, steps: [], hits: 0, parries: 0 });
  const step = (tick, action, slash, dash) => ({ tick, action, slash, dash, threatId: 7, threatIn: 0.2 });
  await update({ fresh: true, screen: 'playing', practice, training: [frame(10),
    { ...frame(20), discarded: 0.05, hits: 2, parries: 1, steps: [
      step(40, 'idle', true, true), step(41, 'dash', true, false),
    ] }] });
  await update({ screen: 'paused', practice });
  const result = page.locator('.paused .practice-result');
  await result.waitFor({ state: 'visible' });
  assert.match(await result.innerText(), /2 hits · 1 frames[\s\S]*100 FPS[\s\S]*1 contacts \/ 1 timed presses/);
  await result.getByText('Export JSON').click();
  const [report] = await commands();
  assert.equal(report.action, 'export');
  assert.equal(report.value.rules, JSON.parse(readFileSync('docs/ue5/ordinary-12345.json')).rules);
  assert.deepEqual(report.value.intervalsMs, [10]);
  assert.equal(report.value.summary.feedback, 'In window · 200 ms before impact');
  assert.equal(report.value.summary.droppedTicks, 3);
  assert.deepEqual(report.value.actions.map(a => a.event),
    ['Dash requested', 'Slash requested', 'Start → idle', 'Dash accepted after 1 ticks', 'idle → dash']);
  await update({ screen: 'playing', practice, training: Array.from({ length: 101 }, (_, i) => frame(5000 + i * 20)) });
  await update({ screen: 'paused', practice });
  await result.getByText('Export JSON').click();
  const [resumed] = await commands();
  assert.deepEqual(resumed.value.intervalsMs, [10, ...Array(100).fill(20)]);
  assert.equal(resumed.value.summary.p99ms, 20);
  assert.equal(resumed.value.summary.low, 50);
  await update({ fresh: true, screen: 'playing', practice, training: [frame(12000)] });
  await update({ screen: 'paused', practice });
  await result.getByText('Export JSON').click();
  const [restarted] = await commands();
  assert.equal(restarted.value.summary.frames, 0);
  assert.equal(restarted.value.summary.hits, 0);
  assert.deepEqual(restarted.value.actions, []);
  await update({ fresh: true, screen: 'title', practice: null });
  await update({ fresh: true, screen: 'playing', practice: null });
  await update({ screen: 'paused', practice: null });
  await result.waitFor({ state: 'hidden' });
  assert.deepEqual(errors, []);
  console.log('Verified', file);
} finally {
  await browser.close();
}
