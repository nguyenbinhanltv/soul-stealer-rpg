// UI reference from the production browser, with no writes to player data or servers.
import { strict as assert } from 'node:assert';
import { promisify } from 'node:util';
import { execFile, execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from 'playwright';
import { preview } from 'vite';

const ref = JSON.parse(readFileSync('docs/ue5/ordinary-12345.json'));
execFileSync('git', ['diff', '--exit-code', '--quiet', ref.revision, '--', 'src', 'public', 'index.html']);
assert.equal(createHash('sha256').update(readFileSync('dist/rules.js')).digest('hex'), ref.rulesSha256);
const root = 'artifacts/ue5/u06';
mkdirSync(root, { recursive: true });
const mac = process.argv.includes('--webkit');
if (mac && process.platform !== 'darwin') throw Error('System WebKit requires macOS');
const out = mkdtempSync(join(root, mac ? 'ui-webkit-' : 'ui-web-'));
console.log('Output', out);
process.env.BOARD_FILE = ':memory:';
const server = await preview({
  logLevel: 'error', preview: { host: '127.0.0.1', port: 0 },
  ...(mac && {
    configFile: false,
    plugins: [{ name: 'offline-reference', configurePreviewServer(host) {
      host.middlewares.use('/api', (_req, res) => {
        res.writeHead(503, { 'Content-Type': 'application/json' });
        res.end('{"error":"down"}');
      });
    } }],
  }),
});
let browser;
try {
  if (mac) await systemReference();
  else await chromiumReference();
} finally {
  await browser?.close();
  await server.close();
}

async function systemReference() {
  const url = server.resolvedUrls.local[0].replace('localhost', '127.0.0.1');
  const { stdout } = await promisify(execFile)('xcrun', ['swift', 'scripts/ue5/InterfaceWeb.swift', url + '?automation'],
    { timeout: 300000, maxBuffer: 2 ** 20 });
  const { agent, screens } = JSON.parse(stdout);
  for (const key of ['title', 'settings', 'sandbox', 'playing', 'paused']) {
    const shot = screens[key];
    assert.equal(shot.screen, ['playing', 'paused'].includes(key) ? key : 'title');
    assert.deepEqual(shot.size, [1280, 720]);
    assert.ok(shot.buttons.length);
    console.log(key, shot.screen, shot.buttons.length);
  }
  writeFileSync(join(out, 'layout.json'), JSON.stringify({ ref: ref.revision, renderer: 'WKWebView', agent, screens }, null, 2));
}

async function chromiumReference() {
  const args = process.platform === 'darwin' ? ['--use-angle=metal', '--enable-gpu'] : [];
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM, args });
  const url = server.resolvedUrls.local[0];
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.route('**/*', route => {
    const req = route.request();
    if (req.url().startsWith(url + 'api/')) return route.fulfill({ status: 503, json: { error: 'down' } });
    return req.url().startsWith(url) && req.method() === 'GET' ? route.continue() : route.abort();
  });
  await page.goto(url + '?automation');
  await page.waitForFunction(() => window.__HON_KIEM__?.app.complete || window.__HON_KIEM__?.hud.get().error,
    null, { timeout: 250000 });
  await page.evaluate(async () => {
    const { app, hud } = window.__HON_KIEM__;
    if (hud.get().error) throw Error(hud.get().error);
    app.adaptive = false;
    await document.fonts.ready;
  });
  const screens = {};
  async function shoot(name, delay = 950) {
    await page.waitForTimeout(delay);
    const data = await page.evaluate(() => {
      const hud = window.__HON_KIEM__.hud.get();
      const elements = [...document.querySelectorAll('.ui h1,.ui h2,.ui button,.ui .controls,.ui .title__sub,.ui [role=group],.picture__bar .picture__said,.picture__bar .picture__hints')];
      return { screen: hud.screen, size: [innerWidth, innerHeight], buttons: elements.filter(e => e.offsetWidth).map(e => {
        const r = e.getBoundingClientRect();
        const s = getComputedStyle(e);
        return { name: e.getAttribute('aria-label') || e.innerText, tag: e.tagName, classes: e.className,
          rect: [r.x, r.y, r.width, r.height], font: s.fontFamily, size: s.fontSize, color: s.color };
      }) };
    });
    if (name.startsWith('title')) {
      assert.equal(data.screen, 'title');
      const labels = data.buttons.filter(b => b.tag === 'BUTTON').map(b => b.name.replace(/\s+/g, ' '));
      assert.deepEqual(labels, ['Infinite Tower Enter', 'Leaderboard', 'Book of souls', 'Trial of the day',
        'Xuân, Spring', 'Hạ, Summer', 'Thu, Autumn', 'Đông, Winter', 'Sandbox', 'Sound', 'Settings']);
    }
    screens[name] = data;
    await page.screenshot({ path: join(out, name + '.png') });
    console.log(name, data.screen, data.buttons.length);
    writeFileSync(join(out, 'layout.json'), JSON.stringify({ ref: ref.revision, screens }, null, 2));
  }
  await shoot('title', 1800);
  const sound = page.getByRole('button', { name: 'Sound', exact: true });
  const active = await sound.getAttribute('aria-pressed');
  await page.keyboard.press('KeyM');
  await page.waitForFunction(prev => document.querySelector('[aria-label="Sound"]')?.getAttribute('aria-pressed') !== prev, active);
  await page.keyboard.press('KeyM');
  await page.waitForFunction(prev => document.querySelector('[aria-label="Sound"]')?.getAttribute('aria-pressed') === prev, active);
  await page.getByRole('button', { name: 'Settings', exact: true }).click();
  await shoot('settings');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(750);
  await page.getByRole('button', { name: 'Sandbox', exact: true }).click();
  await shoot('sandbox');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(750);
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => window.__HON_KIEM__.hud.get().screen === 'playing');
  await shoot('playing', 2500);
  await page.keyboard.press('Escape');
  await shoot('paused');
  await page.keyboard.press('KeyV');
  await page.waitForFunction(() => window.__HON_KIEM__.hud.get().screen === 'picture');
  await shoot('picture');
  const bar = page.locator('.picture__bar');
  await bar.getByLabel('Woodblock print', { exact: true }).click();
  await shoot('print');
  const [png] = await Promise.all([page.waitForEvent('download'),
    bar.getByRole('button', { name: 'Save picture', exact: true }).click()]);
  assert.equal(await png.failure(), null);
  await bar.getByText('Saved', { exact: true }).waitFor();
  await shoot('picture-saved');
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => window.__HON_KIEM__.hud.get().screen === 'paused');
  await page.getByRole('button', { name: 'Back to title' }).click();
  await page.waitForFunction(() => window.__HON_KIEM__.hud.get().screen === 'title');
  for (const [width, height] of [[960,720],[1680,720],[1920,1080]]) {
    await page.setViewportSize({ width, height });
    await shoot('title-' + width);
  }
  assert.deepEqual(errors, []);
}
