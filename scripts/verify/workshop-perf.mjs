/** Local measurements only. Run once with the original build, then repeat with the workshops. */
import { mkdirSync, writeFileSync } from 'node:fs';
import { preview } from 'vite';
import { chromium } from 'playwright';
const [mode = 'workshop', seconds = '300', dir = 'dist'] = process.argv.slice(2);
const folder = 'artifacts/tu-nghe';
mkdirSync(folder, { recursive: true });
process.env.BOARD_FILE = ':memory:';
const server = await preview({ logLevel: 'error', build: { outDir: dir }, preview: { host: '127.0.0.1', port: 4412 } });
let browser;
try {
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM, args: ['--enable-unsafe-swiftshader', '--disable-dev-shm-usage'] });
  const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
  page.on('pageerror', (e) => console.error(e.message));
  page.setDefaultTimeout(100000);
  await page.goto(server.resolvedUrls.local[0] + '?automation');
  await page.waitForFunction(() => window.__HON_KIEM__?.app.complete);
  const rows = [];
  for (const quality of ['low', 'medium']) {
    await page.evaluate(
      ({ mode, quality }) => {
        const { app, sim } = window.__HON_KIEM__;
        app.set({ quality, looks: false });
        window.runScene = (i) => {
          if (mode === 'base') app.practice({ seed: 321, wave: (i % 5) + 1, biome: 'summer', safe: true, blade: 'standard' });
          else
            app.startWorkshop({
              seed: 321,
              step: (i % 5) + 1,
              site: ['paper', 'kiln', 'puppet', 'drum'][i % 4],
              biome: 'summer',
              calling: 'sword',
            });
          sim.debug.setInvulnerable(true);
        };
        window.runScene(0);
      },
      { mode, quality },
    );
    await page.waitForFunction(() => window.__HON_KIEM__.sim.state.tick > 30);
    const result = await page.evaluate(async (seconds) => {
      const { app, sim, hud } = window.__HON_KIEM__;
      const memory = () => ({ ...app.renderer.info.memory, heap: performance.memory?.usedJSHeapSize });
      const gl = app.renderer.getContext(),
        ext = gl.getExtension('WEBGL_debug_renderer_info');
      const renderer = ext && gl.getParameter(ext.UNMASKED_RENDERER_WEBGL);
      const before = memory(),
        intervals = [];
      let prev = performance.now(),
        i = 0;
      const start = prev;
      do {
        const now = await new Promise(requestAnimationFrame);
        if (now > prev) intervals.push(now - prev);
        prev = now;
        if (now - start > 15000 * (i + 1)) window.runScene(++i);
      } while (prev - start < seconds * 1000);
      intervals.sort((a, b) => a - b);
      return {
        renderer,
        quality: hud.get().settings.quality,
        seconds: (prev - start) / 1000,
        frames: intervals.length,
        p95: intervals[Math.floor(0.95 * intervals.length)],
        before,
        after: memory(),
        lastWave: sim.state.wave.number,
        restarts: i,
      };
    }, Number(seconds));
    console.log(mode, quality, result);
    rows.push(result);
    writeFileSync(folder + '/' + mode + '-perf.json', JSON.stringify(rows, null, 2));
  }
} finally {
  await browser?.close();
  server.httpServer.close();
}
