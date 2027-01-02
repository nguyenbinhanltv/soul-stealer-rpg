// Headless browser check. Loads the production build in Chromium with real
// WebGL, plays it through the keyboard, takes screenshots, and fails on any
// console error or warning, page error, failed request or leaked GPU resource.
// Parts play side by side, a few at a time, each on a page of its own; the
// frame rate is measured afterwards, when nothing else is running. The part `sharp`
// draws four of the same scenes at twice the pixel density. It has to be asked for, and
// it judges only next to another build, because what else runs on a machine changes daily.
//
//   pnpm verify:web                      checks dist/ (run pnpm build first)
//   pnpm verify:web --url http://host    checks a running deployment
//   pnpm verify:web --part speed --quality medium   fixes the graphics preset at startup and records title loads
//   pnpm verify:web --part speed         plays only this part, or several with commas between them: fight, powers, formations, counters, relics, toads, spiders, ghosts, issen, iaido, forms, hurl, turning, parry, halves, bonds, oath, scars, gamepad, point, picture, toll, last, guard, myriad, gate, grove, ferry, ordeal, music, kills, ride, record, duel, crane, entrance, summer, beyond, siege, arms, daily, settings, language, keys, hub, places, late, boss, rival, dragon, giant, fox, omens, screens, ladder, speed or sharp
//   pnpm verify:web --against <build>    adds `sharp`, which fails if a scene takes 10 % longer than in the other build: a dist folder or an address
//   pnpm verify:web --software           for machines without a graphics card: a small window, low quality, more patience, no verdict on speed
//   pnpm verify:web --jobs 2             limit concurrent pages while other checks use the machine
//   pnpm verify:web --patience 4         waits four times as long for everything, on a machine that is busy with something else
//   pnpm verify:web --out <dir>          where screenshots and report.json go
//   pnpm verify:web --try scenery        turns switches of src/flags.ts on for every page, with commas between several
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { chromium } from 'playwright';
import { preview } from 'vite';
import { orphaned, pressed } from './finger.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const { values } = parseArgs({
  options: { url: { type: 'string' }, out: { type: 'string' }, part: { type: 'string' }, against: { type: 'string' }, software: { type: 'boolean' }, jobs: { type: 'string' }, patience: { type: 'string' }, width: { type: 'string' }, height: { type: 'string' }, dpr: { type: 'string' }, quality: { type: 'string' }, try: { type: 'string', default: '' } },
});
if (values.quality !== undefined && !['low', 'medium', 'high'].includes(values.quality)) throw Error('Expected --quality low, medium or high');
if (values.software && values.quality && values.quality !== 'low') throw Error('--software requires low quality');
const OUT = resolve(ROOT, values.out ?? 'artifacts/verify');
const MAX_DRAW_CALLS = 400;
/** Pages that play at the same time. With more of them each one crawls, and what depends on the right moment fails. */
const AT_ONCE = Number(values.jobs ?? (values.software ? 1 : 5));
if (!Number.isInteger(AT_ONCE) || AT_ONCE < 1 || AT_ONCE > 5) throw Error('Expected --jobs from 1 to 5');
/** Without a graphics card everything takes longer, and so it does on a machine that is busy with something else. */
const PATIENCE = Number(values.patience ?? (values.software ? 10 : 1));
const VIEWPORT = values.software ? [800, 450] : [1600, 900];
/** A scene may take so much longer to draw than in the build it is compared with. */
const SLOWER = 1.1;
mkdirSync(OUT, { recursive: true });

const servers = [];
/** The address of a build that lies in this folder. */
async function serve(folder, hint) {
  if (!existsSync(join(folder, 'index.html'))) {
    console.error(`${folder} is not a build. ${hint}`);
    process.exit(2);
  }
  // A leaderboard of its own, which is gone afterwards.
  process.env.BOARD_FILE = ':memory:';
  const server = await preview({ root: ROOT, logLevel: 'error', build: { outDir: folder }, preview: { port: 4390, strictPort: false, open: false } });
  servers.push(server);
  return server.resolvedUrls.local[0];
}
const base = values.url ?? (await serve(join(ROOT, 'dist'), 'Run pnpm build first, or pass --url.'));
const rival = values.against && (/^https?:/.test(values.against) ? values.against : await serve(resolve(values.against), 'Pass a dist folder or an address to --against.'));

const checks = [];
const check = (name, ok, detail = '') => {
  checks.push({ name, ok: Boolean(ok), detail });
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? `: ${detail}` : ''}`);
};

const problems = [];
const report = { url: base, startedAt: new Date().toISOString(), screenshots: [], perf: {}, seconds: {} };
const isSoftware = () => /swiftshader|llvmpipe|software/i.test(report.gpu);
const launch = (...args) => chromium.launch({ channel: 'chromium', args: [...(values.software ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] : ['--enable-gpu', '--ignore-gpu-blocklist']), ...args] });
const browser = await launch();

/** A place on the page, told as if the window were 1600 by 900. */
const spot = (page, x, y) => {
  const { width, height } = page.viewportSize();
  return [(x / 1600) * width, (y / 900) * height];
};

/** The address of the game with switches of `src/flags.ts` turned on: those of `--try`, and more that a part needs. */
const address = (url, more = '') => {
  const tried = [values.try, more].filter(Boolean).join();
  return new URL(tried ? `?automation&try=${tried}` : '?automation', url).href;
};

let visitors = 0;
/** Opens the game on a page of its own, up to the title screen, with helpers to wait for, stop and photograph what happens. */
/** `phone`: width and height of one that is touched, instead of a window. `tried`: switches to turn on besides those of `--try`.
 * `name`: the part that is played, which every complaint of its page bears. */
async function open({ from = browser, url = base, dpr = Number(values.dpr ?? 1), phone = null, tried = '', name = 'a second page' } = {}) {
  const complain = (what) => problems.push(`${name}: ${what}`);
  visitors++;
  const page = await from.newPage({
    // Every page is somebody else to the board, which turns a single address away after two hundred runs in a quarter of an hour.
    ...(!values.url && { extraHTTPHeaders: { 'x-real-ip': `10.0.${visitors >> 8}.${visitors & 255}` } }),
    viewport: { width: phone?.[0] ?? Number(values.width ?? VIEWPORT[0]), height: phone?.[1] ?? Number(values.height ?? VIEWPORT[1]) },
    deviceScaleFactor: dpr,
    ...(phone && { hasTouch: true, isMobile: true }),
  });
  page.setDefaultTimeout(30_000 * PATIENCE);
  page.on('console', (message) => {
    if (!['error', 'warning'].includes(message.type())) return;
    const text = message.text();
    // Chromium reports the readback of the screenshot itself. The game reads a pixel only while the inspector is open.
    if (/GPU stall due to ReadPixels/.test(text)) return;
    // Nor can software compile several shaders at once. three makes do without.
    if (values.software && /KHR_parallel_shader_compile/.test(text)) return;
    complain(`console ${message.type()}: ${text.slice(0, 600)}`);
  });
  page.on('pageerror', (error) => complain(`page error: ${error.stack ?? error.message}`));
  page.on('requestfailed', (request) => complain(`request failed: ${request.url()} (${request.failure()?.errorText})`));
  page.on('response', (response) => response.status() >= 400 && complain(`HTTP ${response.status()}: ${response.url()}`));

  /** Waits, inside the page and between frames, until `test(sim.state, api)` holds. */
  const until = (test, arg, timeout = 30_000) =>
    page.waitForFunction(
      ([source, value]) => {
        // The page's policy forbids eval. Only the first call, which the debugger makes, may compile the test.
        const compiled = (window.__CHECKS__ ??= {});
        compiled[source] ??= new Function('state', 'api', 'arg', `return (${source})(state, api, arg)`);
        const api = window.__HON_KIEM__;
        return api && compiled[source](api.sim.state, api, value);
      },
      [test.toString(), arg],
      { polling: 'raf', timeout: timeout * PATIENCE },
    );
  /** Same, but stops the simulation on that very frame. */
  const freezeWhen = async (test, arg, timeout) => {
    await page.evaluate(
      ([source, value]) => {
        const api = window.__HON_KIEM__;
        const holds = new Function('state', 'api', 'arg', `return (${source})(state, api, arg)`);
        const watch = () => {
          if (holds(api.sim.state, api, value)) api.app.frozen = true;
          else requestAnimationFrame(watch);
        };
        watch();
      },
      [test.toString(), arg],
    );
    await until((_, api) => api.app.frozen, undefined, timeout);
    await page.waitForTimeout(120);
  };
  const thaw = () => page.evaluate(() => void (window.__HON_KIEM__.app.frozen = false));
  const shoot = async (name) => {
    const file = join(OUT, `${name}.png`);
    await page.screenshot({ path: file });
    report.screenshots.push(file);
    console.log(`     screenshot ${name}.png`);
  };
  const measure = async (seconds) => {
    const start = await page.evaluate(() => performance.now());
    const frames = await page.evaluate(
      (ms) =>
        new Promise((done) => {
          let count = 0;
          const from = performance.now();
          const tick = () => (performance.now() - from < ms ? (count++, requestAnimationFrame(tick)) : done(count));
          requestAnimationFrame(tick);
        }),
      seconds * 1000,
    );
    const elapsed = (await page.evaluate(() => performance.now())) - start;
    const perf = await page.evaluate(() => window.__HON_KIEM__.hud.get().perf);
    return { ...perf, fps: Math.round((frames / elapsed) * 1000) };
  };

  /** Share of frames, over `seconds`, in which the ronin and the boss are both on screen. */
  /** Share of the frames in which both the ronin and the boss are in the picture. `head`: the place that is to be seen of one who stands still. */
  const framing = (seconds, head = null) =>
    page.evaluate(
      ([ms, head]) =>
        new Promise((done) => {
          const { app, sim } = window.__HON_KIEM__;
          const visible = ({ x, z }, y) => {
            const v = app.camera.matrixWorldInverse.elements;
            const p = app.camera.projectionMatrix.elements;
            const [cx, cy, cz] = [0, 1, 2].map((i) => v[i] * x + v[i + 4] * y + v[i + 8] * z + v[i + 12]);
            const w = -cz;
            return w > 0 && Math.abs(p[0] * cx + p[8] * cz) < w && Math.abs(p[5] * cy + p[9] * cz) < w;
          };
          const from = performance.now();
          let frames = 0;
          let both = 0;
          const tick = () => {
            const { boss, enemies, player } = sim.state;
            const body = boss && enemies.find((e) => e.id === boss.enemyId);
            if (body) {
              frames++;
              if (visible(player, 1) && visible(head ?? body, head?.y ?? 1.5)) both++;
            }
            if (performance.now() - from < ms) requestAnimationFrame(tick);
            else done(frames ? both / frames : 0);
          };
          tick();
        }),
      [seconds * 1000, head],
    );

  // Counts the shaders the game stops to wait for. Safari gives the graphics context up if a single one takes it more than 15 seconds.
  await page.addInitScript(() => {
    const { prototype } = WebGL2RenderingContext;
    const { getProgramInfoLog } = prototype;
    window.__AWAITED__ = 0;
    prototype.getProgramInfoLog = function (program) {
      const side = this.getExtension('KHR_parallel_shader_compile');
      if (side && !this.getProgramParameter(program, side.COMPLETION_STATUS_KHR)) window.__AWAITED__++;
      return getProgramInfoLog.call(this, program);
    };
  });
  if (values.quality) await page.addInitScript((quality) => {
    localStorage.setItem('hon-kiem.settings', JSON.stringify({ version: 1, chosen: { quality, adaptive: false } }));
  }, values.quality);
  const loadStart = Date.now();
  await page.goto(address(url, tried), { waitUntil: 'load' });
  if (values.software) {
    // Before the first picture is drawn: the high quality would take minutes.
    await page.waitForFunction(() => window.__HON_KIEM__);
    await page.evaluate(() => window.__HON_KIEM__.app.set({ quality: 'low' }));
  }
  await until((_, api) => ['title', 'error'].includes(api.hud.get().screen), undefined, 60_000);
  const failure = await page.evaluate(() => window.__HON_KIEM__.hud.get().error);
  if (failure) throw new Error(`the game reported: ${failure}`);
  const loadMs = Date.now() - loadStart;
  if (values.quality) {
    const start = await page.evaluate(() => {
      const resources = performance.getEntriesByType('resource');
      const models = resources.filter((e) => e.name.includes('.glb?'));
      return { quality: window.__HON_KIEM__.hud.get().settings.quality, models: models.length, bytes: resources.reduce((sum, e) => sum + e.transferSize, 0) };
    });
    if (start.quality !== values.quality) throw Error(`Expected ${values.quality} but loaded ${start.quality}`);
    (report.loads ??= []).push({ build: url === base ? 'current' : 'reference', dpr, loadMs, ...start });
  }
  // The rest of the models follow behind the title. A build from before that has them all by now.
  await until((_, api) => api.app.complete !== false, undefined, 60_000);
  report.gpu ??= await page.evaluate(() => {
    const gl = window.__HON_KIEM__.app.renderer.getContext();
    const info = gl.getExtension('WEBGL_debug_renderer_info');
    return gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER);
  });
  await page.evaluate(() => void (window.__HON_KIEM__.app.adaptive = false));

  /** A full fan, and nothing can go wrong. With a `seed` the run starts anew, and it is the same one every time. */
  const prepare = (seed) =>
    page.evaluate((seed) => {
      const { sim } = window.__HON_KIEM__;
      if (seed) sim.startRun({ seed, biome: 'spring' });
      sim.debug.setInvulnerable(true);
      for (const [archetype, tier] of [['crush', 3], ['slash', 4], ['pierce', 2], ['crush', 1]]) sim.debug.grantBlade(archetype, tier);
    }, seed);
  /** Straight into a run like that. */
  const begin = async () => {
    // A button that has the focus answers to Enter itself, and he may come from any of them.
    await page.evaluate(() => document.querySelector('.lobby, .title')?.focus());
    await page.keyboard.press('Enter');
    await until((state) => state.phase === 'playing');
    await prepare();
  };
  return { page, loadMs, begin, prepare, until, freezeWhen, thaw, shoot, measure, framing };
}

/** Thrust can stand between dash and volley. The two blade skills stay at the right end. */
const keyOf = (page, command) => page.locator('.hub-keys button').nth({ slash: 0, dash: 1, volley: -2, wheel: -1 }[command]);
const saysOf = (page, command) => keyOf(page, command).getAttribute('aria-label');

/** Tells him nothing but these hints. One piece of news stands there at a time, and in a scene set as thickly as these the one that is asked for would wait too long behind the others and come another day. */
const tellOnly = (page, ...hints) =>
  page.evaluate((ids) => {
    const { hints } = window.__HON_KIEM__.app;
    const { give } = hints;
    hints.give = (id) => (ids.includes(id) ? give.call(hints, id) : null);
  }, hints);

/** What stands on the page of a group during the run, which waits meanwhile. */
async function readPage({ page, until }, group, selector) {
  await page.evaluate((name) => window.__HON_KIEM__.app.enterGroup(name), group);
  await page.locator('.hub-page:not([inert]) .settings__list').waitFor();
  const lines = await page.locator(`.hub-page:not([inert]) ${selector}`).allInnerTexts();
  await page.keyboard.press('Escape');
  await until((_, api) => api.hud.get().screen === 'playing');
  return lines.map((line) => line.replace(/\s+/g, ' '));
}

/** Takes the game down and looks for anything it forgot to give back. */
async function dispose({ page }, what) {
  const leaks = await page.evaluate(async () => {
    const { app } = window.__HON_KIEM__;
    const { context } = app.sound.mixer;
    app.dispose();
    await new Promise((done) => setTimeout(done, 300));
    const { memory } = app.renderer.info;
    return { geometries: memory.geometries, textures: memory.textures, canvases: document.querySelectorAll('canvas').length, audio: context.state };
  });
  // three itself keeps two shared textures (its BRDF table and an empty shadow map) until the context goes.
  check(`dispose releases every GPU resource and the sound after ${what}`, leaks.geometries === 0 && leaks.textures <= 2 && leaks.canvases === 0 && leaks.audio === 'closed', JSON.stringify(leaks));
}

/** The way into the open world is on the title only in a build that holds it, and an old address opens the title. */
async function lookForWorld() {
  if (values.url) return;
  const built = readdirSync(join(ROOT, 'dist/static')).some((name) => name.startsWith('WorldEntry'));
  const page = await browser.newPage({ viewport: { width: 800, height: 450 } });
  page.setDefaultTimeout(30_000 * PATIENCE);
  // Only the buttons matter here, and software would draw the high quality for minutes.
  await page.addInitScript(() => localStorage.setItem('hon-kiem.settings', '{"version":1,"chosen":{"quality":"low"}}'));
  for (const address of ['', '?world']) {
    await page.goto(new URL(address, base).href);
    const [title, entry] = [page.getByRole('button', { name: /^Infinite Tower/ }), page.locator('.world-entry')];
    await title.or(entry).first().waitFor();
    const doors = await page.getByRole('button', { name: /^(Open World|Thế Giới Mở)$/ }).count();
    const seen = { title: await title.isVisible(), doors, entry: await entry.count() };
    const right = built ? { title: !address, doors: +!address, entry: +!!address } : { title: true, doors: 0, entry: 0 };
    check(`a build ${built ? 'with' : 'without'} the open world opens ${address || 'the title'} as it should`, JSON.stringify(seen) === JSON.stringify(right), JSON.stringify(seen));
  }
  await page.close();
}

/** Title, first wave, merging, movement, volley and recall. */
async function playFight(game) {
  const { page, until, freezeWhen, thaw, shoot } = game;
  check('loads to the title screen', true, `${game.loadMs} ms on ${report.gpu}`);
  await lookForWorld();
  await page.waitForTimeout(1500);
  await shoot('title');

  // --- Start through the real button and play the first wave without any help ----
  const untouched = await page.evaluate(() => window.__HON_KIEM__.app.sound.mixer);
  await page.getByRole('button', { name: /^Enter the Tower/ }).click();
  await until((state) => state.phase === 'playing');
  check('Enter the Tower starts a run', true);
  await page.evaluate(() => {
    const { mixer } = window.__HON_KIEM__.app.sound;
    const ear = (window.__EAR__ = mixer.context.createAnalyser());
    ear.fftSize = 32768;
    mixer.output.connect(ear);
  });
  await until((state) => state.lockId !== 0);
  await page.keyboard.press('KeyE');
  await until((state) => state.stats.kills >= 4 && state.soul.devoured >= 3, undefined, 45_000);
  const early = await page.evaluate(() => {
    const { stats, soul, player, rank } = window.__HON_KIEM__.sim.state;
    return { seconds: Math.round(stats.time), kills: stats.kills, souls: soul.devoured, fervor: soul.fervor, speed: player.attackSpeed, points: rank.points };
  });
  check('auto-slash and one volley win souls unaided', early.kills >= 4, `${early.kills} kills in ${early.seconds} s`);
  const loudness = await page.evaluate(() => {
    const wave = new Float32Array(window.__EAR__.fftSize);
    window.__EAR__.getFloatTimeDomainData(wave);
    return 10 * Math.log10(wave.reduce((sum, value) => sum + value * value, 0) / wave.length);
  });
  check('sound waits for a touch, then plays', untouched === null && loudness > -45, `${loudness.toFixed(0)} dB in the first fight`);
  check('devoured souls raise attack speed and rank', early.fervor > 0 && early.speed > 1 && early.points > 0, `fervor ${early.fervor.toFixed(2)}, attack speed x${early.speed.toFixed(2)}, ${early.points} rank points`);

  // --- Merging, then a full fan at rest ----------------------------------------------
  const merges = await page.evaluate(() => {
    const { sim } = window.__HON_KIEM__;
    sim.debug.setInvulnerable(true);
    const single = sim.state.blades.find((blade) => blade.tier < 5);
    sim.debug.grantBlade(single.archetype, single.tier);
    return sim.state.stats.merges;
  });
  await until((state, _, before) => state.stats.merges > before, merges);
  check('two equal blades merge into a higher tier', true);
  await page.evaluate(() => {
    const { debug } = window.__HON_KIEM__.sim;
    debug.gotoWave(1);
    for (const [kind, tier] of [['crush', 3], ['slash', 4], ['pierce', 3], ['crush', 1]]) debug.grantBlade(kind, tier);
  });
  await page.waitForTimeout(1500);
  await shoot('idle');

  // --- Movement and dash through the keyboard ---------------------------------
  const from = await page.evaluate(() => ({ ...window.__HON_KIEM__.sim.state.player }));
  await page.keyboard.down('KeyD');
  await page.waitForTimeout(450);
  await page.keyboard.press('Space');
  await until((state) => state.player.action === 'dash');
  await page.waitForTimeout(80);
  await shoot('dash');
  await page.keyboard.up('KeyD');
  const to = await page.evaluate(() => ({ ...window.__HON_KIEM__.sim.state.player }));
  check('keyboard moves and dashes', to.x - from.x > 2, `moved ${(to.x - from.x).toFixed(1)} m`);

  // --- Flying blades: volley, then recall ----------------------------------------
  await page.evaluate(() => {
    const { sim } = window.__HON_KIEM__;
    const { x, z } = sim.state.player;
    for (const [kind, dx, dz] of [['brute', 0.5, -7], ['husk', -2.6, -6], ['husk', 2.8, -6.2], ['husk', -1.2, -8.6], ['wisp', 3.6, -8.4]]) sim.debug.spawn(kind, x + dx, z + dz);
  });
  await page.waitForTimeout(900);
  await until((state) => state.volley.phase === 'ready');
  await page.keyboard.press('KeyE');
  await freezeWhen((state) => {
    const flying = state.blades.filter((b) => b.phase === 'flight').length;
    return flying >= 3 && flying < state.blades.length + 1;
  });
  await shoot('orbit-volley');
  check('volley launches several blades', true);
  await thaw();
  await page.waitForTimeout(650);
  await page.keyboard.press('KeyE');
  await freezeWhen((state) => state.blades.filter((b) => b.phase === 'recall').length >= 3 && state.blades.some((b) => b.phase === 'recall' && b.phaseTime > 0.22));
  await shoot('recall-cleave');
  check('recall brings the blades back', true);
  await thaw();
  await dispose(game, 'a fight');
}

/** What a run teaches later: the blade wheel, still water, souls, the crescent and elites. */
async function playPowers(game) {
  const { page, begin, until, freezeWhen, thaw, shoot } = game;
  await begin();

  // --- Fervor turns the blades into a wheel, and the same key lets them go ---------------
  await until((state) => state.volley.phase === 'ready');
  const dealt = await page.evaluate(() => {
    const { sim } = window.__HON_KIEM__;
    const { x, z } = sim.state.player;
    for (const [kind, dx, dz] of [['brute', 3.4, -1.6], ['husk', -4.4, -2.6], ['husk', 4.6, 2.4], ['husk', -3, 3.6]]) sim.debug.spawn(kind, x + dx, z + dz);
    sim.state.soul.fervor = 1;
    return sim.state.stats.damageDealt;
  });
  await until((state) => state.wheel.ready);
  await page.keyboard.press('KeyR');
  await freezeWhen((state) => state.volley.phase === 'wheel' && state.blades[0].phaseTime > 0.8);
  await shoot('blade-wheel');
  await thaw();
  const cut = await page.evaluate((before) => window.__HON_KIEM__.sim.state.stats.damageDealt - before, dealt);
  await page.keyboard.press('KeyR');
  await until((state) => state.volley.phase === 'flying' && state.blades.some((b) => b.phase === 'flight'));
  check('fervor forms the blade wheel, and it breaks into a volley', cut > 0, `${cut} damage while it turned`);
  await until((state) => state.volley.phase === 'ready');

  // --- A dash at the last moment stills the pond -----------------------------------------
  // A brute, whom the katana does not interrupt, and who lives long enough to strike.
  const brute = await page.evaluate(() => {
    const { sim } = window.__HON_KIEM__;
    const id = sim.debug.spawn('brute', sim.state.player.x + 0.4, sim.state.player.z - 2);
    Object.assign(sim.state.enemies.find((e) => e.id === id), { hp: 1e5, maxHp: 1e5 });
    return id;
  });
  await freezeWhen(
    ({ player, telegraphs, still }, _, id) =>
      still.restLeft === 0 &&
      player.dashCooldownLeft === 0 &&
      telegraphs.some((t) => t.ownerId === id && t.duration - t.time < 0.045 && Math.hypot(t.x - player.x, t.z - player.z) < t.radius - 1),
    brute,
  );
  await page.keyboard.press('Space');
  await thaw();
  await until((state) => state.still.left > 0, undefined, 3_000);
  await freezeWhen((state) => state.still.left < 1.45);
  await shoot('still-water');
  const clocks = () => page.evaluate(() => [window.__HON_KIEM__.sim.state.still.clock, window.__HON_KIEM__.sim.state.time]);
  const [foes, all] = await clocks();
  await thaw();
  await until((state) => state.still.left < 0.4);
  const [foesLater, allLater] = await clocks();
  const pace = (foesLater - foes) / (allLater - all);
  await page.evaluate((id) => {
    const enemy = window.__HON_KIEM__.sim.state.enemies.find((e) => e.id === id);
    if (enemy) enemy.hp = 1;
  }, brute);
  check('a dodge at the last moment stills the pond', pace > 0.15 && pace < 0.35, `enemies at ${Math.round(pace * 100)}% of their pace`);

  // --- Souls -------------------------------------------------------------------------
  const devoured = await page.evaluate(() => window.__HON_KIEM__.sim.state.soul.devoured);
  await until((state, _, before) => state.soul.devoured > before + 2, devoured, 40_000);
  check('defeated enemies are devoured as souls', true);
  // One soul short of a full katana: the next one fills it, and the third cut lets them all go.
  // A crescent that is already on its way must not be taken for that one.
  await until((state) => state.crescents.length === 0);
  await page.evaluate(() => {
    const { soul } = window.__HON_KIEM__.sim.state;
    soul.edge = Math.max(soul.edge, 11);
  });
  await page.locator('.hub-keys [data-full="true"]').waitFor({ timeout: 40_000 * PATIENCE });
  // Whatever it cuts on its way gives new souls, so the edge is read as soon as it has flown.
  await until((state) => state.crescents.length > 0 && (window.__EDGE__ ??= state.soul.edge) >= 0, undefined, 40_000);
  await freezeWhen((state) => state.crescents.some((crescent) => crescent.flown > 3.5), undefined, 40_000);
  await shoot('crescent');
  const left = await page.evaluate(() => window.__EDGE__);
  await thaw();
  await until((state) => state.crescents.length === 0);
  check('a katana full of souls lets them fly as a crescent', left < 12, `${left} souls left in its edge`);

  // --- Elites, one of each trait -----------------------------------------------------------
  await page.evaluate(() => {
    const { sim } = window.__HON_KIEM__;
    const { x, z } = sim.state.player;
    for (const [kind, dx, dz, trait] of [['brute', -2.6, -3.2, 'aegis'], ['husk', -4.4, -1.6], ['husk', -1.2, -5], ['husk', 2.4, -2.6, 'volatile'], ['husk', 5, 2, 'shade']]) sim.debug.spawn(kind, x + dx, z + dz, trait);
  });
  await freezeWhen((state) => state.enemies.some((e) => e.wardedBy) && state.enemies.some((e) => e.slipTo && e.animTime > 0.35), undefined, 30_000);
  await shoot('elites');
  await thaw();
  await page.evaluate(() => {
    for (const enemy of window.__HON_KIEM__.sim.state.enemies) if (enemy.trait === 'volatile') enemy.hp = 1;
  });
  await freezeWhen((state) => state.cores.some((core) => core.time > 1), undefined, 30_000);
  await shoot('elite-core');
  await thaw();
  await until((state) => state.cores.length === 0);
  check('elites shield others, slip away and leave a core that bursts', true);

  // --- An umbrella takes aim, he steps behind a lantern, and it runs into the stone --------------
  await page.evaluate(() => {
    const { sim } = window.__HON_KIEM__;
    const { state, debug } = sim;
    debug.gotoWave(1);
    state.enemies.length = 0;
    Object.assign(state.player, { x: 0.8, z: -10.4, autoSlash: false });
    const id = debug.spawn('kasa', -1.4, -4.6);
    Object.assign(state.enemies.find((e) => e.id === id), { anim: 'idle', animDuration: 0, cooldown: 0, speed: 0 });
  });
  await freezeWhen((state) => state.enemies.some((e) => e.attack === 'rush' && e.anim === 'windup'), undefined, 5_000);
  await page.evaluate(() => Object.assign(window.__HON_KIEM__.sim.state.player, { x: -4.25, z: -9.45 }));
  await thaw();
  await freezeWhen((state) => state.enemies.some((e) => e.attack === 'rush' && e.anim === 'attack' && e.animTime > 0.1));
  await shoot('umbrella-rush');
  await thaw();
  await freezeWhen((state) => state.enemies.some((e) => e.kind === 'kasa' && e.anim === 'recover' && e.animTime > 0.1), undefined, 5_000);
  const reeling = await page.evaluate(() => window.__HON_KIEM__.sim.state.enemies.find((e) => e.kind === 'kasa').animDuration);
  await shoot('umbrella-crash');
  await thaw();
  check('an umbrella lured into a stone lantern is left reeling', reeling > 2, `for ${reeling.toFixed(1)} s`);
}

/** The three formations of the blades: the bell takes a blow, and the geese sweep a row of enemies. */
async function playFormations(game) {
  const { page, begin, until, freezeWhen, thaw, shoot } = game;
  await begin();
  await page.evaluate(() => {
    const { sim } = window.__HON_KIEM__;
    const drain = sim.drainEvents;
    window.__STRUCK__ = new Set();
    sim.drainEvents = () => {
      const events = drain();
      for (const event of events) if (event.type === 'hit') window.__STRUCK__.add(event.enemyId);
      return events;
    };
  });
  /** Nobody but these around him, all of whom can take a lot. */
  const face = (foes) =>
    page.evaluate((list) => {
      const { state, debug } = window.__HON_KIEM__.sim;
      state.enemies.length = 0;
      Object.assign(state.player, { x: 0, z: 5, facing: Math.PI, autoSlash: false });
      for (const [kind, x, z] of list) {
        const id = debug.spawn(kind, x, z);
        Object.assign(state.enemies.find((e) => e.id === id), { anim: 'idle', animDuration: 0, cooldown: 0, hp: 1e5, maxHp: 1e5 });
      }
      window.__STRUCK__.clear();
    }, foes);
  const caption = () => page.locator('.formation').innerText();
  const first = await caption();

  // --- The bell --------------------------------------------------------------------------
  await until((state) => state.volley.phase === 'ready' && state.blades.length > 3 && state.blades.every((b) => b.phase === 'orbit'));
  await page.keyboard.press('KeyC');
  await until((state) => state.formation.id === 'bell' && state.formation.restLeft === 0);
  await page.waitForTimeout(200);
  await shoot('formation-bell');
  const second = await caption();
  await face([['brute', 0.4, 2.8], ['husk', -1.9, 4.2], ['husk', 1.9, 4]]);
  await page.evaluate(() => window.__HON_KIEM__.sim.debug.setInvulnerable(false));
  await freezeWhen((state) => state.formation.spent && state.formation.restLeft < 11.9, undefined, 15_000);
  const { hp, maxHp, answered } = await page.evaluate(() => {
    const { sim } = window.__HON_KIEM__;
    sim.debug.setInvulnerable(true);
    return { hp: sim.state.player.hp, maxHp: sim.state.player.maxHp, answered: window.__STRUCK__.size };
  });
  await shoot('formation-bell-rings');
  await thaw();
  check('the bell takes a whole blow, and throws back whoever stands near', hp === maxHp && answered === 3, `${hp} of ${maxHp} health, ${answered} thrown back`);

  // --- The geese --------------------------------------------------------------------------
  await page.keyboard.press('KeyC');
  await until((state) => state.formation.id === 'geese' && state.formation.time > 0.8);
  await shoot('formation-geese');
  const third = await caption();
  await face([['husk', -2.6, -1], ['husk', -1.3, -1.6], ['husk', 0, -1.2], ['husk', 1.3, -1.6], ['husk', 2.6, -1]]);
  await until((state) => state.lockId !== 0);
  await page.keyboard.press('KeyE');
  await freezeWhen((state) => state.blades.filter((b) => b.phase === 'flight' && b.phaseTime > 0.24).length > 3, undefined, 5_000);
  await shoot('formation-geese-volley');
  await thaw();
  await until((state) => state.blades.every((b) => b.phase !== 'aim' && b.phase !== 'flight'));
  const mown = await page.evaluate(() => window.__STRUCK__.size);
  check('the geese mow a whole row', mown >= 4, `${mown} of 5`);
  await until((state) => state.volley.phase === 'ready', undefined, 15_000);
  await page.keyboard.press('KeyC');
  await until((state) => state.formation.id === 'peacock');
  await until((_, api) => api.hud.get().formation === 'peacock');
  const names = [first, second, third, await caption()].map((text) => text.replace(/\s+/g, ' '));
  check('one key goes round the three formations, and the HUD names them', ['Khổng Tước', 'Kim Chung', 'Nhạn Hành', 'Khổng Tước'].every((name, i) => names[i].includes(name)), names.join(', '));
  await dispose(game, 'the formations');
}

/** Tương Khắc: breakers crack stone, thunder swords tear a cast out of paper, and a sabre cuts a second soul loose. */
async function playCounters(game) {
  const { page, begin, until, freezeWhen, thaw, shoot } = game;
  await begin();
  await page.evaluate(() => {
    const { sim } = window.__HON_KIEM__;
    const drain = sim.drainEvents;
    window.__COUNTERS__ = [];
    sim.drainEvents = () => {
      const events = drain();
      window.__COUNTERS__.push(...events.filter(({ type }) => type === 'counter'));
      return events;
    };
  });
  /** Nobody but this one to begin with, who stands still and can take a lot. */
  const face = async (kind, more = {}) => {
    await until((state) => state.volley.phase === 'ready' && state.blades.every((b) => b.phase === 'orbit' && b.evolveLeft === 0), undefined, 15_000);
    await page.evaluate(
      ([name, given]) => {
        const { state, debug } = window.__HON_KIEM__.sim;
        state.enemies.length = state.orbs.length = window.__COUNTERS__.length = 0;
        Object.assign(state.player, { x: 0, z: 5, facing: Math.PI, autoSlash: false });
        const id = (window.__PREY__ = debug.spawn(name, 0, 0.8));
        Object.assign(state.enemies.find((e) => e.id === id), { anim: 'idle', animDuration: 0, speed: 0, cooldown: 60, hp: 1e5, maxHp: 1e5, ...given });
      },
      [kind, more],
    );
    await until((state) => state.lockId === window.__PREY__);
  };
  /** What the blades did to it; others may have come by in the meantime. */
  const met = () => page.evaluate(() => window.__COUNTERS__.filter(({ enemyId }) => enemyId === window.__PREY__).map(({ family, depth, climax }) => ({ family, depth, climax })));

  // --- Breakers and stone ----------------------------------------------------------------
  // The name of the wave would stand in front of it.
  await until((state) => state.wave.phase === 'fighting');
  await page.waitForTimeout(300);
  await until(() => !document.querySelector('.headline'));
  await face('brute');
  await page.waitForTimeout(400);
  const [stars, breakers] = [await page.locator('.slot__star').count(), await page.evaluate(() => window.__HON_KIEM__.sim.state.blades.filter((b) => b.archetype === 'crush').length)];
  await shoot('counter-answer');
  check('the blades that undo the enemy in sight have a star', stars === breakers && stars > 0, `${stars} of ${breakers}`);
  // It does not stay long, and a screenshot can take a while.
  const told = until(() => document.querySelector('.notes')?.textContent.includes('Toái Thạch'), undefined, 15_000).then(() => true, () => false);
  await page.keyboard.press('KeyE');
  await freezeWhen((state) => state.enemies[0].wounds > 1, undefined, 10_000);
  await shoot('counter-stone');
  await thaw();
  await until((state) => state.volley.phase === 'ready', undefined, 15_000);
  if (await page.evaluate(() => window.__HON_KIEM__.sim.state.enemies[0].wounds < 3)) await page.keyboard.press('KeyE');
  await freezeWhen((state) => state.enemies[0].wounds === 3, undefined, 10_000);
  const stone = await met();
  await thaw();
  check('breakers crack stone until it gives way', stone.length === 3 && stone.every(({ family }) => family === 'crush') && stone[2].climax, JSON.stringify(stone.map(({ depth }) => +depth.toFixed(2))));
  check('the first counter is explained', await told);

  // --- Thunder and paper -----------------------------------------------------------------
  await face('wisp', { anim: 'windup', animDuration: 60, attack: 'bolt' });
  await page.keyboard.press('KeyE');
  await freezeWhen(() => window.__COUNTERS__.some(({ enemyId }) => enemyId === window.__PREY__), undefined, 10_000);
  const [paper] = await met();
  const { anim } = await page.evaluate(() => window.__HON_KIEM__.sim.state.enemies[0]);
  await shoot('counter-paper');
  await thaw();
  check('a thunder sword tears a lantern out of its cast', paper.family === 'pierce' && paper.climax && anim === 'stagger', anim);

  // --- Sabres and the drowned ------------------------------------------------------------
  await face('husk');
  await page.keyboard.press('KeyE');
  await until((state) => state.enemies[0].wounds === 1, undefined, 10_000);
  await page.evaluate(() => void (window.__HON_KIEM__.sim.state.enemies[0].hp = 1));
  await freezeWhen((state) => state.orbs.length > 0, undefined, 10_000);
  const loose = await page.evaluate(() => window.__HON_KIEM__.sim.state.orbs.reduce((sum, { value }) => sum + value, 0));
  await shoot('counter-soul');
  await thaw();
  check('a husk that a sabre has cut gives two souls', loose === 2, `${loose}`);

  // --- The warden's last crack -----------------------------------------------------------
  await until((state) => state.volley.phase === 'ready', undefined, 15_000);
  await page.evaluate(() => window.__HON_KIEM__.sim.debug.gotoWave(5));
  // As long as he makes his entrance, the key would only cut that short.
  await until((state, api) => state.boss !== null && !api.hud.get().entrance && state.enemies.some((e) => e.kind === 'warden' && e.anim !== 'spawn') && state.lockId !== 0, undefined, 20_000);
  await page.evaluate(() => {
    const warden = window.__HON_KIEM__.sim.state.enemies.find(({ kind }) => kind === 'warden');
    window.__PREY__ = warden.id;
    Object.assign(warden, { wounds: 9, hp: 1e5, maxHp: 1e5 });
  });
  await page.keyboard.press('KeyE');
  await until(() => window.__COUNTERS__.some(({ enemyId }) => enemyId === window.__PREY__), undefined, 15_000);
  await page.waitForTimeout(120);
  await shoot('counter-warden');
  const [last] = await met();
  const cracks = await page.locator('.boss__cracks path').count();
  check('the last crack brings the warden down, and his health bar is cracked like him', last.depth === 1 && last.climax && cracks === 10, `${cracks} cracks`);
  await dispose(game, 'the counters');
}

/** Blades of the last tier awaken, and each family lets its power loose. */
async function playRelics(game) {
  const { page, begin, until, freezeWhen, thaw, shoot } = game;
  await begin();
  await until((state) => state.wave.phase === 'fighting');
  await page.evaluate(() => {
    const { sim } = window.__HON_KIEM__;
    const drain = sim.drainEvents;
    window.__RELICS__ = [];
    sim.drainEvents = () => {
      const events = drain();
      window.__RELICS__.push(...events.filter(({ type, source }) => type === 'relic' || type === 'awaken' || (type === 'hit' && ['moon', 'heaven', 'peaks'].includes(source))));
      return events;
    };
  });
  /** Only these blades, and a crowd that stands still and can take a lot. */
  const face = async (family, crowd) => {
    await until((state) => state.volley.phase === 'ready' && state.blades.every((b) => b.phase === 'orbit' && b.evolveLeft === 0), undefined, 15_000);
    await page.evaluate(
      ([name, given]) => {
        const { state, debug } = window.__HON_KIEM__.sim;
        state.enemies.length = state.orbs.length = state.telegraphs.length = window.__RELICS__.length = 0;
        Object.assign(state.player, { x: 0, z: 5.5, facing: Math.PI, autoSlash: false, hp: state.player.maxHp });
        // Several breakers fan out to different landing points. Test the rear line with a single centred one.
        if (name === 'crush') {
          state.blades.length = 0;
          debug.grantBlade('crush', 5);
        } else for (const blade of state.blades) blade.archetype = name;
        for (const [kind, x, z] of given) {
          const id = debug.spawn(kind, x, z);
          Object.assign(state.enemies.find((e) => e.id === id), { anim: 'idle', animDuration: 0, speed: 0, cooldown: 60, hp: 1e6, maxHp: 1e6 });
        }
      },
      [family, crowd],
    );
    await until((state) => state.lockId !== 0);
  };
  const loosed = (family) => page.evaluate((name) => window.__RELICS__.filter((e) => e.type === 'relic' && e.family === name).length, family);
  const struck = (source) => page.evaluate((name) => new Set(window.__RELICS__.filter((e) => e.source === name).map(({ enemyId }) => enemyId)).size, source);

  // --- The awakening ---------------------------------------------------------------------
  await until(() => !document.querySelector('.headline'));
  await page.evaluate(() => {
    const { state, debug } = window.__HON_KIEM__.sim;
    state.enemies.length = state.telegraphs.length = state.blades.length = 0;
    Object.assign(state.player, { x: 0, z: 5.5, facing: Math.PI, autoSlash: false });
    for (let i = 0; i < 2; i++) debug.grantBlade('slash', 4);
  });
  const told = until(() => document.querySelector('.notes')?.textContent.includes('Thủy Nguyệt'), undefined, 15_000).then(() => true, () => false);
  await freezeWhen(() => window.__RELICS__.some(({ type }) => type === 'awaken'), undefined, 15_000);
  await thaw();
  await page.waitForTimeout(420);
  await shoot('relic-awakens');
  const gilded = await page.locator(".slot[data-awake='true']").count();
  check('two sabres of the fourth tier become a divine weapon, and the HUD says so', (await told) && gilded === 1, `${gilded} gilded`);
  await page.evaluate(() => {
    for (const family of ['slash', 'pierce']) window.__HON_KIEM__.sim.debug.grantBlade(family, 5);
  });
  await page.waitForTimeout(700);
  await shoot('relic-rest');

  // --- The moon --------------------------------------------------------------------------
  const crowd = [['husk', 0, 0.4], ['husk', -1.6, -0.6], ['husk', 1.7, -0.4], ['husk', 0.6, -2], ['brute', -2.4, 1.6]];
  await face('slash', [['husk', 0, 0.4], ['husk', -2.6, -1.4], ['husk', 2.4, -1.2], ['husk', 0.4, -2.6]]);
  await page.keyboard.press('KeyE');
  await freezeWhen((state) => state.moons.some(({ time }) => time > 0.5), undefined, 10_000);
  await shoot('relic-moon');
  await thaw();
  await freezeWhen((state) => state.moons.some(({ time }) => time > 1.45), undefined, 10_000);
  await shoot('relic-moon-wanes');
  await thaw();
  await until((state) => state.moons.length === 0 && state.volley.phase === 'ready', undefined, 15_000);
  check('one moon a volley, and it cuts the crowd', (await loosed('slash')) === 1 && (await struck('moon')) >= 3, `${await struck('moon')} cut`);

  // --- The thunder -----------------------------------------------------------------------
  await face('pierce', crowd);
  await page.keyboard.press('KeyE');
  await freezeWhen(() => window.__RELICS__.some(({ type }) => type === 'relic'), undefined, 10_000);
  await thaw();
  await page.waitForTimeout(60);
  await freezeWhen(() => true);
  await shoot('relic-thunder');
  await thaw();
  await until((state) => state.volley.phase === 'ready', undefined, 15_000);
  check('the thunder leaps from one to the next', (await loosed('pierce')) === 1 && (await struck('heaven')) >= crowd.length - 1, `${await struck('heaven')} of ${crowd.length}`);

  // --- The mountains ---------------------------------------------------------------------
  await face('crush', [['husk', 0, 1.6], ['husk', 0.5, -0.6], ['husk', -0.5, -1.9], ['brute', 0.2, -3.4], ['husk', 4.4, 0]]);
  await page.keyboard.press('KeyE');
  await freezeWhen((state) => state.ridges.some(({ run }) => run > 3), undefined, 10_000);
  await shoot('relic-peaks-rise');
  await thaw();
  await page.waitForTimeout(260);
  await freezeWhen(() => true);
  await shoot('relic-peaks');
  await thaw();
  await until((state) => state.volley.phase === 'ready', undefined, 15_000);
  check('mountains throw aside whoever stands behind the prey', (await loosed('crush')) === 1 && (await struck('peaks')) >= 3, `${await struck('peaks')} struck`);

  await page.evaluate(() => window.__HON_KIEM__.app.enterGroup('arts'));
  await page.locator('.hub-page:not([inert]) .counters__relic').first().waitFor();
  await page.waitForTimeout(500);
  await shoot('relic-menu');
  check('the page of his arts tells what each family awakens to', (await page.locator('.counters__relic').allTextContents()).join().includes('Thái Sơn'));
  await page.keyboard.press('Escape');
  await dispose(game, 'the divine weapons');
}

/** Thiềm Thừ: a toad that steals souls out of the air, and what becomes of them. */
async function playToads(game) {
  const { page, begin, until, freezeWhen, thaw, shoot } = game;
  await begin();
  await until((state) => state.wave.phase === 'fighting');
  await until(() => !document.querySelector('.headline'));
  await page.evaluate(() => {
    const { sim } = window.__HON_KIEM__;
    const drain = sim.drainEvents;
    window.__TOADS__ = [];
    sim.drainEvents = () => {
      const events = drain();
      window.__TOADS__.push(...events.filter(({ type }) => ['swallow', 'spill', 'counter'].includes(type)));
      return events;
    };
  });
  /** One toad, and nobody else. */
  const face = (x, z, more = {}) =>
    page.evaluate(
      ([atX, atZ, given]) => {
        const { state, debug } = window.__HON_KIEM__.sim;
        state.enemies.length = state.orbs.length = state.telegraphs.length = state.shockwaves.length = window.__TOADS__.length = 0;
        Object.assign(state.player, { x: 0, z: 5, facing: Math.PI, autoSlash: false, hp: state.player.maxHp });
        const id = debug.spawn('toad', atX, atZ);
        Object.assign(state.enemies.find((e) => e.id === id), { anim: 'idle', animDuration: 0, cooldown: 0.2, hp: 1e5, maxHp: 1e5, facing: 0, ...given });
      },
      [x, z, more],
    );
  const count = (type) => page.evaluate((name) => window.__TOADS__.filter((e) => e.type === name).length, type);

  // --- It steals ---------------------------------------------------------------------------
  const told = until(() => document.querySelector('.notes')?.textContent.includes('Thiềm Thừ'), undefined, 15_000).then(() => true, () => false);
  await face(-0.6, 0.6);
  // Souls of three husks that fell between the two of them. They stay long enough for a slow machine to see the toad get there first.
  await page.evaluate(() => {
    const { orbs } = window.__HON_KIEM__.sim.state;
    [[1.6, 1.2], [2.1, 0.2], [2.4, 1.9], [1.9, 0.9]].forEach(([x, z], i) =>
      orbs.push({ id: 1e6 + i, phase: 'hover', age: 0.4, value: 1, x, y: 1.4, z, px: x, py: 1.4, pz: z, vx: 0, vy: 0, vz: 0, hoverFor: 9, homeFor: 0, phaseAge: 0, bend: 3, holderId: 0 }),
    );
  });
  await freezeWhen((state) => state.orbs.some(({ phase }) => phase === 'caught'), undefined, 10_000);
  await shoot('toad-tongue');
  await thaw();
  await until(() => window.__TOADS__.some(({ type }) => type === 'swallow'), undefined, 10_000);
  await page.waitForTimeout(150);
  await shoot('toad-swallows');
  check('a toad snatches loose souls, and the first one is explained', (await count('swallow')) > 0 && (await told), `${await count('swallow')} gulps`);

  // --- It makes off with them ----------------------------------------------------------------
  await face(1.2, 1.5, { belly: 6, digestLeft: 60, facing: 2.4 });
  await freezeWhen((state) => state.enemies[0].anim === 'move' && state.enemies[0].animTime > 0.22, undefined, 10_000);
  await page.waitForTimeout(500);
  await shoot('toad-full');
  await thaw();

  // --- It leaps --------------------------------------------------------------------------------
  await face(0.4, 0.6);
  await freezeWhen((state) => state.enemies[0].attack === 'pounce' && state.enemies[0].anim === 'attack' && state.enemies[0].y > 1.2, undefined, 10_000);
  await shoot('toad-pounce');
  await thaw();

  // --- A sabre cuts it open -----------------------------------------------------------------
  await until((state) => state.volley.phase === 'ready' && state.blades.every((b) => b.phase === 'orbit' && b.evolveLeft === 0), undefined, 15_000);
  await page.evaluate(() => window.__HON_KIEM__.sim.state.blades.forEach((blade) => (blade.archetype = 'slash')));
  await face(0, 0.4, { belly: 6, digestLeft: 60, speed: 0 });
  await until((state) => state.lockId !== 0);
  await page.keyboard.press('KeyE');
  await freezeWhen(() => window.__TOADS__.some(({ type }) => type === 'spill'), undefined, 10_000);
  await thaw();
  await page.waitForTimeout(90);
  await freezeWhen(() => true);
  await shoot('toad-cut-open');
  const [spilt] = await page.evaluate(() => window.__TOADS__.filter(({ type }) => type === 'spill'));
  await thaw();
  check('a moon sabre cuts it open, and nine souls come out for six', spilt.souls === 9, `${spilt.souls} souls`);

  // --- Too late --------------------------------------------------------------------------------
  await until((state) => state.volley.phase === 'ready', undefined, 15_000);
  await face(0.5, 0.5, { belly: 7, digestLeft: 0, speed: 0, hp: 5e4 });
  await freezeWhen((state) => state.enemies[0].attack === 'croak' && state.enemies[0].anim === 'windup' && state.enemies[0].animTime > 0.75, undefined, 10_000);
  await shoot('toad-swells');
  await thaw();
  await freezeWhen((state) => state.shockwaves.some(({ radius }) => radius > 1.5), undefined, 10_000);
  await shoot('toad-croaks');
  const { belly, hp } = await page.evaluate(() => window.__HON_KIEM__.sim.state.enemies[0]);
  await thaw();
  check('left alone it digests them, and mends', belly === 0 && hp > 6e4, `${hp} health`);
  await dispose(game, 'the toads');
}

/** Ma Da: hair on the water, hands that hold him fast, and three ways to get the better of it. */
async function playIaido(game) {
  const { page, begin, until, freezeWhen, thaw, shoot } = game;
  await begin();
  await page.evaluate(() => {
    const { sim } = window.__HON_KIEM__;
    const drain = sim.drainEvents;
    // Nobody comes unless called.
    sim.state.wave.timer = 1e9;
    window.__DRAWS__ = [];
    sim.drainEvents = () => {
      const events = drain();
      window.__DRAWS__.push(...events.filter(({ type, source }) => type === 'slash' || type === 'sheathe' || type === 'sheathed' || (type === 'hit' && source === 'katana')).map((e) => ({ ...e, at: sim.state.stats.time })));
      return events;
    };
  });
  const seen = (type) => page.evaluate((name) => window.__DRAWS__.filter((e) => e.type === name), type);
  const player = () => page.evaluate(() => ({ ...window.__HON_KIEM__.sim.state.player }));

  // --- Home ------------------------------------------------------------------------------------
  await freezeWhen((state) => state.player.action === 'sheathe' && state.player.actionTime > 0.66, undefined, 15_000);
  await shoot('iaido-sheathes');
  await thaw();
  await until((state) => state.player.home);
  await page.waitForTimeout(700);
  await shoot('iaido-poised');
  check('left in peace, he takes his sword home', (await seen('sheathed')).length === 1, `action ${(await player()).action}`);
  await page.keyboard.down('KeyD');
  await page.waitForTimeout(350);
  await shoot('iaido-runs');
  await page.keyboard.press('Space');
  await page.waitForTimeout(300);
  await page.keyboard.press('KeyE');
  await page.waitForTimeout(300);
  await page.keyboard.up('KeyD');
  const kept = await player();
  check('it stays there while he runs, dashes and commands his blades', kept.home && (await seen('slash')).length === 0);

  // --- And out again -----------------------------------------------------------------------------
  const told = until(() => document.querySelector('.notes')?.textContent.includes('Cư Hợp'), undefined, 15_000).then(() => true, () => false);
  await page.evaluate(() => {
    const { state, debug } = window.__HON_KIEM__.sim;
    Object.assign(state.player, { x: 0, z: 1.5, vx: 0, vz: 0, facing: 0.3, autoSlash: true });
    window.__DRAWS__.length = 0;
    // The blades he has just commanded are on their way back, and would take one of them before he draws.
    state.blades.length = 0;
    // Three come at him together; the fourth stands behind his back.
    for (const [kind, x, z, hp] of [['husk', -2.3, 5.4, 1], ['brute', 0.6, 6.1, 1e5], ['husk', 2.9, 4.6, 1], ['husk', 0, -2.4, 1e5]]) {
      const id = debug.spawn(kind, x, z);
      Object.assign(state.enemies.find((e) => e.id === id), { anim: 'idle', animDuration: 0, cooldown: 1e6, hp, maxHp: Math.max(hp, 60), speed: 0 });
    }
  });
  await page.waitForTimeout(400);
  const waits = (await seen('slash')).length;
  await page.evaluate(() => {
    for (const e of window.__HON_KIEM__.sim.state.enemies) if (e.z > 0) Object.assign(e, { x: e.x * 0.82, z: 1.5 + (e.z - 1.5) * 0.82 });
  });
  await freezeWhen((state) => state.player.action === 'slash' && state.player.drawn && state.player.actionTime > 0.2, undefined, 10_000);
  await shoot('iaido-draw');
  await thaw();
  await until((state) => state.player.action !== 'slash' || !state.player.drawn);
  const [cut] = await seen('slash');
  const hits = (await seen('hit')).filter(({ at }) => at < cut.at + 0.5);
  // On a slow machine he may have cut again by now, and somebody else reels as well.
  const reels = await page.evaluate((struck) => window.__HON_KIEM__.sim.state.enemies.filter(({ id, anim }) => anim === 'stagger' && struck.includes(id)).length, hits.map(({ enemyId }) => enemyId));
  check('he waits for them to come close, and one drawn cut finds everybody before him', waits === 0 && cut.drawn && hits.length === 3 && hits.every(({ crit }) => crit), `${hits.length} struck for ${hits.map(({ damage }) => damage)}`);
  check('whoever stands up to it reels, open to one flash, and the cut is explained once', reels === 1 && (await told), `${reels} reels`);
  await page.waitForTimeout(1600);
  const after = await player();
  check('with somebody that close the sword stays in his hand', !after.home && after.action !== 'sheathe', after.action);
  await dispose(game, 'the drawn cut');
}

/** The third cut goes where he steps: through them, all round, or up from the water. */
async function playForms(game) {
  const { page, begin, until, freezeWhen, thaw, shoot } = game;
  await begin();
  await page.evaluate(() => {
    const { sim } = window.__HON_KIEM__;
    const drain = sim.drainEvents;
    const heard = new Set(['slash', 'hit', 'tossed', 'landed']);
    sim.state.wave.timer = 1e9;
    // Nothing but the katana.
    sim.state.blades.length = 0;
    sim.state.player.autoSlash = false;
    window.__FORMS__ = [];
    sim.drainEvents = () => {
      const events = drain();
      window.__FORMS__.push(...events.filter(({ type }) => heard.has(type)));
      return events;
    };
  });
  const told = until(() => document.querySelector('.notes')?.textContent.includes('Tam Thức'), undefined, 60_000).then(() => true, () => false);

  /** Stands them round him, holds a key for his step and strikes once. He looks up the screen. */
  const strike = async (key, foes) => {
    const ids = await page.evaluate((list) => {
      const { state, debug } = window.__HON_KIEM__.sim;
      state.enemies.length = 0;
      window.__FORMS__.length = 0;
      Object.assign(state.player, { x: 0, z: 1, px: 0, pz: 1, vx: 0, vz: 0, facing: Math.PI, home: false, action: 'idle', actionTime: 0, actionDuration: 0, combo: 1, nextCombo: 2, comboLeft: 30, calm: 0 });
      return list.map(([kind, aside, ahead, hp]) => {
        const id = debug.spawn(kind, aside, 1 - ahead);
        Object.assign(state.enemies.find((e) => e.id === id), { anim: 'idle', animTime: 0, animDuration: 0, cooldown: 1e6, speed: 0, hp, maxHp: Math.max(hp, 60) });
        return id;
      });
    }, foes);
    await page.waitForTimeout(250);
    if (key) await page.keyboard.down(key);
    await page.keyboard.press('KeyJ', { delay: 60 });
    return ids;
  };
  const heard = (type) => page.evaluate((name) => window.__FORMS__.filter((e) => e.type === name), type);
  const during = (from) => freezeWhen((state, _, at) => state.player.action === 'slash' && state.player.combo === 2 && state.player.actionTime > at, from, 10_000);
  const over = async (key) => {
    await thaw();
    if (key) await page.keyboard.up(key);
    await until((state) => state.player.action !== 'slash');
  };
  const struck = async (ids) => {
    const hits = (await heard('hit')).filter(({ source }) => source === 'katana');
    return ids.map((id) => hits.filter(({ enemyId }) => enemyId === id).length).join('');
  };

  // --- On the way in ------------------------------------------------------------------------------
  let ids = await strike('KeyW', [['husk', 0.05, 1.9, 1e5], ['kasa', -0.1, 3.1, 1e5], ['husk', 0.1, 4.4, 1e5], ['brute', -2.7, 2.6, 1e5]]);
  await during(0.2);
  await shoot('form-thrust');
  const lunge = await page.evaluate(() => 1 - window.__HON_KIEM__.sim.state.player.z);
  await over('KeyW');
  let form = (await heard('slash'))[0]?.form;
  check('towards them, the third cut runs them through: everyone in the line, and nobody beside it', form === 'thrust' && (await struck(ids)) === '1110', `${form}, ${await struck(ids)}, ${lunge.toFixed(2)} m`);

  // --- On the way out -----------------------------------------------------------------------------
  ids = await strike('KeyS', [['husk', 0.2, 1.7, 1e5], ['husk', -2.2, 0.5, 1e5], ['kasa', 1.5, -2.6, 1e5], ['husk', -1.1, -3, 1e5]]);
  await during(0.24);
  await shoot('form-whirl');
  await over('KeyS');
  form = (await heard('slash'))[0]?.form;
  const back = await page.evaluate(() => window.__HON_KIEM__.sim.state.player.z - 1);
  check('away from them, it goes all the way round, and takes him back a step', form === 'whirl' && (await struck(ids)) === '1111' && back > 0.7, `${form}, ${await struck(ids)}, ${back.toFixed(2)} m`);

  // --- And to the side ----------------------------------------------------------------------------
  ids = await strike('KeyD', [['husk', -0.2, 1.7, 1e5], ['kasa', 1, 1.8, 1e5], ['brute', -1.9, 1.7, 1e5]]);
  await freezeWhen((state) => state.enemies.some(({ thrown }) => thrown > 0.2), undefined, 10_000);
  await shoot('form-rise');
  const high = await page.evaluate(() => window.__HON_KIEM__.sim.state.enemies.map(({ y }) => Number(y.toFixed(2))));
  await over('KeyD');
  await until((state) => state.enemies.every(({ thrown }) => thrown === 0));
  form = (await heard('slash'))[0]?.form;
  const flights = [(await heard('tossed')).length, (await heard('landed')).length];
  check('to the side, it comes up from the water and throws the light ones into the air', form === 'rise' && high[0] > 0.6 && high[1] > 0.6 && high[2] === 0 && flights.join() === '2,2', `${form}, ${high.join(', ')} m up`);

  // --- Or none of them ----------------------------------------------------------------------------
  await strike(null, [['brute', 0, 2.2, 1e5]]);
  await during(0.2);
  await over(null);
  form = (await heard('slash'))[0]?.form;
  check('standing still he cuts straight down as ever, and the forms are explained once', form === 'fall' && (await told), form);
  await dispose(game, 'the three forms');
}

/** Trùng Lãng: whoever a hard blow sends flying takes others along, and a stone lantern stops them. */
async function playHurl(game) {
  const { page, begin, until, freezeWhen, thaw, shoot } = game;
  await begin();
  await page.evaluate(() => {
    const { sim } = window.__HON_KIEM__;
    const drain = sim.drainEvents;
    sim.state.wave.timer = 1e9;
    // Nothing but the katana.
    sim.state.blades.length = 0;
    sim.state.player.autoSlash = false;
    window.__HURL__ = [];
    sim.drainEvents = () => {
      const events = drain();
      window.__HURL__.push(...events.filter(({ type }) => type === 'collide'));
      return events;
    };
  });
  const told = until(() => document.querySelector('.notes')?.textContent.includes('Trùng Lãng'), undefined, 60_000).then(() => true, () => false);

  /** Stands them where they are wanted, him at (x, z) looking up the screen, and strikes the third cut once. */
  const strike = async (x, z, key, foes) => {
    const ids = await page.evaluate(([x, z, list]) => {
      const { state, debug } = window.__HON_KIEM__.sim;
      state.enemies.length = 0;
      window.__HURL__.length = 0;
      Object.assign(state.player, { x, z, px: x, pz: z, vx: 0, vz: 0, facing: Math.PI, home: false, action: 'idle', actionTime: 0, actionDuration: 0, combo: 1, nextCombo: 2, comboLeft: 30, calm: 0 });
      return list.map(([kind, ex, ez, hp]) => {
        const id = debug.spawn(kind, ex, ez);
        Object.assign(state.enemies.find((e) => e.id === id), { anim: 'idle', animTime: 0, animDuration: 0, cooldown: 1e6, speed: 0, hp, maxHp: Math.max(hp, 60) });
        return id;
      });
    }, [x, z, foes]);
    await page.waitForTimeout(250);
    if (key) await page.keyboard.down(key);
    await page.keyboard.press('KeyJ', { delay: 60 });
    return ids;
  };
  const over = async (key) => {
    await thaw();
    if (key) await page.keyboard.up(key);
    await until((state) => state.player.action !== 'slash' && state.enemies.every(({ surge }) => surge === null));
    return page.evaluate(() => window.__HURL__);
  };
  const collisions = (count) => freezeWhen((_, __, wanted) => window.__HURL__.length >= wanted, count, 10_000);

  // --- One after the other ------------------------------------------------------------------------
  let ids = await strike(0, 3, null, [['husk', 0, 1.4, 1e5], ['husk', 0.05, -0.4, 1e5], ['husk', -0.05, -1.75, 1e5], ['kasa', 0, -3, 1e5]]);
  await collisions(2);
  await shoot('hurl-line');
  let met = await over(null);
  const line = met.map(({ enemyId, otherId, count }) => `${ids.indexOf(enemyId)}>${ids.indexOf(otherId)} (${count})`).join(', ');
  check('whoever the third cut sends flying knocks over the next, and that one the one after', met.length >= 2 && met.every(({ count }, i) => count === i + 1) && ids.indexOf(met[1].enemyId) === 1, line);

  // --- All round ----------------------------------------------------------------------------------
  ids = await strike(0, 0, 'KeyS', [['husk', 0.3, -1.7, 1], ['husk', 0.4, -3.5, 1e5], ['husk', -2.2, -0.4, 1e5], ['kasa', -3.9, -0.7, 1e5], ['husk', 2.2, 0.6, 1], ['husk', 3.9, 1, 1e5], ['husk', -1.3, 2.4, 1e5]]);
  await collisions(3);
  await shoot('hurl-whirl');
  const states = await page.evaluate((all) => all.map((id) => window.__HON_KIEM__.sim.state.enemies.find((e) => e.id === id)?.anim), ids);
  met = await over('KeyS');
  const fallen = met.filter(({ enemyId }) => [ids[0], ids[4]].includes(enemyId)).length;
  check('a whirl does so on every side, and even the dead take others along', new Set(met.map(({ otherId }) => otherId)).size >= 3 && fallen === 2 && [1, 3, 5].filter((i) => states[i] === 'stagger').length >= 2, `${met.length} struck, ${fallen} of them by the fallen, ${states.join(' ')}`);

  // --- Against stone ------------------------------------------------------------------------------
  // The lantern up the screen, to the right.
  const [x, z] = [Math.sin(Math.PI * 0.875) * 8.2, Math.cos(Math.PI * 0.875) * 8.2];
  ids = await strike(x, z + 3.5, null, [['husk', x, z + 1.7, 1e5]]);
  await freezeWhen(() => window.__HURL__.some(({ otherId }) => otherId === 0), undefined, 10_000);
  await shoot('hurl-stone');
  const reels = await page.evaluate(() => window.__HON_KIEM__.sim.state.enemies[0].animDuration);
  met = await over(null);
  check('a stone lantern stops them, and they reel', met.length === 1 && met[0].otherId === 0 && reels > 1, `reels for ${reels} s`);
  check('the wave is explained once', await told);
  await dispose(game, 'the flying foes');
}

/** Sword fingers: hold the volley, and every blade gets a foe of its own. */
async function playPoint(game) {
  const { page, begin, until, freezeWhen, thaw, shoot } = game;
  await begin();
  await page.evaluate(() => {
    const { sim } = window.__HON_KIEM__;
    const drain = sim.drainEvents;
    sim.state.wave.timer = 1e9;
    sim.state.blades.length = 0;
    sim.state.player.autoSlash = false;
    for (const [archetype, tier] of [['slash', 2], ['pierce', 3], ['crush', 2], ['pierce', 1], ['slash', 4]]) sim.debug.grantBlade(archetype, tier);
    window.__POINT__ = [];
    sim.drainEvents = () => {
      const events = drain();
      window.__POINT__.push(...events.filter(({ type }) => ['volleyLaunch', 'mark', 'loosed', 'markStruck'].includes(type)));
      return events;
    };
  });
  /** Foes that only stand there, with him in the middle and every blade at home. */
  const stand = async (foes) => {
    await until((state) => state.volley.phase === 'ready' && state.blades.every(({ phase }) => phase === 'orbit'));
    await page.evaluate((list) => {
      const { state, debug } = window.__HON_KIEM__.sim;
      state.enemies.length = 0;
      window.__POINT__.length = 0;
      Object.assign(state.player, { x: 0, z: 0, px: 0, pz: 0, vx: 0, vz: 0, facing: Math.PI, home: false, action: 'idle', actionTime: 0, actionDuration: 0, calm: 0 });
      for (const [kind, x, z] of list) {
        const id = debug.spawn(kind, x, z);
        Object.assign(state.enemies.find((e) => e.id === id), { anim: 'idle', animTime: 0, animDuration: 0, cooldown: 1e6, speed: 0, hp: 1e5, maxHp: 1e5 });
      }
    }, foes);
  };
  const seen = (type) => page.evaluate((wanted) => window.__POINT__.filter((event) => event.type === wanted), type);

  // --- A tap ---------------------------------------------------------------------------------------
  // Whoever only ever taps is told, once.
  await tellOnly(page, 'point');
  const told = until(() => document.querySelector('.notes')?.textContent.includes('Kiếm Chỉ'), undefined, 60_000).then(() => true, () => false);
  await stand([['husk', 0, -4]]);
  for (let i = 0; i < 4; i++) {
    await until((state) => state.volley.phase === 'ready');
    await page.keyboard.press('KeyE', { delay: 40 });
    await until((_, __, count) => window.__POINT__.filter(({ type }) => type === 'volleyLaunch').length > count, i);
    await page.waitForTimeout(200);
    await page.keyboard.press('KeyE', { delay: 40 });
  }
  check('a tap throws the blades as ever, and the rule is explained once', (await seen('mark')).length === 0 && (await told));

  // --- Held ----------------------------------------------------------------------------------------
  await stand([['husk', -4.2, -2.6], ['wisp', -1.6, -5.4], ['brute', 2.6, -4.6], ['husk', 5.2, -1.2], ['kasa', 4.4, 2.2], ['husk', -4.8, 1.8]]);
  // Five, unless the page was slow to begin: the souls of a first fight bring him another, or two of them become one.
  const own = await page.evaluate(() => window.__HON_KIEM__.sim.state.blades.length);
  await page.keyboard.down('KeyE');
  await freezeWhen((state) => state.player.action === 'point' && state.player.actionTime > 1 && state.blades.every(({ markId }) => markId !== 0));
  await shoot('point');
  const prompt = await saysOf(page, 'volley');
  await thaw();
  await page.keyboard.up('KeyE');
  await freezeWhen((state) => state.blades.filter(({ phase }) => phase === 'flight').length >= 3);
  await shoot('point-away');
  await thaw();
  await until((_, __, count) => window.__POINT__.filter(({ type }) => type === 'markStruck').length >= count, own);
  const [marks, struck] = [await seen('mark'), await seen('markStruck')];
  const pairs = (events) => events.map(({ bladeId, enemyId }) => `${bladeId}>${enemyId}`).sort().join(' ');
  check('held, it gives every blade a foe of its own', marks.length === own && new Set(marks.map(({ enemyId }) => enemyId)).size === own && prompt.includes('Let go'), `${own} blades`);
  check('and each finds the one it was given, once', pairs(marks) === pairs(struck));

  // --- Torn out of it ------------------------------------------------------------------------------
  await stand([['husk', 0, -5], ['husk', 4, -3]]);
  await page.mouse.move(...spot(page, 800, 300));
  await page.mouse.down({ button: 'right' });
  await until((state) => state.blades.filter(({ markId }) => markId !== 0).length >= 2);
  await page.keyboard.press('Space');
  await until(() => window.__POINT__.some(({ type }) => type === 'loosed'));
  await until((state) => state.volley.phase === 'ready' && state.player.action !== 'point');
  await page.mouse.up({ button: 'right' });
  check('a dash lets them go at once, and the mouse can point as well', (await seen('loosed'))[0].count >= 2 && (await seen('markStruck')).length >= 1);
  await dispose(game, 'the sword fingers');
}

/** The painted scroll: the run waits, the camera roams, and the moment is kept. */
async function playPicture(game) {
  const { page, begin, until, thaw, shoot } = game;
  await begin();
  await page.evaluate(() => {
    const { sim } = window.__HON_KIEM__;
    sim.state.wave.timer = 1e9;
    sim.debug.setInvulnerable(true);
    for (const [archetype, tier] of [['slash', 2], ['pierce', 3], ['crush', 2], ['slash', 4]]) sim.debug.grantBlade(archetype, tier);
    Object.assign(sim.state.player, { x: 0, z: 0, facing: Math.PI, home: false, autoSlash: false, nextCombo: 2, comboLeft: 30, calm: 0 });
    for (const [kind, x, z] of [['husk', -1.6, -2], ['brute', 3, -4], ['kasa', 2.2, -0.6], ['wisp', -3, -5], ['husk', 0.4, -2.2]]) {
      const id = sim.debug.spawn(kind, x, z);
      Object.assign(sim.state.enemies.find((e) => e.id === id), { anim: 'idle', animTime: 0, animDuration: 0, cooldown: 1e6, speed: 0, hp: 1e5, maxHp: 1e5 });
    }
  });
  await page.waitForTimeout(1500);
  await page.keyboard.press('KeyJ', { delay: 60 });
  await until((state) => state.player.slashLanded);
  const memory = () => page.evaluate(() => ({ ...window.__HON_KIEM__.app.renderer.info.memory }));
  const screen = () => page.evaluate(() => window.__HON_KIEM__.hud.get().screen);
  const eye = () => page.evaluate(() => window.__HON_KIEM__.app.camera.position.toArray());
  const before = await memory();

  // --- The camera is his ---------------------------------------------------------------------------
  await page.keyboard.press('KeyV');
  await until(() => window.__HON_KIEM__.hud.get().screen === 'picture');
  const at = await page.evaluate(() => window.__HON_KIEM__.sim.state.time);
  await page.waitForTimeout(700);
  const start = await eye();
  await page.mouse.move(...spot(page, 900, 300));
  await page.mouse.down();
  await page.mouse.move(...spot(page, 640, 190), { steps: 6 });
  await page.mouse.up();
  await page.mouse.wheel(0, -700);
  await page.waitForTimeout(900);
  const near = await eye();
  const height = Math.hypot(...near);
  check('the run waits while the camera turns and comes nearer', (await page.evaluate(() => window.__HON_KIEM__.sim.state.time)) === at && height < Math.hypot(...start) * 0.75, `${Math.hypot(...start).toFixed(1)} m, then ${height.toFixed(1)} m`);
  await shoot('picture-ink');
  for (const [name, title] of [['print', 'Woodblock print'], ['plain', 'As it is']]) {
    await page.getByRole('button', { name: title }).click();
    await page.waitForTimeout(400);
    await shoot(`picture-${name}`);
  }
  // Low, and to the side.
  await page.getByRole('button', { name: 'Ink wash' }).click();
  await page.waitForTimeout(400);
  const cost = await page.evaluate(() => {
    const { meter, renderer } = window.__HON_KIEM__.app;
    const passes = meter.report();
    const { calls, triangles } = renderer.info.render;
    const sum = (key) => Object.values(passes).reduce((total, pass) => total + pass[key], 0);
    return { adds: calls === sum('calls') && triangles === sum('triangles'), calls, brush: passes.grade.calls };
  });
  check('the inspector counts the brush as well', cost.adds && cost.brush === 2, `${cost.brush} of ${cost.calls} calls to grade and to paint`);
  await page.mouse.move(...spot(page, 900, 300));
  await page.mouse.down();
  await page.mouse.move(...spot(page, 980, -400), { steps: 6 });
  await page.mouse.up();
  for (let i = 0; i < 3; i++) await page.keyboard.press('KeyD');
  await page.waitForTimeout(900);
  const low = await eye();
  check('it never goes under the water', low[1] >= 0.29 && low[1] < 1, `${low[1].toFixed(2)} m`);

  // --- And the moment is kept -----------------------------------------------------------------------
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Save picture' }).click()]);
  const file = join(OUT, 'picture-saved.png');
  await download.saveAs(file);
  // Width and height of a PNG stand at the same place in every file.
  const bytes = readFileSync(file);
  const [wide, high] = [bytes.readUInt32BE(16), bytes.readUInt32BE(20)];
  const canvas = await page.evaluate(() => window.__HON_KIEM__.app.renderer.domElement.width);
  check('it is saved larger than the screen, and the screen stays as it was', wide === 2560 && high === 1440 && canvas === (page.viewportSize()?.width ?? 0) && bytes.length > 5e5, `${download.suggestedFilename()}, ${wide} by ${high}`);

  // --- Back ------------------------------------------------------------------------------------------
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
  const paused = await screen();
  const after = await memory();
  await page.keyboard.press('Escape');
  await until((state, _, then) => state.time > then, at);
  check('and the run goes on from where it was, with nothing left behind', paused === 'paused' && (await screen()) === 'playing' && after.textures <= before.textures + 1, `${before.textures} textures, then ${after.textures}`);
  await thaw();
  // The ink seal is a 2D canvas. React keeps it mounted through the exit fade.
  await page.locator('.picture__seal').waitFor({ state: 'detached', timeout: 3000 });
  await dispose(game, 'the picture');
}

/** The black lotus: an oath gives and takes, once in a run. */
async function playOath(game) {
  const { page, begin, until, freezeWhen, thaw, shoot } = game;
  await begin();
  const told = until(() => document.querySelector('.notes')?.textContent.includes('Huyết Thệ'), undefined, 60_000).then(() => true, () => false);
  await page.evaluate(() => {
    const { state, debug } = window.__HON_KIEM__.sim;
    state.wave.timer = 1e9;
    state.player.autoSlash = false;
    Object.assign(state.player, { x: 0, z: 0, vx: 0, vz: 0, facing: 0.5 });
    debug.bless('gale');
    debug.offer('frail');
  });
  const stand = (which) =>
    page.evaluate((index) => {
      const { player, offer } = window.__HON_KIEM__.sim.state;
      const { x, z } = index < 0 ? offer.oath : offer.lotuses[index];
      Object.assign(player, { x, z, px: x, pz: z, vx: 0, vz: 0 });
    }, which);
  const look = () =>
    page.evaluate(() => {
      const { player, volley, oath, blessings } = window.__HON_KIEM__.sim.state;
      return { oath, maxHp: player.maxHp, dash: player.dashCooldown, volley: volley.cooldown, gifts: Object.values(blessings).reduce((a, b) => a + b) };
    });

  // --- Four lotuses ----------------------------------------------------------------------------------
  await freezeWhen((state) => state.offer?.time > 2.6);
  await shoot('oath-offer');
  const labels = await page.evaluate(() => {
    const boxes = [...document.querySelectorAll('.offer__label')].map((label) => label.getBoundingClientRect());
    const apart = boxes.every((a, i) => boxes.every((b, j) => i === j || a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top));
    const inside = boxes.every(({ left, right, top, bottom }) => left >= 0 && right <= innerWidth && top >= 0 && bottom <= innerHeight);
    return { count: boxes.length, fits: apart && inside, oath: document.querySelector('.offer__label--oath')?.innerText.replaceAll('\n', ' / ') };
  });
  check('a black lotus stands beside the three, and says what it gives and what it takes', labels.count === 4 && labels.fits && labels.oath?.includes('Khinh Sinh') && labels.oath.includes('health'), labels.oath);

  // --- Sworn -----------------------------------------------------------------------------------------
  const before = await look();
  await stand(-1);
  await thaw();
  await freezeWhen((state) => state.offer?.oath?.held > 0.6, undefined, 10_000);
  const early = await look();
  await thaw();
  await until((state) => state.oath !== null, undefined, 10_000);
  await page.evaluate(() => {
    window.__SINCE__ = window.__HON_KIEM__.sim.state.time;
  });
  await freezeWhen((state) => state.time - window.__SINCE__ > 0.75);
  await shoot('oath-sworn');
  const after = await look();
  check('standing in it for a second swears it, for less health and shorter waits', early.oath === null && after.oath === 'frail' && after.maxHp < before.maxHp * 0.7 && after.dash < before.dash && after.volley < before.volley, `${before.maxHp} to ${after.maxHp} health, volley every ${before.volley} to ${after.volley.toFixed(2)} s`);
  await thaw();
  await until(() => !document.querySelector('.offer__label--oath'), undefined, 5_000);
  const left = await page.locator('.offer__label').count();
  await stand(1);
  await until((state) => state.offer === null, undefined, 10_000);
  await page.evaluate(() => {
    window.__HON_KIEM__.sim.state.wave.timer = 1e9;
  });
  check('a gift can still be taken after it', left === 3 && (await look()).gifts === before.gifts + 1);
  check('the oath is explained once', await told);

  // --- And kept in sight -----------------------------------------------------------------------------
  const sworn = await readPage(game, 'character', '.page-gift--oath');
  check('his own page says what he swore', sworn.length === 1 && sworn[0].includes('Khinh Sinh') && sworn[0].includes('health'), sworn.join());
  await dispose(game, 'the oath');
}

/** Chromium has no gamepad to plug in, so the page gets one that does as it is told. */
async function plugIn(page) {
  const NAMES = { south: 0, east: 1, west: 2, north: 3, l1: 4, r1: 5, l2: 6, r2: 7, select: 8, start: 9, r3: 11, up: 12, down: 13, left: 14, right: 15 };
  await page.evaluate(() => {
    const button = () => ({ pressed: false, touched: false, value: 0 });
    window.__RUMBLES__ = 0;
    window.__PAD__ = {
      id: 'Xbox Wireless Controller (STANDARD GAMEPAD)', index: 0, connected: true, mapping: 'standard', timestamp: 0,
      axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, button),
      vibrationActuator: { playEffect: async () => void window.__RUMBLES__++ },
    };
    navigator.getGamepads = () => [window.__PAD__, null, null, null];
  });
  const hold = (name, down) => page.evaluate(([at, pressed]) => void Object.assign(window.__PAD__.buttons[at], { pressed, value: Number(pressed) }), [NAMES[name], down]);
  const lean = (x, z) => page.evaluate((axes) => void (window.__PAD__.axes = axes), [x, z, 0, 0]);
  /** Down for as many pictures as the page needs to notice, however slowly it draws, and no longer: held down, it walks on. */
  const press = async (name) => {
    await page.evaluate(async (at) => {
      const drawn = () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
      const set = (pressed) => Object.assign(window.__PAD__.buttons[at], { pressed, value: Number(pressed) });
      set(true);
      await drawn();
      set(false);
      await drawn();
    }, NAMES[name]);
    await page.waitForTimeout(160);
  };
  return { hold, lean, press };
}

/** A gamepad from the title to the pause: what its buttons do, and that the page names them. */
async function playGamepad(game) {
  const { page, until, freezeWhen, thaw, shoot } = game;
  const { hold, lean, press } = await plugIn(page);
  const caps = () => page.evaluate(() => [...document.querySelectorAll('.key')].filter((key) => key.checkVisibility()).map((key) => key.textContent.trim() || key.getAttribute('aria-label')));
  const screen = () => page.evaluate(() => window.__HON_KIEM__.app.hud.get().screen);

  // --- The title -----------------------------------------------------------------------------------------
  await page.waitForTimeout(600);
  const keys = await caps();
  await press('down');
  const second = await page.evaluate(() => document.activeElement?.textContent);
  await shoot('gamepad-title');
  const named = await caps();
  check('a gamepad walks the title, and the caps change to its buttons', keys.includes('Esc') && second === 'Character' && named.includes('Menu') && !named.includes('Esc'), `${second}; ${named.join(' ')}`);
  await press('up');
  await press('south');
  await until((state) => state.phase === 'playing');
  await page.evaluate(() => {
    const { state, debug } = window.__HON_KIEM__.sim;
    state.wave.timer = 1e9;
    debug.setInvulnerable(true);
    for (const [archetype, tier] of [['crush', 3], ['slash', 4], ['pierce', 2]]) debug.grantBlade(archetype, tier);
  });

  // --- The fight -----------------------------------------------------------------------------------------
  const from = await page.evaluate(() => ({ x: window.__HON_KIEM__.sim.state.player.x, z: window.__HON_KIEM__.sim.state.player.z }));
  await lean(0.45, 0);
  await until((state, _, x) => state.player.x > x + 0.8, from.x);
  const strolls = await page.evaluate(() => Math.hypot(window.__HON_KIEM__.sim.state.player.vx, window.__HON_KIEM__.sim.state.player.vz));
  await lean(1, 0);
  await until((state, _, slow) => Math.hypot(state.player.vx, state.player.vz) > slow * 1.5, strolls);
  await lean(0, 0);
  check('the stick leads him, slowly or fast', strolls > 0.5, `${strolls.toFixed(1)} m/s at half way`);
  await hold('south', true);
  await until((state) => state.player.action === 'dash');
  await hold('south', false);
  await until((state) => state.player.action !== 'dash');
  const auto = await page.evaluate(() => window.__HON_KIEM__.sim.state.player.autoSlash);
  await press('r3');
  await until((state, _, was) => state.player.autoSlash !== was, auto);
  const formation = await page.evaluate(() => window.__HON_KIEM__.sim.state.formation.id);
  await press('east');
  await until((state, _, was) => state.formation.id !== was, formation);
  await page.evaluate(() => {
    const { debug, state } = window.__HON_KIEM__.sim;
    for (const side of [-1, 1]) debug.spawn('brute', state.player.x + side * 1.8, state.player.z - 1.2);
  });
  await hold('west', true);
  await until((state) => state.player.action === 'slash');
  await hold('west', false);
  await press('r1');
  await until((state) => state.volley.phase !== 'ready');
  await freezeWhen((state) => state.volley.phase !== 'ready' && state.enemies.length > 0);
  await shoot('gamepad-fight');
  await thaw();
  await page.waitForFunction(() => window.__RUMBLES__ > 0);
  check('its buttons dash, cut, throw the blades and change the formation, and it shakes with the blows', true, `${await page.evaluate(() => window.__RUMBLES__)} shakes`);

  // --- The pause ----------------------------------------------------------------------------------------
  await press('start');
  await page.locator('.hub-page:not([inert])').waitFor();
  await page.waitForTimeout(700);
  await shoot('gamepad-pause');
  await page.locator('.hub-return').focus();
  const dashes = await page.evaluate(() => window.__HON_KIEM__.sim.state.player.action);
  await hold('south', true);
  await until((_, api) => api.app.hud.get().screen === 'playing');
  await page.waitForTimeout(250);
  const after = await page.evaluate(() => window.__HON_KIEM__.sim.state.player.action);
  await hold('south', false);
  check('the button that closes the pause does not dash', after !== 'dash', `${dashes}, then ${after}`);
  await page.keyboard.press('KeyF');
  const back = (await caps()).includes('Space');
  await press('r3');
  const again = (await caps()).includes('RB');
  check('the caps follow whatever he plays with', back && again);
  await page.evaluate(() => void (window.__PAD__.connected = false));
  await page.waitForTimeout(400);
  check('the game stops when the gamepad is gone', (await screen()) === 'paused' && (await caps()).includes('Esc'));

  // --- The other maker -----------------------------------------------------------------------------------
  await page.evaluate(() => void Object.assign(window.__PAD__, { connected: true, index: 1, id: 'DualSense Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)' }));
  await press('down');
  await shoot('gamepad-shapes');
  const shapes = await caps();
  // The north button commands the fourth slot. The swordsman has three on the current layout.
  const fourth = await page.evaluate(() => window.__HON_KIEM__.app.input.buttons.has('north'));
  const expected = ['Cross', 'Square', 'Circle', 'R1', 'Options', ...(fourth ? ['Triangle'] : ['L1', 'R2'])];
  check('a PlayStation gamepad shows its own shapes', expected.every((name) => shapes.includes(name)), shapes.join(' '));
  await dispose(game, 'the gamepad');

  // --- A phone in a gamepad ------------------------------------------------------------------------------
  for (const phone of [[844, 390], [390, 844]]) {
    const { page, shoot } = await open({ phone });
    await plugIn(page);
    const lean = (x) => page.evaluate((x) => void (window.__PAD__.axes = [0, 0, x, 0]), x);
    const found = {};
    for (const [name, go] of Object.entries({
      title: () => {},
      settings: () => window.__HON_KIEM__.app.openSettings(),
      pause: () => (window.__HON_KIEM__.app.toTitle(), window.__HON_KIEM__.app.start(), window.__HON_KIEM__.app.pause()),
    })) {
      await page.evaluate(go);
      await page.waitForTimeout(1200);
      found[name] = await pressed(page, '.menu:not([inert])', lean);
      await shoot(`gamepad-finger-${name}-${phone[0]}`);
    }
    // His thumb is on the stick when the pause takes it away.
    await page.evaluate(() => (window.__HON_KIEM__.app.toTitle(), window.__HON_KIEM__.app.start()));
    await page.locator('.touch .stick').waitFor();
    await page.waitForTimeout(600);
    const back = await orphaned(page, '.touch .stick', () => page.evaluate(() => window.__HON_KIEM__.app.pause()), lean);
    await shoot(`gamepad-finger-gone-${phone[0]}`);
    check(`the gamepad gets its layout back when the control under a finger has gone at ${phone.join('x')}`, back);
    await page.close();
    const all = Object.values(found);
    // The lobby of a phone names no keys. The list in the settings does, and changes with the hand that plays.
    check(`nothing moves under a finger that takes over from the gamepad at ${phone.join('x')}`, all.every(({ count, moved }) => count > 2 && !moved.length) && found.settings.changed > 0, JSON.stringify(found));
  }
}

/** What the fight leaves on the stone, and how it wears away. */
async function playScars(game) {
  const { page, begin, until, freezeWhen, thaw, shoot } = game;
  await begin();
  await page.evaluate(() => {
    const { sim } = window.__HON_KIEM__;
    const drain = sim.drainEvents;
    sim.state.wave.timer = 1e9;
    sim.state.player.autoSlash = false;
    sim.debug.setInvulnerable(true);
    window.__FAKE__ = [];
    sim.drainEvents = () => [...drain(), ...window.__FAKE__.splice(0)];
    // Someone who only looks on, so that the camera keeps its distance.
    const id = sim.debug.spawn('brute', -3, -11);
    Object.assign(sim.state.enemies.find((e) => e.id === id), { speed: 0, cooldown: 1e6, hp: 1e6, maxHp: 1e6 });
  });
  await page.waitForTimeout(1500);
  /** Whether anything is on the ground, and how light and dark the stone is where the scars lie. */
  const lies = () => page.evaluate(() => window.__HON_KIEM__.app.ctx.scene.getObjectByName('vfx.scars').visible);
  const since = (seconds) => freezeWhen((state, _, wanted) => state.time - window.__SINCE__ > wanted, seconds, 60_000);
  const before = await lies();

  // --- By his own hand -------------------------------------------------------------------------------
  await page.evaluate(() => {
    const { state } = window.__HON_KIEM__.sim;
    Object.assign(state.player, { x: 1.5, z: 1, px: 1.5, pz: 1, vx: 0, vz: 0, facing: -1.2, home: false, action: 'idle', actionTime: 0, actionDuration: 0, combo: 1, nextCombo: 2, comboLeft: 30, calm: 0 });
  });
  await page.keyboard.press('KeyJ', { delay: 60 });
  await until((state) => state.player.action === 'slash');
  await until((state) => state.player.action !== 'slash');
  const cut = await lies();
  check('a third cut leaves a scar on the stone', !before && cut);

  // --- And by all the others --------------------------------------------------------------------------
  await page.evaluate(() => {
    const slash = (x, z, facing, form, range) => ({ type: 'slash', x, z, facing, combo: 2, form, range, halfAngle: 1.45, duration: 0.42, burst: false, drawn: false });
    window.__FAKE__.push(
      slash(-3.6, 2.4, 0.7, 'fall', 2.7),
      slash(3, -2.4, 0.4, 'whirl', 2.6),
      { type: 'bladeImpact', bladeId: 1, archetype: 'crush', x: 3.4, y: 0, z: 2.4, radius: 2.3 },
      { type: 'thunder', divine: true, fromX: -4, fromY: 14, fromZ: -1, x: -4, y: 0, z: -0.6 },
      { type: 'groundImpact', x: 0.2, z: 3.8, radius: 2.4, hostile: true },
    );
    window.__SINCE__ = window.__HON_KIEM__.sim.state.time;
  });
  await since(0.8);
  await shoot('scars-fresh');
  await thaw();
  await since(6);
  await shoot('scars-cold');
  const scars = await page.evaluate(() => {
    const { geometry } = window.__HON_KIEM__.app.ctx.scene.getObjectByName('vfx.scars');
    return { capacity: geometry.attributes.aPlace.count, drawn: geometry.instanceCount };
  });
  await thaw();
  await since(23);
  await thaw();
  await page.waitForTimeout(200);
  const after = await lies();
  // RingBatch draws the written prefix. One real cut and the five events above fill six slots.
  check('scars cool, stay for a while and wear away', scars.capacity === 48 && scars.drawn === 6 && !after, JSON.stringify({ ...scars, after }));
  await dispose(game, 'the scars');
}

/** Fire that meets his cut goes back to whoever spat it. */
async function playTurning(game) {
  const { page, begin, until, freezeWhen, thaw, shoot } = game;
  await begin();
  await page.evaluate(() => {
    const { sim } = window.__HON_KIEM__;
    const drain = sim.drainEvents;
    // Nobody comes unless called, and fire can hurt him.
    sim.state.wave.timer = 1e9;
    sim.debug.setInvulnerable(false);
    window.__FIRE__ = [];
    sim.drainEvents = () => {
      const events = drain();
      window.__FIRE__.push(...events.filter(({ type, source }) => ['boltTurned', 'returnEnd', 'slash', 'kill', 'playerHit'].includes(type) || (type === 'hit' && source === 'turned')));
      return events;
    };
  });
  const seen = (type) => page.evaluate((name) => window.__FIRE__.filter((e) => e.type === name), type);
  /** They stay where they are; the wisps spit as soon as they can. */
  const call = (foes) =>
    page.evaluate((list) => {
      const { state, debug } = window.__HON_KIEM__.sim;
      window.__FIRE__.length = 0;
      state.enemies.length = state.projectiles.length = 0;
      Object.assign(state.player, { x: 0, z: 0, vx: 0, vz: 0, facing: 0.2, home: false, calm: 0 });
      for (const [kind, x, z, hp] of list) {
        const id = debug.spawn(kind, x, z);
        Object.assign(state.enemies.find((e) => e.id === id), { anim: 'idle', animDuration: 0, speed: 0, cooldown: kind === 'wisp' ? 0 : 1e6, hp, maxHp: hp });
      }
    }, foes);
  /** Whether a bolt will be upon him within this many seconds. */
  const near = (state, _, seconds) => state.projectiles.some((bolt) => Math.hypot(bolt.x - state.player.x, bolt.z - state.player.z) < Math.hypot(bolt.vx, bolt.vz) * seconds);

  // --- By hand ---------------------------------------------------------------------------------
  const told = until(() => document.querySelector('.notes')?.textContent.includes('Đẩu Chuyển'), undefined, 30_000).then(() => true, () => false);
  await call([['wisp', 1.2, 6.6, 50]]);
  await freezeWhen(near, 0.36, 20_000);
  await page.keyboard.press('KeyJ');
  await thaw();
  await freezeWhen((state) => state.returned.some(({ age }) => age > 0.09), undefined, 10_000);
  await shoot('turned');
  await thaw();
  await until(() => window.__FIRE__.some(({ type }) => type === 'returnEnd'));
  await page.waitForTimeout(60);
  await shoot('turned-strikes');
  const [turned, ended, killed, hurt] = [await seen('boltTurned'), await seen('returnEnd'), await seen('kill'), await seen('playerHit')];
  check('a slash at the right moment sends the fire back, and the wisp goes out in it', turned.length === 1 && ended[0].hit && killed.length === 1 && killed[0].kind === 'wisp' && hurt.length === 0, `${turned.length} turned, ${killed.length} gone, ${hurt.length} wounds`);
  check('the turning of the Dipper is explained once', await told);

  // --- By the sword in its scabbard ----------------------------------------------------------------
  await call([]);
  await until((state) => state.player.home, undefined, 15_000);
  await call([['wisp', -5.4, 4.6, 1e5], ['wisp', -4.4, 5.8, 1e5]]);
  await page.evaluate(() => void (window.__HON_KIEM__.sim.state.player.home = true));
  await freezeWhen((state) => state.returned.some(({ age }) => age > 0.13), undefined, 20_000);
  await shoot('turned-drawn');
  await thaw();
  await until(() => window.__FIRE__.some(({ type }) => type === 'returnEnd'));
  const [cut] = await seen('slash');
  check('with his sword at home he answers fire by himself', cut.drawn && (await seen('hit')).length > 0, `drawn at ${(await seen('boltTurned'))[0].count} bolts`);
  await dispose(game, 'the turning of fire');
}

/** Hạ: willows, lotus and fireflies, and a warden who calls bamboo out of the pond in rows, three ways like a woven basket. */
async function playSummer(game) {
  const { page, begin, until, freezeWhen, thaw, shoot } = game;
  await page.getByRole('button', { name: 'Hạ, Summer' }).click();
  await until((state, api) => state.biome === 'summer' && api.app.env.blend === 1);
  await page.waitForTimeout(400);
  await shoot('summer-title');
  const there = () =>
    page.evaluate(() => {
      const seen = {};
      window.__HON_KIEM__.app.scene.traverse((mesh) => {
        // With the scenery all that grows in one season is one mesh, `garden_summer`, which has no count.
        if (/^(foliage_|lotus_bloom|garden_|motes)/.test(mesh.name)) seen[mesh.name] = mesh.visible ? (mesh.count ?? 1) : 0;
      });
      return seen;
    });
  const summer = await there();
  // Enter belongs to the button that has the focus.
  await page.evaluate(() => document.activeElement.blur());
  await begin();
  await page.evaluate(() => {
    const { sim } = window.__HON_KIEM__;
    sim.state.wave.timer = 1e9;
    Object.assign(sim.state.player, { x: 9.4, z: -7.4, vx: 0, vz: 0, facing: 2.6 });
  });
  await page.waitForTimeout(2600);
  await shoot('summer');
  check('willows hang over the pond, lotuses open and fireflies rise', summer.foliage_summer_a > 0 && summer.foliage_spring_a === 0 && (summer.lotus_bloom ?? summer.garden_summer) > 0 && summer.motes > 150, JSON.stringify(summer));

  // --- Thanh Trúc Trận --------------------------------------------------------------------------
  await page.evaluate(() => {
    const { sim } = window.__HON_KIEM__;
    Object.assign(sim.state.player, { x: 0, z: 1.5, autoSlash: false });
    sim.debug.gotoWave(5);
    sim.debug.omen(null);
  });
  await until((state, api) => state.boss !== null && !api.hud.get().entrance, undefined, 60_000);
  await page.evaluate(() => {
    const { sim } = window.__HON_KIEM__;
    const drain = sim.drainEvents;
    window.__BAMBOO__ = [];
    sim.drainEvents = () => {
      const events = drain();
      window.__BAMBOO__.push(...events.filter(({ type }) => type === 'artStrike'));
      return events;
    };
    sim.debug.hurtBoss(0.6);
  });
  await freezeWhen((state) => state.telegraphs.length > 2 && state.telegraphs.every((row) => row.shape === 'line' && row.time > 0.5), undefined, 60_000);
  await shoot('bamboo-warns');
  await thaw();
  await freezeWhen((state) => window.__BAMBOO__.length > 0 && state.telegraphs.length > 0 && state.telegraphs[0].time > 0.16, undefined, 20_000);
  await shoot('bamboo');
  const [strike] = await page.evaluate(() => window.__BAMBOO__.map(({ season, figures }) => ({ season, rows: figures.length })));
  check('the warden of summer calls rows of bamboo out of the pond', strike.season === 'summer' && strike.rows > 2, `${strike.rows} rows`);
  await thaw();
  await dispose(game, 'summer');
}

/** Phản Kiếm: one stroke as a blow falls turns it aside, from a claw to the sword of his own reflection. */
async function playParry(game) {
  const { page, begin, until, freezeWhen, thaw, shoot } = game;
  await begin();
  await page.evaluate(() => {
    const { sim } = window.__HON_KIEM__;
    const drain = sim.drainEvents;
    sim.state.wave.timer = 1e9;
    sim.debug.setInvulnerable(false);
    // Nothing but his sword, and only when told to.
    Object.assign(sim.state.player, { autoSlash: false });
    window.__CLASH__ = [];
    sim.drainEvents = () => {
      const events = drain();
      window.__CLASH__.push(...events.filter(({ type }) => ['guard', 'parry', 'playerHit', 'slash'].includes(type)));
      return events;
    };
  });
  const seen = (type) => page.evaluate((name) => window.__CLASH__.filter((e) => e.type === name), type);
  const call = (kind, x, z) =>
    page.evaluate(([name, atX, atZ]) => {
      const { state, debug } = window.__HON_KIEM__.sim;
      window.__CLASH__.length = 0;
      state.enemies.length = state.telegraphs.length = state.blades.length = 0;
      Object.assign(state.player, { x: 0, z: 0, vx: 0, vz: 0, facing: Math.atan2(atX, atZ), home: false, hp: state.player.maxHp });
      const id = debug.spawn(name, atX, atZ);
      Object.assign(state.enemies.find((e) => e.id === id), { anim: 'idle', animTime: 0, animDuration: 0, cooldown: 0, hp: 1e6, maxHp: 1e6 });
    }, [kind, x, z]);
  const due = (state, _, seconds) => state.player.threatId !== 0 && state.player.threatIn < seconds;

  // The light of the blades he has just lost goes out first.
  await page.evaluate(() => (window.__HON_KIEM__.sim.state.blades.length = 0));
  await page.waitForTimeout(1500);
  await call('husk', 1.1, 1.4);
  await freezeWhen(due, 0.36, 20_000);
  await shoot('parry-ring');
  await thaw();
  await freezeWhen(due, 0.14, 20_000);
  await page.keyboard.press('KeyJ');
  await thaw();
  await freezeWhen((state) => state.player.action === 'parry' && state.player.actionTime > 0.03, undefined, 10_000);
  await shoot('parry');
  const reels = await page.evaluate(() => window.__HON_KIEM__.sim.state.enemies[0].anim);
  const [turned, wounds] = [await seen('parry'), await seen('playerHit')];
  check('a stroke as the claw falls turns it aside, and the husk reels', turned.length === 1 && turned[0].attack === 'claw' && wounds.length === 0 && reels === 'stagger', `${turned.length} turned, ${wounds.length} wounds, ${reels}`);
  await thaw();
  await until((state) => state.player.action !== 'parry');

  await call('kasa', -3.4, 3.4);
  await freezeWhen((state) => state.enemies[0].attack === 'rush' && state.player.threatId !== 0 && state.player.threatIn < 0.14, undefined, 30_000);
  await page.keyboard.press('KeyJ');
  await thaw();
  await until(() => window.__CLASH__.some(({ type }) => type === 'parry' || type === 'playerHit'), undefined, 10_000);
  const [rush] = await seen('parry');
  check('and breaks the rush of an umbrella', rush?.attack === 'rush' && (await seen('playerHit')).length === 0);

  // --- Sword against sword ------------------------------------------------------------------------
  await until((state) => state.player.action !== 'parry');
  await page.evaluate(() => {
    const { sim } = window.__HON_KIEM__;
    sim.state.enemies.length = sim.state.blades.length = 0;
    // Who comes on the second pond visit is up to the seed, and with this one it is his reflection.
    sim.state.seed = 0;
    sim.debug.gotoWave(15);
    sim.debug.omen(null);
  });
  await until((_, api) => api.hud.get().entrance, undefined, 30_000);
  await until((state, api) => state.boss !== null && !api.hud.get().entrance, undefined, 60_000);
  await page.evaluate(() => {
    const { state } = window.__HON_KIEM__.sim;
    window.__CLASH__.length = 0;
    const lord = state.enemies.find((e) => e.id === state.boss.enemyId);
    Object.assign(lord, { hp: 1e7, maxHp: 1e7 });
    // Close by, so that he uses his sword.
    const follow = () => {
      if (window.__CLASH__.some(({ type }) => type === 'parry')) return;
      const away = Math.hypot(lord.x - state.player.x, lord.z - state.player.z);
      if (lord.attack === null && away > 2.2 && Math.hypot(lord.x, lord.z) < 12) Object.assign(state.player, { x: lord.x - ((lord.x - state.player.x) / away) * 2, z: lord.z - ((lord.z - state.player.z) / away) * 2 });
      state.player.hp = state.player.maxHp;
      state.blades.length = 0;
      requestAnimationFrame(follow);
    };
    follow();
  });
  await freezeWhen(due, 0.14, 60_000);
  await page.keyboard.press('KeyJ');
  await thaw();
  await freezeWhen((state) => state.player.action === 'parry' && state.player.actionTime > 0.03, undefined, 20_000);
  await shoot('parry-rival');
  const [clash] = await seen('parry');
  check('his reflection finds a sword in the way of its own', clash.attack === 'cut' || clash.attack === 'iai', clash.attack);
  await thaw();
  await dispose(game, 'the answering blade');
}

/** Song Liên: the lotus that wakes a bond, and what each of the four bonds does. */
async function playBonds(game) {
  const { page, begin, until, freezeWhen, thaw, shoot } = game;
  await begin();
  await page.evaluate(() => {
    const { sim } = window.__HON_KIEM__;
    const { state, debug } = sim;
    state.wave.timer = 1e9;
    state.player.autoSlash = false;
    debug.setInvulnerable(true);
    const drain = sim.drainEvents;
    window.__SEEN__ = [];
    sim.drainEvents = () => {
      const events = drain();
      window.__SEEN__.push(...events);
      return events;
    };
    window.__ONLY__ = (...ids) => {
      state.enemies.length = state.telegraphs.length = state.orbs.length = 0;
      for (const id of Object.keys(state.blessings)) state.blessings[id] = 0;
      for (const id of ids) debug.bless(id);
      Object.assign(state.player, { x: 0, z: 0, vx: 0, vz: 0, facing: 0.5, action: 'idle', hp: state.player.maxHp, mail: 0 });
      window.__SEEN__.length = 0;
    };
    window.__STAND__ = (kind, x, z, more = {}) => {
      const id = debug.spawn(kind, x, z);
      Object.assign(state.enemies.find((e) => e.id === id), { anim: 'idle', animTime: 0, animDuration: 0, cooldown: 1e6, y: 0, py: 0, hp: 1e4, maxHp: 1e4, speed: 0, ...more });
    };
  });
  const seen = (type) => page.evaluate((name) => window.__SEEN__.filter((event) => event.type === name), type);

  // --- The lotus with two gifts in it ----------------------------------------------------------------
  await page.evaluate(() => {
    window.__ONLY__('thunder', 'thunder', 'gale');
    window.__HON_KIEM__.sim.debug.offer();
  });
  await freezeWhen((state) => state.offer?.time > 2.6);
  await shoot('bond-offer');
  const labels = await page.evaluate(() => {
    const boxes = [...document.querySelectorAll('.offer__label')].map((label) => label.getBoundingClientRect());
    const apart = boxes.every((a, i) => boxes.every((b, j) => i === j || a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top));
    const inside = boxes.every(({ left, right, top, bottom }) => left >= 0 && right <= innerWidth && top >= 0 && bottom <= innerHeight);
    return { bonds: [...document.querySelectorAll('.offer__bond')].map((bond) => bond.textContent), fits: apart && inside };
  });
  check('one lotus tells which bond it would wake, and the labels still fit', labels.bonds.length === 1 && labels.bonds[0].includes('Phong Lôi') && labels.fits, labels.bonds.join());
  await thaw();
  await page.evaluate(() => {
    const { state } = window.__HON_KIEM__.sim;
    const { x, z } = state.offer.lotuses.find(({ blessing }) => blessing === 'gale');
    Object.assign(state.player, { x, z });
  });
  await until(() => window.__SEEN__.some((event) => event.type === 'bond'), undefined, 6_000);
  await page.evaluate(() => {
    const { state } = window.__HON_KIEM__.sim;
    window.__SINCE__ = state.time;
    // The choice has called the next wave.
    state.wave.timer = 1e9;
  });
  await freezeWhen((state) => state.time - window.__SINCE__ > 0.72);
  await shoot('bond-wakes');
  check('taking it wakes the bond', (await seen('bond'))[0]?.bond === 'storm');
  await thaw();
  await page.waitForTimeout(1500);

  // --- Phong Lôi --------------------------------------------------------------------------------------
  await page.evaluate(() => {
    window.__ONLY__('gale', 'gale', 'thunder', 'thunder');
    window.__STAND__('husk', 1.6, 2);
    window.__STAND__('husk', 3.6, 3.8);
    window.__STAND__('brute', -0.8, 4);
    window.__HON_KIEM__.sim.state.player.home = true;
  });
  await page.waitForTimeout(900);
  await page.keyboard.down('KeyS');
  await page.keyboard.down('KeyD');
  await page.keyboard.press('Space');
  await freezeWhen(() => window.__SEEN__.some((event) => event.type === 'thunder' && event.fromY > 9), undefined, 10_000);
  await shoot('bond-storm');
  await page.keyboard.up('KeyS');
  await page.keyboard.up('KeyD');
  const bolts = await seen('thunder');
  check('a dash calls lightning down, and it leaps on', bolts.length === 3 && bolts.filter(({ fromY }) => fromY > 9).length === 1, `${bolts.length} bolts`);
  await thaw();
  await page.waitForTimeout(600);

  // --- Nguyệt Kiếm --------------------------------------------------------------------------------------
  await page.evaluate(() => {
    const { state, debug } = window.__HON_KIEM__.sim;
    window.__ONLY__('moons', 'moons', 'swords', 'swords');
    for (const [archetype, tier] of [['slash', 3], ['pierce', 3], ['crush', 2]]) debug.grantBlade(archetype, tier);
    window.__STAND__('husk', 1, 2);
    window.__STAND__('brute', 2.6, 5);
    window.__STAND__('husk', -1.6, 4.6);
  });
  await page.waitForTimeout(1800);
  await page.evaluate(() => {
    const { state } = window.__HON_KIEM__.sim;
    state.soul.edge = 12;
    window.__SEEN__.length = 0;
    Object.assign(state.player, { home: false, nextCombo: 2, comboLeft: 9 });
  });
  await page.keyboard.press('KeyJ');
  await freezeWhen((state) => state.blades.filter(({ phase, phaseTime }) => phase === 'flight' && phaseTime > 0.14).length >= 2, undefined, 10_000);
  await shoot('bond-moonlit');
  check('the blades set out with the crescent', (await seen('crescent')).length === 1 && (await seen('volleyLaunch')).length === 1);
  await thaw();
  await until((state) => state.volley.phase === 'ready', undefined, 12_000);

  // --- Thủy Hỏa -----------------------------------------------------------------------------------------
  await page.evaluate(() => {
    const { sim } = window.__HON_KIEM__;
    window.__ONLY__('mirror', 'mirror', 'ember', 'ember');
    sim.state.blades.length = 0;
    sim.state.soul.fervor = 0.1;
    window.__STAND__('husk', 0.3, 1.2, { cooldown: 0, speed: 3 });
    // He steps aside at the last moment.
    const step = sim.step;
    sim.step = (input) => {
      const [foe] = sim.state.enemies;
      const late = foe?.anim === 'windup' && foe.animDuration - foe.animTime < 0.09;
      if (late && sim.state.still.restLeft === 0) Object.assign(sim.state.player, { dashBuffer: 0.2, dashCooldownLeft: 0 });
      step(input);
    };
  });
  await until((state) => state.still.left > 0, undefined, 20_000);
  await page.evaluate(() => (window.__SINCE__ = window.__HON_KIEM__.sim.state.time));
  await freezeWhen((state) => state.time - window.__SINCE__ > 0.42);
  await shoot('bond-tide');
  const fervor = await page.evaluate(() => window.__HON_KIEM__.sim.state.soul.fervor);
  check('still water stirs his fervor', fervor > 0.4, fervor.toFixed(2));
  await thaw();

  // --- Liên Giáp ----------------------------------------------------------------------------------------
  await page.evaluate(() => {
    const { state, debug } = window.__HON_KIEM__.sim;
    window.__ONLY__('lotus', 'lotus', 'bones', 'bones', 'bones');
    state.still.left = 0;
    state.still.restLeft = 1e6;
    state.player.hp = state.player.maxHp;
    state.player.mail = state.player.maxHp * 0.25;
    window.__STAND__('husk', 0.4, 1.4, { cooldown: 0.9, speed: 3 });
    debug.setInvulnerable(false);
  });
  await until((_, api) => api.hud.get().mail > 0);
  await freezeWhen(() => window.__SEEN__.some((event) => event.type === 'mailStruck'), undefined, 20_000);
  await shoot('bond-mail');
  const { hp, maxHp, mail } = await page.evaluate(() => window.__HON_KIEM__.sim.state.player);
  check('the petals take a blow, and his health is whole', hp === maxHp && mail > 0 && (await seen('playerHit')).length === 0, `${mail.toFixed(0)} left`);
  await page.evaluate(() => window.__HON_KIEM__.sim.debug.setInvulnerable(true));
  await thaw();
  await page.keyboard.press('Escape');
  await page.locator('.hub-groups button', { hasText: 'Character' }).click();
  await page.locator('.page-gift__bond').first().waitFor({ timeout: 5_000 * PATIENCE });
  await page.waitForTimeout(500);
  await shoot('bond-paused');
  // Both gifts say it, for either is half of it.
  const awake = await page.locator('.page-gift__bond').allTextContents();
  check('his own page tells what is awake', awake.length === 2 && awake.every((bond) => bond.startsWith('Liên Giáp')), awake.join());
  await dispose(game, 'the bonds');
}

/** Nhất Đao Lưỡng Đoạn: whoever falls by the edge of a blade falls in two. */
async function playHalves(game) {
  const { page, begin, until, freezeWhen, thaw, shoot } = game;
  await begin();
  await page.evaluate(() => {
    const { sim } = window.__HON_KIEM__;
    sim.state.wave.timer = 1e9;
    sim.state.blades.length = 0;
    Object.assign(sim.state.player, { autoSlash: false });
  });
  await page.waitForTimeout(1500);
  /** Puts them round him, on their last breath, and tells which of his three cuts comes next. */
  const call = (kind, places, combo) =>
    page.evaluate(([name, spots, next]) => {
      const { state, debug } = window.__HON_KIEM__.sim;
      state.enemies.length = state.telegraphs.length = state.blades.length = 0;
      Object.assign(state.player, { x: 0, z: 0, vx: 0, vz: 0, facing: 0.35, action: 'idle', home: false, nextCombo: next, comboLeft: 9 });
      for (const [x, z] of spots) {
        const id = debug.spawn(name, x, z);
        Object.assign(state.enemies.find((e) => e.id === id), { anim: 'idle', animTime: 0, animDuration: 0, cooldown: 9, hp: 1 });
      }
    }, [kind, places, combo]);
  const halves = () =>
    page.evaluate(() => {
      let seen = 0;
      window.__HON_KIEM__.app.scene.traverse((mesh) => {
        if (mesh.isMesh && mesh.material.customProgramCacheKey?.().endsWith('+halves')) seen++;
      });
      return seen;
    });
  const falling = (state, _, [count, seconds]) => state.enemies.filter((e) => e.anim === 'death' && e.animTime > seconds).length >= count;

  check('nobody is in two before the first cut', (await halves()) === 0);
  await call('husk', [[-0.9, 1.7], [0.6, 1.9], [1.9, 1]], 1);
  await page.waitForTimeout(250);
  await page.keyboard.press('KeyJ');
  await freezeWhen(falling, [3, 0.2], 10_000);
  await shoot('halves');
  const three = await halves();
  check('three husks fall in six halves', three === 6, `${three} halves`);
  await thaw();
  await until((state) => state.enemies.length === 0, undefined, 10_000);
  await page.waitForTimeout(200);
  check('nothing of them is left', (await halves()) === 0);

  await call('brute', [[0.8, 2]], 2);
  await page.waitForTimeout(250);
  await page.keyboard.press('KeyJ');
  await freezeWhen(falling, [1, 0.38], 10_000);
  await shoot('halves-brute');
  check('and so does a brute, from the shoulder down', (await halves()) === 2);
  await thaw();
  await until((state) => state.enemies.length === 0, undefined, 10_000);

  // --- More at once than there are halves for ----------------------------------------------------------
  await call('husk', [[-1.6, 1.1], [-1, 1.8], [-0.3, 1.5], [0.2, 2.2], [0.6, 1.5], [1.1, 2], [1.4, 1.3], [1.9, 0.7]], 0);
  await page.waitForTimeout(250);
  await page.keyboard.press('KeyJ');
  await freezeWhen(falling, [7, 0.12], 10_000);
  const [crowd, drawCalls] = [await halves(), await page.evaluate(() => window.__HON_KIEM__.hud.get().perf.calls)];
  await shoot('halves-crowd');
  check('in a crowd five fall in two and the others whole', crowd === 10 && drawCalls <= MAX_DRAW_CALLS, `${crowd} halves, ${drawCalls} draw calls`);
  await thaw();
  // One of them may have stood just out of his reach.
  await until((state) => state.enemies.every(({ anim }) => anim !== 'death'), undefined, 10_000);
  await dispose(game, 'the halves');
}

async function playGhosts(game) {
  const { page, begin, until, freezeWhen, thaw, shoot } = game;
  await begin();
  await until((state) => state.wave.phase === 'fighting');
  await until(() => !document.querySelector('.headline'));
  await page.evaluate(() => {
    const { sim } = window.__HON_KIEM__;
    const drain = sim.drainEvents;
    // Whoever cannot be hurt cannot be held either.
    sim.debug.setInvulnerable(false);
    window.__GHOSTS__ = [];
    sim.drainEvents = () => {
      const events = drain();
      // The husks of the wave stay where they rise.
      for (const enemy of sim.state.enemies) if (enemy.kind === 'husk') Object.assign(enemy, { speed: 0, cooldown: 1e6 });
      window.__GHOSTS__.push(...events.filter(({ type }) => ['grasp', 'seized', 'drain', 'freed', 'dredge', 'kill'].includes(type)));
      return events;
    };
  });
  /** One ghost, and nobody else but those given. */
  const face = (x, z, more = {}, others = []) =>
    page.evaluate(
      ([atX, atZ, given, crowd]) => {
        const { state, debug } = window.__HON_KIEM__.sim;
        state.enemies.length = state.orbs.length = state.telegraphs.length = state.shockwaves.length = window.__GHOSTS__.length = 0;
        Object.assign(state.player, { x: 0, z: 2, facing: Math.PI, autoSlash: false, hp: state.player.maxHp, heldBy: 0, dashCooldownLeft: 0 });
        const add = (kind, px, pz, fields) => {
          const id = debug.spawn(kind, px, pz);
          Object.assign(state.enemies.find((e) => e.id === id), { anim: 'idle', animDuration: 0, ...fields });
        };
        for (const [kind, px, pz] of crowd) add(kind, px, pz, { hp: 1e5, maxHp: 1e5, speed: 0, cooldown: 1e6 });
        add('mada', atX, atZ, { cooldown: 0, ...given });
      },
      [x, z, more, others],
    );
  const ghost = (test) => `(state) => { const g = state.enemies.find(({ kind }) => kind === 'mada'); return !!g && (${test}); }`;
  const freezeAs = (test) => freezeWhen(new Function(`return ${ghost(test)}`)(), undefined, 12_000);
  const events = (type) => page.evaluate((name) => window.__GHOSTS__.filter((e) => e.type === name), type);
  const label = () => saysOf(page, 'dash');

  // --- It comes and takes hold ------------------------------------------------------------------
  await face(-2.4, 1.4, { cooldown: 1e6, speed: 0.4 });
  await page.waitForTimeout(500);
  await freezeWhen(() => true);
  await shoot('ghost-swims');
  await thaw();
  const told = until(() => document.querySelector('.notes')?.textContent.includes('Ma Da'), undefined, 15_000).then(() => true, () => false);
  await face(3, 4.4);
  await freezeAs("g.anim === 'windup' && g.animTime > 0.72");
  await shoot('ghost-reaches');
  await thaw();
  await freezeAs("g.attack === 'drag' && g.animTime > 1.15");
  await page.waitForTimeout(120);
  await shoot('ghost-holds');
  const held = await label();
  const lost = (await events('drain')).length;
  await thaw();
  check('hands hold him fast, the HUD says how to get out, and the first time it is explained', held.includes('Tear free') && lost === 2 && (await told), `${held}, ${lost} pulls`);

  // --- He tears free, and ends it ------------------------------------------------------------------
  await page.keyboard.down('KeyA');
  await page.keyboard.press('Space');
  await freezeAs("g.anim === 'stagger' && g.animTime > 0.16");
  await shoot('ghost-torn');
  await thaw();
  await page.keyboard.up('KeyA');
  const [freed] = await events('freed');
  await until((state) => state.player.dashCooldownLeft === 0);
  await page.waitForTimeout(150);
  const open = await label();
  await page.keyboard.down('KeyD');
  await page.keyboard.press('Space');
  const ended = await until(() => window.__GHOSTS__.some(({ type }) => type === 'kill'), undefined, 5_000).then(() => true, () => false);
  await page.keyboard.up('KeyD');
  await freezeAs("g.anim === 'death' && g.animTime > 0.3");
  await shoot('ghost-fades');
  await thaw();
  check('a dash tears him free, and the next one is one flash', freed?.torn === true && open.includes('One flash') && ended, open);

  // --- Empty hands ----------------------------------------------------------------------------------
  await face(2.2, 3.2);
  await freezeAs("g.anim === 'windup' && g.animTime > 0.5");
  await page.evaluate(() => Object.assign(window.__HON_KIEM__.sim.state.player, { x: -2.6, z: 0.4 }));
  await thaw();
  await freezeAs("g.anim === 'recover' && g.animTime > 0.55");
  await shoot('ghost-gropes');
  await thaw();

  // --- A breaker throws it out of the water -----------------------------------------------------------
  await until((state) => state.volley.phase === 'ready' && state.blades.every((b) => b.phase === 'orbit' && b.evolveLeft === 0), undefined, 15_000);
  await page.evaluate(() => window.__HON_KIEM__.sim.state.blades.forEach((blade) => (blade.archetype = 'crush')));
  await face(1.8, -1.6, { cooldown: 1e6, speed: 0, hp: 1e5, maxHp: 1e5 }, [['brute', 0, -2.4]]);
  await until((state) => state.lockId !== 0);
  await page.keyboard.press('KeyE');
  await freezeAs("g.anim === 'stagger' && g.animTime > 0.7");
  await shoot('ghost-dredged');
  await thaw();
  check('a mountain breaker throws it out of the water', (await events('dredge')).length > 0);
  await dispose(game, 'the ghosts');
}

/** Whoever reels stands open, and a dash goes through them with one cut from the sheath. */
async function playIssen(game) {
  const { page, begin, until, freezeWhen, thaw, shoot } = game;
  await begin();
  await until((state) => state.wave.phase === 'fighting');
  await until(() => !document.querySelector('.headline'));
  await page.evaluate(() => {
    const { sim } = window.__HON_KIEM__;
    const drain = sim.drainEvents;
    window.__FLASHES__ = [];
    sim.drainEvents = () => {
      const events = drain();
      const told = events.filter((e) => e.type === 'issen' || e.type === 'issenLand' || e.type === 'dash' || (e.type === 'hit' && e.source === 'issen'));
      window.__FLASHES__.push(...told.map((e) => ({ ...e, at: sim.state.stats.time })));
      return events;
    };
  });
  /** Only these, and all of them reel. */
  const face = (prey) =>
    page.evaluate((list) => {
      const { state, debug } = window.__HON_KIEM__.sim;
      state.enemies.length = state.orbs.length = state.telegraphs.length = window.__FLASHES__.length = 0;
      Object.assign(state.player, { x: -1.5, z: 4.6, facing: 2.4, autoSlash: false, hp: state.player.maxHp, dashCooldownLeft: 0 });
      window.__PREY__ = list.map(([kind, x, z, seconds]) => {
        const id = debug.spawn(kind, x, z);
        Object.assign(state.enemies.find((e) => e.id === id), { anim: 'stagger', animTime: 0, animDuration: seconds, speed: 0, cooldown: 60 });
        return id;
      });
    }, prey);
  const flashes = (type) => page.evaluate((name) => window.__FLASHES__.filter((e) => e.type === name), type);
  const label = () => saysOf(page, 'dash');

  // --- An opening ----------------------------------------------------------------------------
  check('a dash is a dash as long as nobody reels', (await label()).includes('Dash'));
  const told = until(() => document.querySelector('.notes')?.textContent.includes('Nhất Thiểm'), undefined, 15_000).then(() => true, () => false);
  await face([['brute', 1.2, 2.4, 60]]);
  await until(() => window.__HON_KIEM__.hud.get().issen);
  await page.waitForTimeout(400);
  await shoot('issen-open');
  check('the HUD says when a dash would cut, and the first opening is explained', (await label()).includes('One flash') && (await told), await label());

  // --- Through it ----------------------------------------------------------------------------
  const { x, z } = await page.evaluate(() => window.__HON_KIEM__.sim.state.enemies[0]);
  await page.keyboard.press('Space');
  await freezeWhen((state) => state.player.action === 'issen' && state.player.actionTime > 0.13, undefined, 10_000);
  await shoot('issen-through');
  await thaw();
  await freezeWhen((state) => state.player.action === 'issen' && state.player.actionTime > 0.24, undefined, 10_000);
  await shoot('issen-sheath');
  await thaw();
  await until(() => window.__FLASHES__.some(({ type }) => type === 'issenLand'), undefined, 10_000);
  await page.waitForTimeout(190);
  await freezeWhen(() => true);
  await shoot('issen-lands');
  const after = await page.evaluate(() => {
    const { player, enemies } = window.__HON_KIEM__.sim.state;
    const prey = enemies.find((e) => e.id === window.__PREY__[0]);
    return { x: player.x, z: player.z, cooldown: player.dashCooldownLeft, severed: prey.severed, health: prey.hp / prey.maxHp };
  });
  await thaw();
  const [[off], [cut]] = [await flashes('issen'), await flashes('hit')];
  const beyond = Math.hypot(after.x - x, after.z - z);
  const past = (after.x + 1.5) * (x + 1.5) + (after.z - 4.6) * (z - 4.6) > (x + 1.5) ** 2 + (z - 4.6) ** 2;
  // The page may draw only now and then, so both times can be late by a frame.
  const wait = cut.at - off.at;
  check('he stands behind it before the cut tells', wait > 0.2 && past && beyond > 1.5, `${beyond.toFixed(1)} m past it, ${wait.toFixed(2)} s later`);
  check('the cut takes two fifths of a brute, and the dash is his again', after.health <= 0.61 && after.cooldown === 0 && after.severed, `${Math.round(after.health * 100)} % left`);

  // --- From one to the next --------------------------------------------------------------------
  await page.waitForTimeout(700);
  await face([['kasa', 0.4, 2.2, 60], ['toad', 2.4, -1.6, 60], ['kasa', 0.2, -6, 60]]);
  await page.waitForTimeout(250);
  // Whoever keeps pressing goes on as soon as the sword is home.
  for (let i = 0; i < 40 && (await flashes('issen')).length < 3; i++) {
    await page.keyboard.press('Space');
    await page.waitForTimeout(60);
  }
  await until(() => window.__FLASHES__.filter(({ type }) => type === 'issenLand').length >= 3, undefined, 10_000);
  await page.waitForTimeout(120);
  await shoot('issen-three');
  const fallen = await page.evaluate(() => window.__PREY__.filter((id) => !window.__HON_KIEM__.sim.state.enemies.some((e) => e.id === id && e.anim !== 'death')).length);
  check('one flash runs into the next, and fells umbrellas and toads', fallen === 3 && (await flashes('dash')).length === 0, `${fallen} of 3`);
  await dispose(game, 'the flashes');
}

/** Sword intent, and the ten thousand swords it calls: they rise, rain, and fall as one. */
async function playMyriad(game) {
  const { page, begin, until, freezeWhen, thaw, shoot } = game;
  await begin();
  await until((state) => state.wave.phase === 'fighting');
  await until(() => !document.querySelector('.headline'));
  await page.evaluate(() => {
    const { sim } = window.__HON_KIEM__;
    const drain = sim.drainEvents;
    window.__CALLS__ = [];
    sim.drainEvents = () => {
      const events = drain();
      window.__CALLS__.push(...events.filter((e) => /^(myriad|intentReady|playerHit)/.test(e.type) || (e.type === 'hit' && e.source === 'myriad')));
      return events;
    };
    const { state, debug } = sim;
    state.enemies.length = state.orbs.length = state.telegraphs.length = window.__CALLS__.length = 0;
    Object.assign(state.player, { x: 0, z: 2, facing: Math.PI, autoSlash: false, hp: state.player.maxHp });
    const crowd = [['brute', 1.4, -3.4], ['husk', -0.4, -4.6], ['husk', 3, -4.4], ['kasa', -3.2, -2], ['husk', 4.4, 0.4], ['toad', -4.6, 2.6], ['husk', -1.8, 5.4], ['husk', 2.6, 5]];
    for (const [kind, x, z] of crowd) {
      const id = debug.spawn(kind, x, z);
      Object.assign(state.enemies.find((e) => e.id === id), { anim: 'idle', animDuration: 0, speed: 0.3, cooldown: 1e6, hp: 5e3, maxHp: 5e3 });
    }
  });
  const events = (type) => page.evaluate((name) => window.__CALLS__.filter((e) => e.type === name), type);
  const prompt = () => page.evaluate(() => document.querySelector('.tower-call').dataset.ready);
  const gauge = () => page.getByRole('meter', { name: 'Sword intent' }).getAttribute('aria-valuetext');

  // --- Not yet, and then full ----------------------------------------------------------------------
  await page.evaluate(() => void (window.__HON_KIEM__.sim.state.intent.charge = 0.6));
  await page.keyboard.press('KeyX');
  await page.waitForTimeout(500);
  check('no sword answers before his intent is full', (await events('myriad')).length === 0 && (await prompt()) === 'false' && (await gauge()) === '60%', await gauge());
  const told = until(() => document.querySelector('.notes')?.textContent.includes('Kiếm Ý'), undefined, 15_000).then(() => true, () => false);
  // One soul is enough for the rest.
  await page.evaluate(() => {
    const { state, debug } = window.__HON_KIEM__.sim;
    state.intent.charge = 0.9999;
    const id = debug.spawn('husk', 0.4, 0.6);
    Object.assign(state.enemies.find((e) => e.id === id), { anim: 'idle', animDuration: 0, speed: 0, cooldown: 1e6, hp: 1 });
    state.player.autoSlash = true;
  });
  await until(() => window.__HON_KIEM__.hud.get().calls, undefined, 20_000);
  await page.evaluate(() => void (window.__HON_KIEM__.sim.state.player.autoSlash = false));
  await page.waitForTimeout(400);
  await shoot('myriad-ready');
  check('the last soul fills it, the HUD offers the call, and the first time it is explained', (await prompt()) === 'true' && (await gauge()) === 'Full' && (await told), await gauge());

  // --- They rise, rain, gather and fall ---------------------------------------------------------------
  // Without that protection, only the call itself keeps him safe.
  await page.evaluate(() => {
    const { sim } = window.__HON_KIEM__;
    sim.debug.setInvulnerable(false);
    window.__CALLS__.length = 0;
    for (const e of sim.state.enemies) if (e.kind !== 'toad') Object.assign(e, { cooldown: 0, speed: 1 });
  });
  await page.keyboard.press('KeyX');
  for (const [name, at] of [['rise', 0.6], ['rain', 1.9], ['gather', 3.3], ['fall', 3.55]]) {
    await freezeWhen((state, api, time) => state.myriad.time >= time, at, 15_000);
    await shoot(`myriad-${name}`);
    await thaw();
  }
  await until((state) => !state.myriad.active, undefined, 10_000);
  const [hits, falls] = [await events('hit'), await events('myriadFall')];
  const struck = new Set(hits.filter((e) => !e.crit).map((e) => e.enemyId)).size;
  const crushed = hits.filter((e) => e.crit).length;
  const before = await page.evaluate(() => {
    const calls = window.__CALLS__;
    const at = calls.findIndex((e) => e.type === 'myriadFall');
    return calls.slice(0, at).filter((e) => e.type === 'playerHit').length;
  });
  check('the rain finds everyone, and the great sword falls on the thick of them', struck >= 8 && falls.length === 1 && crushed >= 2, `${struck} struck by the rain, ${crushed} by the great sword`);
  check('nothing touches him while he calls', before === 0);
  check('his intent is spent, and the call is gone from the HUD', (await prompt()) === 'false' && (await page.evaluate(() => window.__HON_KIEM__.sim.state.intent.charge)) < 0.6);
  await dispose(game, 'the ten thousand swords');
}

/** Quỷ Môn: shut, open, broken in, and down with everything that came through it. */
async function playGate(game) {
  const { page, begin, until, freezeWhen, thaw, shoot } = game;
  await begin();
  await until((state) => state.wave.phase === 'fighting');
  await until(() => !document.querySelector('.headline'));
  await page.evaluate(() => {
    const { sim } = window.__HON_KIEM__;
    const drain = sim.drainEvents;
    window.__GATE__ = [];
    sim.drainEvents = () => {
      const events = drain();
      window.__GATE__.push(...events.filter(({ type }) => ['claim', 'kill', 'enemyHit', 'counter'].includes(type)));
      return events;
    };
  });
  /** One gate at the north end of the pond, and nobody else. */
  const plant = (more = {}) =>
    page.evaluate((given) => {
      const { state, debug } = window.__HON_KIEM__.sim;
      state.enemies.length = state.orbs.length = state.telegraphs.length = state.shockwaves.length = window.__GATE__.length = 0;
      Object.assign(state.player, { x: 1.4, z: -3.4, facing: Math.PI, autoSlash: false, hp: state.player.maxHp });
      const id = debug.spawn('gate', 0, -9.2);
      Object.assign(state.enemies.find((e) => e.id === id), given);
      window.__ID__ = id;
    }, more);

  // --- It rises ----------------------------------------------------------------------------
  const told = until(() => document.querySelector('.notes')?.textContent.includes('Quỷ Môn'), undefined, 15_000).then(() => true, () => false);
  await plant();
  await freezeWhen((state) => state.enemies[0].anim === 'idle' && state.enemies[0].animTime > 0.4, undefined, 10_000);
  await shoot('gate-shut');
  // From the threshold to the ridge, whoever fights it has it in the picture.
  const seen = await page.evaluate(() => {
    const { app, sim } = window.__HON_KIEM__;
    const { x, z, height } = sim.state.enemies[0];
    const v = app.camera.matrixWorldInverse.elements;
    const p = app.camera.projectionMatrix.elements;
    return [0.3, height].map((y) => {
      const [cx, cy, cz] = [0, 1, 2].map((i) => v[i] * x + v[i + 4] * y + v[i + 8] * z + v[i + 12]);
      return Math.max(Math.abs(p[0] * cx + p[8] * cz), Math.abs(p[5] * cy + p[9] * cz)) / -cz;
    });
  });
  const goal = await page.evaluate(() => document.querySelector('.tower-news').textContent);
  await thaw();
  check('a ghost gate rises where it can be seen whole, and is explained', seen.every((edge) => edge < 1) && goal.includes('Break the gate') && (await told), `${seen.map((edge) => edge.toFixed(2))} of the frame, "${goal}"`);

  // --- It opens ------------------------------------------------------------------------------
  await freezeWhen((state) => state.enemies[0].anim === 'windup' && state.enemies[0].animTime > 0.7, undefined, 10_000);
  await shoot('gate-draws-breath');
  await thaw();
  await freezeWhen((state) => state.enemies[0].anim === 'attack' && state.enemies[0].animTime > 0.12, undefined, 10_000);
  await shoot('gate-exhales');
  await thaw();
  await freezeWhen((state) => state.enemies.filter(({ bornOf }) => bornOf !== 0).length >= 3, undefined, 10_000);
  const drawCalls = await page.evaluate(() => window.__HON_KIEM__.hud.get().perf.calls);
  await shoot('gate-open');
  await thaw();
  check('its doors open and husks come out', drawCalls <= MAX_DRAW_CALLS, `${drawCalls} draw calls`);

  // --- It takes them back ------------------------------------------------------------------
  await page.evaluate(() => {
    const { state } = window.__HON_KIEM__.sim;
    Object.assign(state.player, { x: 1.4, z: -3.4, autoSlash: true });
    for (const enemy of state.enemies) if (enemy.bornOf) Object.assign(enemy, { hp: 1, x: 1.4 + 0.8 * Math.sin(enemy.id), z: -4.6 });
  });
  await until(() => window.__GATE__.some(({ type }) => type === 'claim'), undefined, 15_000);
  await page.waitForTimeout(250);
  await shoot('gate-claims');
  const kept = await page.evaluate(() => ({ belly: window.__HON_KIEM__.sim.state.enemies.find((e) => e.kind === 'gate').belly, claims: window.__GATE__.filter(({ type }) => type === 'claim').length }));
  check('what falls before it goes back to it', kept.belly > 0 && kept.belly === kept.claims, `${kept.belly} souls held`);

  // --- A breaker smashes it in ---------------------------------------------------------------
  await until((state) => state.volley.phase === 'ready' && state.blades.every((b) => b.phase === 'orbit' && b.evolveLeft === 0), undefined, 15_000);
  await page.evaluate(() => window.__HON_KIEM__.sim.state.blades.forEach((blade) => (blade.archetype = 'crush')));
  await plant({ anim: 'idle', animTime: 0, animDuration: 0, cooldown: 30, hp: 1e5, maxHp: 1e5, belly: 8 });
  await until((state) => state.lockId !== 0, undefined, 10_000);
  await page.keyboard.press('KeyE');
  await freezeWhen((state) => state.enemies[0].anim === 'stagger' && state.enemies[0].animTime > 0.25, undefined, 15_000);
  const { wounds } = await page.evaluate(() => window.__HON_KIEM__.sim.state.enemies[0]);
  await shoot('gate-broken-in');
  await thaw();
  check('mountain breakers smash its doors in', wounds >= 4, `${wounds} cracks`);

  // --- It falls ------------------------------------------------------------------------------
  await page.evaluate(() => {
    const { state, debug } = window.__HON_KIEM__.sim;
    const gate = state.enemies.find((e) => e.kind === 'gate');
    for (const at of [-2, 2]) debug.spawn('husk', at, -6);
    for (const enemy of state.enemies) if (enemy !== gate) enemy.bornOf = gate.id;
    gate.hp = 1;
    Object.assign(state.player, { x: 0.3, z: -6.9, autoSlash: true });
  });
  await until(() => window.__GATE__.some(({ type, kind }) => type === 'kill' && kind === 'gate'), undefined, 15_000);
  await freezeWhen((state) => state.enemies.some((e) => e.kind === 'gate' && e.anim === 'death' && e.animTime > 0.95), undefined, 10_000);
  const fallen = await page.evaluate(() => {
    const { state } = window.__HON_KIEM__.sim;
    return { souls: state.orbs.length, standing: state.enemies.filter(({ bornOf, anim }) => bornOf !== 0 && anim !== 'death').length };
  });
  await shoot('gate-falls');
  await thaw();
  check('it falls, frees what it held, and takes along whoever it let out', fallen.standing === 0, JSON.stringify(fallen));
  await until((state) => state.enemies.every((e) => e.kind !== 'gate'), undefined, 10_000);
  await dispose(game, 'the gate');
}

/** Whoever holds on to the dash rides a blade across the pond, and it shoots on when he leaps off. */
async function playRide(game) {
  const { page, begin, until, freezeWhen, thaw, shoot } = game;
  await begin();
  await page.evaluate(() => {
    const { sim } = window.__HON_KIEM__;
    const drain = sim.drainEvents;
    window.__RIDE__ = [];
    sim.drainEvents = () => {
      const events = drain();
      window.__RIDE__.push(...events.filter((e) => ['dash', 'rideStart', 'rideEnd', 'bladeReturn', 'volleyLaunch'].includes(e.type) || (e.type === 'hit' && e.source === 'ride')));
      return events;
    };
    sim.debug.setInvulnerable(true);
    // The first wave never comes: only who is set in his way.
    sim.state.wave.timer = 1e9;
    sim.state.blades.length = 0;
    for (const [family, tier] of [['pierce', 4], ['slash', 3], ['crush', 2], ['slash', 1], ['pierce', 2]]) sim.debug.grantBlade(family, tier);
  });
  /** At the west end of the pond, with these husks between him and the east. */
  const stand = (...husks) =>
    page.evaluate((list) => {
      const { state, debug } = window.__HON_KIEM__.sim;
      state.enemies.length = state.orbs.length = state.telegraphs.length = window.__RIDE__.length = 0;
      Object.assign(state.player, { x: -11, z: 1, vx: 0, vz: 0, facing: Math.PI / 2, autoSlash: false, hp: state.player.maxHp, dashCooldownLeft: 0 });
      window.__PREY__ = list.map(([x, z]) => {
        const id = debug.spawn('husk', x, z);
        Object.assign(state.enemies.find((e) => e.id === id), { anim: 'idle', animTime: 0, animDuration: 0, speed: 0, cooldown: 60, y: 0, hp: 1e5, maxHp: 1e5 });
        return id;
      });
    }, husks);
  const seen = (type) => page.evaluate((name) => window.__RIDE__.filter((e) => e.type === name), type);
  const label = () => saysOf(page, 'dash');
  await page.waitForTimeout(1200);

  // --- A dash, and a dash that is held ----------------------------------------------------------
  await tellOnly(page, 'ride');
  const told = until(() => document.querySelector('.notes')?.textContent.includes('Ngự Kiếm Phi Hành'), undefined, 20_000).then(() => true, () => false);
  await stand();
  await page.keyboard.down('KeyD');
  for (let i = 1; i <= 3; i++) {
    await page.evaluate(() => Object.assign(window.__HON_KIEM__.sim.state.player, { x: -11, dashCooldownLeft: 0 }));
    await page.keyboard.press('Space');
    await until((_state, _api, wanted) => window.__RIDE__.filter(({ type }) => type === 'dash').length >= wanted, i, 10_000);
    await until((state) => state.player.action !== 'dash', undefined, 10_000);
  }
  check('a dash that is let go stays a dash, and he is told what holding it does', (await seen('rideStart')).length === 0 && (await told));

  await stand([-2.5, 1.5], [6.5, 1.2]);
  await page.keyboard.down('Space');
  await freezeWhen((state) => state.player.action === 'ride' && state.player.actionTime > 0.1, undefined, 10_000);
  await shoot('ride-mount');
  await thaw();
  await freezeWhen((state) => state.player.action === 'ride' && state.player.x > -3.6, undefined, 10_000);
  const on = await page.evaluate(() => {
    const { player, blades, ride } = window.__HON_KIEM__.sim.state;
    const blade = blades.find(({ id }) => id === ride.bladeId);
    return { best: Math.max(...blades.map(({ tier }) => tier)) === blade.tier, under: Math.hypot(blade.x + blade.dx - player.x, blade.z + blade.dz - player.z), height: blade.y, speed: Math.hypot(player.vx, player.vz) };
  });
  await shoot('ride');
  check('he stands on his best blade, over the water and faster than he runs', on.best && on.under < 0.3 && on.height > 0.3 && on.speed > 10, `${on.speed.toFixed(1)} m/s, ${on.height.toFixed(2)} m up`);
  check('the HUD says that he rides', (await label()).includes('Riding'), await label());
  await thaw();

  // --- Through one, and at the next --------------------------------------------------------------
  // Time stands still until the key is up, or a slow machine lets him ride past the next one.
  await freezeWhen((state) => state.player.action === 'ride' && state.player.x > -0.5, undefined, 10_000);
  const rammed = await page.evaluate(() => {
    const [first] = window.__PREY__;
    return { hits: window.__RIDE__.filter((e) => e.type === 'hit' && e.enemyId === first).length, aside: window.__HON_KIEM__.sim.state.enemies.find(({ id }) => id === first).z - 1.5 };
  });
  check('whoever is in his way is struck once and thrown aside', rammed.hits === 1 && rammed.aside > 0.4, `${rammed.aside.toFixed(1)} m`);
  await page.keyboard.up('Space');
  await thaw();
  await freezeWhen((state) => state.blades.some(({ phase, phaseTime }) => phase === 'dart' && phaseTime > 0.13), undefined, 10_000);
  await shoot('ride-dart');
  await thaw();
  await until(() => window.__RIDE__.some(({ type }) => type === 'bladeReturn'), undefined, 10_000);
  const pierced = await page.evaluate(() => window.__RIDE__.filter((e) => e.type === 'hit' && e.enemyId === window.__PREY__[1]).length);
  const home = await page.evaluate(() => window.__HON_KIEM__.sim.state.blades.every(({ phase }) => phase === 'orbit'));
  check('the blade shoots on through the next one and comes home', pierced === 1 && home && (await seen('rideEnd'))[0]?.shoots === true);

  // --- Along the shore, and out of it into a volley -----------------------------------------------
  await stand([0, -4]);
  await page.keyboard.up('KeyD');
  await page.keyboard.down('KeyW');
  await page.keyboard.down('Space');
  await freezeWhen((state) => Math.abs(state.ride.lean) > 0.7 && Math.hypot(state.player.x, state.player.z) > 12, undefined, 10_000);
  await shoot('ride-shore');
  await thaw();
  await until((state) => state.player.action === 'ride' && state.player.actionTime > 1.3, undefined, 10_000);
  const shore = await page.evaluate(() => {
    const { vx, vz, x, z } = window.__HON_KIEM__.sim.state.player;
    return { speed: Math.hypot(vx, vz), out: Math.hypot(x, z) };
  });
  check('the shore turns him and does not stop him', shore.speed > 9 && shore.out < 15, `${shore.speed.toFixed(1)} m/s, ${shore.out.toFixed(1)} m out`);
  await page.keyboard.press('KeyE');
  await until(() => window.__RIDE__.some(({ type }) => type === 'volleyLaunch'), undefined, 10_000);
  const [volley] = await seen('volleyLaunch');
  await page.keyboard.up('Space');
  await page.keyboard.up('KeyW');
  check('a volley takes the blade from under his feet along', volley.count === 5 && (await seen('rideEnd'))[0]?.shoots === false, `${volley.count} blades`);
  await dispose(game, 'riding');
}

/** After his first boss a spirit crane comes, circles above him, and strikes down whoever is about to hit him from behind. */
async function playCrane(game) {
  const { page, begin, until, freezeWhen, thaw, shoot } = game;
  await begin();
  await page.evaluate(() => {
    const { sim } = window.__HON_KIEM__;
    const drain = sim.drainEvents;
    window.__CRANE__ = [];
    sim.drainEvents = () => {
      const events = drain();
      window.__CRANE__.push(...events.filter((e) => /^crane/.test(e.type) || (e.type === 'hit' && e.source === 'crane')));
      return events;
    };
    sim.debug.setInvulnerable(true);
    sim.state.wave.timer = 1e9;
    sim.state.blades.length = 0;
    for (const [family, tier] of [['pierce', 4], ['slash', 3], ['crush', 2]]) sim.debug.grantBlade(family, tier);
    Object.assign(sim.state.player, { x: 0, z: 0, vx: 0, vz: 0, facing: 0, autoSlash: false });
  });
  await page.waitForTimeout(800);
  const before = await page.evaluate(() => window.__HON_KIEM__.sim.state.crane.phase);

  // --- It comes, and stays with him ------------------------------------------------------------
  const told = until(() => document.querySelector('.notes')?.textContent.includes('Linh Hạc'), undefined, 20_000).then(() => true, () => false);
  await page.evaluate(() => {
    const { state } = window.__HON_KIEM__.sim;
    state.stats.bossKills = 1;
  });
  await freezeWhen((state) => state.crane.phase === 'soars' && state.crane.x > -4.4, undefined, 15_000);
  await shoot('crane-comes');
  await thaw();
  check('a crane comes when his first boss has fallen, and not before, and he is told', before === 'away' && (await told));
  await page.evaluate(() => (window.__HON_KIEM__.sim.state.crane.restLeft = 1e6));
  await until((state) => state.crane.y < 4.4, undefined, 15_000);
  const round = await page.evaluate(
    () =>
      new Promise((resolve) => {
        const { app, sim } = window.__HON_KIEM__;
        const { crane, player } = sim.state;
        const from = sim.state.time;
        const seen = { edge: 0, least: Infinity, most: 0, turned: 0 };
        const spot = app.camera.position.clone();
        let last = crane.heading;
        const look = () => {
          spot.set(crane.x, crane.y, crane.z).project(app.camera);
          const away = Math.hypot(crane.x - player.x, crane.z - player.z);
          Object.assign(seen, { edge: Math.max(seen.edge, Math.abs(spot.x), Math.abs(spot.y)), least: Math.min(seen.least, away), most: Math.max(seen.most, away), turned: seen.turned + Math.abs(crane.heading - last) });
          last = crane.heading;
          if (sim.state.time - from > 7) resolve(seen);
          else requestAnimationFrame(look);
        };
        look();
      }),
  );
  await shoot('crane');
  check('it circles round him and never leaves the picture', round.edge < 1 && round.least > 2.5 && round.most < 7 && round.turned > 5, `${round.least.toFixed(1)} to ${round.most.toFixed(1)} m away, ${(round.edge * 100).toFixed(0)}% of the way to the edge`);

  // --- Somebody at his back -----------------------------------------------------------------------
  /** One husk there, that means to strike, and the crane rested. */
  const threaten = (x, z) =>
    page.evaluate(
      ([atX, atZ]) => {
        const { state, debug } = window.__HON_KIEM__.sim;
        state.enemies.length = state.orbs.length = state.telegraphs.length = window.__CRANE__.length = state.blades.length = 0;
        Object.assign(state.player, { x: 0, z: 0, vx: 0, vz: 0, facing: 0, autoSlash: false });
        Object.assign(state.crane, { restLeft: 0, idleFor: 0 });
        return debug.spawn('husk', atX, atZ);
      },
      [x, z],
    );
  const foe = await threaten(-0.8, -4.5);
  await freezeWhen((state) => state.crane.phase === 'stoops' && state.crane.guards && state.crane.phaseTime > state.crane.arrives * 0.7, undefined, 20_000);
  await shoot('crane-stoops');
  await thaw();
  await freezeWhen((state) => state.crane.phase === 'strikes' && state.crane.phaseTime > 0.06, undefined, 10_000);
  await shoot('crane-strikes');
  const saved = await page.evaluate((id) => {
    const { enemies, telegraphs } = window.__HON_KIEM__.sim.state;
    const husk = enemies.find((e) => e.id === id);
    return { anim: husk?.anim ?? 'gone', warnings: telegraphs.length, hits: window.__CRANE__.filter((e) => e.type === 'hit' && e.enemyId === id).length, guards: window.__CRANE__.find(({ type }) => type === 'craneStrike')?.guards };
  }, foe);
  check('whoever winds up a blow at his back is struck down before it falls', saved.guards === true && saved.hits === 1 && ['stagger', 'death', 'gone'].includes(saved.anim), JSON.stringify(saved));
  await thaw();
  await until((state) => state.crane.phase === 'soars', undefined, 10_000);
  const rests = await page.evaluate(() => window.__HON_KIEM__.sim.state.crane.restLeft);
  check('then it is up again and rests', rests > 3, `${rests.toFixed(1)} s`);

  // --- It goes where he goes ----------------------------------------------------------------------
  await page.evaluate(() => {
    const { state, debug } = window.__HON_KIEM__.sim;
    state.enemies.length = state.orbs.length = state.telegraphs.length = 0;
    debug.grantBlade('pierce', 4);
    Object.assign(state.player, { x: -11, z: 1, vx: 0, vz: 0, facing: Math.PI / 2, dashCooldownLeft: 0 });
    state.crane.restLeft = 1e6;
  });
  await page.keyboard.down('KeyD');
  await page.keyboard.down('Space');
  await until((state) => state.player.action === 'ride' && state.player.x > 8, undefined, 10_000);
  await page.keyboard.up('Space');
  await page.keyboard.up('KeyD');
  await until((state) => Math.hypot(state.crane.x - state.player.x, state.crane.z - state.player.z) < 6.5, undefined, 10_000);
  check('it keeps up with him when he rides away', true);
  await dispose(game, 'the crane');
}

/** The Record of Ten Thousand Souls: a foe he knows, one he does not, what they do, his blades, and a run afterwards. */
async function playRecord(game) {
  const { page, begin, until, freezeWhen, thaw, shoot } = game;
  const enter = async () => {
    await page.locator('.lobby__groups button', { hasText: 'Records' }).click();
    await page.locator('.page-entry', { hasText: 'Thủy Thi' }).click();
    await page.getByRole('button', { name: 'See it up close' }).click();
    await until((state, api) => state.phase === 'gallery' && api.hud.get().screen === 'record');
  };
  const turnTo = (name) => page.locator('.record__contents').getByRole('button', { name }).click();
  const seat = () => page.evaluate(() => window.__HON_KIEM__.app.camera.position.toArray());
  const span = (a, b) => Math.hypot(...a.map((value, i) => value - b[i]));

  // --- Somebody who has been here before, but not far ------------------------------------------
  await page.evaluate(() => localStorage.setItem('hon-kiem.souls', JSON.stringify({ foes: { husk: 41, wisp: 7, kasa: 3, mada: 0 }, blades: { slash: 5, pierce: 2, crush: 0 } })));
  await page.reload({ waitUntil: 'load' });
  await until((_, api) => api.hud.get().screen === 'title', undefined, 60_000);
  await enter();
  await page.waitForTimeout(2200);
  await shoot('record');
  const first = await page.evaluate(() => {
    const { enemies, player } = window.__HON_KIEM__.sim.state;
    return { foes: enemies.map(({ kind }) => kind).join(), apart: Math.hypot(enemies[0].x - player.x, enemies[0].z - player.z), text: document.querySelector('.record__page').textContent, known: document.querySelectorAll('.record__entry[data-known="true"]').length };
  });
  check('the record opens from the page of records, and a foe stands beside the ronin', first.foes === 'husk' && first.apart > 1.2 && first.text.includes('41') && first.known === 4, `${first.known} met`);

  const front = await seat();
  await page.mouse.move(...spot(page, 780, 420));
  await page.mouse.down();
  await page.mouse.move(...spot(page, 1000, 380), { steps: 6 });
  await page.mouse.up();
  await page.waitForTimeout(900);
  const turned = await seat();
  await page.mouse.wheel(0, -500);
  await page.waitForTimeout(900);
  const near = await seat();
  check('it can be turned about and looked at from close by', span(front, turned) > 1.5 && Math.hypot(near[0], near[2]) < Math.hypot(turned[0], turned[2]) - 0.5, `${span(front, turned).toFixed(1)} m round`);

  // --- What they do, and that it does him no harm ------------------------------------------------
  await turnTo(/Ô Quỷ/);
  await until((state) => state.enemies[0]?.kind === 'kasa');
  await page.getByRole('button', { name: /show what it does/i }).click();
  await freezeWhen((state) => state.telegraphs.length > 0 && state.enemies[0].anim === 'windup' && state.enemies[0].animTime > state.enemies[0].animDuration * 0.75, undefined, 20_000);
  await shoot('record-moves');
  await thaw();
  await until((state) => state.enemies[0].anim === 'attack', undefined, 20_000);
  await turnTo(/Ma Da/);
  await page.getByRole('button', { name: /show what it does/i }).click();
  await until((state) => state.player.heldBy !== 0, undefined, 20_000);
  await until((state) => state.player.heldBy === 0, undefined, 10_000);
  const bout = await page.evaluate(() => {
    const { player, enemies, stats, phase } = window.__HON_KIEM__.sim.state;
    return { hp: player.hp === player.maxHp, foe: enemies[0].hp === enemies[0].maxHp, kills: stats.kills, phase };
  });
  check('they show what they do: he gets out of the way, and nobody is hurt', bout.hp && bout.foe && bout.kills === 0 && bout.phase === 'gallery');

  // --- Only heard of, and forged -------------------------------------------------------------------
  await turnTo(/Thạch Đăng Vệ/);
  await until((state, api) => state.enemies[0]?.kind === 'warden' && api.app.stillness.hearsay);
  await page.waitForTimeout(2600);
  await shoot('record-unknown');
  const rumour = await page.locator('.record__page').textContent();
  check('whoever he has not met is a drawing in ink, and does not show what it does', /floor 5/.test(rumour) && (await page.getByRole('button', { name: /show what it does/i }).count()) === 0);
  await turnTo('Moon sabre V');
  await until((state) => state.enemies.length === 0 && state.blades.length === 1 && state.blades[0].tier === 5);
  await page.waitForTimeout(2200);
  await shoot('record-blade');
  const relic = await page.locator('.record__page').textContent();
  check('a blade of tier V hangs over the pond, and its relic is named', /Thủy Nguyệt/.test(relic));

  // --- Out again, and into a run --------------------------------------------------------------------
  await page.keyboard.press('Escape');
  await until((state, api) => state.phase === 'title' && api.hud.get().screen === 'title');
  const left = await page.evaluate(() => {
    const { state } = window.__HON_KIEM__.sim;
    return state.enemies.length + state.telegraphs.length + state.orbs.length;
  });
  check('Escape closes the record and clears the pond', left === 0);
  // Under it there is the page that he came from.
  await page.keyboard.press('Escape');
  await page.locator('.hub-page').waitFor({ state: 'detached' });
  await page.waitForTimeout(700);
  await begin();
  await page.evaluate(() => {
    const { state, debug } = window.__HON_KIEM__.sim;
    state.wave.timer = 1e9;
    debug.spawn('toad', 9, 0);
    const id = debug.spawn('husk', state.player.x + 1.6, state.player.z);
    state.enemies.find((e) => e.id === id).hp = 1;
  });
  await until((_, api) => api.hud.get().souls.foes.husk === 42, undefined, 20_000);
  await page.keyboard.press('Escape');
  await until((_, api) => api.hud.get().screen === 'paused');
  const kept = await page.evaluate(() => JSON.parse(localStorage.getItem('hon-kiem.souls')));
  check('a run adds to the record, and it is kept', kept.foes.husk === 42 && kept.foes.toad === 0 && kept.blades.slash === 5 && kept.blades.crush === 3, JSON.stringify(kept.blades));
  await dispose(game, 'reading the record');
}

/** The warden, from his first blow to his fall, and the season that passes after it. */
async function playBoss(game) {
  const { page, begin, until, freezeWhen, thaw, shoot, framing } = game;
  await begin();
  await page.evaluate(() => window.__HON_KIEM__.sim.debug.gotoWave(5));
  await until((state) => state.boss !== null);
  // Its cleave is struck at close quarters; answer the windup with a volley.
  await until((state) => state.enemies.some((e) => e.id === state.boss?.enemyId && e.anim === 'windup' && e.attack === 'cleave' && state.volley.phase === 'ready'), undefined, 45_000);
  await page.keyboard.press('KeyE');
  await freezeWhen((state) => {
    const boss = state.enemies.find((e) => e.id === state.boss?.enemyId);
    return boss && state.telegraphs.length > 0 && boss.anim === 'windup' && boss.animTime > boss.animDuration * 0.75;
  }, undefined, 45_000);
  await shoot('boss-fight');
  check('boss telegraphs an attack', true);
  await thaw();
  await page.keyboard.down('KeyA');
  const framed = await framing(4);
  await page.keyboard.up('KeyA');
  check('camera keeps ronin and boss in view', framed > 0.95, `${Math.round(framed * 100)}% of frames`);
  await page.evaluate(() => window.__HON_KIEM__.sim.debug.hurtBoss(0.55));
  await until((state) => state.boss?.phase === 2);
  // The art of his season comes right after the roar.
  await freezeWhen((state) => {
    const boss = state.enemies.find((e) => e.id === state.boss?.enemyId);
    return boss?.attack === 'art' && boss.anim === 'attack' && boss.animTime > 1.3;
  });
  await shoot('boss-art');
  const art = await page.evaluate(() => document.querySelector('.boss__art')?.textContent ?? '');
  check('the warden calls on the art of his season, and the HUD names it', art.length > 0, art);
  await thaw();
  await freezeWhen((state) => state.projectiles.length > 14 || state.shockwaves.some((s) => s.hostile && s.radius > 3), undefined, 45_000);
  await shoot('boss-phase-2');
  check('boss enters its second phase', true);
  await thaw();

  // --- He falls, and the next season runs out over the pond -------------------------------
  await page.evaluate(() => window.__HON_KIEM__.sim.debug.hurtBoss(1));
  await until((state) => state.wave.phase === 'cleared');
  await freezeWhen((_, api) => api.app.env.blend > 0.36 && api.app.env.blend < 1);
  await shoot('passage');
  await thaw();
  await until((state) => state.offer !== null);
  const next = await page.evaluate(() => {
    const { app, sim } = window.__HON_KIEM__;
    return { biome: sim.state.biome, wave: sim.state.wave.number, settled: app.env.blend };
  });
  check('the season passes on once the warden has fallen, and lotuses open after it', next.biome === 'summer' && next.wave === 6 && next.settled > 0.95, JSON.stringify(next));
  await dispose(game, 'the boss');
}

/** On seed zero the second, third and fourth visits to the pond bring the rival, dragon and giant. */
const holds = (page, wave) =>
  page.evaluate((wave) => {
    const { debug, state } = window.__HON_KIEM__.sim;
    state.seed = 0;
    debug.gotoWave(wave);
    debug.omen(null);
  }, wave);

/** The ronin's reflection: its strip, its blades, its shadows and its fall. */
async function playRival(game) {
  const { page, begin, until, freezeWhen, thaw, shoot, framing } = game;
  await begin();
  await holds(page, 15);
  await until((state) => state.rival !== null);
  await freezeWhen((state) => state.enemies.some((e) => e.kind === 'rival' && e.anim === 'spawn' && e.animTime > 0.8));
  await shoot('rival-rises');
  await thaw();
  // It picks its attacks by itself, so they are photographed in whatever order they come: animation, attack, seconds into it.
  const moments = { 'rival-stance': ['windup', 'iai', 0.6], 'rival-iai': ['attack', 'iai', 0.12], 'rival-draws': ['windup', 'cut', 0.35], 'rival-cut': ['attack', 'cut', 0.07], 'rival-swarm': ['attack', 'swarm', 0.75], 'rival-reap': ['windup', 'reap', 0.6] };
  const left = { ...moments };
  const now = (state, _, left) => {
    const rival = state.enemies.find((e) => e.kind === 'rival');
    return rival && Object.keys(left).find((name) => rival.anim === left[name][0] && rival.attack === left[name][1] && rival.animTime > left[name][2]);
  };
  while (Object.keys(left).length > 0) {
    await freezeWhen(now, left, 60_000);
    const name = await page.evaluate(([source, value]) => new Function('state', 'api', 'arg', `return (${source})(state, api, arg)`)(window.__HON_KIEM__.sim.state, null, value), [now.toString(), left]);
    await shoot(name);
    delete left[name];
    await thaw();
  }
  await page.evaluate(() => window.__HON_KIEM__.sim.debug.hurtBoss(0.55));
  await freezeWhen((state) => state.enemies.some((e) => e.kind === 'rival' && e.attack === 'roar' && e.animTime > 1));
  await shoot('rival-awakens');
  await thaw();
  await freezeWhen((state) => state.enemies.some((e) => e.kind === 'rival' && e.anim === 'attack' && e.attack === 'art' && e.animTime > 0.85));
  await shoot('rival-shadows');
  await thaw();
  await freezeWhen((state) => state.enemies.some((e) => e.kind === 'rival' && e.anim === 'attack' && e.attack === 'art' && e.animTime > 1.36));
  await shoot('rival-shadow-rush');
  await thaw();
  await freezeWhen((state) => state.enemies.some((e) => e.kind === 'rival' && e.anim === 'attack' && e.attack === 'art' && e.animTime > 2.8));
  await shoot('rival-returns');
  await thaw();
  const framed = await framing(4);
  check('camera keeps ronin and rival in view', framed > 0.95, `${Math.round(framed * 100)}% of frames`);
  await page.evaluate(() => window.__HON_KIEM__.sim.debug.hurtBoss(1));
  await freezeWhen((state) => state.enemies.some((e) => e.kind === 'rival' && e.anim === 'death' && e.animTime > 1.3));
  await shoot('rival-falls');
  await thaw();
  await until((state) => state.wave.phase === 'cleared' && state.rival === null);
  await dispose(game, 'the rival');
}

/** Giao Long: it comes with a flood that breaks the ice, and calls up walls of water with one gap in each. */
async function playDragon(game) {
  const { page, begin, until, freezeWhen, thaw, shoot, framing } = game;
  await begin();
  await page.evaluate(() => window.__HON_KIEM__.sim.setBiome('winter'));
  await holds(page, 25);
  await until((state) => state.dragon !== null);
  const level = () => page.evaluate(() => window.__HON_KIEM__.app.env.uniforms.uWaterLevel.value);
  const dry = await level();
  const is = (state, _, [anim, attack, after]) => state.enemies.some((e) => e.kind === 'dragon' && e.anim === anim && (!attack || e.attack === attack) && e.animTime > after);
  const picture = async (name, ...moment) => {
    await freezeWhen(is, moment, 60_000);
    await shoot(name);
    await thaw();
  };
  await picture('dragon-rises', 'spawn', null, 1.5);
  await picture('dragon-swims', 'move', null, 0.4);
  const flooded = await level();
  // It is asked for its attacks one by one, by letting it long for just that one.
  const ask = (choice) =>
    page.evaluate((choice) => {
      const { state } = window.__HON_KIEM__.sim;
      const { mind } = state.enemies.find((e) => e.kind === 'dragon');
      mind.waited = ['bite', 'breach', 'coil', 'jets'].map((name) => (name === choice ? 1e6 : 1e-6));
    }, choice);
  await ask('bite');
  await picture('dragon-bites', 'windup', 'bite', 0.6);
  await ask('breach');
  await picture('dragon-breaches', 'attack', 'breach', 0.34);
  await ask('coil');
  await picture('dragon-coils', 'windup', 'coil', 1.2);
  await picture('dragon-winded', 'recover', 'coil', 0.5);
  await ask('jets');
  await picture('dragon-jets', 'attack', 'jets', 0.3);
  const framed = await framing(4);
  check('camera keeps ronin and dragon in view', framed > 0.95, `${Math.round(framed * 100)}% of frames`);
  await page.evaluate(() => window.__HON_KIEM__.sim.debug.hurtBoss(0.55));
  await picture('dragon-awakens', 'attack', 'roar', 0.7);
  await picture('dragon-floods', 'attack', 'art', 1.1);
  await picture('dragon-billows', 'attack', 'art', 2.3);
  await page.evaluate(() => window.__HON_KIEM__.sim.debug.hurtBoss(1));
  await picture('dragon-falls', 'death', null, 1.2);
  await until((state) => state.wave.phase === 'cleared' && state.dragon === null && state.billows.length === 0);
  await until((_, api, dry) => Math.abs(api.app.env.uniforms.uWaterLevel.value - dry) < 1e-3, dry);
  check('the flood comes and goes with the dragon', flooded > 0 && dry < 0, `${dry.toFixed(3)} m before, ${flooded.toFixed(3)} m with it`);
  await dispose(game, 'the dragon');
}

/** Cửu Vĩ Hồ: her nine tails, the maze in which only she herself is mirrored, and what a touch of steel does to her and to a shadow. */
async function playFox(game) {
  const { page, begin, until, freezeWhen, thaw, shoot, framing } = game;
  await begin();
  await page.evaluate(() => window.__HON_KIEM__.sim.setBiome('autumn'));
  await holds(page, 45);
  await until((state) => state.fox !== null);
  await page.evaluate(() => {
    const { sim } = window.__HON_KIEM__;
    const drain = sim.drainEvents;
    window.__FOX__ = [];
    sim.drainEvents = () => {
      const events = drain();
      window.__FOX__.push(...events.filter(({ type }) => ['tailLost', 'lash', 'mazeRise', 'denLeap', 'shadeCut', 'shadeBurst', 'foxFound'].includes(type)));
      return events;
    };
  });
  const heard = (type) => page.evaluate((type) => window.__FOX__.filter((event) => event.type === type).length, type);
  const is = (state, _, [anim, attack, after]) => state.enemies.some((e) => e.kind === 'fox' && e.anim === anim && (!attack || e.attack === attack) && e.animTime > after);
  const picture = async (name, ...moment) => {
    await freezeWhen(is, moment, 60_000);
    await shoot(name);
    await thaw();
  };
  await picture('fox-enters', 'spawn', null, 1.5);
  await until((state) => state.enemies.some((e) => e.kind === 'fox' && e.anim !== 'spawn'));

  // --- One attack after the other ------------------------------------------------------------------
  /** She waits until she is told, stands `far` from him in the middle of the stone, and then does nothing but this. */
  const ask = async (choice, far) => {
    await until((state) => state.enemies.some((e) => e.kind === 'fox' && (e.anim === 'idle' || e.anim === 'move')), undefined, 30_000);
    await page.evaluate(
      ([choice, far]) => {
        const { state } = window.__HON_KIEM__.sim;
        const fox = state.enemies.find((e) => e.kind === 'fox');
        const maze = choice === 'veil';
        Object.assign(fox, { x: 0, z: -far / 2, px: 0, pz: -far / 2, vx: 0, vz: 0, facing: 0 });
        Object.assign(fox.mind, { rest: 0, flitRest: 1e9, mazeRest: maze ? 0 : 1e9, waited: ['pounce', 'lash', 'fires'].map((name) => (name === choice ? 1e6 : 1e-6)) });
        Object.assign(state.player, { x: 0, z: far / 2, px: 0, pz: far / 2, vx: 0, vz: 0, facing: Math.PI, autoSlash: false, home: false });
      },
      [choice, far],
    );
  };
  /** Bones by their name in the figure that casts a shadow, which is she herself. */
  const tips = () =>
    page.evaluate(() => {
      const spots = [];
      window.__HON_KIEM__.app.scene.traverse((o) => {
        if (!o.isSkinnedMesh || !o.castShadow || !o.skeleton.getBoneByName('tail_1_1')) return;
        for (const bone of o.skeleton.bones) if (/^tail_\d_\d$/.test(bone.name) && !bone.children.some((c) => /^tail_\d_\d$/.test(c.name))) spots.push([bone.matrixWorld.elements[12], bone.matrixWorld.elements[13], bone.matrixWorld.elements[14]]);
      });
      return spots;
    });
  await ask('pounce', 6);
  await picture('fox-springs', 'attack', 'pounce', 0.2);
  await ask('lash', 4.5);
  await freezeWhen(is, ['attack', 'lash', 0.26], 60_000);
  await shoot('fox-lashes');
  const drawn = await tips();
  await thaw();
  await until((state) => state.enemies.some((e) => e.kind === 'fox' && e.anim === 'recover'));
  const struck = await heard('lash');
  check('her tails come down over her head, one strip after the other', struck === 3 && drawn.length === 9 && drawn.some(([, , z]) => z > 1.5), `${struck} strips, ${drawn.length} tails, the furthest at z = ${Math.max(...drawn.map(([, , z]) => z)).toFixed(1)}`);
  await ask('fires', 8);
  await freezeWhen((state) => state.projectiles.filter(({ kind }) => kind === 'foxfire').length >= 4, undefined, 60_000);
  await shoot('fox-fires');
  await thaw();
  const framed = await framing(4);
  check('camera keeps ronin and fox in view', framed > 0.95, `${Math.round(framed * 100)}% of frames`);
  await page.evaluate(() => {
    const { state } = window.__HON_KIEM__.sim;
    const fox = state.enemies.find((e) => e.kind === 'fox');
    fox.hp = Math.ceil((fox.maxHp * 7.5) / 9);
  });
  await until((state) => state.fox.tails === 8);
  check('with every ninth of her life one of her tails goes out', (await heard('tailLost')) === 1);

  // --- The maze ------------------------------------------------------------------------------------
  /** All of her that can be seen: where, whether the pond mirrors it, and where on the picture. */
  const foxes = () =>
    page.evaluate(() => {
      const { app, sim } = window.__HON_KIEM__;
      const { dens } = sim.state.fox.maze;
      const { projectionMatrix, matrixWorldInverse } = app.camera;
      const seen = [];
      app.scene.traverse((o) => {
        // Her likeness for those without a mirror hangs beside her, and is not shown to anybody who has one.
        if (!o.isSkinnedMesh || !o.visible || o.material.name === 'vfx.spirit' || !o.skeleton.getBoneByName('tail_1_1') || o.parent.scale.x < 0.5) return;
        const { x, z } = o.parent.position;
        const den = dens.find((each) => Math.hypot(each.x - x, each.z - z) < 0.2);
        const at = o.parent.position.clone().setY(0.9).applyMatrix4(matrixWorldInverse).applyMatrix4(projectionMatrix);
        // The mirror looks at a layer of its own.
        seen.push({ real: den?.real ?? null, mirrored: (o.layers.mask & 2) !== 0, x: at.x, y: at.y });
      });
      return seen;
    });
  const sits = (state, _, after) => state.fox?.maze?.time > after;
  await ask('veil', 5);
  await picture('fox-hides', 'windup', 'veil', 0.6);
  await freezeWhen(sits, 2.3, 60_000);
  await shoot('fox-maze');
  const maze = await foxes();
  check('she sits round the dais three times over, and the pond mirrors only her', maze.length === 3 && maze.every(({ real, mirrored }) => real !== null && real === mirrored) && maze.filter(({ real }) => real).length === 1, JSON.stringify(maze.map(({ real, mirrored }) => ({ real, mirrored }))));
  check('all of them can be seen at once', maze.every(({ x, y }) => Math.abs(x) < 0.95 && y > -0.95 && y < 0.95), maze.map(({ x, y }) => `${x.toFixed(2)}/${y.toFixed(2)}`).join(' '));
  /** He stands in front of a shadow or of herself, and strikes. */
  const strike = async (real) => {
    await page.evaluate((real) => {
      const { state } = window.__HON_KIEM__.sim;
      const den = state.fox.maze.dens.find((each) => each.real === real && each.gone < 0);
      const near = 1 - 1.7 / Math.hypot(den.x, den.z);
      Object.assign(state.player, { x: den.x * near, z: den.z * near, px: den.x * near, pz: den.z * near, vx: 0, vz: 0, facing: Math.atan2(den.x, den.z), action: 'idle', actionTime: 0, actionDuration: 0 });
      state.fox.maze.time = Math.min(state.fox.maze.time, 1.5);
    }, real);
    await thaw();
    await page.keyboard.press('KeyJ');
  };
  await strike(false);
  await until(() => window.__FOX__.some(({ type }) => type === 'shadeCut'), undefined, 10_000);
  await freezeWhen((state) => state.fox.maze?.dens.some(({ by, gone }) => by === 'steel' && gone > 0.5), undefined, 20_000);
  await shoot('fox-shade');
  await thaw();
  await until(() => window.__FOX__.some(({ type }) => type === 'shadeBurst'), undefined, 10_000);
  check('a shadow he strikes is nothing but fire, and bursts', (await heard('foxFound')) === 0);
  await strike(true);
  await until(() => window.__FOX__.some(({ type }) => type === 'foxFound'), undefined, 10_000);
  await freezeWhen(is, ['stagger', null, 0.3], 10_000);
  await shoot('fox-found');
  const found = await page.evaluate(() => {
    const { boss, fox } = window.__HON_KIEM__.sim.state;
    return { tails: fox.tails, kept: fox.maze?.dens.filter(({ gone }) => gone < 0).length ?? 0, phase: boss.phase };
  });
  await thaw();
  check('the one with a reflection is she: it costs her a tail and her balance, and the others go', found.tails === 7 && found.kept === 0, JSON.stringify(found));

  // --- In the second half, and her end ---------------------------------------------------------------
  await until((state) => state.enemies.some((e) => e.kind === 'fox' && (e.anim === 'idle' || e.anim === 'move')), undefined, 30_000);
  await page.evaluate(() => window.__HON_KIEM__.sim.debug.hurtBoss(0.4));
  await picture('fox-rages', 'attack', 'roar', 0.8);
  await freezeWhen(sits, 2.3, 60_000);
  await shoot('fox-maze-five');
  const more = await foxes();
  await thaw();
  check('later there are five of her, and still one reflection', more.length === 5 && more.filter(({ mirrored }) => mirrored).length === 1 && more.every(({ x, y }) => Math.abs(x) < 0.95 && Math.abs(y) < 0.95), more.map(({ x, y }) => `${x.toFixed(2)}/${y.toFixed(2)}`).join(' '));
  await page.evaluate(() => window.__HON_KIEM__.sim.debug.hurtBoss(1));
  await picture('fox-falls', 'death', null, 1.1);
  await until((state) => state.wave.phase === 'cleared' && state.fox === null, undefined, 30_000);
  const left = await page.evaluate(() => {
    let count = 0;
    window.__HON_KIEM__.app.scene.traverse((o) => (count += o.isSkinnedMesh && o.material.name !== 'vfx.spirit' && o.skeleton.getBoneByName('tail_1_1') && o.parent.scale.x > 0.5 ? 1 : 0));
    return count;
  });
  check('and nothing of her stays behind', left === 0);
  await dispose(game, 'the fox');
}

/** Vạn Cốt: he never leaves the end of the pond, but his hands, his jaws and the ribs he calls up reach everybody. */
async function playGiant(game) {
  const { page, begin, until, freezeWhen, thaw, shoot, framing } = game;
  await begin();
  await holds(page, 35);
  await until((state) => state.giant !== null);
  await page.evaluate(() => {
    const { sim } = window.__HON_KIEM__;
    const drain = sim.drainEvents;
    window.__GIANT__ = [];
    sim.drainEvents = () => {
      const events = drain();
      window.__GIANT__.push(...events.filter(({ type }) => ['cageRise', 'cageShut', 'cageFall', 'kneel', 'lastStroke'].includes(type)));
      return events;
    };
  });
  const is = (state, _, [anim, attack, after]) => state.enemies.some((e) => e.kind === 'giant' && e.anim === anim && (!attack || e.attack === attack) && e.animTime > after);
  const picture = async (name, ...moment) => {
    await freezeWhen(is, moment, 60_000);
    await shoot(name);
    await thaw();
  };
  await picture('giant-gathers', 'spawn', null, 0.8);
  await picture('giant-rises', 'spawn', null, 1.8);

  // --- One attack after the other, with the ronin where each of them is meant for ----------------
  /** He waits until he is told, and then does nothing but this. */
  const ask = async (choice, x, z) => {
    await until((state) => state.enemies.some((e) => e.kind === 'giant' && e.anim === 'idle'), undefined, 30_000);
    await page.evaluate(
      ([choice, x, z]) => {
        const { state } = window.__HON_KIEM__.sim;
        const { mind } = state.enemies.find((e) => e.kind === 'giant');
        mind.waited = ['palm', 'dig', 'sweep', 'clap', 'gnaw', 'spit'].map((name) => (name === choice ? 1e6 : 1e-6));
        mind.rest = 0;
        Object.assign(state.player, { x, z, px: x, pz: z, vx: 0, vz: 0 });
      },
      [choice, x, z],
    );
  };
  /** Where the bones of a hand are drawn, and where the rules have what can be struck. */
  const apart = () =>
    page.evaluate(() => {
      const { app, sim } = window.__HON_KIEM__;
      const lord = sim.state.enemies.find((e) => e.kind === 'giant');
      let away = Infinity;
      app.scene.traverse((o) => {
        if (!o.isBone || (o.name !== 'finger_L20' && o.name !== 'finger_R20')) return;
        const { elements } = o.matrixWorld;
        away = Math.min(away, Math.hypot(elements[12] - lord.x, elements[14] - lord.z));
      });
      return { away, part: sim.state.giant.part };
    });
  await ask('palm', 2.5, -2.5);
  await picture('giant-palm-warns', 'windup', 'palm', 0.95);
  await freezeWhen(is, ['recover', 'palm', 0.3], 60_000);
  const palm = await apart();
  await shoot('giant-palm-lies');
  await thaw();
  check('the hand that lies there is where it can be struck', palm.part === 'hand' && palm.away < 1.6, `${palm.away.toFixed(2)} m apart`);
  await ask('dig', -3, 2);
  await picture('giant-digs', 'attack', 'dig', 0.03);
  await ask('sweep', 1.5, -3);
  await picture('giant-sweeps', 'attack', 'sweep', 0.28);
  await ask('clap', 0.5, -2.5);
  await picture('giant-claps', 'attack', 'clap', 0.02);
  await ask('gnaw', 1, -5.5);
  await picture('giant-bites', 'attack', 'gnaw', 0.03);
  await ask('spit', -2, 2);
  await picture('giant-spits', 'attack', 'spit', 0.45);
  const framed = await framing(4, { x: 0, y: 6, z: -10.5 });
  check('camera keeps ronin and giant in view', framed > 0.95, `${Math.round(framed * 100)}% of frames`);

  // --- The second half: ribs come out of the ground round him -------------------------------------
  await page.evaluate(() => {
    const { debug, state } = window.__HON_KIEM__.sim;
    debug.hurtBoss(0.55);
    Object.assign(state.player, { x: 0, z: 0, px: 0, pz: 0, vx: 0, vz: 0 });
  });
  await picture('giant-awakens', 'attack', 'roar', 0.7);
  await freezeWhen((state) => (state.giant.cage?.time ?? 0) > 1, undefined, 60_000);
  const ribs = await page.evaluate(() => {
    const { app, sim } = window.__HON_KIEM__;
    const { cage } = sim.state.giant;
    const meshes = [];
    app.scene.traverse((o) => o.isInstancedMesh && o.visible && o.count >= 12 && meshes.push(o));
    // The one whose instances all stand on the rim of the cage.
    const feet = meshes.map(({ count, instanceMatrix: { array } }) => Array.from({ length: count }, (_, i) => [array[i * 16 + 12] - cage.x, array[i * 16 + 14] - cage.z])).find((all) => all.every(([x, z]) => Math.abs(Math.hypot(x, z) - cage.radius) < 0.3));
    const turn = (a) => Math.abs(Math.atan2(Math.sin(a), Math.cos(a)));
    return feet && { count: feet.length, gap: Math.min(...feet.map(([x, z]) => turn(Math.atan2(x, z) - cage.gap))) * cage.radius };
  });
  await shoot('giant-cage');
  await thaw();
  check('ribs stand round him, with room for one way out', ribs?.count >= 12 && ribs.gap > 1.8, ribs && `${ribs.count} ribs, ${ribs.gap.toFixed(1)} m from the middle of the gap to the next`);
  await until(() => window.__GIANT__.some(({ type }) => type === 'cageShut'), undefined, 20_000);
  await freezeWhen(() => window.__GIANT__.filter(({ type }) => type === 'cageShut').length > 1, undefined, 30_000);
  await shoot('giant-cage-shuts');
  await thaw();
  await picture('giant-spent', 'recover', 'art', 0.7);

  // --- The last stroke, and all his bones fall back into the pond ---------------------------------
  await until((state) => state.enemies.some((e) => e.kind === 'giant' && e.anim === 'idle'), undefined, 30_000);
  await page.evaluate(() => {
    const { state } = window.__HON_KIEM__.sim;
    const lord = state.enemies.find((e) => e.kind === 'giant');
    Object.assign(lord.mind, { rest: 1e9, artRest: 1e9 });
    lord.hp = 1;
    state.enemies.length = 0;
    state.enemies.push(lord);
    // His breast is all there is to go for now, so the ronin wades out to him.
    Object.assign(state.player, { x: 0.3, z: -8.6, px: 0.3, pz: -8.6, vx: 0, vz: 0, facing: Math.PI, autoSlash: false, home: false });
  });
  await page.keyboard.down('KeyJ');
  await until((state) => state.enemies.some((e) => e.kneels > 0), undefined, 20_000);
  await page.keyboard.up('KeyJ');
  await page.evaluate(() => Object.assign(window.__HON_KIEM__.sim.state.player, { x: -2.2, z: -2.4, px: -2.2, pz: -2.4, vx: 0, vz: 0 }));
  await freezeWhen((state) => state.enemies.some((e) => e.kneels > 0 && e.kneels < 3.8), undefined, 10_000);
  await shoot('giant-kneels');
  await thaw();
  for (const key of ['KeyW', 'KeyD']) await page.keyboard.down(key);
  await page.waitForTimeout(30);
  await page.keyboard.press('Space');
  for (const key of ['KeyW', 'KeyD']) await page.keyboard.up(key);
  await freezeWhen((state) => state.player.action === 'issen' && state.player.actionTime > 0.27, undefined, 10_000);
  await shoot('giant-past');
  await thaw();
  await picture('giant-splits', 'death', null, 0.5);
  await picture('giant-falls', 'death', null, 1.4);
  const struck = await page.evaluate(() => window.__GIANT__.map(({ type }) => type));
  check('his chin goes down on the stones, and the last stroke splits his skull', struck.includes('kneel') && struck.includes('lastStroke'));
  await until((state) => state.wave.phase === 'cleared' && state.giant === null && state.guard.lords.includes('giant'), undefined, 20_000);
  await dispose(game, 'the giant');
}

/** The three omens: lightning that is led onto enemies, a red moon, and a lantern that burns for the ronin alone. */
async function playOmens(game) {
  const { page, begin, until, freezeWhen, thaw, shoot } = game;
  await begin();
  /** Hangs one over the season, and waits until its front sets out. */
  const omen = async (id) => {
    await page.evaluate((name) => {
      const { state, debug } = window.__HON_KIEM__.sim;
      Object.assign(state.player, { x: 1.5, z: 7 });
      debug.omen(name);
    }, id);
    await until((_, api, name) => api.app.env.omen === name, id);
  };
  const settled = () => until((_, api) => api.app.env.blend === 1);

  // --- From the eleventh wave on there is one, and the HUD says which --------------------
  await page.evaluate(() => {
    const { sim } = window.__HON_KIEM__;
    const drain = sim.drainEvents;
    window.__SKY__ = [];
    sim.drainEvents = () => {
      const events = drain();
      for (const event of events) if (event.type === 'skyfall' || (event.type === 'hit' && event.source === 'sky')) window.__SKY__.push(event.type);
      return events;
    };
    sim.debug.gotoWave(10);
  });
  const quiet = await page.evaluate(() => window.__HON_KIEM__.sim.state.omen);
  await page.evaluate(() => window.__HON_KIEM__.sim.debug.gotoWave(11));
  const first = await page.evaluate(() => window.__HON_KIEM__.sim.state.omen?.id);
  await page.locator('.tower-news [data-omen]').waitFor({ timeout: 4_000 * PATIENCE });
  check('an omen comes with the third zone, and the HUD names it', quiet === null && Boolean(first), first);

  // --- Thunder rain --------------------------------------------------------------------
  await omen(first === 'storm' ? null : 'storm');
  if (first === 'storm') await omen('storm');
  await freezeWhen((_, api) => api.app.env.blend > 0.42 && api.app.env.blend < 1);
  await shoot('omen-storm-comes');
  await thaw();
  await settled();
  await freezeWhen((state) => state.telegraphs.some((t) => t.ownerId === state.omen.ownerId && t.time > 0.9));
  await shoot('omen-storm-mark');
  await page.evaluate(() => {
    const { state, debug } = window.__HON_KIEM__.sim;
    const mark = state.telegraphs.find((t) => t.ownerId === state.omen.ownerId);
    for (const [dx, dz] of [[0.6, 0.4], [-0.8, -0.3]]) {
      const id = debug.spawn('husk', mark.x + dx, mark.z + dz);
      // Already risen: nothing touches it before it is halfway out of the water.
      Object.assign(state.enemies.find((e) => e.id === id), { anim: 'idle', animDuration: 0 });
    }
    window.__SKY__.length = 0;
  });
  await thaw();
  await freezeWhen(() => window.__SKY__.includes('skyfall'));
  await shoot('omen-storm-strike');
  const struck = await page.evaluate(() => window.__SKY__.filter((type) => type === 'hit').length);
  check('lightning strikes enemies who stand where it comes down', struck >= 2, `${struck} struck`);
  await thaw();

  // --- Blood moon ----------------------------------------------------------------------
  await omen('blood');
  await settled();
  // From here the moon lies in the pond.
  await page.evaluate(() => void Object.assign(window.__HON_KIEM__.sim.state.player, { x: 2, z: -9.5 }));
  await page.waitForTimeout(1200);
  await until((state) => state.enemies.length > 2);
  await freezeWhen((state) => state.telegraphs.length > 0);
  await shoot('omen-blood');
  await thaw();

  // --- Eclipse ---------------------------------------------------------------------------
  await omen('eclipse');
  await settled();
  await freezeWhen((state) => !state.omen.lit);
  await shoot('omen-eclipse-dark');
  await page.evaluate(() => {
    const { state } = window.__HON_KIEM__.sim;
    const angle = Math.PI / 8 + (state.omen.lantern * Math.PI) / 4;
    Object.assign(state.player, { x: Math.sin(angle) * 5.6, z: Math.cos(angle) * 5.6 });
    state.omen.left = 60;
  });
  await thaw();
  await until((state) => state.omen.lit);
  await page.waitForTimeout(900);
  await page.locator('.tower-news [data-lit="true"]').waitFor({ timeout: 4_000 * PATIENCE });
  await shoot('omen-eclipse-lit');
  const before = await page.evaluate(() => {
    const { omen } = window.__HON_KIEM__.sim.state;
    omen.left = 0.01;
    return omen.lantern;
  });
  await until((state, _, from) => state.omen.lantern !== from, before);
  await page.waitForTimeout(420);
  await shoot('omen-eclipse-leap');
  check('one lantern burns during an eclipse, and its flame leaps on', true);
  await omen(null);
  await settled();
  await dispose(game, 'the omens');
}

/** Blessings, seasons, panels, and a graphics card that resets. */
async function playScreens(game) {
  const { page, begin, until, freezeWhen, thaw, shoot } = game;
  // The shadows and the reflection make theirs as they are drawn, and those are small.
  const awaited = await page.evaluate(() => window.__AWAITED__);
  check('the game does not stop for its shaders while it loads', awaited <= 20, `${awaited} waited for`);

  // --- The lobby in the windows of small and large laptops, and of a tablet ------------
  const size = page.viewportSize();
  const crowded = [];
  for (const [width, height] of [[1024, 768], [1280, 720], [1366, 650], [1440, 900], [1536, 730]]) {
    await page.setViewportSize({ width, height });
    const fits = await page.evaluate(() => {
      const boxes = [...document.querySelectorAll('.lobby__name, .lobby button')].map((part) => part.getBoundingClientRect());
      const apart = boxes.every((a, i) => boxes.every((b, j) => i === j || a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top));
      return boxes.length > 10 && apart && boxes.every(({ left, right, top, bottom }) => left >= 0 && right <= innerWidth && top >= 0 && bottom <= innerHeight);
    });
    if (!fits) crowded.push(`${width} by ${height}`);
  }
  await page.setViewportSize(size);
  check('the lobby fits in smaller windows', crowded.length === 0, crowded.join(', '));
  await begin();

  // --- Three lotuses, one of which he walks into ---------------------------------------
  await page.evaluate(() => {
    const { state, debug } = window.__HON_KIEM__.sim;
    state.player.x = state.player.z = 0;
    debug.offer();
  });
  await freezeWhen((state) => state.offer?.time > 1.8);
  await shoot('lotuses');
  const labels = await page.evaluate(() =>
    [...document.querySelectorAll('.offer__label')].map((label) => {
      const { left, right, top, bottom } = label.getBoundingClientRect();
      return { left, right, top, bottom, width: innerWidth, height: innerHeight };
    }),
  );
  const apart = labels.every((a, i) => labels.every((b, j) => i === j || a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top));
  const inside = labels.every(({ left, right, top, bottom, width, height }) => left >= 0 && right <= width && top >= 0 && bottom <= height);
  check('three lotuses open, and their labels fit on the screen', labels.length === 3 && apart && inside, apart ? '' : 'labels cover each other');
  await thaw();
  const promised = await page.evaluate(() => window.__HON_KIEM__.sim.state.offer.lotuses[1].blessing);
  await page.keyboard.down('KeyW');
  await until((state) => !state.offer || state.player.z < state.offer.lotuses[1].z + 0.7);
  await page.keyboard.up('KeyW');
  await until((state) => state.offer === null, undefined, 4_000);
  await page.waitForTimeout(550);
  await shoot('blessing');
  const shown = await readPage(game, 'character', '.page-gift');
  const received = await page.evaluate(() => window.__HON_KIEM__.sim.state.blessings);
  const total = Object.values(received).reduce((sum, level) => sum + level, 0);
  check('standing in a lotus takes its blessing, and his own page shows it', received[promised] === 1 && total === 1 && shown.length === 1, `${promised}: ${shown.join()}`);

  // Lightning and wind, on foes who stand still for it.
  await page.evaluate(() => {
    const { sim } = window.__HON_KIEM__;
    const { state, debug } = sim;
    const { x, z } = state.player;
    const drain = sim.drainEvents;
    window.__LEAPS__ = 0;
    sim.drainEvents = () => {
      const events = drain();
      window.__LEAPS__ += events.filter((event) => event.type === 'thunder').length;
      return events;
    };
    for (const id of ['thunder', 'thunder', 'gale']) debug.bless(id);
    for (const [dx, dz] of [[0.4, 1.8], [2.6, 3.2], [-2.4, 3.6]]) {
      const id = debug.spawn('husk', x + dx, z + dz);
      Object.assign(state.enemies.find((e) => e.id === id), { hp: 1e4, maxHp: 1e4 });
    }
    state.still.left = 1;
  });
  await freezeWhen(() => window.__LEAPS__ > 0, undefined, 15_000);
  await shoot('blessing-thunder');
  check('lightning leaps from one enemy to the next', true);
  await thaw();
  await page.evaluate(() => {
    for (const enemy of window.__HON_KIEM__.sim.state.enemies) enemy.hp = 1;
  });

  // --- Seasons through the number keys ----------------------------------------------
  for (const [key, biome] of [['Digit2', 'summer'], ['Digit3', 'autumn'], ['Digit4', 'winter'], ['Digit1', 'spring']]) {
    await page.keyboard.press(key);
    await until((state, _, want) => state.biome === want, biome);
    await page.waitForTimeout(2300);
    await shoot(`season-${biome}`);
  }
  check('season switcher', true, 'spring, summer, autumn, winter');

  // --- Interface -----------------------------------------------------------------------
  await page.keyboard.press('Backquote');
  await page.locator('.perf__fight').waitFor({ state: 'attached' });
  /** The panel, once every pass has been timed, or once it is clear that none will be. */
  const inspect = async () => {
    await until((_, api) => api.hud.get().perf.passes?.shadow.calls > 0 && (api.hud.get().perf.passes.scene.gpuMs !== null || !api.app.meter.timing));
    return page.evaluate(() => {
      const { perf, fight } = window.__HON_KIEM__.hud.get();
      const passes = Object.values(perf.passes);
      const sum = (key) => passes.reduce((total, pass) => total + pass[key], 0);
      return { ...perf, summed: { calls: sum('calls'), triangles: sum('triangles') }, gpuMs: perf.passes.scene.gpuMs === null ? null : sum('gpuMs'), rows: document.querySelectorAll('.perf__passes tbody tr').length, passes: passes.length, fight };
    });
  };
  const adds = ({ calls, triangles, summed, rows, passes }) => calls === summed.calls && triangles === summed.triangles && rows === passes;
  const told = ({ calls, triangles, passes, gpuMs }) => `${calls} calls and ${triangles} triangles in ${passes} passes, ${gpuMs === null ? 'no clock on this card' : `${gpuMs.toFixed(1)} ms on the card`}`;
  const inspected = await inspect();
  await shoot('performance-panel');
  check('the inspector knows what each pass costs, and together they are the whole frame', adds(inspected) && inspected.fight !== null, told(inspected));
  await page.keyboard.press('Escape');
  await until((_, api) => api.hud.get().screen === 'paused');
  const tick = await page.evaluate(() => window.__HON_KIEM__.sim.state.tick);
  await page.waitForTimeout(300);
  check('pause stops the simulation', tick === (await page.evaluate(() => window.__HON_KIEM__.sim.state.tick)));
  // The page is asked for a frame as often as the screen wants one, and draws few of them.
  const idle = await page.evaluate(async () => {
    const { app } = window.__HON_KIEM__;
    const { frame } = app;
    let [asked, drawn] = [0, 0];
    app.frame = (dt) => (drawn++, frame.call(app, dt));
    const from = performance.now();
    while (performance.now() - from < 2000) {
      await new Promise(requestAnimationFrame);
      asked++;
    }
    delete app.frame;
    const seconds = (performance.now() - from) / 1000;
    return { asked: asked / seconds, drawn: drawn / seconds };
  });
  check('and hardly anything is drawn meanwhile', idle.drawn > 0 && idle.drawn <= 17, `${idle.drawn.toFixed(1)} frames a second of ${idle.asked.toFixed(1)}`);
  await shoot('paused');
  await page.keyboard.press('Escape');
  await until((_, api) => api.hud.get().screen === 'playing');

  // --- A graphics card that resets --------------------------------------------------
  await page.evaluate(() => window.__HON_KIEM__.app.renderer.forceContextLoss());
  await until((_, api) => api.hud.get().screen === 'error');
  await page.waitForTimeout(300);
  await shoot('graphics-lost');
  const held = await page.evaluate(() => window.__HON_KIEM__.sim.state.tick);
  // Closed and opened again while there is no card that could lend it a clock.
  for (let i = 0; i < 2; i++) await page.keyboard.press('F3');
  await page.evaluate(() => window.__HON_KIEM__.app.renderer.forceContextRestore());
  await until((_, api) => api.hud.get().screen === 'paused');
  const waited = held === (await page.evaluate(() => window.__HON_KIEM__.sim.state.tick));
  await page.keyboard.press('Escape');
  await until((state, _, from) => state.tick > from + 60, held);
  await shoot('graphics-back');
  check('the run goes on after the graphics card resets', waited, 'paused in between');
  const again = await inspect();
  check('the inspector goes on as well', adds(again) && (again.gpuMs === null) === (inspected.gpuMs === null), told(again));
}

/**
 * A fall, the way on to the leaderboard, and waves without end. The run that goes on the board is one that he has
 * played himself: the board plays it again, so a shortcut anywhere in it would show.
 */
async function playLadder(game) {
  const { page, until, shoot } = game;
  await page.keyboard.press('Enter');
  await until((state) => state.phase === 'playing');
  // His hands are off the keys. Left alone, his blade would keep him alive for more than a minute.
  await until((state) => state.rank.points > 0, undefined, 60_000);
  await page.evaluate(() => window.__HON_KIEM__.app.toggleAuto());
  await until((_, api) => api.hud.get().screen === 'dead', undefined, 90_000);
  const field = page.getByLabel(/your name/i);
  await field.waitFor();
  await page.waitForTimeout(1800);
  await shoot('fallen');
  const { kept, fell } = await page.evaluate(() => ({ kept: JSON.parse(localStorage.getItem('hon-kiem.record'))?.wave, fell: window.__HON_KIEM__.sim.state.wave.number }));
  check('the farthest run is remembered', kept === fell, `wave ${kept}`);
  const downfall = await page.evaluate(() => window.__HON_KIEM__.hud.get().downfall);
  const recap = await page.locator('.fallen__figures').textContent();
  check('he is told who felled him', downfall?.share > 0 && /Felled by.*\w/.test(recap) && /Hurt most by/.test(recap) === downfall.share < 1, `${downfall?.by}, and ${downfall?.worst} did ${Math.round(downfall?.share * 100)} % of the harm`);
  // Entering a run in the real leaderboard is nothing for a check.
  if (!values.url) await signIn(game, field);

  // --- Waves without end ------------------------------------------------------------------
  await page.getByRole('button', { name: 'Rise again' }).click();
  await until((state) => state.phase === 'playing');
  await page.evaluate(() => {
    const { debug } = window.__HON_KIEM__.sim;
    debug.setInvulnerable(true);
    debug.gotoWave(44);
  });
  await page.locator('.tower-ring b', { hasText: '44' }).waitFor();
  const strength = await page.evaluate(async () => {
    const { sim } = window.__HON_KIEM__;
    const husk = () => {
      const id = sim.debug.spawn('husk', 9, 9);
      return sim.state.enemies.find((e) => e.id === id).maxHp;
    };
    const late = husk();
    sim.debug.gotoWave(1);
    return Math.round(late / husk());
  });
  check('waves go on without end, and enemies grow with them', strength > 50, `wave 44: ${strength} times the health of wave 1`);
}

async function signIn({ page, until, shoot }, field) {
  // --- He signs. The letters are also keys of the game -------------------------------------
  const before = await page.evaluate(() => ({ biome: window.__HON_KIEM__.sim.state.biome, sound: window.__HON_KIEM__.hud.get().settings.sound }));
  await field.click();
  await page.keyboard.type('Em 123 Kiếm');
  await page.keyboard.press('Enter');
  await until((_, api) => ['placed', 'refused'].includes(api.hud.get().entry.state), undefined, 60_000);
  const { entry, now } = await page.evaluate(() => ({ entry: window.__HON_KIEM__.hud.get().entry, now: { biome: window.__HON_KIEM__.sim.state.biome, sound: window.__HON_KIEM__.hud.get().settings.sound } }));
  check('the board plays the run again and gives it a place, and typing the name plays nothing', entry.standing?.all.place === 1 && JSON.stringify(now) === JSON.stringify(before), JSON.stringify(entry));
  await page.getByRole('button', { name: 'Leaderboard' }).click();
  await page.locator('.ladder__row--you', { hasText: 'Em 123 Kiếm' }).click();
  await page.locator('.ladder__blades li').first().waitFor();
  await page.getByRole('button', { name: 'This week' }).click();
  await until((_, api) => api.hud.get().ladder.span === 'week' && api.hud.get().ladder.state === 'ready');
  await page.locator('.ladder__row--you').click();
  await page.locator('.ladder__details').waitFor();
  await page.waitForTimeout(400);
  await shoot('leaderboard');
  check('the leaderboard shows it for all time and for this week, with the blades he fell with', await page.locator('.ladder__row--you').isVisible());

  // --- His own line -----------------------------------------------------------------------------
  await page.getByRole('button', { name: 'Your line' }).click();
  await field.fill('Em 124 Kiếm');
  await page.getByRole('button', { name: 'Change it' }).click();
  await until((_, api) => api.hud.get().own.state === 'done' && api.hud.get().ladder.board?.you?.name === 'Em 124 Kiếm');
  await page.getByRole('button', { name: /get a code/i }).click();
  await page.locator('.own__code').waitFor();
  await shoot('own-line');
  check('he can change his name and take his line to another device', true);
  await page.keyboard.press('Escape');
  await page.locator('.hub-page').waitFor({ state: 'detached' });

  // --- The next run needs no name -------------------------------------------------------------
  await page.getByRole('button', { name: 'Rise again' }).click();
  await until((state) => state.phase === 'playing');
  await until((state) => state.enemies.some((e) => e.anim === 'windup'));
  // It is no better than the last, so the board does not play it again.
  await page.evaluate(() => void (window.__HON_KIEM__.sim.state.player.hp = 1));
  await until((_, api) => api.hud.get().entry.state === 'placed');
  check('the next run is entered by itself', true);
}

/** The busiest moments of the game, in the order in which they are reached, and how many seconds each is looked at. */
const SCENES = {
  fight: {
    seconds: 3,
    async enter({ page }) {
      await page.evaluate(() => {
        const { sim } = window.__HON_KIEM__;
        const { x, z } = sim.state.player;
        for (let i = 0; i < 14; i++) sim.debug.spawn(i % 5 === 4 ? 'wisp' : i % 7 === 6 ? 'brute' : 'husk', x + Math.sin(i * 2.4) * 7, z + Math.cos(i * 2.4) * 7, ['aegis', 'volatile', 'shade'][i]);
        for (const side of [-3, 3]) sim.debug.spawn('toad', x + side, z - 5);
      });
      await page.waitForTimeout(1500);
    },
  },
  season: {
    seconds: 2,
    enter: ({ page }) =>
      page.evaluate(() => {
        const { biome } = window.__HON_KIEM__.sim.state;
        window.__HON_KIEM__.sim.setBiome(biome === 'winter' ? 'spring' : 'winter');
      }),
  },
  // Fifteen stalks of bamboo, with the wave among them.
  grove: {
    seconds: 3,
    async enter({ page, until }) {
      await page.evaluate(() => window.__HON_KIEM__.sim.debug.gotoWave(2));
      await until((state) => state.grove.stalks.length > 0 && state.grove.stalks.every(({ age }) => age > 1.5));
    },
  },
  boss: {
    seconds: 3,
    async enter({ page, until }) {
      await page.evaluate(() => window.__HON_KIEM__.sim.debug.gotoWave(5));
      await until((state) => state.boss !== null && state.enemies.some((e) => e.anim === 'windup'));
    },
  },
  // At its busiest: in its second phase, with shadows all over the pond.
  rival: {
    seconds: 3,
    async enter({ page, until }) {
      await holds(page, 15);
      await page.evaluate(() => window.__HON_KIEM__.sim.debug.hurtBoss(0.55));
      await until((state) => state.enemies.some((e) => e.anim === 'attack' && e.attack === 'art'));
    },
  },
  // With its flood, three walls of water and the splashes they throw up.
  dragon: {
    seconds: 3,
    async enter({ page, until }) {
      await holds(page, 25);
      await page.evaluate(() => window.__HON_KIEM__.sim.debug.hurtBoss(0.55));
      await until((state) => state.billows.length > 0);
    },
  },
  // All of its bones above the water, and a ring of ribs round him.
  giant: {
    seconds: 3,
    async enter({ page, until }) {
      await holds(page, 35);
      await page.evaluate(() => window.__HON_KIEM__.sim.debug.hurtBoss(0.55));
      await until((state) => state.giant?.cage);
    },
  },
  // Rain over a crowd, with lightning among it.
  storm: {
    seconds: 3,
    async enter({ page, until }) {
      await page.evaluate(() => {
        const { sim } = window.__HON_KIEM__;
        sim.debug.gotoWave(12);
        sim.debug.omen('storm');
        for (let i = 0; i < 10; i++) sim.debug.spawn(i % 5 === 4 ? 'wisp' : 'husk', Math.sin(i * 2.4) * 8, Math.cos(i * 2.4) * 8);
      });
      await until((_, api) => api.app.env.omen === 'storm' && api.app.env.blend === 1);
    },
  },
  // The ten thousand swords on top of all that, from the first to the great one.
  call: {
    seconds: 3.6,
    async enter({ page, until }) {
      await page.evaluate(() => void Object.assign(window.__HON_KIEM__.sim.state.intent, { charge: 1, ready: true }));
      await page.keyboard.press('KeyX');
      await until((state) => state.myriad.active);
    },
  },
};

/** Frame rate and draw calls in the thick of it. */
async function judgeSpeed(game) {
  await game.begin();
  for (const [name, { seconds, enter }] of Object.entries(SCENES)) {
    await enter(game);
    report.perf[name] = await game.measure(seconds);
  }
  const { fight, season, boss, rival, dragon, storm, call } = report.perf;
  const all = Object.values(report.perf);
  const calls = Math.max(...all.map((perf) => perf.calls));
  check('draw calls stay in budget', calls <= MAX_DRAW_CALLS, `${calls} of ${MAX_DRAW_CALLS}, including shadow, reflection and post passes`);
  const software = isSoftware();
  const slowest = Math.min(...all.map((perf) => perf.fps));
  check('frame rate', software || slowest >= 45, `${fight.fps} fps in a fight, ${season.fps} while the season passes, ${boss.fps} with the warden, ${rival.fps} with the rival, ${dragon.fps} with the dragon, ${storm.fps} in a storm, ${call.fps} under ten thousand swords${software ? ' (software rendering, not judged)' : ''}`);
}

const ROUNDS = 12;
const SHARP = { dpr: 2, seed: 2, scenes: ['fight', 'boss', 'dragon', 'storm'] };
const percent = (ratio) => `${ratio < 1 ? '' : '+'}${Math.round((ratio - 1) * 100)} %`;
const median = (list) => {
  const sorted = [...list].sort((a, b) => a - b);
  // Of an even number the two in the middle, or a busy machine would count against whoever is judged.
  return (sorted[(sorted.length - 1) >> 1] + sorted[sorted.length >> 1]) / 2;
};

/**
 * Some of these scenes on a sharp screen, where the pixels set the pace, and with no limit from the screen on top. How
 * long a frame takes there depends on whatever else uses the graphics card in that moment. So the other build is played
 * next to this one: in every scene the two take turns, a few frames each, and only what lies between them counts. Both
 * play the same run, or one would have to draw a storm where the other has a clear sky.
 */
async function judgeSharp(...played) {
  const games = played.filter(Boolean);
  const halt = ({ page }) => page.evaluate(() => cancelAnimationFrame(window.__HON_KIEM__.app.raf));
  const goOn = ({ page }) => page.evaluate(() => void (window.__HON_KIEM__.app.raf = requestAnimationFrame(window.__HON_KIEM__.app.tick)));
  /** Lets one of them go on for a moment, and says how long the card was busy with each frame. */
  const turn = ({ page }) =>
    page.evaluate(async () => {
      const { app } = window.__HON_KIEM__;
      const gl = app.renderer.getContext();
      // Reading a pixel back takes until everything before it is drawn. `gl.finish()` returns sooner in Chromium.
      const drawn = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
      drawn();
      const from = performance.now();
      app.raf = requestAnimationFrame(app.tick);
      let frames = 0;
      while (frames < 5 || performance.now() - from < 200) {
        await new Promise(requestAnimationFrame);
        frames++;
      }
      cancelAnimationFrame(app.raf);
      drawn();
      return (performance.now() - from) / frames;
    });
  report.sharp = {};
  await Promise.all(games.map((each) => each.begin()));
  await Promise.all(games.map(halt));
  for (const name of SHARP.scenes) {
    for (const each of games) {
      await each.prepare(SHARP.seed);
      await goOn(each);
      await SCENES[name].enter(each);
      await halt(each);
    }
    // Whoever has stood still for a while needs a moment to get going again.
    for (const each of games) await turn(each);
    const rounds = [];
    const ratio = () => (games[1] ? median(rounds.map(([own, other]) => own / other)) : null);
    // What looks too slow is looked at twice.
    while (rounds.length < ROUNDS || (rounds.length < ROUNDS * 2 && ratio() > SLOWER)) {
      const round = [];
      // Whoever comes second finds the card warmer, so they swap places.
      for (const which of rounds.length % 2 ? [1, 0] : [0, 1]) if (games[which]) round[which] = await turn(games[which]);
      rounds.push(round);
    }
    const [frameMs, againstMs] = [0, 1].map((which) => (games[which] ? median(rounds.map((round) => round[which])) : null));
    report.sharp[name] = { frameMs, againstMs, ratio: ratio(), rounds };
    console.log(`     ${name}: ${frameMs.toFixed(1)} ms a frame${games[1] ? ` against ${againstMs.toFixed(1)}, ${percent(ratio())}` : ''}`);
  }
  const all = Object.entries(report.sharp);
  const judged = Boolean(rival) && !isSoftware();
  check('a sharp screen is drawn no slower than before', !judged || all.every(([, { ratio }]) => ratio <= SLOWER), `${all.map(([name, { frameMs, ratio }]) => `${name} ${ratio ? percent(ratio) : `${frameMs.toFixed(1)} ms`}`).join(', ')}${judged ? '' : rival ? ' (software rendering, not judged)' : ' (nothing to compare it with, not judged)'}`);
}

/** A foe is called out of the book: alone, against the clock, and nothing else comes of it. */
async function playDuel(game) {
  const { page, until, shoot } = game;
  const hud = (key) => page.evaluate((name) => window.__HON_KIEM__.hud.get()[name], key);
  const enter = async (name) => {
    await page.locator('.record__contents').getByRole('button', { name }).click();
    await page.locator('.record').getByRole('button', { name: /cross swords/i }).click();
    await until((state, api) => state.duel !== null && api.hud.get().screen === 'playing');
  };
  await page.evaluate(() => {
    localStorage.setItem('hon-kiem.souls', JSON.stringify({ foes: { husk: 41, brute: 7, dragon: 1 }, blades: { slash: 3, pierce: 3, crush: 3 } }));
    localStorage.setItem('hon-kiem.record', JSON.stringify({ wave: 4, points: 60, time: 200 }));
  });
  await page.reload({ waitUntil: 'load' });
  await until((_, api) => api.hud.get().screen === 'title', undefined, 60_000);
  await page.locator('.lobby__groups button', { hasText: 'Records' }).click();
  await page.locator('.page-entry', { hasText: 'Thủy Thi' }).click();
  await page.getByRole('button', { name: 'See it up close' }).click();
  await until((_, api) => api.hud.get().screen === 'record');

  // --- Three stone brutes, and a clock ------------------------------------------------------------
  await enter(/Thạch Quỷ/);
  await until((state) => state.enemies.every(({ anim }) => anim !== 'spawn'));
  await page.evaluate(() => window.__HON_KIEM__.sim.debug.setInvulnerable(true));
  await page.waitForTimeout(1600);
  await shoot('duel');
  const begun = await page.evaluate(() => {
    const { app, sim } = window.__HON_KIEM__;
    const swords = [];
    app.scene.traverse((o) => o.name.startsWith('ring ') && swords.push(o.visible));
    return { foes: sim.state.enemies.map(({ kind }) => kind).join(), time: sim.state.duel.time, panel: document.querySelector('.tower-news')?.textContent ?? '', floors: document.querySelectorAll('.tower-ring g').length, swords: swords.length > 0 && swords.every(Boolean) };
  });
  check('those he calls out stand round him in a ring of swords, and the clock runs', /^brute(,brute)*$/.test(begun.foes) && begun.time > 0.5 && /Thạch Quỷ.*Good time/.test(begun.panel) && begun.floors === 0 && begun.swords, `${begun.foes}, ${begun.time.toFixed(1)} s`);

  await page.keyboard.press('Escape');
  await until((_, api) => api.hud.get().screen === 'paused');
  const stopped = await page.evaluate(() => window.__HON_KIEM__.sim.state.duel.time);
  await page.waitForTimeout(700);
  const still = await page.evaluate(() => window.__HON_KIEM__.sim.state.duel.time);
  check('the clock stands still while he pauses', still === stopped && (await page.getByRole('button', { name: /back to the book/i }).count()) === 1);
  await page.keyboard.press('Escape');

  // --- Won ---------------------------------------------------------------------------------------
  await page.evaluate(() => {
    for (const foe of window.__HON_KIEM__.sim.state.enemies) foe.hp = 1;
  });
  await until((_, api) => api.hud.get().screen === 'verdict', undefined, 30_000);
  await page.waitForTimeout(1500);
  await shoot('duel-won');
  const won = await page.evaluate(() => {
    const api = window.__HON_KIEM__;
    return { verdict: api.hud.get().verdict, kept: JSON.parse(localStorage.getItem('hon-kiem.duels') ?? '{}'), best: JSON.parse(localStorage.getItem('hon-kiem.record')), shown: api.hud.get().best.wave, text: document.querySelector('.verdict').textContent };
  });
  check('the last blow stops it, and time and marks are written down', won.verdict.marks.won && won.kept.brute?.time === won.verdict.time && /The duel is yours.*first time/.test(won.text), `${won.verdict.time} s`);
  check('a duel is no run: his farthest wave stays what it was', won.best.wave === 4 && won.best.points === 60 && won.shown === 4);

  // --- Again, and lost ----------------------------------------------------------------------------
  await page.getByRole('button', { name: 'Again', exact: true }).click();
  await until((state, api) => api.hud.get().screen === 'playing' && state.duel?.won === false && state.enemies.length === 3);
  await page.evaluate(() => {
    const { sim } = window.__HON_KIEM__;
    sim.debug.setInvulnerable(false);
    sim.state.player.hp = 1;
    sim.state.player.autoSlash = false;
  });
  await until((_, api) => api.hud.get().screen === 'verdict', undefined, 40_000);
  const lost = await hud('verdict');
  check('whoever falls keeps what he had shown', !lost.marks.won && lost.before.won && lost.best === won.verdict.time && (await hud('duels')).brute.time === won.verdict.time);
  await page.waitForTimeout(900);
  await page.getByRole('button', { name: /back to the book/i }).click();
  await until((state, api) => api.hud.get().screen === 'record' && state.enemies[0]?.kind === 'brute');
  const tally = await page.locator('.record__entry', { hasText: 'Thạch Quỷ' }).locator('.record__tally i[data-on="true"]').count();
  check('back on his page the book shows the marks', tally >= 1 && (await page.locator('.record__page').textContent()).includes('Best duel'), `${tally} of 3`);

  // --- A boss out of the book, and then an ordinary run ----------------------------------------------
  await enter(/Giao Long/);
  await until((state) => state.boss !== null && state.duel.time > 1.5, undefined, 20_000);
  await shoot('duel-dragon');
  await page.evaluate(() => window.__HON_KIEM__.app.toTitle());
  await until((state, api) => state.duel === null && state.enemies.length === 0 && api.hud.get().screen === 'title');
  await page.waitForTimeout(2200);
  const swords = await page.evaluate(() => {
    let shown = 0;
    window.__HON_KIEM__.app.scene.traverse((o) => o.name.startsWith('ring ') && o.visible && shown++);
    return shown;
  });
  // The page closes right after this, which would cut the request off.
  const registered = page.waitForResponse(/\/api\/runs$/);
  await page.keyboard.press('Enter');
  await until((state, api) => state.phase === 'playing' && state.duel === null && api.hud.get().duel === null);
  await registered;
  check('the swords sink, and the next run begins with its first wave', swords === 0 && (await page.locator('.tower-ring g').count()) === 5);
  await dispose(game, 'the duels');
}

/** A boss rises, and for two seconds the camera is with it instead of with him. */
async function playEntrance(game) {
  const { page, begin, until, freezeWhen, thaw, shoot } = game;
  const call = (wave) => holds(page, wave);
  const look = () =>
    page.evaluate(() => {
      const { app, hud, sim } = window.__HON_KIEM__;
      const { player, boss, enemies } = sim.state;
      const lord = enemies.find(({ id }) => id === boss?.enemyId);
      const { x, y, z } = app.camera.position;
      const seen = (selector) => Number(getComputedStyle(document.querySelector(selector)).opacity);
      return { on: hud.get().entrance, high: y, near: lord ? Math.hypot(x - lord.x, z - lord.z) : Infinity, x: player.x, z: player.z, action: player.action, name: document.querySelector('.headline__title')?.textContent ?? '', brush: document.querySelectorAll('.brush').length, panels: seen('.hud__fight'), kind: lord?.kind };
    });
  const risen = (time) => freezeWhen((state, _, at) => state.enemies.some((e) => e.id === state.boss?.enemyId && (e.animTime > at || e.anim !== 'spawn')), time, 20_000);
  const back = () => until((_, api) => !api.hud.get().entrance && api.app.camera.position.y > 10, undefined, 20_000);
  await begin();

  // --- The warden, and keys that do nothing meanwhile ----------------------------------------------
  const before = await look();
  await call(5);
  await page.keyboard.down('KeyD');
  await risen(1.05);
  const shown = await look();
  await shoot('entrance-warden');
  await thaw();
  check('the camera goes down to the boss that rises, its name is written, and the panels step back', shown.on && shown.high < 4 && shown.near < 9.5 && shown.name === 'Thạch Đăng Vệ' && shown.brush === 1 && shown.panels < 0.1, `${shown.near.toFixed(1)} m away, ${shown.high.toFixed(1)} m high`);
  check('he stands still until it is over', Math.hypot(shown.x - before.x, shown.z - before.z) < 0.6);
  await until((state, _, x) => state.player.x > x + 1, shown.x, 15_000);
  await page.keyboard.up('KeyD');
  await back();
  await page.waitForTimeout(500);
  const after = await look();
  check('then the picture and the keys are his again', !after.on && after.panels > 0.9 && after.high > 10);

  // --- His reflection, for somebody in a hurry --------------------------------------------------------
  await call(15);
  await risen(0.95);
  await shoot('entrance-rival');
  await thaw();
  await page.keyboard.press('Space');
  await until((_, api) => !api.hud.get().entrance, undefined, 3000);
  const cut = await page.evaluate(() => {
    const { state } = window.__HON_KIEM__.sim;
    return { left: state.enemies[0].anim === 'spawn', action: state.player.action };
  });
  check('a dash cuts it short, and is not a dash', cut.left && cut.action !== 'dash', cut.action);
  await back();

  // The Puppeteer uses the warden's combat body but has his own first entrance.
  await call(20);
  await risen(1.05);
  const workshop = await look();
  await shoot('entrance-puppeteer');
  await thaw();
  check('a workshop lord has an entrance distinct from the warden', workshop.on && workshop.name === 'The Puppeteer' && workshop.high < 4, workshop.name);
  await back();

  // --- The dragon, and a pause in the middle -------------------------------------------------------------
  await call(25);
  await risen(1.15);
  await shoot('entrance-dragon');
  await thaw();
  await page.keyboard.press('Escape');
  await until((_, api) => api.hud.get().screen === 'paused');
  const held = await look();
  await page.waitForTimeout(900);
  const still = await look();
  check('it waits while he pauses', held.on && still.on && Math.abs(still.near - held.near) < 0.4, `${still.near.toFixed(1)} m`);
  await page.keyboard.press('Escape');
  await back();

  // --- The giant, who is too tall for any other place than the stones ------------------------------------------------
  await call(35);
  await risen(1.8);
  const tall = await look();
  await shoot('entrance-giant');
  await thaw();
  check('the camera looks up at the giant from the stones', tall.on && tall.kind === 'giant' && tall.high < 7 && Math.abs(tall.near - 16.4) < 1.5, `${tall.near.toFixed(1)} m away, ${tall.high.toFixed(1)} m high`);
  await back();

  // --- The fox, whose tails go up behind her --------------------------------------------------------------------------
  await call(45);
  await risen(1.9);
  const sly = await look();
  await shoot('entrance-fox');
  await thaw();
  check('the camera goes down to the fox as well', sly.on && sly.kind === 'fox' && sly.high < 4 && sly.near < 9.5 && sly.name === 'Cửu Vĩ Hồ', `${sly.near.toFixed(1)} m away, ${sly.high.toFixed(1)} m high`);
  await back();

  // --- Nothing twice, and nothing for whoever asked for calm --------------------------------------------------
  const calm = async (wave) => {
    await call(wave);
    let on = false;
    let low = Infinity;
    for (let i = 0; i < 8; i++) {
      await page.waitForTimeout(120);
      const now = await look();
      on ||= now.on;
      low = Math.min(low, now.high);
    }
    return { on, low, ...(await page.evaluate(() => ({ name: document.querySelector('.headline__title')?.textContent ?? '', brush: document.querySelectorAll('.brush').length, lord: window.__HON_KIEM__.sim.state.boss.name }))) };
  };
  // The first pond warden returns after all nine zones, including four different workshop lords.
  const again = await calm(50);
  check('a boss he has met in this run is only named', !again.on && again.low > 8 && again.name === again.lord && again.brush === 1, `${again.name}, camera ${again.low.toFixed(1)} m high`);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await until((_, api) => !api.hud.get().settings.looks);
  await page.evaluate(() => window.__HON_KIEM__.app.start());
  await until((state) => state.wave.number === 1);
  await page.waitForTimeout(1200);
  const quiet = await calm(5);
  check('whoever wants less motion keeps the camera, and reads the name', !quiet.on && quiet.low > 8 && quiet.name === quiet.lord, JSON.stringify(quiet));
  await dispose(game, 'the entrances');
}

/** The great bell: it hangs in its rack, sounds when it is hit, and gathers its voice again. */
async function playToll(game) {
  const { page, begin, until, freezeWhen, thaw, shoot } = game;
  await begin();
  const told = until(() => document.querySelector('.notes')?.textContent.includes('Hồng Chung'), undefined, 60_000).then(() => true, () => false);
  await page.evaluate(() => {
    const { sim } = window.__HON_KIEM__;
    sim.state.wave.timer = 1e9;
    sim.debug.setInvulnerable(true);
    window.__TOLL__ = [];
    const drain = sim.drainEvents.bind(sim);
    sim.drainEvents = () => {
      const events = drain();
      window.__TOLL__.push(...events.filter(({ type }) => type === 'toll' || type === 'tollReady'));
      return events;
    };
    Object.assign(sim.state.player, { x: 5.6, z: -0.2, px: 5.6, pz: -0.2, autoSlash: false, calm: 0 });
    for (const [kind, x, z] of [['husk', 3, -5], ['husk', -2, -5.5], ['wisp', -5, -2], ['brute', 1, 5.5], ['kasa', -4, 3]]) {
      const id = sim.debug.spawn(kind, x, z);
      Object.assign(sim.state.enemies.find((e) => e.id === id), { anim: 'idle', animTime: 0, animDuration: 0, cooldown: 1e6, speed: 0, hp: 1e5, maxHp: 1e5 });
    }
  });
  const bell = () => page.evaluate(() => {
    const { app, sim } = window.__HON_KIEM__;
    const [body, light] = ['ShaderMaterial', 'MeshStandardMaterial'].map((type) => app.scene.children.find(({ name, material }) => name === 'bell' && material.type === type)).reverse();
    return { lean: Math.hypot(body.rotation.x, body.rotation.z), fill: light.material.uniforms.uFill.value, charge: sim.state.toll.charge };
  });
  await page.waitForTimeout(1500);
  const rest = await bell();
  await shoot('toll-waits');
  check('the great bell hangs still and full of light, and he is told of it', rest.lean < 0.01 && rest.fill === 1 && (await told));

  // --- He runs into it -----------------------------------------------------------------------------
  await page.keyboard.down('KeyD');
  await page.waitForTimeout(80);
  await page.keyboard.press('Space');
  await page.keyboard.up('KeyD');
  await freezeWhen((state) => state.toll.age > 0.36);
  await shoot('toll');
  await thaw();
  await freezeWhen((state) => state.toll.age < 0 && state.toll.charge === 0);
  const rung = await page.evaluate(() => ({ events: window.__TOLL__, reel: window.__HON_KIEM__.sim.state.enemies.filter(({ anim, tolled }) => anim === 'stagger' && tolled > 0).length }));
  const after = await bell();
  await shoot('toll-heard');
  await thaw();
  check('a dash into it makes it sound, and all five who hear it reel', rung.events.length === 1 && rung.events[0].by === 'dash' && rung.events[0].full && rung.reel === 5, `${rung.reel} reel`);
  check('it swings, and its light is gone', after.lean > 0.02 && after.fill < 0.02, `${after.lean.toFixed(2)} rad`);

  // --- Without its voice ---------------------------------------------------------------------------
  await page.evaluate(() => {
    const { player } = window.__HON_KIEM__.sim.state;
    Object.assign(player, { x: 6.9, z: -0.3, px: 6.9, pz: -0.3, vx: 0, vz: 0, facing: Math.PI / 2, action: 'idle', actionTime: 0, actionDuration: 0, nextCombo: 0 });
  });
  await page.keyboard.press('KeyJ', { delay: 60 });
  await until(() => window.__TOLL__.length > 1);
  const dull = await page.evaluate(() => window.__TOLL__[1]);
  check('a cut finds it empty, and it only clanks', dull.by === 'cut' && !dull.full && (await bell()).charge === 0);
  await page.evaluate(() => {
    const { state } = window.__HON_KIEM__.sim;
    state.toll.charge = 0.5;
  });
  await page.waitForTimeout(1500);
  const half = await bell();
  await shoot('toll-half');
  await page.evaluate(() => {
    const { state } = window.__HON_KIEM__.sim;
    state.toll.charge = 0.99;
    state.wave.phase = 'fighting';
  });
  await until(() => window.__TOLL__.some(({ type }) => type === 'tollReady'));
  await page.waitForTimeout(200);
  check('its signs fill from the lip up as its voice comes back', Math.abs(half.fill - 0.5) < 0.05 && (await bell()).fill === 1, `${(half.fill * 100).toFixed(0)}% at half`);
  await dispose(game, 'the great bell');
}

/** The score follows the fight: how hot it is, whose turn it is, his knees, the end, and how much life is left. */
async function playMusic(game) {
  const { page, begin, until } = game;
  await begin();
  await page.evaluate(() => {
    const { app } = window.__HON_KIEM__;
    const { composer, mixer } = app.sound;
    const heard = (window.__SCORE__ = []);
    const next = composer.next.bind(composer);
    composer.next = (scene) => {
      const step = next(scene);
      heard.push({ ...scene, length: step.length, drums: step.notes.filter(({ sound }) => sound === 'taiko' || sound === 'rim').length, breaths: step.breaths.length });
      return step;
    };
    const ear = (window.__EAR__ = mixer.context.createAnalyser());
    ear.fftSize = 32768;
    mixer.music.dry.connect(ear);
    // Whoever else the wave sends for is turned away, or there would soon be a crowd.
    const { sim } = window.__HON_KIEM__;
    const drain = sim.drainEvents.bind(sim);
    window.__CROWD__ = Infinity;
    sim.drainEvents = () => {
      sim.state.enemies.length = Math.min(sim.state.enemies.length, window.__CROWD__);
      return drain();
    };
  });
  /** Listens for so many steps, and to nothing that was played before. */
  const listen = async (steps, wanted) => {
    await page.evaluate(() => void (window.__SCORE__.length = 0));
    await until((_, __, [steps, wanted]) => window.__SCORE__.filter((step) => Object.entries(wanted).every(([key, value]) => step[key] === value)).length >= steps, [steps, wanted], 60_000);
    return page.evaluate((wanted) => {
      const heard = window.__SCORE__.filter((step) => Object.entries(wanted).every(([key, value]) => step[key] === value));
      const sum = (key) => heard.reduce((all, step) => all + step[key], 0);
      return { drums: sum('drums') / heard.length, breaths: sum('breaths'), pace: heard[0].length };
    }, wanted);
  };
  const volume = () =>
    page.evaluate(() => {
      const wave = new Float32Array(window.__EAR__.fftSize);
      window.__EAR__.getFloatTimeDomainData(wave);
      return 10 * Math.log10(wave.reduce((sum, value) => sum + value * value, 0) / wave.length);
    });
  const crowd = (count) =>
    page.evaluate((count) => {
      const { sim } = window.__HON_KIEM__;
      window.__CROWD__ = count;
      sim.debug.gotoWave(2);
      sim.state.enemies.length = 0;
      sim.state.soul.fervor = 0;
      Object.assign(sim.state.player, { x: 0, z: 0, px: 0, pz: 0, autoSlash: false, home: false });
      for (let i = 0; i < count; i++) {
        const id = sim.debug.spawn('husk', 4 * Math.sin((i / count) * 6.28), 4 * Math.cos((i / count) * 6.28));
        Object.assign(sim.state.enemies.find((enemy) => enemy.id === id), { speed: 0, cooldown: 1e6, hp: 1e6, maxHp: 1e6 });
      }
    }, count);

  // --- A few, and a crowd ------------------------------------------------------------------
  await crowd(2);
  const few = await listen(16, { mood: 'fight', heat: 0 });
  await crowd(12);
  const many = await listen(48, { mood: 'fight', heat: 2 });
  check('the drums are thicker when he is surrounded', many.drums > few.drums * 1.8, `${few.drums.toFixed(2)} strokes a step with two foes, ${many.drums.toFixed(2)} with twelve`);

  // --- Four lords, four themes -------------------------------------------------------------
  const paces = [];
  await page.evaluate(() => void (window.__CROWD__ = Infinity));
  for (const [wave, lord] of [[5, 'warden'], [15, 'rival'], [25, 'dragon'], [35, 'giant']]) {
    await holds(page, wave);
    const { pace } = await listen(4, { mood: 'boss', lord });
    paces.push(pace);
  }
  const level = await volume();
  check('every lord has a theme of his own', new Set(paces).size >= 3 && level > -45, `${paces.map((pace) => pace.toFixed(2)).join(', ')} s a step, ${level.toFixed(0)} dB`);
  await until((state) => state.boss !== null && state.enemies.some((e) => e.id === state.boss.enemyId && e.anim !== 'spawn'));
  await page.evaluate(() => window.__HON_KIEM__.sim.debug.hurtBoss(0.55));
  const late = await listen(8, { mood: 'boss', lord: 'giant', late: true });
  check('it presses on once he has lost half his strength', late.pace < paces[3], `${late.pace.toFixed(2)} s a step`);

  // --- His knees, and the end -------------------------------------------------------------------
  await page.evaluate(() => {
    const { boss, enemies } = window.__HON_KIEM__.sim.state;
    Object.assign(enemies.find((e) => e.id === boss.enemyId), { hp: 1, anim: 'stagger', animTime: 0, animDuration: 9, attack: null, kneels: 4 });
  });
  const hush = await listen(6, { mood: 'hush' });
  check('while he waits on his knees there is only a heart that beats', hush.drums < 0.7, `${hush.drums.toFixed(2)} strokes a step`);
  const home = await listen(12, { mood: 'calm', ending: 'won' });
  check('and the flute brings the tune home', home.breaths === 5, `${home.breaths} notes`);

  // --- Little life left ----------------------------------------------------------------------------
  const clear = await page.evaluate(() => window.__HON_KIEM__.app.sound.mixer.veil.frequency.value);
  await crowd(4);
  await page.evaluate(() => {
    const { player } = window.__HON_KIEM__.sim.state;
    player.hp = player.maxHp * 0.12;
  });
  await listen(8, { faint: true });
  const dim = await page.evaluate(() => window.__HON_KIEM__.app.sound.mixer.veil.frequency.value);
  check('with little life left it comes from far away', clear > 15_000 && dim < 4000, `${clear.toFixed(0)} Hz, then ${dim.toFixed(0)} Hz`);
  await dispose(game, 'the music');
}

/** Kills that land: time stops under his hand, and the last of a wave gets a moment of its own. */
async function playKills(game) {
  const { page, begin, until, freezeWhen, thaw, shoot } = game;
  await begin();
  /** One husk in front of him that falls at the first touch, and so many others that are in nobody's way. */
  const face = (others) =>
    page.evaluate((others) => {
      const { app, sim } = window.__HON_KIEM__;
      const { state } = sim;
      state.enemies.length = 0;
      state.blades.length = 0;
      Object.assign(state.player, { x: 0, z: 1, px: 0, pz: 1, vx: 0, vz: 0, facing: Math.PI, autoSlash: false, home: false, action: 'idle', nextCombo: 0 });
      for (const [x, z, hp] of [[0, -0.8, 1], ...Array.from({ length: others }, (_, i) => [-6 + i, -9, 1e6])]) {
        const id = sim.debug.spawn('husk', x, z);
        Object.assign(state.enemies.find((enemy) => enemy.id === id), { anim: 'idle', animTime: 0, animDuration: 0, speed: 0, cooldown: 1e6, hp, y: 0, py: 0 });
      }
      window.__BEAT__ = { stops: [], frames: [] };
      app.rig.trauma = 0;
    }, others);
  await page.evaluate(() => {
    const { app, sim } = window.__HON_KIEM__;
    const stop = app.freeze.bind(app);
    app.freeze = (seconds, weight) => {
      window.__BEAT__?.stops.push(seconds);
      stop(seconds, weight);
    };
    // Ends the first wave as soon as nobody is left: nobody else is on his way.
    sim.debug.gotoWave(1);
    const drain = sim.drainEvents.bind(sim);
    let last = performance.now();
    sim.drainEvents = () => {
      const events = drain();
      const now = performance.now();
      const { state } = sim;
      if (state.enemies.length > 12) state.enemies.length = 12;
      if (!app.frozen) window.__BEAT__?.frames.push({ real: Math.min(0.1, (now - last) / 1000), time: state.time, kill: events.some(({ type }) => type === 'kill'), won: events.some(({ type }) => type === 'waveClear'), near: app.rig.reach });
      last = now;
      return events;
    };
  });
  const strike = async () => {
    await page.waitForTimeout(400);
    await page.keyboard.press('KeyJ', { delay: 60 });
    await until(() => window.__BEAT__.frames.some(({ kill }) => kill), undefined, 15_000);
  };
  const beat = () => page.evaluate(() => window.__BEAT__.frames);

  // --- By his own hand -----------------------------------------------------------------------
  await face(3);
  await strike();
  await page.waitForTimeout(300);
  const stop = await page.evaluate(() => Math.max(0, ...window.__BEAT__.stops));
  check('time stops for a moment when somebody falls by his hand', stop > 0.03 && stop < 0.1, `${(stop * 1000).toFixed(0)} ms`);

  // --- The last of a wave -----------------------------------------------------------------------
  await page.evaluate(() => {
    const { sim } = window.__HON_KIEM__;
    sim.debug.gotoWave(1);
    // Whoever is still to come stays away.
    const drain = sim.drainEvents;
    sim.drainEvents = () => {
      sim.state.enemies.length = Math.min(sim.state.enemies.length, window.__MOST__ ?? Infinity);
      return drain();
    };
  });
  await until((state) => state.wave.phase === 'fighting', undefined, 20_000);
  await page.evaluate(() => (window.__MOST__ = 1));
  await face(0);
  // Everybody the wave still sends for is turned away, until he is the last.
  await until((state) => state.wave.remaining === 1, undefined, 90_000);
  await face(0);
  await strike();
  // The camera uses real time while the simulation is frozen. Let the recorder see
  // the approach before freezing for the picture at the start of the close-up.
  await freezeWhen((state, { app }) => state.wave.phase === 'intermission' && app.rig.parting.age >= 0.2, undefined, 5_000);
  await shoot('last-of-wave');
  await thaw();
  await page.waitForTimeout(1500);
  const all = await beat();
  const from = all.findIndex(({ won }) => won);
  let real = 0;
  let to = from;
  while (real < 0.45 && to < all.length - 1) real += all[++to].real;
  const pace = (all[to].time - all[from].time) / real;
  const nearest = Math.min(...all.slice(from).map(({ near }) => near));
  check('after the last of a wave time crawls, and the view draws near', pace < 0.6 && nearest < 17.4, `${pace.toFixed(2)} of its pace, ${nearest.toFixed(1)} m away`);
  check('and then all is as before', all.at(-1).near > nearest + 0.8, `${all.at(-1).near.toFixed(1)} m`);
}

/** Trúc Lâm: bamboo that comes out of the pond, falls the way he strikes, is broken by whoever is heavy, and throws him on. */
async function playGrove(game) {
  const { page, begin, until, freezeWhen, thaw, shoot } = game;
  await begin();
  const told = until(() => document.querySelector('.notes')?.textContent.includes('Trúc Lâm'), undefined, 60_000).then(() => true, () => false);
  await page.evaluate(() => {
    const { sim } = window.__HON_KIEM__;
    sim.state.seed = 4;
    sim.debug.gotoWave(2);
    Object.assign(sim.state.wave, { phase: 'intermission', timer: 1e9 });
    sim.state.enemies.length = 0;
    Object.assign(sim.state.player, { x: 0, z: 0.5, px: 0, pz: 0.5, facing: Math.PI, autoSlash: false, home: false });
    window.__GROVE__ = [];
    const drain = sim.drainEvents.bind(sim);
    sim.drainEvents = () => {
      const events = drain();
      window.__GROVE__.push(...events.filter(({ type, source }) => type.startsWith('bamboo') || (type === 'hit' && source === 'bamboo')));
      return events;
    };
  });
  const heard = (type) => page.evaluate((type) => window.__GROVE__.filter((event) => event.type === type), type);
  /** Sets him down beside one of the stalks. */
  const beside = (index, dx, dz, facing) =>
    page.evaluate(
      ([index, dx, dz, facing]) => {
        const { state } = window.__HON_KIEM__.sim;
        const { x, z } = state.grove.stalks[index];
        Object.assign(state.player, { x: x + dx, z: z + dz, px: x + dx, pz: z + dz, vx: 0, vz: 0, facing, action: 'idle', actionTime: 0, actionDuration: 0, nextCombo: 0, home: false });
      },
      [index, dx, dz, facing],
    );
  /** Foes that only stand there, so far from one of the stalks. */
  const place = (index, foes) =>
    page.evaluate(
      ([index, foes]) => {
        const { sim } = window.__HON_KIEM__;
        const stalk = sim.state.grove.stalks[index];
        for (const [kind, dx, dz, made] of foes) {
          const id = sim.debug.spawn(kind, stalk.x + dx, stalk.z + dz);
          Object.assign(sim.state.enemies.find((enemy) => enemy.id === id), { anim: 'idle', animTime: 0, animDuration: 0, speed: 0, cooldown: 1e6, hp: 1e5, maxHp: 1e5, ...made });
        }
      },
      [index, foes],
    );
  await freezeWhen((state) => state.grove.stalks.some(({ age }) => age > 0.5));
  await shoot('grove-grows');
  await thaw();
  await until((state) => state.grove.stalks.every(({ age }) => age > 2.5));
  await shoot('grove');
  check('in the second wave the grove comes up, and he is told what it is for', (await heard('bambooRise')).length === 15 && (await told));

  // --- He cuts it ------------------------------------------------------------------------------------
  await beside(0, 0.1, 2, Math.PI);
  await place(0, [['husk', -0.6, -3.4], ['husk', 0.8, -4], ['husk', 2.4, -3]]);
  await page.waitForTimeout(500);
  await page.keyboard.press('KeyJ', { delay: 60 });
  await freezeWhen((state) => state.grove.stalks.some(({ cut }) => cut > 0.3));
  await shoot('grove-cut');
  await thaw();
  await freezeWhen((state) => state.grove.stalks.some(({ cut, lands }) => cut > lands + 0.12));
  await shoot('grove-falls');
  const [cuts, falls, hits] = [await heard('bambooCut'), await heard('bambooFall'), await heard('hit')];
  await thaw();
  const spread = Math.max(...cuts.map(({ heading }) => heading)) - Math.min(...cuts.map(({ heading }) => heading));
  check('one cut takes several of them, and they open like a fan', cuts.length >= 3 && cuts.every(({ by }) => by === 'cut') && spread > 0.9, `${cuts.length} stalks over ${((spread * 180) / Math.PI).toFixed(0)}°`);
  check('they come down on whoever is there', falls.length === cuts.length && hits.length >= 2, `${hits.length} blows by ${falls.length} stalks`);

  // --- A foe breaks it --------------------------------------------------------------------------------
  await page.evaluate(() => {
    window.__HON_KIEM__.sim.state.enemies.length = 0;
    window.__GROVE__.length = 0;
  });
  await beside(5, 0.2, 1.2, Math.PI);
  await place(5, [['brute', 0, -1.6, { cooldown: 0, facing: 0 }]]);
  await freezeWhen((state) => state.enemies.some(({ attack, animTime }) => attack === 'slam' && animTime > 0.6));
  await beside(5, 0.6, 3.4, Math.PI);
  await thaw();
  await freezeWhen((state) => state.grove.stalks.some(({ by, cut }) => by === 'foe' && cut > 0.7));
  await shoot('grove-broken');
  const broken = await page.evaluate(() => {
    const { grove, telegraphs } = window.__HON_KIEM__.sim.state;
    return { stalks: grove.stalks.filter(({ by, cut }) => by === 'foe' && cut >= 0).length, strips: telegraphs.filter(({ shape }) => shape === 'line').length };
  });
  await thaw();
  check('what a foe breaks shows where it will fall', broken.stalks > 0 && broken.strips === broken.stalks, `${broken.strips} strips for ${broken.stalks} stalks`);
  await until((state) => state.grove.stalks.every(({ by, cut, lands }) => by !== 'foe' || cut > lands));

  // --- He dashes past it -----------------------------------------------------------------------------
  await page.evaluate(() => void (window.__HON_KIEM__.sim.state.enemies.length = 0));
  await beside(10, -2.6, 0.7, Math.PI / 2);
  await page.waitForTimeout(700);
  await page.keyboard.down('KeyD');
  await page.waitForTimeout(80);
  await page.keyboard.press('Space');
  await freezeWhen(() => window.__GROVE__.some(({ type }) => type === 'bambooSpring'));
  const rest = await page.evaluate(() => window.__HON_KIEM__.sim.state.player.dashCooldownLeft);
  await shoot('grove-spring');
  await thaw();
  await page.keyboard.up('KeyD');
  check('a stalk he dashes past throws him on, ready to dash again', rest === 0);

  // --- A lord comes ------------------------------------------------------------------------------------
  await page.evaluate(() => void Object.assign(window.__HON_KIEM__.sim.state.wave, { number: 5, phase: 'intermission', timer: 0.05 }));
  await freezeWhen((state) => state.grove.fades > 0.9);
  await shoot('grove-bows');
  await thaw();
  await until((state) => state.grove.stalks.length === 0 && state.boss !== null);
  const bowed = (await heard('bambooCut')).filter(({ by }) => by === 'lord').length;
  check('what still stands bows before a lord, and is gone', bowed > 0, `${bowed} stalks`);
  await dispose(game, 'the grove');
}

/** Vong Thuyền: a boat that goes round the dais, lanterns with souls in them, and a ferryman who does not let go of them easily. */
async function playSpiders(game) {
  const { page, begin, until, freezeWhen, thaw, shoot } = game;
  await begin();
  const note = (title) => until((_, __, title) => document.querySelector('.notes')?.textContent.includes(title), title, 60_000).then(() => true, () => false);
  await page.evaluate(() => {
    const { sim } = window.__HON_KIEM__;
    window.__WEBS__ = [];
    const drain = sim.drainEvents.bind(sim);
    sim.drainEvents = () => {
      const events = drain();
      window.__WEBS__.push(...events.filter(({ type }) => ['webSpun', 'snared', 'webTorn', 'webbed', 'counter', 'hit'].includes(type)));
      return events;
    };
  });
  /** One of them and two swords of one kind, and nobody else. */
  const face = (archetype, risen = true) =>
    page.evaluate(
      ([family, up]) => {
        const { state, debug } = window.__HON_KIEM__.sim;
        state.seed = 0;
        debug.gotoWave(8);
        debug.setInvulnerable(true);
        state.omen = state.ferry = null;
        Object.assign(state.wave, { phase: 'intermission', timer: 1e9 });
        for (const list of [state.enemies, state.webs, state.blades, state.orbs, state.telegraphs, window.__WEBS__]) list.length = 0;
        debug.grantBlade(family, 2);
        debug.grantBlade(family, 3);
        Object.assign(state.player, { x: 0, z: 3, px: 0, pz: 3, facing: Math.PI, autoSlash: false, home: false, webbed: 0, vx: 0, vz: 0 });
        const id = debug.spawn('spider', 0, -3.2);
        Object.assign(state.enemies.find((e) => e.id === id), { hp: 1e5, maxHp: 1e5 }, up ? { anim: 'idle', animDuration: 0, cooldown: 0.1, y: 0, py: 0 } : null);
      },
      [archetype, risen],
    );
  const seen = (type) => page.evaluate((name) => window.__WEBS__.filter((e) => e.type === name), type);

  // --- She comes down on her thread, and hangs a web -------------------------------------------
  const told = note('Nhện Tinh');
  await face('pierce', false);
  await freezeWhen((state) => state.enemies[0]?.anim === 'spawn' && state.enemies[0].animTime > 0.32, undefined, 10_000);
  await shoot('spider-comes');
  await thaw();
  await freezeWhen((state) => state.webs.some(({ age }) => age > 0.7), undefined, 30_000);
  await shoot('spider-web');
  const web = await page.evaluate(() => {
    const { player, webs, enemies } = window.__HON_KIEM__.sim.state;
    const [{ x, z }] = webs;
    return { off: Math.hypot(x - player.x, z - player.z), hers: Math.hypot(enemies[0].x - player.x, enemies[0].z - player.z) };
  });
  check('a spider comes down, is explained, and hangs a web between him and herself', (await told) && web.off < web.hers, `${web.off.toFixed(1)} m of ${web.hers.toFixed(1)} m`);
  await thaw();

  // --- Swords stick in it, and one cut sends them at her ---------------------------------------
  const explained = note('Thiên La');
  /** A web of hers right across his way. */
  const across = async (archetype) => {
    await face(archetype);
    await until((state) => state.webs.some(({ age }) => age > 0.4), undefined, 30_000);
    await page.evaluate(() => {
      const { state } = window.__HON_KIEM__.sim;
      state.webs.splice(1);
      const [web] = state.webs;
      Object.assign(web, { x: 0, z: 0, heading: 0, age: 0.5 });
      Object.assign(state.enemies[0], { x: 0, z: -2.6, px: 0, pz: -2.6, anim: 'idle', animTime: 0, animDuration: 0, attack: null, cooldown: 1e6, speed: 0 });
      state.telegraphs.length = 0;
      Object.assign(state.player, { x: 0, z: 3, px: 0, pz: 3, facing: Math.PI, vx: 0, vz: 0 });
    });
  };
  await across('pierce');
  await page.keyboard.press('KeyK');
  await freezeWhen((state) => state.webs[0]?.held.length === 2 && state.blades.every((b) => b.phase === 'snared' && b.phaseTime > 0.12), undefined, 15_000);
  await shoot('spider-snare');
  const caught = (await seen('snared')).length;
  await page.evaluate(() => {
    const { player } = window.__HON_KIEM__.sim.state;
    Object.assign(player, { x: 0, z: 1.5, px: 0, pz: 1.5, facing: Math.PI, vx: 0, vz: 0 });
  });
  await thaw();
  check('thunder swords stick in the web, and he is told what to do', caught === 2 && (await explained), `${caught} caught`);
  await page.keyboard.press('KeyJ');
  await freezeWhen((state) => state.webs.some(({ torn }) => torn > 0.08), undefined, 10_000);
  await shoot('spider-torn');
  await thaw();
  await until(() => window.__WEBS__.filter((e) => e.type === 'hit' && e.source === 'ride').length >= 2, undefined, 10_000).catch(() => {});
  const [torn] = await seen('webTorn');
  const avenged = (await seen('hit')).filter(({ source }) => source === 'ride').length;
  check('his cut tears it, and the swords fly at her', torn?.by === 'steel' && torn.freed === 2 && avenged === 2, `${avenged} hits`);

  // --- He walks into one -----------------------------------------------------------------------
  await across('pierce');
  await page.evaluate(() => Object.assign(window.__HON_KIEM__.sim.state.enemies[0], { cooldown: 0.5, speed: 4.3 }));
  await page.keyboard.down('KeyW');
  await until((state) => state.player.webbed > 0, undefined, 15_000);
  await page.keyboard.up('KeyW');
  await freezeWhen((state) => state.enemies[0].attack === 'pounce' && state.enemies[0].anim === 'windup' && state.enemies[0].animTime > 0.5, undefined, 15_000);
  const rings = await page.evaluate(() => window.__HON_KIEM__.sim.state.telegraphs.length);
  await shoot('spider-pounce');
  await thaw();
  check('silk clings to him when he walks through, and she leaps with a warning', (await seen('webbed')).length === 1 && rings === 1);

  // --- A breaker comes from above --------------------------------------------------------------
  await across('crush');
  await page.keyboard.press('KeyK');
  await freezeWhen((state) => state.enemies[0].wounds > 0, undefined, 15_000);
  await page.waitForTimeout(100);
  await shoot('spider-cracked');
  await thaw();
  const cracked = (await seen('counter')).filter(({ family, kind }) => family === 'crush' && kind === 'spider').length;
  check('a breaker flies over the web and cracks her shell', cracked > 0 && (await seen('snared')).length === 0, `${cracked} cracks`);
  await dispose(game, 'spiders');
}

async function playFerry(game) {
  const { page, begin, until, freezeWhen, thaw, shoot } = game;
  await begin();
  const note = (title) => until((_, __, title) => document.querySelector('.notes')?.textContent.includes(title), title, 60_000).then(() => true, () => false);
  const told = note('Vong Thuyền');
  await page.evaluate(() => {
    const { sim } = window.__HON_KIEM__;
    sim.state.seed = 0;
    sim.debug.gotoWave(11);
    sim.state.omen = null;
    sim.debug.setInvulnerable(false);
    // Nobody else comes, and the wave does not end.
    Object.assign(sim.state.wave, { phase: 'intermission', timer: 1e9 });
    sim.state.enemies.length = 0;
    window.__FERRY__ = [];
    const drain = sim.drainEvents.bind(sim);
    sim.drainEvents = () => {
      const events = drain();
      window.__FERRY__.push(...events.filter(({ type }) => ['ferryCome', 'lampCut', 'poleLift', 'poleStrike', 'ferryGone', 'playerHit'].includes(type)));
      return events;
    };
  });
  const heard = (type) => page.evaluate((type) => window.__FERRY__.filter((event) => event.type === type), type);
  /** The boat so far along its course, and he beside the lantern in the middle, looking at it. */
  const abreast = (way, away, more = {}) =>
    page.evaluate(
      ([way, away, more]) => {
        const { player, ferry } = window.__HON_KIEM__.sim.state;
        Object.assign(ferry, { waits: 0, way: way * ferry.side, rest: 1e6, ...more });
        const at = ferry.way + (ferry.side * 0.35) / 11;
        const [x, z] = [Math.sin(at) * (10 - away), -Math.cos(at) * (10 - away)];
        Object.assign(player, { x, z, px: x, pz: z, vx: 0, vz: 0, facing: Math.atan2(Math.sin(at), -Math.cos(at)), action: 'idle', actionTime: 0, actionDuration: 0, nextCombo: 0, autoSlash: false, home: false });
      },
      [way, away, more],
    );
  await until((state) => state.ferry !== null);
  await page.evaluate(() => {
    const { ferry, player } = window.__HON_KIEM__.sim.state;
    ferry.waits = 0.3;
    ferry.rest = 1e6;
    Object.assign(player, { x: -ferry.side * 6.6, z: 0.6, px: -ferry.side * 6.6, pz: 0.6, facing: (-ferry.side * Math.PI) / 2, autoSlash: false });
  });
  await freezeWhen(({ ferry }) => 1.9 - Math.abs(ferry.way) > 0.13, undefined, 30_000);
  await shoot('ferry-gathers');
  await thaw();
  check('in the eleventh wave a boat comes out of the mist, and he is told what hangs from it', (await heard('ferryCome')).length === 1 && (await told));

  await abreast(0.12, 3.6);
  await page.waitForTimeout(900);
  await shoot('ferry');

  // --- He cuts a lantern down ------------------------------------------------------------------------
  await abreast(0.05, 1.9);
  await page.waitForTimeout(250);
  await page.keyboard.press('KeyJ', { delay: 60 });
  await freezeWhen(({ ferry }) => ferry.lamps.some((cut) => cut > 0.08));
  await shoot('ferry-lantern');
  const [cut] = await heard('lampCut');
  const loose = await page.evaluate(() => window.__HON_KIEM__.sim.state.orbs.length);
  await thaw();
  check('one stroke cuts one lantern down, and its souls are his', cut?.left === 4 && cut.souls >= 2 && loose >= cut.souls, `${cut?.souls} souls`);

  // --- The ferryman strikes --------------------------------------------------------------------------
  await abreast(0, 2.6, { rest: 0.2 });
  await freezeWhen(({ ferry }) => ferry.strikes > 0 && ferry.strikes < 0.3);
  const ring = await page.evaluate(() => window.__HON_KIEM__.sim.state.telegraphs.filter(({ shape }) => shape === 'circle').length);
  await shoot('ferry-pole');
  await thaw();
  await freezeWhen(() => window.__FERRY__.some(({ type }) => type === 'poleStrike'));
  await thaw();
  await page.waitForTimeout(120);
  await page.evaluate(() => void (window.__HON_KIEM__.app.frozen = true));
  await shoot('ferry-strikes');
  await thaw();
  const [blow] = await heard('playerHit');
  check('the ferryman shows where his pole comes up, and whoever stays there is hurt', ring === 1 && blow?.by === 'ferry', `${blow?.damage?.toFixed(0)} harm`);

  // --- The last one ------------------------------------------------------------------------------------
  await abreast(-0.1, 1.9, { lamps: [9, 9, -1, 9, 9] });
  const before = await page.evaluate(() => (window.__HON_KIEM__.sim.state.player.hp = 40));
  const thanked = note('Siêu Độ');
  await page.waitForTimeout(400);
  await page.keyboard.press('KeyJ', { delay: 60 });
  await freezeWhen(({ ferry }) => ferry.lamps.every((cut) => cut > 0.9));
  await shoot('ferry-bows');
  const after = await page.evaluate(() => window.__HON_KIEM__.sim.state.player.hp);
  await thaw();
  check('with the last lantern gone he bows, and some of the ronin comes back', after > before + 10 && (await thanked), `${before} to ${after.toFixed(0)}`);
  await page.evaluate(() => {
    const { ferry } = window.__HON_KIEM__.sim.state;
    ferry.way = 1.82 * ferry.side;
  });
  await until((state) => state.ferry === null);
  await page.waitForTimeout(300);
  check('and at the end of its way the boat is gone', (await heard('ferryGone')).length === 1);
  await dispose(game, 'the boat of the dead');
}

/** Độ Kiếp: heaven tries whoever has risen. He is struck, he catches bolts with his sword, and what he has caught leaps out of his blades. */
async function playArmy(game) {
  const { page, begin, until, freezeWhen, thaw, shoot } = game;
  await begin();
  const told = (title) => until((_, __, title) => document.querySelector('.notes')?.textContent.includes(title), title, 60_000).then(() => true, () => false);
  const named = told('Âm Binh Quá Lộ');
  const warned = told('Chiêng Gọi Hồn');
  await page.evaluate(() => {
    const { sim } = window.__HON_KIEM__;
    sim.state.seed = 0;
    sim.debug.gotoWave(13);
    sim.state.omen = null;
    // Nobody else comes, and the wave does not end.
    Object.assign(sim.state.wave, { phase: 'intermission', timer: 1e9 });
    sim.state.enemies.length = 0;
    window.__ARMY__ = [];
    const drain = sim.drainEvents.bind(sim);
    sim.drainEvents = () => {
      const events = drain();
      window.__ARMY__.push(...events.filter(({ type, source }) => ['armyCome', 'gongSound', 'gazeHeld', 'armyRoused', 'spearThrow', 'spearFall', 'armyBow', 'armyGone', 'volleyLaunch'].includes(type) || (type === 'hit' && source !== 'katana')));
      return events;
    };
  });
  const heard = (type) => page.evaluate((type) => window.__ARMY__.filter((event) => event.type === type), type);
  /** The first of them so far past the middle, and he `ahead` of that one and `aside` from their way. */
  const meet = (at, ahead, aside, more = {}) =>
    page.evaluate(
      ([at, ahead, aside, more]) => {
        const { player, army } = window.__HON_KIEM__.sim.state;
        Object.assign(army, { waits: 0, at, pat: at, lifts: -1, gazes: -1, rest: 0, ...more });
        const [aheadX, aheadZ] = [Math.sin(army.heading), Math.cos(army.heading)];
        const [x, z] = [aheadX * (at + ahead) + aheadZ * aside, aheadZ * (at + ahead) - aheadX * aside];
        Object.assign(player, { x, z, px: x, pz: z, vx: 0, vz: 0, action: 'idle', actionTime: 0, actionDuration: 0, autoSlash: false, home: false });
      },
      [at, ahead, aside, more],
    );
  await until((state) => state.army !== null);
  await page.evaluate(() => void (window.__HON_KIEM__.sim.state.army.waits = 0.2));
  await freezeWhen(({ army }) => army.at > -11.5, undefined, 30_000);
  await shoot('army-comes');
  await thaw();
  check('in the thirteenth wave soldiers come out of the mist, and he is told to keep out of their way', (await heard('armyCome')).length === 1 && (await named));

  // --- He stands still -----------------------------------------------------------------------------------
  await page.evaluate(() => window.__HON_KIEM__.sim.debug.grantBlade('pierce', 2));
  await meet(4, 1.5, 4.2);
  const foe = await page.evaluate(() => {
    const { sim } = window.__HON_KIEM__;
    const { x, z } = sim.state.player;
    const id = sim.debug.spawn('brute', x + 5, z);
    Object.assign(sim.state.enemies.find((e) => e.id === id), { hp: 1e6, maxHp: 1e6, cooldown: 1e6, anim: 'idle', animTime: 0, animDuration: 0, y: 0, py: 0 });
    return id;
  });
  const { charge } = await page.evaluate(() => window.__HON_KIEM__.sim.state.intent);
  await freezeWhen(({ army }) => army.lifts > 0 && army.lifts < 0.4);
  await shoot('army-gong');
  await thaw();
  await freezeWhen(({ army }) => army.gazes > 0.1);
  const where = () => page.evaluate((id) => (({ x, z }) => [x, z].map((v) => v.toFixed(4)).join())(window.__HON_KIEM__.sim.state.enemies.find((e) => e.id === id)), foe);
  const stood = await where();
  await thaw();
  await page.keyboard.press('KeyE', { delay: 60 });
  await freezeWhen(({ army }) => army.gazes > 0.75 || army.gazes < 0);
  await shoot('army-gaze');
  const stands = await where();
  await thaw();
  await until(() => window.__ARMY__.some(({ type }) => type === 'gazeHeld'));
  const grown = (await page.evaluate(() => window.__HON_KIEM__.sim.state.intent.charge)) - charge;
  check('a gong sounds, all of them look at him, and nothing else stirs', (await warned) && stood === stands, `${stood} and ${stands}`);
  check('his blades fly all the same, and whoever stands still is left alone', (await heard('volleyLaunch')).length === 1 && (await heard('armyRoused')).length === 0 && grown > 0.06, `intent +${grown.toFixed(2)}`);

  // --- He moves ------------------------------------------------------------------------------------------
  await page.evaluate(() => (window.__HON_KIEM__.sim.state.enemies.length = 0));
  await meet(5, 2, 4.2);
  await freezeWhen(({ army }) => army.gazes > 0.4);
  await thaw();
  await page.keyboard.press('KeyD', { delay: 300 });
  await freezeWhen(({ army, telegraphs }) => army.roused > 0.5 && telegraphs.length > 1);
  await shoot('army-spears');
  await thaw();
  await until(() => window.__ARMY__.filter(({ type }) => type === 'spearFall').length >= 3, undefined, 30_000);
  check('whoever stirs has three spears after him, each under a red ring', (await heard('armyRoused')).length === 1 && (await heard('spearThrow')).length === 3);

  // --- They tread on his foes ----------------------------------------------------------------------------
  await meet(1, 3, 5, { rest: 1e6 });
  await page.evaluate(() => {
    const { sim } = window.__HON_KIEM__;
    const { army } = sim.state;
    for (const [ahead, aside] of [[1.6, 0.7], [2.4, -0.8], [3.2, 0.2], [4, 0.9]]) {
      const at = army.at + ahead;
      const [x, z] = [Math.sin(army.heading), Math.cos(army.heading)];
      const id = sim.debug.spawn('husk', x * at + z * aside, z * at - x * aside);
      Object.assign(sim.state.enemies.find((e) => e.id === id), { speed: 0, cooldown: 1e6, anim: 'idle', animTime: 0, animDuration: 0, y: 0, py: 0 });
    }
  });
  await freezeWhen(() => window.__ARMY__.filter(({ type, source }) => type === 'hit' && source === 'army').length >= 2);
  await shoot('army-treads');
  await thaw();
  const trodden = new Set((await heard('hit')).filter(({ source }) => source === 'army').map(({ enemyId }) => enemyId)).size;
  check('they tread on his foes', trodden >= 2, `${trodden} of 4`);

  // --- The general bows ----------------------------------------------------------------------------------
  await page.evaluate(() => (window.__HON_KIEM__.sim.state.enemies.length = 0));
  const bowed = told('Âm Tướng Bái');
  await meet(15.2, -12, 4.2, { held: 3, seen: 0, rest: 1e6 });
  await freezeWhen(({ army }) => army.bows > 1.1);
  await shoot('army-bows');
  await thaw();
  check('the one who leads them bows to somebody who never stirred', (await heard('armyBow')).length === 1 && (await bowed));
  await until((state) => state.army === null, undefined, 60_000);
  const left = await page.evaluate(() => {
    let count = 0;
    window.__HON_KIEM__.app.scene.traverse((o) => {
      if (o.name.startsWith('army_') && o.visible) count++;
    });
    return count;
  });
  check('and then they are gone', (await heard('armyGone')).length === 1 && left === 0, `${left} left`);
  await dispose(game, 'army');
}

// --- The frozen pond ---------------------------------------------------------------------------------------

async function playIce(game) {
  const { page, begin, until, freezeWhen, thaw, shoot } = game;
  await begin();
  const told = (title) => until((_, __, title) => document.querySelector('.notes')?.textContent.includes(title), title, 60_000).then(() => true, () => false);
  await tellOnly(page, 'ice', 'iceSeals', 'iceHolds');
  const [named, sealed, cold] = ['Băng Hồ', 'Băng Phong', 'Hàn Băng'].map(told);
  await page.evaluate(() => {
    const { sim } = window.__HON_KIEM__;
    sim.state.seed = 0;
    sim.debug.setInvulnerable(true);
    sim.debug.gotoWave(22);
    sim.setBiome('winter');
    sim.state.omen = null;
    sim.state.grove.stalks.length = 0;
    // Nobody else comes, and the wave does not end.
    Object.assign(sim.state.wave, { phase: 'intermission', timer: 1e9 });
    sim.state.enemies.length = 0;
    sim.state.blades.length = 0;
    sim.debug.grantBlade('crush', 2);
    window.__ICE__ = [];
    const drain = sim.drainEvents.bind(sim);
    sim.drainEvents = () => {
      const events = drain();
      window.__ICE__.push(...events.filter(({ type, source }) => ['iceBreak', 'iceSealed', 'iced', 'iceBurst', 'chilled', 'dash'].includes(type) || (type === 'hit' && source === 'ice')));
      return events;
    };
  });
  const heard = (type) => page.evaluate((type) => window.__ICE__.filter((event) => event.type === type), type);
  const stand = (x, z, facing) => page.evaluate(([x, z, facing]) => void Object.assign(window.__HON_KIEM__.sim.state.player, { x, z, px: x, pz: z, vx: 0, vz: 0, facing, action: 'idle', actionTime: 0, actionDuration: 0, autoSlash: false, home: false }), [x, z, facing]);
  const winter = await page.evaluate(() => window.__HON_KIEM__.sim.state.biome);
  // The season comes over the pond as a front.
  const from = await page.evaluate(() => window.__HON_KIEM__.sim.state.time);
  await until((state, _, from) => state.time > from + 3.5, from);

  // --- A breaker comes down among them -------------------------------------------------------------------
  await stand(9.6, 1.4, 0);
  await page.evaluate(() => {
    const { sim } = window.__HON_KIEM__;
    for (const [kind, x, z] of [['husk', 9.6, 5.2], ['kasa', 10.9, 5.6], ['husk', 8.5, 6]]) {
      const id = sim.debug.spawn(kind, x, z);
      Object.assign(sim.state.enemies.find((e) => e.id === id), { hp: 1e6, maxHp: 1e6, speed: 0, cooldown: 1e6, anim: 'idle', animTime: 0, animDuration: 0, y: 0, py: 0 });
    }
  });
  await page.keyboard.press('KeyE', { delay: 60 });
  await freezeWhen(({ holes }) => holes[0]?.age > 0.2);
  await shoot('ice-break');
  await thaw();
  const [hole] = await heard('iceBreak');
  check('in winter a breaker breaks a hole in the ice, and he is told what that means', winter === 'winter' && Boolean(hole) && (await named), `${hole?.radius.toFixed(1)} m`);
  await freezeWhen(({ holes }) => holes[0]?.age > 2.4);
  await shoot('ice-wade');
  await thaw();

  // --- The hole freezes over -----------------------------------------------------------------------------
  await freezeWhen(({ enemies }) => enemies.some(({ iced }) => iced > 0 && iced < 2.3));
  await shoot('ice-sealed');
  const held = await page.evaluate(() => {
    const { enemies, player } = window.__HON_KIEM__.sim.state;
    const caught = enemies.filter(({ iced }) => iced > 0);
    // One cut is enough for the first, but not for the others.
    caught.forEach((enemy, i) => Object.assign(enemy, { hp: i === 0 ? 1 : 55, iced: 2.5 }));
    const [first] = caught;
    // He stands in front of the first of them.
    Object.assign(player, { x: first.x, z: first.z - 1.9, px: first.x, pz: first.z - 1.9, facing: 0 });
    return caught.length;
  });
  check('it freezes over again, and whoever stood in it is sealed in', held >= 2 && (await sealed), `${held} of 3`);
  await thaw();
  await page.keyboard.press('KeyJ', { delay: 60 });
  await until(() => window.__ICE__.some(({ type }) => type === 'iceBurst'), undefined, 20_000);
  await freezeWhen(() => true);
  await shoot('ice-burst');
  await thaw();
  await page.waitForTimeout(400);
  const bursts = await heard('iceBurst');
  const splinters = await heard('hit');
  check('one of them falls, bursts, and takes the next along', bursts.length >= 2 && splinters.length > 0, `${bursts.length} of ${held} burst, ${splinters.length} struck by splinters`);

  // --- He stands in one himself --------------------------------------------------------------------------
  await stand(-9.5, 2, 0);
  await page.evaluate(() => void window.__HON_KIEM__.sim.state.holes.push({ id: 9e6, x: -9.5, z: 2, radius: 2.4, age: 2.2 }));
  await freezeWhen(({ holes }) => holes[0]?.age > 3.15);
  await shoot('ice-closing');
  await thaw();
  // On a slow machine the cold may have let go of him before the key arrives.
  await freezeWhen(({ player }) => player.chilled > 0);
  await page.evaluate(() => void (window.__HON_KIEM__.sim.state.player.chilled = 60));
  await thaw();
  await page.keyboard.press('Space', { delay: 60 });
  await until(() => window.__ICE__.some(({ type }) => type === 'dash'), undefined, 20_000);
  const loose = await page.evaluate(() => window.__HON_KIEM__.sim.state.player.chilled === 0);
  check('it has him by the feet as well, and a dash tears him loose', (await heard('chilled')).length === 1 && loose && (await cold));
  await dispose(game, 'ice');
}

/** Thu Phong: leaves run ahead of the wind, it blows, and he sends off the whirl that it leaves behind. */
async function playWind(game) {
  const { page, begin, until, freezeWhen, thaw, shoot } = game;
  await begin();
  const told = (title) => until((_, __, title) => document.querySelector('.notes')?.textContent.includes(title), title, 60_000).then(() => true, () => false);
  const [named, whirled] = ['Thu Phong', 'Lốc Lá'].map(told);
  await page.evaluate(() => {
    const { sim } = window.__HON_KIEM__;
    const { state } = sim;
    state.seed = 0;
    sim.debug.setInvulnerable(true);
    sim.debug.gotoWave(12);
    sim.setBiome('autumn');
    Object.assign(state, { omen: null, ferry: null, army: null });
    state.grove.stalks.length = 0;
    state.enemies.length = 0;
    window.__WIND__ = [];
    const drain = sim.drainEvents.bind(sim);
    sim.drainEvents = () => {
      const events = drain();
      window.__WIND__.push(...events.filter(({ type, source }) => ['windRise', 'windBlow', 'whirl', 'whirlRuns', 'whirlSpent', 'tossed'].includes(type) || (type === 'hit' && source === 'wind')));
      // Whoever comes by himself is not part of this.
      sim.state.enemies.splice(0, sim.state.enemies.length, ...sim.state.enemies.filter(({ cooldown }) => cooldown > 1e5));
      return events;
    };
  });
  const heard = (type) => page.evaluate((type) => window.__WIND__.filter((event) => event.type === type), type);
  const stand = (x, z, facing) => page.evaluate(([x, z, facing]) => void Object.assign(window.__HON_KIEM__.sim.state.player, { x, z, px: x, pz: z, vx: 0, vz: 0, facing, action: 'idle', actionTime: 0, actionDuration: 0, autoSlash: false, home: false }), [x, z, facing]);
  /** These instead of whoever is there: the wave goes on, for without anybody left the air would stand still. */
  const foes = (list) => page.evaluate((list) => {
    const { sim } = window.__HON_KIEM__;
    sim.state.enemies.length = 0;
    sim.state.wave.phase = 'fighting';
    for (const [kind, x, z] of list) {
      const id = sim.debug.spawn(kind, x, z);
      Object.assign(sim.state.enemies.find((e) => e.id === id), { hp: 1e6, maxHp: 1e6, speed: 0, cooldown: 1e6, anim: 'idle', animTime: 0, animDuration: 0, y: 0, py: 0 });
    }
  }, list);
  // The season comes over the pond as a front.
  const from = await page.evaluate(() => window.__HON_KIEM__.sim.state.time);
  await until((state, _, from) => state.time > from + 3.5, from);

  // --- A gust ---------------------------------------------------------------------------------------------
  await stand(0, 3, 0.4);
  await foes([['kasa', -4, -2], ['husk', 3.5, -3], ['brute', 7, 3]]);
  // Another one may be blowing already.
  await page.evaluate(() => void Object.assign(window.__HON_KIEM__.sim.state.wind, { phase: 'rising', age: 0, heading: 1.9 }));
  await freezeWhen(({ wind }) => wind.phase === 'rising' && wind.age > 0.9);
  await shoot('wind-rise');
  const before = await page.evaluate(() => window.__HON_KIEM__.sim.state.enemies.map(({ kind, x, z }) => ({ kind, x, z })));
  await thaw();
  await freezeWhen(({ wind }) => wind.phase === 'blowing' && wind.age > 1.6);
  await shoot('wind-blow');
  const carried = await page.evaluate((before) => window.__HON_KIEM__.sim.state.enemies.slice(0, 3).map(({ x, z }, i) => (x - before[i].x) * Math.sin(1.9) + (z - before[i].z) * Math.cos(1.9)), before);
  const bent = await page.evaluate(() => window.__HON_KIEM__.app.env.gale.length());
  await thaw();
  check('leaves run ahead of the wind of autumn, and he is told what it is good for', await named, `force ${bent.toFixed(2)}`);
  check('it carries off an umbrella, a husk less, and hardly a brute', bent > 0.8 && carried[0] > carried[1] && carried[1] > carried[2] && carried[2] < 0.6, carried.map((way) => `${way.toFixed(2)} m`).join(', '));
  await until(({ whirls }) => whirls.length > 0, undefined, 30_000);
  check('behind it a whirl of leaves stays on the pond', (await heard('whirl')).length >= 1 && (await whirled));

  // --- The whirl -----------------------------------------------------------------------------------------
  await page.evaluate(() => void Object.assign(window.__HON_KIEM__.sim.state.whirls[0], { x: 2.4, z: 1, px: 2.4, pz: 1, heading: 1, sways: 0, age: 0.5, left: 12 }));
  await stand(0.4, 1, Math.PI / 2);
  // Side by side so the first husk cannot knock down the second before the
  // whirl reaches it. The hurl test covers that collision and its recovery.
  await foes([['husk', 5.2, 0.05], ['husk', 5.2, 2.15], ['kasa', 7.2, 0.4], ['brute', 9, 1.8]]);
  await freezeWhen(({ whirls }) => whirls[0]?.age > 1);
  await shoot('whirl-idle');
  await thaw();
  await page.keyboard.press('KeyJ', { delay: 60 });
  await freezeWhen(({ whirls }) => whirls[0]?.runs > 0.32);
  await shoot('whirl-runs');
  await thaw();
  await until(() => window.__WIND__.some(({ type }) => type === 'whirlSpent'), undefined, 20_000);
  const [set] = await heard('whirlRuns');
  const [struck, tossed] = [await heard('hit'), await heard('tossed')];
  check('his cut sends it off, and it takes everybody along and lifts the light', Boolean(set) && struck.length >= 3 && tossed.length >= 2, `${struck.length} struck, ${tossed.length} lifted`);
  await dispose(game, 'wind');
}

async function playOrdeal(game) {
  const { page, begin, until, freezeWhen, thaw, shoot } = game;
  await begin();
  const note = (title) => until((_, __, title) => document.querySelector('.notes')?.textContent.includes(title), title, 60_000).then(() => true, () => false);
  await page.evaluate(() => {
    const { sim } = window.__HON_KIEM__;
    sim.debug.gotoWave(6);
    sim.state.omen = null;
    Object.assign(sim.state.wave, { phase: 'intermission', timer: 1e9 });
    sim.state.enemies.length = 0;
    window.__ORDEAL__ = [];
    const drain = sim.drainEvents.bind(sim);
    sim.drainEvents = () => {
      const events = drain();
      window.__ORDEAL__.push(...events.filter(({ type, source }) => ['ordeal', 'boltCaught', 'ordealPassed', 'playerHit'].includes(type) || (type === 'hit' && source === 'levin')));
      return events;
    };
  });
  const heard = (type) => page.evaluate((type) => window.__ORDEAL__.filter((event) => event.type === type), type);
  const call = (rank, more = {}) =>
    page.evaluate(
      ([rank, more]) => {
        const { state, debug } = window.__HON_KIEM__.sim;
        window.__ORDEAL__.length = 0;
        state.laden = 0;
        debug.ordeal(rank);
        state.wave.timer = 1e9;
        Object.assign(state.player, { x: 0, z: 2, px: 0, pz: 2, vx: 0, vz: 0, facing: 0.4, autoSlash: false, ...more });
      },
      [rank, more],
    );
  /** Slashes just before the next bolt, from within the page: from out here it would come too late on a busy machine. */
  const meet = () =>
    page.evaluate(
      () =>
        new Promise((done) => {
          const { sim } = window.__HON_KIEM__;
          const key = (type) => window.dispatchEvent(new KeyboardEvent(type, { code: 'KeyJ', key: 'j', bubbles: true }));
          const caught = () => window.__ORDEAL__.filter(({ type }) => type === 'boltCaught').length;
          const from = caught();
          const watch = () => {
            const { ordeal, telegraphs } = sim.state;
            if (caught() > from || !ordeal || ordeal.phase === 'passes') return done(caught() > from);
            const left = Math.min(...telegraphs.filter(({ ownerId }) => ownerId === ordeal.ownerId).map(({ duration, time }) => duration - time));
            if (left < 0.16) {
              key('keydown');
              setTimeout(() => key('keyup'), 50);
              return setTimeout(watch, 350);
            }
            requestAnimationFrame(watch);
          };
          watch();
        }),
    );

  // --- Whoever only stands there ---------------------------------------------------------------------
  await page.evaluate(() => window.__HON_KIEM__.sim.debug.setInvulnerable(false));
  await call(3, { hp: 60 });
  const named = until(() => document.querySelector('.notes')?.textContent.includes('Độ Kiếp'), undefined, 30_000).then(() => true, () => false);
  await freezeWhen(({ ordeal }) => ordeal.time > 2.2);
  await shoot('ordeal-gathers');
  check('the clouds close over whoever has risen, and he is told what for', (await named) && (await heard('ordeal'))[0]?.bolts === 5);
  await thaw();
  await freezeWhen(({ ordeal, telegraphs }) => ordeal.sent >= 1 && telegraphs.some(({ time }) => time > 0.6), undefined, 30_000);
  const at = await page.evaluate(() => {
    const { ordeal, player, telegraphs } = window.__HON_KIEM__.sim.state;
    return Math.min(...telegraphs.filter(({ ownerId }) => ownerId === ordeal.ownerId).map(({ x, z }) => Math.hypot(x - player.x, z - player.z)));
  });
  await shoot('ordeal-warns');
  await thaw();
  check('a circle shows where the bolt comes down: on him', at < 0.5, `${at.toFixed(2)} m from him`);
  await until((state) => state.ordeal === null || state.ordeal.phase === 'passes', undefined, 60_000);
  const [bruised] = await heard('ordealPassed');
  const left = await page.evaluate(() => window.__HON_KIEM__.sim.state.player.hp);
  check('it hurts whoever only stands there, and leaves him his last breath', (await heard('playerHit')).length >= 2 && left >= 1 && bruised && !bruised.flawless, `${left.toFixed(0)} HP left`);
  await until((state) => state.ordeal === null);

  // --- Whoever raises his sword to it ------------------------------------------------------------------
  const told = note('Lôi Kiếm');
  const passed = note('Vượt Kiếp');
  await page.evaluate(() => window.__HON_KIEM__.sim.debug.setInvulnerable(true));
  await call(1);
  await meet();
  await freezeWhen(({ player }) => player.action !== 'bear' || player.actionTime > 0.08);
  await shoot('ordeal-caught');
  await thaw();
  const first = (await heard('boltCaught'))[0];
  check('a slash as it falls catches the bolt, and it goes into his blades', first?.laden === 4 && (await told), `${first?.laden} blows`);
  while (!(await page.evaluate(() => window.__HON_KIEM__.sim.state.ordeal === null || window.__HON_KIEM__.sim.state.ordeal.phase === 'passes'))) await meet();
  await shoot('ordeal-great');
  const caught = await heard('boltCaught');
  const [over] = await heard('ordealPassed');
  check('the last bolt is a great one, and whoever has not been touched is tempered for it', caught.length >= 2 && over?.flawless && over.caught === caught.length && (await passed), `${over?.caught} of ${over?.bolts} caught`);
  await until((state) => state.ordeal === null);

  // --- What the blades do with it ----------------------------------------------------------------------
  await page.evaluate(() => {
    const { state, debug } = window.__HON_KIEM__.sim;
    state.laden = 12;
    Object.assign(state.player, { x: 0, z: 3.5, px: 0, pz: 3.5, vx: 0, vz: 0, facing: Math.PI });
    for (const [x, z] of [[0, -1.6], [1.9, -2], [-1.9, -2]]) {
      const id = debug.spawn('brute', x, z);
      Object.assign(state.enemies.find((e) => e.id === id), { anim: 'idle', animDuration: 0, cooldown: 1e6, hp: 1e5, maxHp: 1e5, speed: 0 });
    }
  });
  await page.keyboard.press('KeyE', { delay: 60 });
  await freezeWhen((state) => state.laden < 11, undefined, 30_000);
  await shoot('ordeal-thunder');
  await thaw();
  const struck = new Set((await heard('hit')).map(({ enemyId }) => enemyId));
  check('and every blow of a blade then lets lightning leap to those beside', struck.size === 3, `${struck.size} struck`);
  await page.evaluate(() => (window.__HON_KIEM__.sim.state.enemies.length = 0));
  await page.waitForTimeout(300);
  await dispose(game, 'the ordeal');
}

/** Đoạn Hồn: a lord whose strength is spent goes down on his knees, and a dash ends it, seen from the edge of the water. */
async function playLast(game) {
  const { page, begin, until, freezeWhen, thaw, shoot } = game;
  await begin();
  await page.evaluate(() => {
    const { sim } = window.__HON_KIEM__;
    const drain = sim.drainEvents;
    window.__LAST__ = [];
    sim.drainEvents = () => {
      const events = drain();
      window.__LAST__.push(...events.filter(({ type }) => type === 'kneel' || type === 'lastStroke' || type === 'bossDefeated' || type === 'issen'));
      return events;
    };
    sim.state.wave.timer = 1e9;
    sim.debug.setInvulnerable(true);
  });
  const lordOf = () => page.evaluate(() => window.__HON_KIEM__.sim.state.enemies.find(({ id }) => id === window.__LORD__) ?? null);
  /** One of them with next to nothing left, struck by the katana, and the ronin some way off again. */
  const humble = async (kind, x, z, from) => {
    await page.evaluate(
      ([kind, x, z]) => {
        const { sim } = window.__HON_KIEM__;
        const { state } = sim;
        state.enemies.length = state.telegraphs.length = window.__LAST__.length = 0;
        const id = (window.__LORD__ = sim.debug.spawn(kind, x, z));
        const lord = state.enemies.find((e) => e.id === id);
        Object.assign(lord, { hp: 1, speed: 0, cooldown: 1e6, anim: 'idle', animTime: 0, animDuration: 0, y: 0, py: 0 });
        const d = Math.hypot(x, z);
        Object.assign(state.player, { x: x - (x / d) * (lord.radius + 1), z: z - (z / d) * (lord.radius + 1), facing: Math.atan2(x, z), autoSlash: false, home: false });
      },
      [kind, x, z],
    );
    await page.keyboard.down('KeyJ');
    await until((state, _, kind) => state.enemies.some((e) => e.kind === kind && e.kneels > 0), kind);
    await page.keyboard.up('KeyJ');
    await page.evaluate(([x, z]) => Object.assign(window.__HON_KIEM__.sim.state.player, { x, z, px: x, pz: z, vx: 0, vz: 0 }), from);
  };
  const eye = () => page.evaluate(() => window.__HON_KIEM__.app.camera.position.y);
  /** Dashes the way of two keys. They stay down until he is on his way: a slow frame may come after one of them has been let go. */
  const dashes = async (...keys) => {
    for (const key of keys) await page.keyboard.down(key);
    await page.waitForTimeout(30);
    await page.keyboard.press('Space');
    await until((state) => state.player.action === 'dash' || state.player.action === 'issen', undefined, 5_000);
    for (const key of keys) await page.keyboard.up(key);
  };

  // --- On his knees ----------------------------------------------------------------------------
  const told = until(() => document.querySelector('.notes')?.textContent.includes('Đoạn Hồn'), undefined, 15_000).then(() => true, () => false);
  await humble('warden', 1.5, -1.5, [-3.4, 2.4]);
  await freezeWhen((state) => state.enemies.some((e) => e.kneels > 0 && e.kneels < 3.9), undefined, 10_000);
  const waiting = await lordOf();
  const label = await saysOf(page, 'dash');
  await shoot('last-kneels');
  const above = await eye();
  check('a lord whose strength is spent kneels and waits, and the HUD names the stroke', waiting.anim === 'stagger' && waiting.hp === 1 && label.includes('last stroke'), label);
  await thaw();
  check('the first time it is explained', await told);

  // --- The stroke ------------------------------------------------------------------------------
  await dashes('KeyD', 'KeyW');
  await freezeWhen((state) => state.player.action === 'issen' && state.player.actionTime > 0.27, undefined, 10_000);
  const low = await eye();
  await shoot('last-past');
  const bars = await page.evaluate(() => window.__HON_KIEM__.hud.get().entrance);
  await thaw();
  check('the picture cuts to the edge of the water', low < above * 0.4 && bars, `${above.toFixed(1)} m high, then ${low.toFixed(1)} m`);
  await freezeWhen((state) => state.enemies.some((e) => e.kind === 'warden' && e.anim === 'death' && e.animTime > 0.38), undefined, 10_000);
  await shoot('last-falls');
  const parted = await page.evaluate(() => {
    let halves = 0;
    window.__HON_KIEM__.app.scene.traverse((o) => {
      if (o.isSkinnedMesh && o.visible && o.parent?.scale.x === 1 && o.material.customProgramCacheKey().includes('halves')) halves++;
    });
    return halves;
  });
  const events = await page.evaluate(() => window.__LAST__.map(({ type }) => type));
  await thaw();
  check('he falls in two as the sword goes home', parted === 2 && events.filter((type) => type === 'lastStroke').length === 1, `${parted} halves`);
  await until((_, api) => !api.hud.get().entrance, undefined, 10_000);
  await page.waitForTimeout(1800);
  check('then the view is that of the fight again', Math.abs((await eye()) - above) < above * 0.4, `${(await eye()).toFixed(1)} m high`);

  // --- The other two -----------------------------------------------------------------------------
  for (const [kind, x, z, from, keys] of [['rival', -4, 5.5, [-0.5, 2], ['KeyA', 'KeyS']], ['dragon', 3, 4, [-2, 1], ['KeyD', 'KeyS']]]) {
    await until((state) => state.enemies.length === 0);
    await humble(kind, x, z, from);
    await freezeWhen((state) => state.enemies.some((e) => e.kneels > 0 && e.kneels < 4), undefined, 10_000);
    await shoot(`last-${kind}-kneels`);
    await thaw();
    await dashes(...keys);
    await freezeWhen((state, _, kind) => state.enemies.some((e) => e.kind === kind && e.anim === 'death' && e.animTime > 0.36), kind, 10_000);
    await shoot(`last-${kind}-falls`);
    const struck = await page.evaluate(() => window.__LAST__.some(({ type }) => type === 'lastStroke'));
    await thaw();
    check(`so it ends for the ${kind}`, struck);
  }

  // --- Nobody comes ------------------------------------------------------------------------------
  await until((state) => state.enemies.length === 0);
  await humble('warden', 2, -2, [-6, 6]);
  await until((state) => state.enemies.some((e) => e.kind === 'warden' && e.anim === 'death'), undefined, 20_000);
  const alone = await page.evaluate(() => window.__LAST__.map(({ type }) => type));
  check('left alone, he falls by himself', alone.includes('kneel') && !alone.includes('lastStroke'));
  await dispose(game, 'the last stroke');
}

/** Hộ Pháp: lords who fell by the last stroke serve him. One Flash calls them, one after the other, and each does what he is known for. */
async function playGuard(game) {
  const { page, begin, until, freezeWhen, thaw, shoot } = game;
  await begin();
  await page.evaluate(() => {
    const { sim } = window.__HON_KIEM__;
    const drain = sim.drainEvents;
    window.__GUARD__ = [];
    sim.drainEvents = () => {
      const events = drain();
      window.__GUARD__.push(...events.filter(({ type, source }) => type.startsWith('guard') || type === 'lastStroke' || (type === 'hit' && source === 'guard')));
      return events;
    };
    sim.state.wave.timer = 1e9;
    sim.debug.setInvulnerable(true);
    sim.state.toll.charge = 0.2;
  });
  const signs = () => page.evaluate(() => [...document.querySelectorAll('.hub-keys .lord')].map((sign) => sign.dataset.next));
  const events = (type) => page.evaluate((type) => window.__GUARD__.filter((event) => event.type === type), type);
  /** The souls that can be seen: a spirit of its own for the warden and the dragon, copies of him for the reflection. */
  const spirits = () =>
    page.evaluate(() => {
      let count = 0;
      window.__HON_KIEM__.app.scene.traverse((o) => {
        if (o.isSkinnedMesh && o.material.name === 'vfx.spirit' && o.parent.scale.x > 0.5) count++;
      });
      return count;
    });
  const dash = async (...keys) => {
    for (const key of keys) await page.keyboard.down(key);
    await page.waitForTimeout(40);
    await page.keyboard.press('Space');
    for (const key of keys) await page.keyboard.up(key);
  };

  // --- He takes a soul ---------------------------------------------------------------------------
  check('nobody serves him at first, and the HUD says nothing of it', (await signs()).length === 0);
  const told = until(() => document.querySelector('.notes')?.textContent.includes('Hộ Pháp'), undefined, 60_000).then(() => true, () => false);
  await page.evaluate(() => {
    const { sim } = window.__HON_KIEM__;
    const id = sim.debug.spawn('warden', 1.5, -1.5);
    const lord = sim.state.enemies.find((e) => e.id === id);
    Object.assign(lord, { hp: 1, speed: 0, cooldown: 1e6, anim: 'idle', animTime: 0, animDuration: 0, y: 0, py: 0 });
    const d = Math.hypot(1.5, 1.5);
    Object.assign(sim.state.player, { x: 1.5 - (1.5 / d) * (lord.radius + 1), z: -1.5 + (1.5 / d) * (lord.radius + 1), facing: Math.PI * 0.75, autoSlash: false, home: false });
  });
  await page.keyboard.down('KeyJ');
  await until((state) => state.enemies.some((e) => e.kneels > 0));
  await page.keyboard.up('KeyJ');
  await page.evaluate(() => Object.assign(window.__HON_KIEM__.sim.state.player, { x: -3.4, z: 2.4, px: -3.4, pz: 2.4, vx: 0, vz: 0 }));
  // A slow frame can leave the sword in its first swing after 300 ms. Wait on the action in the simulation.
  await until((state) => state.player.action === 'idle' && state.enemies.some((e) => e.kneels > 0));
  await dash('KeyD', 'KeyW');
  await freezeWhen((state) => state.enemies.some((e) => e.kind === 'warden' && e.anim === 'death' && e.animTime > 0.44), undefined, 20_000);
  await shoot('guard-soul');
  const parting = await spirits();
  await thaw();
  const [taken] = await events('guardTaken');
  check('the soul of a lord who fell by the last stroke stands up out of his body', taken?.kind === 'warden' && taken.first && parting === 1, `${parting} to be seen`);
  await until((_, api) => !api.hud.get().entrance, undefined, 10_000);
  check('from then on it serves him, and the HUD shows its sign', (await signs()).join() === 'true' && (await told));
  await until((state) => state.enemies.length === 0);

  // --- One Flash calls -----------------------------------------------------------------------------
  /** A crowd to his right, a giant who reels in front of him, and one lord who is next. */
  const crowd = async (kind) => {
    await page.evaluate((kind) => {
      const { sim } = window.__HON_KIEM__;
      const { state } = sim;
      state.enemies.length = state.orbs.length = window.__GUARD__.length = 0;
      for (const lord of ['warden', 'rival', 'dragon', 'giant', 'fox']) if (!state.guard.lords.includes(lord)) sim.debug.takeLord(lord);
      Object.assign(state.guard, { next: state.guard.lords.indexOf(kind), restLeft: 0 });
      Object.assign(state.player, { x: -5, z: 1, px: -5, pz: 1, vx: 0, vz: 0, facing: Math.PI / 2, action: 'idle', actionTime: 0, actionDuration: 0, dashCooldownLeft: 0, autoSlash: false, home: false });
      const place = (what, x, z, rest) => {
        const id = sim.debug.spawn(what, x, z);
        Object.assign(state.enemies.find((e) => e.id === id), { speed: 0, cooldown: 1e6, anim: 'idle', animTime: 0, animDuration: 0, hp: 1e5, maxHp: 1e5, ...rest });
      };
      place('brute', -2, 1, { anim: 'stagger', animDuration: 5 });
      for (const [x, z, what] of [[4.5, -1.5, 'husk'], [5.5, 0.3, 'kasa'], [6, 2.4, 'husk'], [4.6, 3.4, 'husk'], [3.6, 0.6, 'husk']]) place(what, x, z);
    }, kind);
    await page.waitForTimeout(250);
    await dash('KeyD');
  };
  const struck = async () => new Set((await events('hit')).map(({ enemyId }) => enemyId)).size;
  const over = () => until((state) => state.guard.guardian === null && state.guard.restLeft > 0, undefined, 20_000);

  await crowd('warden');
  await freezeWhen((state) => state.guard.guardian?.time > 0.42, undefined, 10_000);
  await shoot('guard-warden');
  const rises = await page.evaluate(() => {
    const { guard, player } = window.__HON_KIEM__.sim.state;
    return { kind: guard.guardian.kind, away: Math.hypot(guard.guardian.x - player.x, guard.guardian.z - player.z) };
  });
  const giant = await spirits();
  await thaw();
  await freezeWhen((state) => state.guard.guardian?.time > 0.68, undefined, 10_000);
  await shoot('guard-warden-strikes');
  await thaw();
  await over();
  check('One Flash calls the warden, who rises at his back', rises.kind === 'warden' && rises.away < 2 && giant === 1, `${rises.away.toFixed(1)} m behind him`);
  check('and sweeps the pond before him with one blow', (await struck()) >= 5 && (await events('guardStrike')).length === 1, `${await struck()} struck`);
  const rest = await page.evaluate(() => ({ ready: window.__HON_KIEM__.hud.get().lordReady, signs: document.querySelectorAll('.hub-keys .lord').length, next: window.__HON_KIEM__.hud.get().lord }));
  check('then they rest, and the next one is marked', rest.ready < 0.5 && rest.signs === 5 && rest.next !== 'warden', `${rest.next} is next`);

  await crowd('rival');
  await freezeWhen((state) => state.guard.guardian?.way.length === 3, undefined, 10_000);
  await shoot('guard-rival');
  const early = await struck();
  await thaw();
  await until(() => window.__GUARD__.some(({ type }) => type === 'guardStrike'));
  await freezeWhen((state) => state.guard.guardian?.done, undefined, 10_000);
  await shoot('guard-rival-strikes');
  await thaw();
  await over();
  check('his reflection goes through the crowd, and all of them are struck as its sword goes home', early === 0 && (await events('guardPass')).length >= 5 && (await struck()) >= 5, `${(await events('guardPass')).length} passes, ${await struck()} struck`);

  await crowd('dragon');
  await freezeWhen((state) => state.guard.guardian?.time > 0.42, undefined, 10_000);
  await shoot('guard-dragon');
  const leaps = await page.evaluate(() => window.__HON_KIEM__.sim.state.guard.guardian.y);
  // Its head has to be drawn where the rules have it.
  const astray = await page.evaluate(() => {
    const { app, sim } = window.__HON_KIEM__;
    let away = Infinity;
    app.scene.traverse((o) => {
      if (!o.isSkinnedMesh || o.material.name !== 'vfx.spirit' || o.parent.scale.x < 0.5) return;
      const { elements } = o.parent.getObjectByName('head').matrixWorld;
      const { x, y, z } = sim.state.guard.guardian;
      away = Math.min(away, Math.hypot(elements[12] - x, elements[13] - y, elements[14] - z));
    });
    return away;
  });
  await thaw();
  await freezeWhen((state) => state.guard.guardian?.time > 1, undefined, 10_000);
  await shoot('guard-dragon-hunts');
  await thaw();
  await over();
  check('the dragon leaps over his head and hunts them down one after the other', leaps > 2 && astray < 1.5 && (await struck()) >= 4, `${leaps.toFixed(1)} m high, ${await struck()} struck`);

  await crowd('giant');
  await freezeWhen((state) => state.guard.guardian?.time > 0.45, undefined, 10_000);
  await shoot('guard-giant');
  await thaw();
  await until(() => window.__GUARD__.some(({ type }) => type === 'guardStrike'));
  await freezeWhen((state) => state.guard.guardian?.time > 0.82, undefined, 10_000);
  await shoot('guard-giant-claps');
  await thaw();
  await over();
  check('the giant brings his palms together where most of them stand', (await struck()) >= 4 && (await events('guardStrike')).length === 1, `${await struck()} struck`);

  await crowd('fox');
  await freezeWhen((state) => state.guard.guardian?.time > 0.4, undefined, 10_000);
  await shoot('guard-fox');
  await thaw();
  await freezeWhen((state) => state.guard.guardian?.way.length >= 6, undefined, 10_000);
  await shoot('guard-fox-fires');
  await thaw();
  await over();
  check('the fox sends one of her fires after each of them', (await struck()) >= 5 && (await events('guardStrike')).length >= 5, `${(await events('guardStrike')).length} fires, ${await struck()} struck`);
  await page.waitForTimeout(1800);
  check('and nothing of them stays behind', (await spirits()) === 0);

  // --- Among his gifts -------------------------------------------------------------------------------
  const listed = (await readPage(game, 'character', '.page-gift')).join();
  check('his own page names what they do', ['Khai Sơn', 'Thập Bộ', 'Long Đằng', 'Hợp Chưởng', 'Cửu Hỏa'].every((name) => listed.includes(name)));
  await dispose(game, 'the guardians');
}

/** What strikes from beyond the edge of the picture is pointed at, on a wide screen and on phones, and nothing lies over the arrows. */
async function playBeyond(game) {
  const others = await Promise.all([open({ phone: [844, 390] }), open({ phone: [390, 844] })]);
  /** Foes that wind up at these places and never come to an end with it, and what of the picture belongs to the interface. */
  const crowd = async ({ page, until }, foes) => {
    await page.evaluate((list) => {
      const { app, sim } = window.__HON_KIEM__;
      const { state, debug } = sim;
      if (state.phase !== 'playing') app.start();
      debug.setInvulnerable(true);
      Object.assign(state.wave, { timer: 1e9 });
      state.player.autoSlash = false;
      state.enemies.length = state.telegraphs.length = 0;
      Object.assign(state.player, { x: 0, z: 0, px: 0, pz: 0, vx: 0, vz: 0, facing: Math.PI });
      for (const [kind, x, z, left] of list) {
        const id = debug.spawn(kind, x, z);
        const enemy = state.enemies.find((e) => e.id === id);
        Object.assign(enemy, { x, z, px: x, pz: z, anim: 'idle', animTime: 0, animDuration: 0, cooldown: 1e6, speed: 0, hp: 1e5, maxHp: 1e5 });
        // Time stands still for them just before the blow.
        if (left !== undefined) Object.defineProperties(enemy, { anim: { get: () => 'windup', set() {} }, attack: { get: () => 'claw', set() {} }, animDuration: { get: () => 1, set() {} }, animTime: { get: () => 1 - left, set() {} } });
      }
    }, foes);
    await until((state, api) => api.hud.get().screen === 'playing' && state.enemies.length > 0);
    await page.waitForTimeout(1600 * PATIENCE);
    // The simulation goes on; only what is in the batch counts.
    return page.evaluate(() => {
      const { app } = window.__HON_KIEM__;
      const { geometry, visible } = app.scene.getObjectByName('vfx.beyond');
      const { array, stride } = geometry.attributes.aPlace.data;
      const arrows = [];
      for (let i = 0; visible && i < geometry.instanceCount; i++) {
        const [x, y, angle, size, full, presence, sharp] = array.slice(i * stride, (i + 1) * stride);
        arrows.push({ x: (x + 1) * 0.5 * innerWidth, y: (1 - y) * 0.5 * innerHeight, angle, size, full, presence, sharp });
      }
      const lies = [...document.querySelectorAll('.hub-map, .tower-news > *, .boss, .hub-tools button, .note, .vitals, .tower-fan, .hub-keys button, .thumb, .stick__base')].map((element) => element.getBoundingClientRect());
      const hidden = arrows.filter(({ x, y, size }) => x < size || y < size || x > innerWidth - size || y > innerHeight - size || lies.some(({ left, top, right, bottom }) => x > left - size * 0.5 && x < right + size * 0.5 && y > top - size * 0.5 && y < bottom + size * 0.5));
      return { arrows, hidden: hidden.length };
    });
  };
  const AROUND = [['husk', 13, 1, 0.1], ['kasa', -12, 5, 0.45], ['wisp', 1.5, 13, 0.7], ['wisp', 4, 12.5, 0.25], ['brute', -11, -9.5, 0.6], ['husk', 2, -2.5, 0.3]];

  // --- A wide screen ------------------------------------------------------------------------------------
  await game.begin();
  const told = game.until(() => document.querySelector('.notes')?.textContent.includes('Sát Khí'), undefined, 60_000).then(() => true, () => false);
  await game.page.evaluate(() => {
    const { sim } = window.__HON_KIEM__;
    Object.assign(sim.state.wave, { timer: 1e9 });
    sim.state.enemies.length = 0;
    sim.debug.spawn('wisp', 2, 10);
  });
  check('a blow from beyond the edge is explained once', await told);
  const wide = await crowd(game, AROUND);
  await game.shoot('beyond');
  const sizes = [...wide.arrows].sort((a, b) => a.full - b.full).map(({ size }) => size);
  check('everybody who winds up beyond the edge has an arrow, and nobody else', wide.arrows.length === 5 && wide.arrows.every(({ sharp }) => sharp > 0.9), `${wide.arrows.length} arrows`);
  check('which grows until the blow falls', sizes.every((size, i) => !i || size > sizes[i - 1]), sizes.map((size) => size.toFixed(0)).join(', '));
  check('and lies clear of everything else', wide.hidden === 0, `${wide.hidden} hidden`);

  // --- The last of a wave ---------------------------------------------------------------------------------
  await game.page.evaluate(() => Object.assign(window.__HON_KIEM__.sim.state.wave, { phase: 'fighting', remaining: 3 }));
  const few = await crowd(game, [['husk', 13, -3], ['wisp', -3, 13], ['husk', -2, -3]]);
  await game.shoot('beyond-last');
  check('the last few of a wave have one too, and a faint one', few.arrows.length === 2 && few.arrows.every(({ sharp, presence }) => sharp < 0.1 && presence < 0.7), `${few.arrows.length} arrows`);

  // --- In somebody's hands ----------------------------------------------------------------------------------
  for (const [i, name] of ['beyond-phone', 'beyond-upright'].entries()) {
    const seen = await crowd(others[i], AROUND);
    await others[i].shoot(name);
    check(`${i ? 'an upright phone' : 'a phone on its side'} shows them clear of the thumbs`, seen.arrows.length >= 3 && seen.hidden === 0, `${seen.arrows.length} arrows, ${seen.hidden} hidden`);
    await others[i].page.close();
  }
  await dispose(game, 'blows from beyond the edge');
}

/** A crowd takes turns: no two shots together, and while some keep him busy two others go round him. */
async function playSiege(game) {
  const { page, begin, freezeWhen, thaw, shoot } = game;
  await begin();
  await page.evaluate(() => {
    const { sim } = window.__HON_KIEM__;
    const { state, debug } = sim;
    debug.setInvulnerable(true);
    state.wave.timer = 1e9;
    state.enemies.length = state.telegraphs.length = 0;
    // He looks away from the camera and lifts no hand.
    Object.assign(state.player, { x: 0, z: 2, px: 0, pz: 2, vx: 0, vz: 0, facing: Math.PI, autoSlash: false });
    state.blades.length = 0;
    const place = (kind, x, z, cooldown) => {
      const id = debug.spawn(kind, x, z);
      Object.assign(state.enemies.find((e) => e.id === id), { anim: 'idle', animTime: 0, animDuration: 0, cooldown, hp: 1e5, maxHp: 1e5 });
    };
    place('brute', 0, -1.4, 0.8);
    for (const x of [-2.4, -1.2, 1.2, 2.4]) place('husk', x, -1.6, 0.9);
    for (let i = 0; i < 5; i++) place('wisp', 6.5 * Math.sin(i * 1.25 + 2.2), 2 + 6.5 * Math.cos(i * 1.25 + 2.2), 0);
    const seen = (window.__SIEGE__ = { shots: [], making: 0, behind: 0 });
    const step = sim.step;
    // A page that is late takes several steps at once, so every step is looked at.
    sim.step = (input) => {
      const making = new Set(state.enemies.filter(({ anim, attack }) => anim === 'windup' && attack === 'bolt'));
      step(input);
      for (const { anim } of making) if (anim === 'attack') seen.shots.push(state.time);
      seen.making = Math.max(seen.making, making.size);
      seen.behind = Math.max(seen.behind, state.enemies.filter(({ kind, x, z }) => kind === 'husk' && Math.abs(Math.atan2(x - state.player.x, z - state.player.z)) < 0.75).length);
    };
  });
  await freezeWhen((state) => state.enemies.some(({ kind, anim, x, z }) => kind === 'husk' && anim === 'windup' && z > state.player.z + 1 && Math.abs(x - state.player.x) < 1.8));
  await shoot('siege');
  await thaw();
  await page.waitForFunction(() => window.__SIEGE__.shots.length >= 12);
  const { shots, making, behind } = await page.evaluate(() => window.__SIEGE__);
  const closest = Math.min(...shots.slice(1).map((at, i) => at - shots[i]));
  check('five lanterns shoot one after the other', making <= 2 && closest > 0.33, `${making} in the making at most, ${closest.toFixed(2)} s apart at least`);
  // Two go at a time. When they have struck, a third may find its way there, but never the whole crowd.
  check('two of a crowd go round him, and strike from behind', behind === 2 || behind === 3, `${behind} of 4 at his back`);
  await dispose(game, 'a siege');
}

/** What he sets out with: marks from duels open other arms, which are chosen in the lobby and kept. */
async function playArms(game) {
  const { page, until, shoot } = game;
  const others = await Promise.all([open({ phone: [844, 390] }), open({ phone: [390, 844] }), open({ phone: [640, 320] })]);
  const rack = ({ page: each }) => each.locator('.lobby__arms');
  check('nobody is asked about arms before his first marks', (await rack(game).count()) === 0);
  // Three marks for each of seven foes, as the book keeps them.
  const earn = ({ page: each }) =>
    each.evaluate(() => {
      const { hud } = window.__HON_KIEM__;
      hud.set({ duels: Object.fromEntries(['husk', 'wisp', 'kasa', 'brute', 'toad', 'mada', 'warden'].map((kind) => [kind, { time: 1, unscathed: true }])) });
      localStorage.setItem('hon-kiem.duels', JSON.stringify(hud.get().duels));
    });
  await earn(game);
  const choices = rack(game).getByRole('button');
  await choices.first().waitFor();
  await page.getByRole('button', { name: /Tam Tài/ }).click();
  const told = await rack(game).getByRole('status').innerText();
  await page.waitForTimeout(400);
  await shoot('arms');
  check('marks from duels open five ways to begin, and each says what it gives and takes', (await choices.count()) === 5 && told.includes('A blade of every family') && told.includes('15 less health'), told.replaceAll('\n', ' '));

  /** Whether the rack covers any other part of the lobby, or leaves the screen. */
  const lies = ({ page: each }) =>
    each.evaluate(() => {
      const box = (element) => element.getBoundingClientRect();
      const own = box(document.querySelector('.lobby__arms'));
      const inside = own.left >= 0 && own.top >= 0 && own.right <= innerWidth && own.bottom <= innerHeight;
      const others = [...document.querySelectorAll('.lobby__name, .lobby__mode, .lobby__corner button, .lobby__seasons .choice__option, .lobby__acts .button, .lobby__groups button')].map(box).filter(({ width }) => width > 0);
      const visible = others.every(({ left, top, right, bottom }) => left >= 0 && top >= 0 && right <= innerWidth && bottom <= innerHeight);
      // A button inside the viewport can still be hidden by the menu along the bottom.
      const reachable = [...document.querySelectorAll('.lobby__acts button')].every((button) => {
        const { left, top, width, height } = box(button);
        return !width || button.contains(document.elementFromPoint(left + width / 2, top + height / 2));
      });
      const whole = visible && reachable;
      // The button in the corner is as large as a thumb, and more than what is seen of it.
      return { inside, whole, clear: others.every((other) => own.right <= other.left + 3 || other.right <= own.left + 3 || own.bottom <= other.top + 3 || other.bottom <= own.top + 3) };
    });
  const wide = await lies(game);
  check('the rack lies clear of the rest of the lobby', wide.inside && wide.whole && wide.clear, JSON.stringify(wide));
  const size = page.viewportSize();
  const crowded = [];
  for (const [width, height] of [[1024, 768], [1280, 720], [1366, 650], [1440, 900], [1536, 730]]) {
    await page.setViewportSize({ width, height });
    const { inside, whole, clear } = await lies(game);
    if (!inside || !whole || !clear) crowded.push(`${width} by ${height}`);
  }
  await page.setViewportSize(size);
  check('in the windows of laptops and of a tablet as well', crowded.length === 0, crowded.join(', '));
  for (const [i, name] of ['arms-phone', 'arms-upright', 'arms-small'].entries()) {
    await earn(others[i]);
    await rack(others[i]).getByRole('button').nth(1).tap();
    await others[i].page.waitForTimeout(400);
    await others[i].shoot(name);
    const place = await lies(others[i]);
    check(`${['on a phone on its side', 'on an upright phone', 'on the smallest one'][i]} as well`, place.inside && place.whole && place.clear, JSON.stringify(place));
    await others[i].page.close();
  }

  await page.reload();
  await until((_, api) => api.hud.get().screen === 'title');
  check('the choice is there again after a reload', (await page.getByRole('button', { name: /Tam Tài/ }).getAttribute('aria-pressed')) === 'true');
  await page.getByRole('button', { name: /^Enter the Tower/ }).click();
  await until((state) => state.phase === 'playing');
  // Every wave that is survived makes him stronger, so he is asked at once.
  const begun = await page.evaluate(() => {
    const { blades, player } = window.__HON_KIEM__.sim.state;
    return { families: blades.map(({ archetype }) => archetype).join(), health: player.maxHp };
  });
  await page.waitForTimeout(1200);
  await shoot('arms-trinity');
  check('he sets out with what was chosen', begun.families === 'slash,pierce,crush' && begun.health === 105, JSON.stringify(begun));
  await page.evaluate(() => {
    const { app } = window.__HON_KIEM__;
    app.toTitle();
    app.setArms('empty');
    app.start();
  });
  await until((state) => state.intent.ready && state.blades.length === 0);
  await page.waitForTimeout(600);
  await page.keyboard.press('KeyX');
  await until((state) => state.myriad.active);
  check('without a blade he calls ten thousand', true);
  await dispose(game, 'other arms');
}

/** Nhật Luyện: from the lobby to its board, once with his hands off the keys. */
async function playDaily(game) {
  const { page, until, shoot } = game;
  const others = await Promise.all([open({ phone: [844, 390] }), open({ phone: [390, 844] }), open({ phone: [640, 320] })]);
  const openBoard = async ({ page: each, until: wait }) => {
    await each.getByRole('button', { name: /^Trial of the day/ }).click();
    await wait((_, api) => api.hud.get().daily !== null && api.hud.get().ladder.state === 'ready');
    await each.locator('.daily').waitFor();
    await each.waitForTimeout(500);
  };
  await openBoard(game);
  await shoot('daily-board');
  const told = (await page.locator('.daily__terms').innerText()).replace(/\s+/g, ' ');
  const { day, seed } = await page.evaluate(() => window.__HON_KIEM__.hud.get().daily);
  check('the board tells which trial it is today', /Season .+ Omen .+ Arms .+/.test(told) && day === new Date().toISOString().slice(0, 10), `${day}: ${told}`);

  for (const [i, name] of ['daily-phone', 'daily-upright', 'daily-small'].entries()) {
    const other = others[i];
    await openBoard(other);
    await other.shoot(name);
    const place = await other.page.evaluate(() => {
      const box = (element) => element.getBoundingClientRect();
      const parts = [...document.querySelectorAll('.page-board > *, .page-board button')].map(box).filter(({ width }) => width > 0);
      const list = document.querySelector('.hub-page .settings__list');
      // An arrow is as large as a thumb and hangs over the edge that its sign stands on.
      return { parts: parts.length, inside: parts.every(({ left, right }) => left >= -12 && right <= innerWidth + 1) && list.scrollWidth <= list.clientWidth + 1 && box(list).bottom <= innerHeight + 1, list: list.clientHeight };
    });
    check(`${['on a phone on its side', 'on an upright phone', 'on the smallest one'][i]} there is room for it and for the list`, place.parts > 4 && place.inside && place.list > 90, JSON.stringify(place));
    await other.page.close();
  }

  await page.getByRole('button', { name: 'Take the trial' }).click();
  await until((state) => state.phase === 'playing');
  await page.waitForTimeout(1500);
  await shoot('daily-run');
  const begun = await page.evaluate(() => {
    const { sim, hud } = window.__HON_KIEM__;
    const { arms, biome, omen, seed: dealt, wave } = sim.state;
    const switches = document.querySelectorAll('.hud .choice').length;
    sim.setBiome(biome === 'winter' ? 'spring' : 'winter');
    return { arms, biome, omen: omen?.id, seed: dealt, wave: wave.number, switches, still: sim.state.biome === biome, onTrial: hud.get().onTrial };
  });
  check('he sets out by its seed, under its omen from the first wave on, and the season stays', begun.seed === seed && begun.omen && begun.wave === 1 && begun.switches === 0 && begun.still && begun.onTrial, JSON.stringify(begun));

  // Left alone, his blade would keep him alive for more than a minute.
  await until((state) => state.rank.points > 0, undefined, 60_000);
  await page.evaluate(() => window.__HON_KIEM__.app.toggleAuto());
  await until((_, api) => api.hud.get().screen === 'dead', undefined, 90_000);
  const field = page.getByLabel(/your name/i);
  await field.waitFor();
  await page.waitForTimeout(1500);
  check('it is not his farthest run, whatever it came to', await page.evaluate(() => localStorage.getItem('hon-kiem.record') === null));
  // Entering a run in the real leaderboard is nothing for a check.
  if (!values.url) {
    await field.click();
    await page.keyboard.type('Nhật Kiếm');
    await page.keyboard.press('Enter');
    await until((_, api) => ['placed', 'refused'].includes(api.hud.get().entry.state), undefined, 60_000);
    const entry = await page.evaluate(() => window.__HON_KIEM__.hud.get().entry);
    await page.waitForTimeout(300);
    await shoot('daily-fallen');
    check('the board plays the trial again and gives it a place of its own', entry.standing?.day?.place === 1 && entry.standing.all.place === 0, JSON.stringify(entry));
    await page.getByRole('button', { name: 'Leaderboard' }).click();
    await page.locator('.ladder__row--you', { hasText: 'Nhật Kiếm' }).waitFor();
    await page.waitForTimeout(400);
    await shoot('daily-placed');
    await page.locator('.hub-page').getByRole('button', { name: 'Leaderboard', exact: true }).click();
    await until((_, api) => api.hud.get().ladder.span === 'all' && api.hud.get().ladder.state === 'ready');
    check('he stands on the board of the day and on no other', await page.evaluate(() => window.__HON_KIEM__.hud.get().ladder.board.you === null));
    await page.keyboard.press('Escape');
    await page.locator('.hub-page').waitFor({ state: 'detached' });
  }
  // The board is told of every run as it begins. Whoever leaves before it has answered hangs up on it.
  const answered = () => page.waitForResponse((response) => response.url().endsWith('/api/runs'));
  await Promise.all([answered(), page.getByRole('button', { name: 'Rise again' }).click()]);
  await until((state) => state.phase === 'playing');
  check('rising again is another try at the same trial', await page.evaluate((dealt) => window.__HON_KIEM__.sim.state.seed === dealt, seed));
  await Promise.all([
    answered(),
    page.evaluate(() => {
      const { app } = window.__HON_KIEM__;
      app.toTitle();
      app.start();
    }),
  ]);
  check('and a run from the lobby is a run like any other', await page.evaluate(() => !window.__HON_KIEM__.hud.get().onTrial && window.__HON_KIEM__.sim.state.omen === null));
  await dispose(game, 'the trial of the day');
}

/** Waits until a page is open under this title. */
const titled = async (page, title) => {
  await page.locator('.hub-page:not([inert]) #hub-title').getByText(title, { exact: true }).waitFor({ state: 'attached' });
  await page.waitForTimeout(400);
};
/** The settings are one level under the menu, which is open already while a fight waits. */
async function toSettings(page) {
  if (!(await page.locator('.hub-page:not([inert])').count())) await page.locator('.lobby__groups button', { hasText: 'Menu' }).click();
  await titled(page, 'Menu');
  await page.locator('.page-ways button', { hasText: 'Settings' }).click();
  await titled(page, 'Settings');
}

/** What he sets on the one page of settings, from the lobby and from the pause: it holds at once, after a reload, and against the wishes of the system. */
async function playSettings(game) {
  const { page, until, shoot } = game;
  const others = await Promise.all([open({ phone: [844, 390] }), open({ phone: [390, 844] }), open({ phone: [640, 320] })]);
  const openPage = ({ page: each }) => toSettings(each);
  const choose = (line, value, each = page) => each.getByRole('group', { name: line, exact: true }).getByRole('button', { name: value, exact: true }).click();
  const comesTo = () =>
    page.evaluate(() => {
      const { app, hud } = window.__HON_KIEM__;
      const { settings } = hud.get();
      return { ...settings, shaken: app.rig.shakeScale, glare: app.env.glareScale, volumes: { ...app.sound.volumes }, yellow: app.post.feedback.yellow };
    });

  await openPage(game);
  await shoot('settings');
  for (const [line, value] of [['Auto attack', 'Off'], ['Colour of warnings', 'Yellow'], ['Quality', 'Medium'], ['Camera shake', 'Off'], ['Flashes', 'Soft'], ['Music, wind and rain', '25'], ['Blades, foes and signals', '50']]) await choose(line, value);
  const set = await comesTo();
  check('every setting holds at once', set.quality === 'medium' && set.shaken === 0 && set.glare === 0.4 && set.volumes.music === 0.25 && set.volumes.effects === 0.5 && set.yellow && !set.autoSlash, JSON.stringify(set));
  await page.keyboard.press('Escape');
  await titled(page, 'Menu');
  await page.keyboard.press('Escape');
  await page.locator('.hub-page').waitFor({ state: 'detached' });
  check('Escape goes back to the lobby and begins nothing', await page.evaluate(() => window.__HON_KIEM__.hud.get().screen === 'title'));
  await page.reload();
  await until((_, api) => api.hud.get().screen === 'title');
  check('it is all there again after a reload', JSON.stringify(await comesTo()) === JSON.stringify(set));

  // --- In the fight --------------------------------------------------------------------
  await page.keyboard.press('Enter');
  await until((state) => state.phase === 'playing');
  check('he sets out the way he has set it', await page.evaluate(() => !window.__HON_KIEM__.sim.state.player.autoSlash));
  await until((_, api) => api.app.sound.mixer?.context.state === 'running');
  await page.waitForTimeout(700);
  const gains = await page.evaluate(() => {
    const { effects, music } = window.__HON_KIEM__.app.sound.mixer;
    return [effects.dry.gain.value, music.dry.gain.value];
  });
  check('music and blades each have a volume of their own', Math.abs(gains[0] - 0.5) < 0.05 && gains[1] < 0.75 * 0.27, gains.map((gain) => gain.toFixed(3)).join(', '));
  await page.evaluate(() => {
    const { sim } = window.__HON_KIEM__;
    sim.debug.setInvulnerable(true);
    sim.debug.gotoWave(1);
    Object.assign(sim.state.player, { x: 0, z: 0, px: 0, pz: 0, facing: Math.PI, home: false });
    sim.debug.spawn('kasa', 2.5, -5.5);
    sim.debug.spawn('brute', -2.2, -1.2);
  });
  await until((state) => state.telegraphs.length > 1, undefined, 60_000);
  await page.evaluate(() => void (window.__HON_KIEM__.app.frozen = true));
  await page.waitForTimeout(300);
  await shoot('settings-yellow');
  await page.evaluate(() => window.__HON_KIEM__.app.set({ warning: 'vermilion' }));
  await page.waitForTimeout(200);
  await shoot('settings-red');
  await page.evaluate(() => {
    window.__HON_KIEM__.app.set({ warning: 'yellow' });
    window.__HON_KIEM__.app.frozen = false;
  });

  await page.keyboard.press('Escape');
  await until((_, api) => api.hud.get().screen === 'paused');
  await openPage(game);
  await choose('Auto attack', 'On');
  await page.keyboard.press('Escape');
  await titled(page, 'Menu');
  check('Escape goes back to the pause, and the fight waits', await page.evaluate(() => window.__HON_KIEM__.hud.get().screen === 'paused' && !window.__HON_KIEM__.sim.state.player.autoSlash));
  await page.getByRole('button', { name: /^Resume/ }).click();
  await until((state) => state.player.autoSlash);
  await page.keyboard.press('KeyT');
  await until((state, api) => !state.player.autoSlash && !api.hud.get().settings.autoSlash);
  check('what he turns on in the pause holds as soon as he goes on, and the key for it is remembered as well', await page.evaluate(() => JSON.parse(localStorage.getItem('hon-kiem.settings')).chosen.autoSlash === false));

  // --- Whoever has asked the system for less motion --------------------------------------
  await page.keyboard.press('Escape');
  await until((_, api) => api.hud.get().screen === 'paused');
  await openPage(game);
  await page.getByRole('button', { name: 'Reset all' }).click();
  const usual = await comesTo();
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await until((_, api) => !api.hud.get().settings.looks);
  const calm = await comesTo();
  await choose('Camera shake', 'Soft');
  const own = await comesTo();
  check('less motion sets the defaults, and he has the last word', usual.shaken === 1 && usual.glare === 1 && !usual.yellow && calm.shaken === 0 && calm.glare === 0 && own.shaken === 0.4 && own.glare === 0, JSON.stringify([usual.shaken, calm.shaken, own.shaken]));
  await page.emulateMedia({ reducedMotion: null });

  for (const [i, name] of ['settings-phone', 'settings-upright', 'settings-small'].entries()) {
    const other = others[i];
    await openPage(other);
    await other.shoot(name);
    const place = await other.page.evaluate(() => {
      const box = (element) => element.getBoundingClientRect();
      const parts = [...document.querySelectorAll('.settings .menu__title, .settings__list, .settings__foot .button, .settings__line')].map(box);
      return { inside: parts.every(({ left, right }) => left >= 0 && right <= innerWidth + 1) && box(document.querySelector('.settings__foot')).bottom <= innerHeight + 1, list: Math.round(box(document.querySelector('.settings__list')).height) };
    });
    check(`${['a phone on its side', 'an upright phone', 'the smallest one'][i]} has room for them`, place.inside && place.list > 200, JSON.stringify(place));
    await other.page.close();
  }
  await dispose(game, 'the settings');
}

/** Another language in the middle of a fight: every word at once, and of the run nothing. */
async function playLanguage(game) {
  const { page, begin, until, shoot } = game;
  /** Every line that he can read or have read to him, but for names, which keep their accents in any language, and for what is written on keys. */
  const lines = () =>
    page.evaluate(() => {
      const found = new Set();
      const walker = document.createTreeWalker(document.querySelector('.ui'), NodeFilter.SHOW_TEXT);
      for (let node; (node = walker.nextNode()); ) if (node.parentElement.checkVisibility({ opacityProperty: true, visibilityProperty: true }) && !node.parentElement.closest('.key, [lang="vi"]')) found.add(node.data.trim());
      for (const element of document.querySelectorAll('.ui [aria-label]')) if (element.checkVisibility()) found.add(element.ariaLabel);
      return [...found].filter((line) => /[a-z]{3}/i.test(line) && !/[\u00c0-\u1ef9]/.test(line));
    });
  const run = () => page.evaluate(() => JSON.stringify(window.__HON_KIEM__.sim.state));
  const now = () => page.evaluate(() => ({ lang: document.documentElement.lang, time: window.__HON_KIEM__.sim.state.time, seed: window.__HON_KIEM__.sim.state.seed, here: window.__HERE__ }));
  const turn = async (name, lang) => {
    await page.keyboard.press('Escape');
    await until((_, api) => api.hud.get().screen === 'paused');
    const before = await run();
    await page.evaluate(() => window.__HON_KIEM__.app.openSettings());
    const read = await lines();
    await page.getByRole('group', { name: /^(Language|Ngôn ngữ)$/ }).last().getByRole('button', { name, exact: true }).click();
    await until((_, __, lang) => document.documentElement.lang === lang, lang);
    await page.waitForTimeout(300);
    const page_ = await lines();
    await page.keyboard.press('Escape');
    await page.waitForTimeout(600);
    const pause = await lines();
    const same = (await run()) === before;
    await page.keyboard.press('Escape');
    await until((_, api) => api.hud.get().screen === 'playing');
    return { read, page: page_, pause, same };
  };

  await begin();
  await page.evaluate(() => {
    window.__HERE__ = true;
    const { sim } = window.__HON_KIEM__;
    sim.debug.gotoWave(8);
    for (const kind of ['husk', 'kasa', 'brute']) sim.debug.spawn(kind, 4, 5);
  });
  await until((state) => state.enemies.length > 2);
  const [english, begun] = [await lines(), await now()];
  await shoot('language-en');
  const over = await turn('Tiếng Việt', 'vi');
  await page.waitForTimeout(500);
  const vietnamese = await lines();
  await shoot('language-vi');
  const kept = [...new Set([...english, ...over.read])].filter((line) => line !== 'English' && [...over.page, ...over.pause, ...vietnamese].includes(line));
  check('another language in the middle of a fight reaches every line of the HUD, the pause and the settings', english.length > 5 && over.read.length > 20 && vietnamese.length < 5 && !kept.length, `${english.length} and ${over.read.length} lines, still the same: ${kept.join(' | ') || 'none'}`);
  await until((state, _, time) => state.time > time + 1, begun.time);
  const after = await now();
  check('and the run goes on from where it stood, on the same page', over.same && after.here && after.seed === begun.seed && after.time > begun.time, JSON.stringify(after));
  const back = await turn('English', 'en');
  const again = await lines();
  check('and back again', back.same && english.filter((line) => again.includes(line)).length > 5, `${again.length} lines`);
  await turn('Tiếng Việt', 'vi');
  await dispose(game, 'the languages');
  await page.reload();
  await until((_, api) => api.hud.get().screen === 'title');
  check('the choice outlasts a reload', (await now()).lang === 'vi');
}

/** The keys he fights with: chosen on the page of settings, shown wherever a key is named, and still his after a reload. */
async function playKeys(game) {
  const { page, until, shoot } = game;
  const upright = await open({ phone: [390, 844] });
  const keyList = page.locator('.settings__part').filter({ has: page.locator('.keys') });
  const keyStatus = page.locator('.keys__said');
  const row = (name) => keyList.locator('.keys__one', { hasText: name });
  const cap = async (name) => (await row(name).locator('.key').textContent()).trim();
  const chosen = async () => JSON.stringify(Object.entries(await page.evaluate(() => window.__HON_KIEM__.hud.get().settings.binds ?? {})).sort());
  await toSettings(page);

  await row('Dash').click();
  await row('Dash').scrollIntoViewIfNeeded();
  await shoot('keys-ask');
  await page.keyboard.press('KeyE');
  await until((_, api) => api.hud.get().settings.binds?.dash === 'KeyE');
  check('a key that is in use changes places with the old one', (await cap('Dash')) === 'E' && (await cap('Volley')) === 'Space' && /Volley is on Space/.test(await keyStatus.textContent()), await chosen());
  await row('Formation').click();
  await page.keyboard.press('KeyM');
  const refused = await keyStatus.textContent();
  const quiet = await page.evaluate(() => window.__HON_KIEM__.hud.get().settings.sound);
  await page.keyboard.press('Escape');
  check('a key that menus need is refused, and Escape keeps the old one without closing the page', /taken/.test(refused) && quiet === 'full' && (await cap('Formation')) === 'C' && (await page.locator('.hub-page .keys').isVisible()));
  await row('Forward').click();
  await page.keyboard.press('KeyY');
  await until((_, api) => api.hud.get().settings.binds?.up === 'KeyY');
  await shoot('keys');

  await page.reload();
  await until((_, api) => api.hud.get().screen === 'title');
  check('his keys are there again after a reload', (await chosen()) === JSON.stringify([['dash', 'KeyE'], ['e', 'Space'], ['up', 'KeyY']]), await chosen());
  await page.locator('.lobby__groups button', { hasText: 'Menu' }).click();
  const listed = await page.locator('.hub-page:not([inert]) .controls').innerText();
  check('the list of controls names them', /Y\s*A\s*S\s*D/.test(listed), listed.replaceAll('\n', ' ').slice(0, 120));
  await page.keyboard.press('Escape');
  await page.locator('.hub-page').waitFor({ state: 'detached' });
  await page.locator('.lobby').focus();
  await page.keyboard.press('Enter');
  await until((state) => state.phase === 'playing');
  await page.evaluate(() => {
    const { sim } = window.__HON_KIEM__;
    sim.debug.setInvulnerable(true);
    Object.assign(sim.state.player, { x: 0, z: 0, px: 0, pz: 0 });
  });
  check('and so do the hints in the fight', (await keyOf(page, 'dash').locator('.key').textContent()) === 'E' && (await keyOf(page, 'volley').locator('.key').textContent()) === 'Space');
  await page.keyboard.down('KeyY');
  await until((state) => state.player.z < -0.6);
  check('he runs with the key he has chosen', true);
  await page.keyboard.down('KeyE');
  await until((state) => state.player.action === 'dash' || state.player.action === 'ride');
  check('and dashes', true);
  await page.keyboard.up('KeyE');
  await page.keyboard.up('KeyY');
  await until((state) => ['idle', 'run'].includes(state.player.action));
  await page.keyboard.press('Space');
  await until((state) => state.volley.phase !== 'ready');
  check('and throws', true);
  const before = await page.evaluate(() => window.__HON_KIEM__.sim.state.player.z);
  await page.keyboard.down('KeyW');
  await page.waitForTimeout(500);
  await page.keyboard.up('KeyW');
  const after = await page.evaluate(() => window.__HON_KIEM__.sim.state.player.z);
  check('the old key does nothing any more', Math.abs(after - before) < 0.4, `${before.toFixed(2)} to ${after.toFixed(2)}`);

  await toSettings(upright.page);
  check('a phone, which has no keys, is not asked for any', (await upright.page.locator('.keys').count()) === 0);
  await upright.page.close();
  await dispose(game, 'his own keys');
}

/** The pages in the frame that all modes share, behind the switch `hub`: over the title, over the pause, and straight from the fight. */
async function playHub(game) {
  const { page, until, shoot } = game;
  const phone = await open({ phone: [844, 390], tried: 'hub' });
  const sheet = page.locator('.hub-page:not([inert])');
  const seen = () =>
    page.evaluate(() => {
      const open = document.querySelector('.hub-page:not([inert])');
      const on = document.activeElement;
      return {
        screen: window.__HON_KIEM__.hud.get().screen,
        title: open?.querySelector('#hub-title').textContent,
        group: open?.querySelector('[aria-current]').textContent,
        stopped: !!open?.querySelector('.hub-stopped'),
        resume: !!open?.querySelector('.hub-return'),
        inside: !!open?.contains(on),
        focus: (on?.ariaLabel ?? on?.textContent ?? '').trim().slice(0, 24),
      };
    });
  /** Waits until a page is open under this title, or none, and tells what stands there. */
  const comesTo = async (title) => {
    if (title) await sheet.locator('#hub-title').getByText(title, { exact: true }).waitFor();
    else await sheet.waitFor({ state: 'detached' });
    // A page that has just come up does not listen to a gamepad yet.
    await page.waitForTimeout(450);
    return seen();
  };

  // --- The lobby, in a build without the open world ------------------------------------------------------
  const lobby = page.locator('.lobby');
  const met = {
    modes: await lobby.locator('.lobby__mode').allTextContents(),
    groups: (await lobby.locator('.lobby__groups button').allInnerTexts()).map((text) => text.split('\n').at(-1)).join(),
    focus: (await seen()).focus,
    asked: await page.evaluate(() => performance.getEntriesByType('resource').some(({ name }) => name.includes('/world/'))),
  };
  await shoot('hub-lobby');
  check('the lobby has the tower alone, asks no server who is here, and Enter goes in', met.modes.length === 1 && met.groups === 'Character,Arts,Map,Records,Menu' && /^Enter the Tower/.test(met.focus) && !met.asked, JSON.stringify(met));
  const opened = [];
  for (const [key, title] of [['b', 'Arts'], ['g', 'Map'], ['Escape', 'Menu']]) {
    await page.keyboard.press(key);
    opened.push((await comesTo(title)).title);
    await page.keyboard.press('Escape');
    opened.push((await comesTo()).screen);
  }
  check('its keys open the groups, and Escape leads back', opened.join() === 'Arts,title,Map,title,Menu,title', opened.join());
  /** What the title offered by itself: the group it stands in, its name there, and what shows that it is open. */
  const places = [
    ['Records', 'Book of souls', '.page-entries button'],
    ['Records', 'Leaderboard', '.page-board .choice--words'],
    ['Records', 'Trial of the day', '.page-board .daily'],
    ['Records', 'Runs', '[aria-label="Save Vault"]'],
    ['Menu', 'Sandbox', '.sandbox__code'],
    ['Menu', 'Settings', '.keys'],
  ];
  const reached = [];
  for (const [group, name, shows] of places) {
    await lobby.getByRole('button', { name: group }).click();
    await comesTo(group);
    await sheet.locator('.settings__list').getByRole('button', { name }).first().click();
    await sheet.locator(shows).first().waitFor();
    reached.push(name);
    await page.evaluate(() => window.__HON_KIEM__.app.toTitle());
    await page.locator('.lobby:not([inert])').waitFor();
  }
  check('all that the title offered by itself is on one of the pages', reached.length === places.length, reached.join());

  // --- What an entry of the book opens to ------------------------------------------------------------------
  const line = (name) => sheet.locator('.page-entry', { hasText: name });
  const told = () => sheet.locator('.page-told').count();
  await page.evaluate(() => {
    const { hud } = window.__HON_KIEM__;
    hud.set({ souls: { ...hud.get().souls, foes: { ...hud.get().souls.foes, husk: 40, dragon: 1 } } });
  });
  await lobby.getByRole('button', { name: 'Records' }).click();
  await comesTo('Records');
  const lines = [];
  for (const name of ['Giao Long', 'Giao Long', 'Giao Long', 'Thủy Thi']) {
    await line(name).click();
    lines.push(await told());
  }
  await sheet.locator('.page-tier').first().click();
  lines.push(await told());
  await sheet.getByRole('button', { name: 'Runs', exact: true }).click();
  await sheet.getByRole('button', { name: 'Book of souls', exact: true }).click();
  await line('Giao Long').click();
  await page.keyboard.press('Escape');
  const survived = (await comesTo()).screen;
  check('an entry of the book closes, gives way to another and goes with its page, and the game is still there', lines.join() === '1,0,1,1,1' && survived === 'title', `${lines.join()}, then ${survived}`);
  await lobby.getByRole('button', { name: 'Records' }).click();
  await comesTo('Records');
  await line('Giao Long').click();
  await sheet.getByRole('button', { name: 'See it up close' }).click();
  await until((state, api) => api.hud.get().screen === 'record' && state.phase === 'gallery' && api.hud.get().page.kind === 'dragon');
  await page.waitForTimeout(1200);
  await shoot('hub-close');
  await page.keyboard.press('Escape');
  const returned = await comesTo('Records');
  check('a foe stands up close in the book of the pond, and the way back leads to its entry', returned.screen === 'title' && (await line('Giao Long').getAttribute('aria-expanded')) === 'true', JSON.stringify(returned));
  await page.keyboard.press('Escape');
  await comesTo();

  // --- The board, which others write on as well ------------------------------------------------------------
  let fetched = 0;
  const heard = (request) => void (fetched += Number(/\/api\/scores/.test(request.url())));
  page.on('request', heard);
  for (let i = 0; i < 2; i++) {
    await lobby.getByRole('button', { name: 'Records' }).click();
    await comesTo('Records');
    await sheet.getByRole('button', { name: 'Leaderboard', exact: true }).click();
    await sheet.locator('.page-board').waitFor();
    await until((_, api) => api.hud.get().ladder.state === 'ready');
    await page.keyboard.press('Escape');
    await comesTo();
  }
  page.off('request', heard);
  check('the board is asked for once each time it opens', fetched === 2, `${fetched} requests`);

  // --- Over the title ------------------------------------------------------------------------------------
  await lobby.getByRole('button', { name: 'Menu' }).click();
  const above = await comesTo('Menu');
  const groups = await sheet.locator('.hub-groups button').allTextContents();
  check('over the title the menu stands in the frame, with no fight to go back to', above.group === 'Menu' && above.inside && !above.stopped && !above.resume, JSON.stringify(above));
  check('its groups stand in their order, without company', groups.join() === 'Character,Arts,Map,Records,Menu', groups.join());
  await page.keyboard.press('Tab');
  const ring = await page.evaluate(() => {
    const on = document.activeElement;
    const [button, row, { outlineStyle, outlineOffset, outlineWidth }] = [on.getBoundingClientRect(), on.parentElement.getBoundingClientRect(), getComputedStyle(on)];
    const out = parseFloat(outlineOffset) + parseFloat(outlineWidth);
    return { name: on.textContent, whole: outlineStyle === 'solid' && button.top - out >= row.top && button.bottom + out <= row.bottom && button.left - out >= row.left };
  });
  check('the ring around the group that has the focus is not cut off', ring.name === 'Character' && ring.whole, JSON.stringify(ring));
  /** What takes the focus outside of the page while Tab is pressed so often. */
  const strays = async (presses) => {
    const strayed = [];
    for (let i = 0; i < presses; i++) {
      await page.keyboard.press('Tab');
      const { inside, focus } = await seen();
      if (!inside) strayed.push((await page.evaluate(() => document.activeElement === document.body)) ? 'the window' : focus);
    }
    return strayed;
  };
  // After the last button of a short page comes the window, and then the first one again.
  const under = (await strays(40)).filter((name) => name !== 'the window');
  check('nothing that lies under the page takes the focus, however often Tab is pressed', under.length === 0, under.slice(0, 3).join(' / '));
  await sheet.getByRole('button', { name: /^Settings/ }).click();
  await comesTo('Settings');
  const strayed = await strays(90);
  check('on the settings the focus stays on the page', strayed.length === 0, strayed.slice(0, 3).join(' / '));
  await page.keyboard.press('Escape');
  await comesTo('Menu');
  await page.keyboard.press('Escape');
  const left = await comesTo();
  check('Escape leads back to the title, to the button he came from', left.screen === 'title' && /Menu$/.test(left.focus), JSON.stringify(left));

  // --- Over the pause ------------------------------------------------------------------------------------
  await lobby.focus();
  await page.evaluate(() => window.__HON_KIEM__.app.start());
  await until((state) => state.phase === 'playing');
  await page.evaluate(() => window.__HON_KIEM__.sim.debug.setInvulnerable(true));
  await page.keyboard.press('Escape');
  const pause = await comesTo('Menu');
  await shoot('hub-pause');
  const ways = await sheet.locator('.page-ways__name').allTextContents();
  check('the pause is the menu in the same frame, with every way out of the run', pause.screen === 'paused' && pause.stopped && pause.resume && ways.join() === 'Settings,Paint this moment,Restart,Sandbox,Back to the lobby', ways.join());
  await sheet.getByRole('button', { name: /^Settings/ }).click();
  const paused = await comesTo('Settings');
  const time = () => page.evaluate(() => window.__HON_KIEM__.sim.state.time);
  const before = await time();
  await shoot('hub-settings');
  check('over the pause the page says that the fight stands still, and it does', paused.stopped && paused.resume && (await time()) === before, JSON.stringify(paused));
  await sheet.getByRole('button', { name: 'Records', exact: true }).click();
  const empty = await comesTo('Records');
  await shoot('hub-records');
  check('another group opens in the same frame, and the focus stays on its name', empty.group === 'Records' && empty.focus === 'Records', JSON.stringify(empty));
  await page.keyboard.press('Escape');
  const level = await comesTo();
  check('under a group there is only the fight, and Escape leads back to it', level.screen === 'playing', JSON.stringify(level));
  await page.keyboard.press('Escape');
  await comesTo('Menu');
  await sheet.getByRole('button', { name: /^Settings/ }).click();
  await comesTo('Settings');
  await page.keyboard.press('Escape');
  const back = await comesTo('Menu');
  check('from the settings it goes back one level, to the pause', back.screen === 'paused' && /^Settings/.test(back.focus), JSON.stringify(back));
  await sheet.getByRole('button', { name: /^Settings/ }).click();
  await comesTo('Settings');
  /** The most that is seen of the old pause while a page closes. */
  const watchPause = () =>
    page.evaluate(() => {
      window.__SEEN__ = 0;
      const look = () => {
        let left = document.querySelector('.paused');
        let seen = Number(!!left && getComputedStyle(left).visibility !== 'hidden');
        for (; left; left = left.parentElement) seen *= Number(getComputedStyle(left).opacity);
        window.__SEEN__ = Math.max(window.__SEEN__, seen);
        if (document.querySelector('.hub-page')) requestAnimationFrame(look);
      };
      look();
    });
  await watchPause();
  // The tape has room for one season between two ticks, so the run may only hear of the last one.
  await page.evaluate(() => {
    const { sim } = window.__HON_KIEM__;
    const turn = sim.setBiome;
    window.__TURNS__ = [];
    sim.setBiome = (biome) => (window.__TURNS__.push(biome), turn(biome));
  });
  for (const season of ['Winter', 'Summer', 'Autumn']) await sheet.getByRole('button', { name: season }).click();
  const chosen = await page.evaluate(() => ({ shown: document.querySelector('.hub-page .choice--icons [aria-pressed="true"]').ariaLabel, turns: window.__TURNS__.length }));
  await sheet.getByRole('button', { name: 'Resume', exact: true }).click();
  await until((_, api) => api.hud.get().screen === 'playing');
  check('one button leads straight back to the fight', !(await comesTo()).title);
  const flash = await page.evaluate(() => window.__SEEN__);
  check('and the pause without a frame does not flash up', flash === 0, String(flash));
  await until((state) => state.biome === 'autumn');
  const turns = await page.evaluate(() => window.__TURNS__.join());
  check('of the seasons that he tried in the pause the run takes up the last one', /Autumn/.test(chosen.shown) && chosen.turns === 0 && turns === 'autumn', `${chosen.shown}, then ${turns}`);

  // --- With a gamepad ------------------------------------------------------------------------------------
  const { press } = await plugIn(page);
  await press('select');
  const last = await comesTo('Settings');
  check('Select opens the page that was open last, over a fight that stops', last.screen === 'paused' && last.stopped, JSON.stringify(last));
  await press('r1');
  const first = await comesTo('Character');
  await press('l1');
  await press('l1');
  const records = await comesTo('Records');
  check('the shoulder buttons change the group, around both ends', first.group === 'Character' && records.group === 'Records');
  await press('east');
  await until((_, api) => api.hud.get().screen === 'playing');
  check('one step back from there is the fight, not the pause', !(await comesTo()).title);
  await press('select');
  const again = await comesTo('Records');
  await press('start');
  await until((_, api) => api.hud.get().screen === 'playing');
  check('and Select finds the same page again', again.group === 'Records');
  await press('select');
  await comesTo('Records');
  await press('r1');
  await comesTo('Menu');
  await sheet.getByRole('button', { name: /^Settings/ }).focus();
  await press('south');
  await comesTo('Settings');
  const dash = sheet.locator('.keys__one', { hasText: 'Dash' });
  const next = await dash.evaluate((row) => row.closest('li').nextElementSibling.querySelector('.keys__one').textContent);
  await dash.focus();
  await press('south');
  const waiting = await sheet.locator('.keys__ask').count();
  await press('down');
  const keys = await page.evaluate(() => JSON.stringify(window.__HON_KIEM__.hud.get().settings.keys));
  const { focus } = await seen();
  check('a gamepad leaves a row that waits for a key without choosing one', waiting === 1 && keys === '{}' && focus === next && !(await sheet.locator('.keys__ask').count()), `${keys} ${focus}`);
  await press('start');
  const closed = await comesTo('Menu');
  await press('start');
  await until((_, api) => api.hud.get().screen === 'playing');
  check('Start closes the settings, and then the pause', closed.screen === 'paused');

  // --- On glass ------------------------------------------------------------------------------------------
  await phone.page.locator('.lobby__groups button', { hasText: 'Menu' }).tap();
  await phone.page.locator('.hub-page:not([inert]) .controls').scrollIntoViewIfNeeded();
  await phone.page.waitForTimeout(500);
  await phone.shoot('hub-controls');
  const gestures = await phone.page.locator('.hub-page .controls').innerText();
  check('before the first run a phone tells how to move, dash and throw the blades', /Drag on the left side/.test(gestures) && /Dash/.test(gestures) && /Volley/.test(gestures), gestures.replace(/\s+/g, ' ').slice(0, 120));
  await phone.page.evaluate(() => window.__HON_KIEM__.app.closeSettings());
  await phone.page.locator('.lobby:not([inert])').waitFor();
  // Back on the button he came from, where Enter would open the page again.
  await phone.page.locator('.lobby').focus();
  await phone.begin();
  await phone.page.evaluate(() => (window.__HON_KIEM__.app.pause(), window.__HON_KIEM__.app.openSettings()));
  await phone.page.locator('.hub-page:not([inert])').waitFor();
  await phone.page.waitForTimeout(500);
  await phone.shoot('hub-phone');
  const small = await phone.page.evaluate(() =>
    [...document.querySelectorAll('.hub-page :is(.hub-groups button, .hub-return, .settings__foot button)')]
      .map((button) => ({ name: button.textContent, box: button.getBoundingClientRect() }))
      .filter(({ box }) => box.height < 43.5 || box.left < 0 || box.right > innerWidth || box.top < 0 || box.bottom > innerHeight)
      .map(({ name }) => name),
  );
  check('on a phone everything in the frame is in reach and large enough for a thumb', small.length === 0, small.join(', '));
  await phone.page.locator('.hub-groups button', { hasText: 'Map' }).tap();
  await phone.page.locator('#hub-title', { hasText: 'Map' }).waitFor({ state: 'attached' });
  await phone.page.locator('.hub-return').tap();
  await phone.until((_, api) => api.hud.get().screen === 'playing');
  check('and a tap changes the group and leads back to the fight', true);
  await phone.page.close();
  await dispose(game, 'the pages');
}

/** The screens that both hubs are measured at: windows, and phones in both hands. */
const WINDOWS = [[1280, 720], [1440, 900], [1100, 680]];
const PHONES = [[568, 320], [667, 375], [844, 390], [932, 430], [320, 568], [390, 844], [430, 932]];
/** So many hundredths of the picture may lie under the interface: on a floor, and before a lord. */
const COVERED = { '1280x720': [11, 14], '667x375': [28, 31] };

/** What stands over a fight, in the places that every mode has for it, behind the switch `hub`, with everything there at once. */
async function playPlaces(game) {
  // Wakes the sound, which is to be given back as well.
  await game.page.keyboard.press('Enter');
  await game.until((_, api) => api.app.sound.mixer?.context.state === 'running');
  const phone = await open({ phone: PHONES[0], tried: 'hub' });
  for (const [{ page, until, shoot }, sizes, touch] of [[game, WINDOWS, false], [phone, PHONES, true]]) {
    for (const lord of [false, true]) {
      await page.evaluate((lord) => {
        const { app, sim } = window.__HON_KIEM__;
        app.frozen = false;
        app.start();
        sim.debug.setInvulnerable(true);
        sim.debug.gotoWave(lord ? 20 : 18);
        sim.debug.omen('eclipse');
        for (const [archetype, tier] of [['slash', 5], ['pierce', 2], ['crush', 1], ['slash', 1], ['pierce', 5], ['crush', 2]]) sim.debug.grantBlade(archetype, tier);
        for (const kind of ['warden', 'dragon', 'fox']) sim.debug.takeLord(kind);
      }, lord);
      await until((state, _, lord) => (lord ? state.boss : state.wave.phase === 'fighting' && state.wave.remaining > 0), lord);
      // The headline goes before the bar of a lord comes.
      if (lord) await page.waitForTimeout(4500 * PATIENCE);
      await page.evaluate(() => {
        const { app, sim: { state: { soul, intent, player, rank } } } = window.__HON_KIEM__;
        app.frozen = true;
        Object.assign(soul, { fervor: 0.9, need: 56, gauge: 48 });
        Object.assign(intent, { charge: 1, ready: true });
        Object.assign(player, { mail: 32, hp: player.maxHp * 0.8 });
        rank.index = 7;
      });
      for (const size of sizes) {
        const [width, height] = size;
        const name = `${width}x${height}`;
        await page.setViewportSize({ width, height });
        await page.evaluate(() => {
          const { hud } = window.__HON_KIEM__;
          hud.set({ banner: null });
          hud.set({ banner: { id: Math.random(), kind: 'omen', title: 'Nguyệt Thực', sub: 'One lantern burns for you. Fight in its light' } });
        });
        const slow = await page.evaluate(async () => {
          await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
          return Math.max(0, ...document.querySelector('.hud .note').getAnimations().map(({ effect }) => effect.getComputedTiming().endTime));
        });
        // The duration is checked independently below. Measure after the compositor has displayed the final frame.
        await page.waitForFunction(() => {
          const note = document.querySelector('.hud .note');
          return note && getComputedStyle(note).opacity === '1';
        }, undefined, { timeout: 3000 * PATIENCE });
        const { covered, faults } = await page.evaluate((touch) => {
          const seen = (at) => {
            for (let node = at; node; node = node.parentElement) {
              const { visibility, opacity } = getComputedStyle(node);
              if (visibility === 'hidden' || Number(opacity) < 0.05) return false;
            }
            return true;
          };
          const boxes = ['.hub-map button', '.tower-news > *', '.hub-tools button', '.vitals', '.hub-keys', '.tower-fan', '.tower-call', '.thumb', '.stick__base', '.boss', '.hud__fight > .notes', '.hub-foe ~ .notes']
            .flatMap((selector) => [...document.querySelectorAll(selector)].filter(seen).map((node) => ({ selector, node, box: node.getBoundingClientRect() })))
            .filter(({ box }) => box.width && box.height);
          const faults = [];
          boxes.forEach((a, i) => {
            if (a.box.left < -1 || a.box.top < -1 || a.box.right > innerWidth + 1 || a.box.bottom > innerHeight + 1) faults.push(`${a.selector} leaves the screen`);
            for (const b of boxes.slice(i + 1)) {
              const [wide, high] = [Math.min(a.box.right, b.box.right) - Math.max(a.box.left, b.box.left), Math.min(a.box.bottom, b.box.bottom) - Math.max(a.box.top, b.box.top)];
              if (wide > 1 && high > 1 && !a.node.contains(b.node) && !b.node.contains(a.node)) faults.push(`${a.selector} lies on ${b.selector}`);
            }
          });
          for (const button of document.querySelectorAll('.hud button:not(:disabled), .touch button')) {
            const { left, top, width, height } = button.getBoundingClientRect();
            if (!width || !seen(button)) continue;
            const what = button.className || button.ariaLabel;
            if (touch && (width < 43.5 || height < 43.5)) faults.push(`${what} is only ${Math.round(width)} by ${Math.round(height)}`);
            // The stick listens to the whole left half, and may take nothing from them.
            if (!button.contains(document.elementFromPoint(left + width / 2, top + height / 2))) faults.push(`${what} cannot be pressed`);
          }
          for (const { node } of boxes.filter(({ selector }) => selector === '.thumb')) {
            const [name, key] = ['.thumb__label', '.thumb__disc'].map((part) => node.querySelector(part).getBoundingClientRect());
            if (name.left < key.left - 1 || name.right > key.right + 1) faults.push(`${node.textContent} is wider than its key`);
          }
          const { opacity } = getComputedStyle(document.querySelector('.hud .note'));
          if (opacity !== '1') faults.push(`the news has an opacity of ${opacity}`);
          let under = 0;
          for (let y = 1; y < innerHeight; y += 2) for (let x = 1; x < innerWidth; x += 2) if (boxes.some(({ box }) => x > box.left && x < box.right && y > box.top && y < box.bottom)) under++;
          return { covered: (400 * under) / innerWidth / innerHeight, faults };
        }, touch);
        if (slow > 300) faults.push(`the news takes ${slow} ms to come up`);
        const most = COVERED[name]?.[Number(lord)] ?? 100;
        check(`${lord ? 'before a lord' : 'on a floor'} everything has its place at ${name}`, !faults.length && covered <= most, faults.slice(0, 4).join(', ') || `${covered.toFixed(1)} % covered${most < 100 ? ` of at most ${most}` : ''}`);
        if (COVERED[name]) await shoot(`places-${lord ? 'lord' : 'floor'}-${name}`);
      }
    }
  }
  await phone.page.close();
  await dispose(game, 'the places');
}

/** The models that come after the title: it stands without them, a fight that asks for one waits, and a broken line is tried again. */
async function playLate(game) {
  const { page, until, shoot } = game;
  await page.keyboard.press('Enter');
  await until((_, api) => api.app.sound.mixer?.context.state === 'running');
  await dispose(game, 'all models');

  const slow = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  slow.setDefaultTimeout(30_000 * PATIENCE);
  slow.on('pageerror', (error) => problems.push(`page error: ${error.message}`));
  const asked = [];
  let line = 'closed';
  let release;
  const opened = new Promise((resolve) => (release = resolve));
  await slow.route(/(toad|spider|mada|gate|warden|dragon|giant|fox|crane|ferry)\.glb/, async (route) => {
    asked.push(route.request().url());
    if (line === 'closed') return route.abort();
    await opened;
    await route.continue();
  });
  await slow.goto(address(base));
  const wait = (test) => slow.waitForFunction(test, undefined, { polling: 100 });
  await wait(() => window.__HON_KIEM__?.hud.get().screen === 'title');
  check('the title stands without those who are met later', await slow.evaluate(() => !window.__HON_KIEM__.app.complete));
  await slow.keyboard.press('Enter');
  await wait(() => window.__HON_KIEM__.sim.state.phase === 'playing');
  const first = asked.length;
  line = 'slow';
  await wait(() => window.__HON_KIEM__.sim.state.time > 1);
  check('and so does the first wave', await slow.evaluate(() => !window.__HON_KIEM__.hud.get().awaits));
  await slow.evaluate(() => {
    const { sim } = window.__HON_KIEM__;
    sim.debug.setInvulnerable(true);
    sim.debug.spawn('toad', 2, -3);
  });
  await wait(() => window.__HON_KIEM__.hud.get().awaits);
  const at = await slow.evaluate(() => window.__HON_KIEM__.sim.state.time);
  await slow.waitForTimeout(1500);
  const then = await slow.evaluate(() => window.__HON_KIEM__.sim.state.time);
  await slow.screenshot({ path: join(OUT, 'late-waits.png') });
  check('a fight that asks for one of them stands still', at === then && (await slow.locator('.awaits').isVisible()), `${at.toFixed(2)} and ${then.toFixed(2)}`);
  await slow.waitForTimeout(100);
  release();
  await wait(() => window.__HON_KIEM__.app.scheduler.ready.has('crowd'));
  await wait(() => window.__HON_KIEM__.sim.state.time > 3 && !window.__HON_KIEM__.hud.get().awaits);
  await slow.screenshot({ path: join(OUT, 'late-goes-on.png') });
  check('and goes on as soon as they are there, although the line was broken at first', first > 0 && asked.length > first, `${first} requests failed, ${asked.length - first} more made`);
  await slow.close();
}

/** Plays one part from a fresh page to its end, with the build at the address `beside` open next to it if there is one. */
async function part(name, play, { beside, ...options } = {}) {
  if (only && !only.includes(name)) return;
  let game = null;
  const from = Date.now();
  try {
    const both = await Promise.all([open({ ...options, name }), beside && open({ ...options, name, url: beside })]);
    game = both[0];
    await play(...both);
  } catch (error) {
    check(`${name} completes`, false, error.message.split('\n')[0]);
    await game?.page.screenshot({ path: join(OUT, `failure-${name}.png`) }).catch(() => {});
  } finally {
    await game?.page.close();
    report.seconds[name] = Math.round((Date.now() - from) / 1000);
  }
}

const queue = [['rival', playRival], ['dragon', playDragon], ['giant', playGiant], ['fox', playFox], ['boss', playBoss], ['beyond', playBeyond], ['siege', playSiege], ['arms', playArms], ['daily', playDaily], ['settings', playSettings], ['language', playLanguage, { tried: 'languages' }], ['keys', playKeys], ['hub', playHub, { tried: 'hub' }], ['places', playPlaces, { tried: 'hub' }], ['late', playLate], ['powers', playPowers], ['fight', playFight], ['screens', playScreens], ['omens', playOmens], ['counters', playCounters], ['relics', playRelics], ['toads', playToads], ['spiders', playSpiders], ['ghosts', playGhosts], ['issen', playIssen], ['iaido', playIaido], ['forms', playForms], ['hurl', playHurl], ['turning', playTurning], ['parry', playParry], ['halves', playHalves], ['bonds', playBonds], ['oath', playOath], ['scars', playScars], ['gamepad', playGamepad], ['point', playPoint], ['picture', playPicture], ['toll', playToll], ['last', playLast], ['guard', playGuard], ['myriad', playMyriad], ['gate', playGate], ['grove', playGrove], ['ferry', playFerry], ['army', playArmy], ['ice', playIce], ['wind', playWind], ['ordeal', playOrdeal], ['music', playMusic], ['kills', playKills], ['ride', playRide], ['record', playRecord], ['duel', playDuel], ['crane', playCrane], ['entrance', playEntrance], ['summer', playSummer], ['formations', playFormations], ['ladder', playLadder]];
const only = values.part?.split(',');
const unknown = only?.filter((name) => ![...queue.map(([each]) => each), 'speed', 'sharp'].includes(name));
if (unknown?.length) {
  console.error(`There is no part ${unknown.join(', ')}. The first lines of this script name them all.`);
  process.exit(2);
}
// Whoever names another build wants the two compared, whatever else is played.
if (rival && only && !only.includes('sharp')) only.push('sharp');
await Promise.all(
  Array.from({ length: AT_ONCE }, async () => {
    for (let next = queue.shift(); next; next = queue.shift()) await part(...next);
  }),
);
await part('speed', judgeSpeed);
await browser.close();
if (rival || only?.includes('sharp')) {
  const unlimited = await launch('--disable-gpu-vsync', '--disable-frame-rate-limit');
  await part('sharp', judgeSharp, { from: unlimited, dpr: SHARP.dpr, beside: rival });
  await unlimited.close();
}
for (const server of servers) await server.close();

check('no console errors, page errors or failed requests', problems.length === 0, problems.length ? `${problems.length} found` : '');
for (const problem of [...new Set(problems)].slice(0, 20)) console.log(`     ${problem}`);
const passed = checks.every((c) => c.ok);
writeFileSync(join(OUT, 'report.json'), `${JSON.stringify({ ...report, passed, checks, problems }, null, 2)}\n`);
console.log(`${passed ? 'Browser check passed' : 'Browser check FAILED'}; report in ${join(OUT, 'report.json')}`);
process.exit(passed ? 0 : 1);
