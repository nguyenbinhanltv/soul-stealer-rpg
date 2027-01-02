/** The stage for pictures of the Tower's foes: a build of the page whose frames pass only when somebody asks for one, so two builds show the very same moments.
 * For tower-foes.mjs and tower-votes.mjs. */
import { chromium } from 'playwright';
import { preview } from 'vite';

/** Lives in the page. Everything is drawn by hand: no frame passes that nobody asked for. */
function tools() {
  const { app, sim, hud } = window.__HON_KIEM__;
  cancelAnimationFrame(app.raf);
  app.framesEnabled = false;
  app.adaptive = false;
  const canvas = app.renderer.domElement;
  const foot = app.rig.update.bind(app.rig);
  const t = {
    idle: { moveX: 0, moveZ: 0, slash: false, dash: false, dashHeld: false, volley: false, volleyHeld: false, myriad: false, wheel: false, formation: false, cycleTarget: false, toggleAuto: false },
    seed(n) {
      let seed = n;
      Math.random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
    },
    /** One tick of the rules, and whatever is drawn with it. */
    async step(drawn = false) {
      for (let i = 0; hud.get().awaits; i++) {
        if (i > 600) throw Error('Still waiting for a model');
        await new Promise((done) => setTimeout(done, 50));
        app.frame(1 / 60, false);
      }
      sim.state.player.autoSlash = false;
      app.frame(1 / 60, drawn);
    },
    /** The season comes over the pond in a few seconds, and here it has come already. */
    async turn(season) {
      const { env } = app;
      if (sim.state.biome !== season) sim.setBiome(season);
      env.setBiome(season);
      for (let i = 0; i < 200 && (env.blend < 1 || env.biome !== season); i++) {
        env.update(0.1);
        if (i % 20 === 19) await new Promise((done) => setTimeout(done));
      }
    },
    async begin({ kind, season, trait, phase, seed = 321 }) {
      t.seed(77);
      app.rig.update = foot;
      app.start();
      // First the season: to change it afterwards draws numbers, and the second pass would not be like the first.
      await t.turn(season);
      sim.startDuel(kind, seed);
      sim.debug.setInvulnerable(true);
      // One of them is enough, and the sword stays out of it.
      const foes = sim.state.enemies.filter((e) => e.kind === kind);
      for (const foe of foes.slice(1)) sim.state.enemies.splice(sim.state.enemies.indexOf(foe), 1);
      if (trait) {
        const { x, z } = foes[0];
        sim.state.enemies.length = 0;
        sim.debug.spawn(kind, x, z, trait);
      }
      sim.state.blades.length = 0;
      sim.state.player.autoSlash = false;
      if (+phase === 2) sim.debug.hurtBoss(0.55);
      app.rig.looks = false;
      app.rig.snap();
    },
    foe: (kind) => sim.state.enemies.find((e) => e.kind === kind && !e.bornOf),
    /** The moment as the game shows it, or from `far` metres away at these angles, without a tick going by. */
    look(view) {
      const { camera, rig } = app;
      if (view) {
        rig.update = () => {
          const { at, yaw, pitch, far, fov = 30 } = view;
          const flat = Math.cos(pitch) * far;
          camera.position.set(at[0] + Math.sin(yaw) * flat, at[1] + Math.sin(pitch) * far, at[2] + Math.cos(yaw) * flat);
          camera.fov = fov;
          camera.clearViewOffset();
          camera.updateProjectionMatrix();
          camera.lookAt(...at);
          camera.updateMatrixWorld();
        };
      }
      const { frozen } = app;
      app.frozen = true;
      app.frame(0, true);
      app.frozen = frozen;
      const picture = document.createElement('canvas');
      picture.width = canvas.width;
      picture.height = canvas.height;
      picture.getContext('2d').drawImage(canvas, 0, 0);
      if (view) {
        rig.update = foot;
        camera.fov = 0;
      }
      return picture;
    },
    /** Tiles of one size in rows, each with its words. */
    sheet(rows, tile, title) {
      const sheet = document.createElement('canvas'), many = Math.max(...rows.map(({ tiles }) => tiles.length));
      sheet.width = tile[0] * many;
      sheet.height = rows.length * tile[1] + 22;
      const ctx = sheet.getContext('2d');
      ctx.fillStyle = '#111';
      ctx.fillRect(0, 0, sheet.width, sheet.height);
      ctx.font = '14px sans-serif';
      ctx.fillStyle = '#fff';
      ctx.fillText(title, 6, 16);
      rows.forEach(({ tiles }, y) =>
        tiles.forEach(({ picture, crop, words }, x) => {
          const [cx, cy, cw, ch] = crop ?? [0, 0, picture.width, picture.height];
          const top = 22 + y * tile[1];
          ctx.drawImage(picture, cx, cy, cw, ch, x * tile[0], top, tile[0] - 2, tile[1] - 2);
          ctx.fillStyle = 'rgba(0,0,0,.6)';
          ctx.fillRect(x * tile[0], top, ctx.measureText(words).width + 10, 18);
          ctx.fillStyle = '#ffe9a8';
          ctx.fillText(words, x * tile[0] + 5, top + 14);
        }),
      );
      return sheet.toDataURL('image/jpeg', 0.9);
    },
  };
  window.tools = t;
}

/** Serves the build in `web`. `open` gives a page with `window.tools`, `broken` holds what went wrong in any of them. */
export async function stageOf({ web, width, height, quality, tries = '' }) {
  process.env.BOARD_FILE = ':memory:';
  const server = await preview({ configFile: false, logLevel: 'error', build: { outDir: web }, preview: { host: '127.0.0.1', port: 0 } });
  const browser = await chromium.launch({ channel: 'chromium', args: ['--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio'] });
  const broken = [];
  return {
    broken,
    async open() {
      const from = Date.now();
      const page = await (await browser.newContext({ viewport: { width, height }, locale: 'en-GB' })).newPage();
      page.setDefaultTimeout(120000);
      page.on('pageerror', (e) => broken.push(e.message));
      page.on('console', (m) => m.type() === 'error' && !/Failed to load resource|ERR_FAILED/.test(m.text()) && broken.push(m.text()));
      await page.addInitScript((quality) => localStorage.setItem('hon-kiem.settings', JSON.stringify({ version: 1, chosen: { quality, sound: 'off', looks: false } })), quality);
      await page.route('**/api/**', (route) => route.abort());
      await page.goto(server.resolvedUrls.local[0] + '?automation&try=' + ['languages', tries].filter(Boolean));
      await page.waitForFunction(() => window.__HON_KIEM__?.app.complete || window.__HON_KIEM__?.hud.get().error);
      const error = await page.evaluate(() => window.__HON_KIEM__.hud.get().error);
      if (error) throw new Error(`The page says: ${JSON.stringify(error)}`);
      await page.evaluate(tools);
      console.log(`open in ${((Date.now() - from) / 1000).toFixed(0)} s`);
      return page;
    },
    async close() {
      await browser.close();
      await new Promise((done) => server.httpServer.close(done));
    },
  };
}
