/** Rotation contract and real touch layout on a disposable database. Browser APIs are instrumented. */
import assert from 'node:assert/strict';
import { launch } from './world-browser.mjs';
import { setTimeout as delay } from 'node:timers/promises';
const f = await launch({ features: 'all' });
function instrument(mode) {
  return (page) =>
    page.addInitScript((mode) => {
      window.rotation = [];
      // WebKit can default to standalone. Exercise both installation modes explicitly.
      const nativeMatch = window.matchMedia.bind(window);
      window.matchMedia = (query) =>
        query === '(display-mode: standalone)' ? nativeMatch(mode === 'standalone' ? 'all' : 'not all') : nativeMatch(query);
      let element = null;
      Object.defineProperties(document, {
        fullscreenEnabled: { value: true },
        fullscreenElement: { get: () => element },
        exitFullscreen: {
          value: async () => {
            window.rotation.push('exit');
            element = null;
            document.dispatchEvent(new Event('fullscreenchange'));
          },
        },
      });
      Object.defineProperty(HTMLElement.prototype, 'requestFullscreen', {
        value: async () => {
          window.rotation.push('enter');
          if (mode === 'denied') throw new Error('denied');
          element = document.documentElement;
          document.dispatchEvent(new Event('fullscreenchange'));
        },
      });
      Object.defineProperty(screen, 'orientation', {
        value: {
          lock:
            mode === 'missing'
              ? undefined
              : async (kind) => {
                  window.rotation.push(kind);
                  if (mode === 'denied') throw new Error('denied');
                },
          unlock() {
            window.rotation.push('unlock');
          },
        },
      });
    }, mode);
}
const calls = (page) => page.evaluate(() => window.rotation);
try {
  const guest = await f.server.create('Khánh An', { x: 7, z: 74 });
  const p = await f.play(guest, { touch: true, width: 390, height: 844, prepare: instrument('denied') });
  const { page } = p;
  assert.deepEqual(await calls(page), ['enter', 'landscape']);
  await page.locator('.rotate-tip').waitFor({ timeout: 10000 });
  await p.shot('rotate-portrait');
  const session = p.epochs;
  await page.mouse.move(65, 760);
  await page.mouse.down();
  await page.mouse.move(96, 700);
  await page.locator('.stick[data-held=true]').waitFor({ timeout: 2000 });
  for (const [width, height] of [
    [844, 390],
    [568, 320],
    [667, 375],
    [932, 430],
  ]) {
    await page.setViewportSize({ width, height });
    await page.locator('.stick[data-held=false]').waitFor({ timeout: 2000 });
    await page.mouse.up();
    await delay(500);
    assert.equal(await page.locator('.rotate-tip').count(), 0);
    const problems = await page.evaluate(() => {
      const bad = [];
      for (const el of document.querySelectorAll(
        '.stick__base, .touch__buttons button, .rank__name, .world-actions button, .hud .tool',
      )) {
        const r = el.getBoundingClientRect();
        if (!r.width) continue;
        const hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
        if (
          r.x < 0 ||
          r.y < 0 ||
          r.right > innerWidth + 0.1 ||
          r.bottom > innerHeight + 0.1 ||
          !(el.closest('.stick') || el).contains(hit)
        )
          bad.push([el.className, el.textContent, hit?.className]);
      }
      return bad;
    });
    assert.deepEqual(problems, [], width + ' ' + JSON.stringify(problems));
    await p.shot('rotate-' + width);
  }
  await page.locator('.rank__name').tap();
  await page.getByRole('button', { name: 'Võ cảnh', exact: true }).tap();
  for (const [width, height] of [
    [320, 568],
    [568, 320],
    [390, 844],
    [844, 390],
  ]) {
    await page.setViewportSize({ width, height });
    await delay(300);
    assert.equal(await page.locator('.world-panel').isVisible(), true);
    assert.equal(p.epochs, session);
  }
  await p.context.close();
  for (const mode of ['ok', 'standalone', 'missing', 'desktop']) {
    const lobby = await f.play(null, {
      touch: mode !== 'desktop',
      lobby: true,
      width: mode === 'desktop' ? 1200 : 667,
      height: mode === 'desktop' ? 720 : 375,
      prepare: instrument(mode),
    });
    const page = lobby.page;
    assert.deepEqual(await calls(page), []);
    await page.locator('.title__start .button--primary').click();
    await page.locator('.hud').first().waitFor();
    await delay(400);
    if (mode === 'ok') {
      assert.deepEqual(await calls(page), ['enter', 'landscape']);
      await page.evaluate(() => document.exitFullscreen());
      assert.deepEqual(await calls(page), ['enter', 'landscape', 'exit', 'unlock']);
    } else if (mode === 'standalone') assert.deepEqual(await calls(page), ['landscape']);
    else assert.deepEqual(await calls(page), []);
    await lobby.context.close();
  }
  console.log('Mobile entry, denial, unsupported API, desktop, joystick release and eight orientations OK');
} finally {
  await f.stop();
}
