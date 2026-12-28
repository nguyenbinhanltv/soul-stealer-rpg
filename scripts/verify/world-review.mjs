/** Exercise both photo galleries from a local checkout, without a running server or network access. */
import assert from 'node:assert/strict';
import { mkdirSync, readdirSync } from 'node:fs';
import { chromium, webkit } from 'playwright';

const root = new URL('../../docs/mmorpg/tarae-review/', import.meta.url);
const gallery = (name) => new URL(name + '.html', root).href;
const photos = new URL('images/', root);
const expected = new Set(readdirSync(photos).filter((name) => name.endsWith('.jpg')));
const engine = process.env.HK_BROWSER === 'webkit' ? webkit : chromium;
const folder = 'artifacts/world-play/review/' + engine.name();
mkdirSync(folder, { recursive: true });
const browser = await engine.launch();
try {
  const page = await browser.newPage({ offline: true });
  const problems = [];
  page.on('pageerror', (error) => problems.push(error.message));
  page.on('request', (request) => {
    if (!request.url().startsWith(root.href)) problems.push(request.url());
  });
  for (const [width, height] of [[1360, 768], [844, 390], [568, 320], [320, 568]]) {
    const seen = new Set();
    await page.setViewportSize({ width, height });
    await page.goto(gallery('index'));
    for (const [name, count, other] of [['index', 18, 't01'], ['t01', 11, 'index']]) {
      const tabs = page.locator('nav button');
      assert.equal(await tabs.count(), count);
      await tabs.first().focus();
      for (let i = 0; i < count; i++) {
        const label = String(i + 1).padStart(2, '0') + ' / ' + count;
        assert.equal(await page.locator('#count').textContent(), label);
        assert.equal(await tabs.nth(i).getAttribute('aria-pressed'), 'true');
        assert.equal(await page.locator('nav button[aria-pressed=true]').count(), 1);
        const pair = await page.locator('figure img').evaluateAll(async (images) => {
          await Promise.all(images.map((image) => image.decode()));
          return images.map((image) => ({
            src: image.src, alt: image.alt, width: image.clientWidth, height: image.clientHeight,
          }));
        });
        assert.equal(pair.length, 2);
        for (const image of pair) {
          assert(image.alt && image.width > 0 && image.height > 0);
          assert(image.src.startsWith(photos.href));
          seen.add(decodeURIComponent(image.src.slice(photos.href.length)));
        }
        assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), name + ' ' + label);
        if (i === 0) {
          await page.screenshot({ path: folder + '/' + name + '-' + width + '.jpg', fullPage: true });
          for (const j of [0, 1]) {
            await page.locator('figure button').nth(j).click();
            const zoom = page.locator('dialog[open] img');
            await zoom.evaluate((image) => image.decode());
            assert.equal(await zoom.getAttribute('src'), pair[j].src);
            await page.keyboard.press('ArrowRight');
            assert.equal(await page.locator('#count').textContent(), label);
            if (j === 0) await page.keyboard.press('Escape');
            else await page.locator('dialog button').click();
            await zoom.waitFor({ state: 'hidden' });
          }
        }
        await page.keyboard.press('ArrowRight');
      }
      assert.equal(await tabs.first().getAttribute('aria-pressed'), 'true');
      await page.keyboard.press('ArrowLeft');
      assert.equal(await tabs.last().getAttribute('aria-pressed'), 'true');
      await page.locator('header a').click();
      await page.waitForURL(gallery(other));
    }
    assert.deepEqual(seen, expected);
    assert.deepEqual(problems, []);
    console.log(engine.name(), width, 'px · 29 pairs ·', seen.size, 'local images');
  }
} finally {
  await browser.close();
}
