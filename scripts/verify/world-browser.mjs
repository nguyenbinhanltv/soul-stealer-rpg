import { mkdirSync } from 'node:fs';
import { once } from 'node:events';
import { createServer } from 'node:net';
import { strict as assert } from 'node:assert';
import { chromium, webkit } from 'playwright';
import { preview, runnerImport } from 'vite';
import { docker, serve, temporaryDatabase, until } from './world-fixture.mjs';
import { decodeFrame } from '../../src/world/wire.ts';
import { unpack } from '../../src/world/protocol.ts';

/** The six sizes that the look of the open world was approved at. */
export const approved = [
  [320, 568],
  [390, 844],
  [568, 320],
  [844, 390],
  [1100, 680],
  [1440, 900],
];
/** Gives a page the look into the picture that the checks of the lake game have, as `__HON_KIEM__.world`. */
export const watched = (page) =>
  page.addInitScript(() => {
    const replace = history.replaceState.bind(history);
    history.replaceState = (data, title, url) => replace(data, title, url === '?world' ? '?world&automation' : url);
  });

/** For `page.evaluate`: what of a page of the hub is cut off to the side or lies outside the screen. */
export const faults = (selector) => {
  const page = document.querySelector(selector),
    out = [];
  for (const e of page.querySelectorAll('*')) {
    const r = e.getBoundingClientRect(),
      { overflowX, textOverflow } = getComputedStyle(e);
    if (!r.width || !r.height || e.matches('.menu__title')) continue;
    if (e.scrollWidth > e.clientWidth + 1 && overflowX !== 'visible' && textOverflow !== 'ellipsis' && !e.matches('.hub-groups, .meter, .sr-only')) out.push('cut: ' + (e.className.baseVal ?? e.className) + ' ' + e.textContent.slice(0, 40));
    if (e.matches('button, h3, p, td, th, li') && !e.closest('.hub-groups') && (r.left < -2 || r.right > innerWidth + 2)) out.push('outside: ' + e.textContent.slice(0, 40));
  }
  // A realm is read at a glance: its name takes two lines at most.
  for (const cell of page.querySelectorAll('.boards tbody .ladder__time')) {
    const words = document.createRange();
    words.selectNodeContents(cell);
    const lines = new Set([...words.getClientRects()].map((r) => Math.round(r.top))).size;
    if (lines > 2) out.push(lines + ' lines: ' + cell.textContent);
  }
  return out;
};

/** The one table of keys that the page has as well, read once from the sources. */
let table;
const readTable = async () => {
  const [commands, hands] = await Promise.all(['commands', 'hands'].map((name) => runnerImport('src/engine/' + name + '.ts', { configFile: false, logLevel: 'error' })));
  return { ...commands.module, ...hands.module };
};
/** The key for a command of `src/engine/commands.ts` in the open world as this page has it now, whether the switch `keys` is open or not,
 * and with what was chosen in its settings. `second` is the skill that everybody of his calling has. */
export async function keyOf(page, command, calling) {
  const { keymapOf, handOf, ownKey } = await (table ??= readTable());
  const [fresh, kept] = await page.evaluate(() => [document.querySelector('.world').hasAttribute('data-keys'), localStorage.getItem('hon-kiem.settings')]);
  return ownKey(keymapOf({ keys: {}, ...JSON.parse(kept)?.chosen }, handOf(calling), fresh), command);
}

/** The same skill under a thumb, in either layout. */
export const thumbOf = (calling) => `.touch__buttons .thumb--volley:is(:not([data-slot]), [data-slot="${calling === 'fist' ? 'q' : 'e'}"])`;

/** HK_PORT, and for a second world beside the first the two ports after its own. */
let worlds = 0;
const named = () => (process.env.HK_PORT ? Number(process.env.HK_PORT) + 2 * worlds++ : 0);
export async function launch({
  headless = true,
  serverBundle = process.env.HK_WORLD_BUNDLE,
  webDir = process.env.HK_WORLD_WEB_DIR || 'artifacts/world-web',
  invite,
  features,
  provider,
  /** Of the page. The server then takes the one after it. Without one, both take what is free. */
  port: chosen = named(),
  /** A database that already holds something. It is dropped at the end like one of its own. */
  database,
} = {}) {
  const webImage = process.env.HK_WORLD_WEB_IMAGE;
  const image = webImage ? process.env.HK_WORLD_IMAGE : undefined;
  if (webImage) assert(image && !serverBundle, 'Pass both images and use an uninstrumented browser test');
  const db = database ?? (await temporaryDatabase({ withServer: !!image }));
  let web, server, browser, nginx;
  const issues = [];
  const stop = async () => {
    try {
      if (browser?.isConnected()) {
        await Promise.all(
          browser
            .contexts()
            .flatMap((c) => c.pages())
            .map((page) => page.goto('about:blank', { timeout: 2000 }).catch(() => {})),
        );
        await browser.close();
      }
    } finally {
      try {
        await web?.close();
      } finally {
        try {
          await server?.stop();
        } finally {
          try {
            if (nginx) docker('rm', '-f', nginx);
          } finally {
            await db.dispose();
          }
        }
      }
    }
    assert.deepEqual(issues, []);
  };
  try {
    const socket = createServer().listen(chosen, '127.0.0.1');
    await once(socket, 'listening');
    const port = socket.address().port;
    socket.close();
    await once(socket, 'close');
    const origin = 'http://127.0.0.1:' + port;
    server = await serve(db, { origin, port: chosen && chosen + 1, path: serverBundle, image, invite, features, provider });
    const proxy = { '/world/': { target: server.api, ws: true } };
    if (webImage) {
      nginx = docker(
        'run',
        '-d',
        '--pull=never',
        '--read-only',
        '--tmpfs',
        '/tmp:rw,nosuid,size=32m',
        '--cap-drop',
        'ALL',
        '--security-opt',
        'no-new-privileges',
        '--label',
        'hk.world.fixture=web',
        '-p',
        '127.0.0.1::8080',
        webImage,
      );
      const target = 'http://127.0.0.1:' + docker('port', nginx, '8080/tcp').split(':').at(-1);
      await until(
        () =>
          fetch(target + '/healthz', { signal: AbortSignal.timeout(1000) })
            .then((r) => r.ok)
            .catch(() => false),
        'Web image unavailable',
      );
      proxy['/'] = { target };
    }
    web = await preview({
      configFile: false,
      build: { outDir: webDir },
      preview: {
        host: '127.0.0.1',
        port,
        strictPort: true,
        proxy,
      },
    });
    if (webImage) {
      const html = await fetch(origin);
      assert(
        html.ok && html.headers.get('content-security-policy')?.includes("default-src 'none'"),
        'Missing nginx security policy',
      );
      await html.body?.cancel();
      console.log('Testing web and world containers through a single loopback origin', server.bundle);
    }
    const args = process.env.HK_SOFTWARE
      ? ['--enable-unsafe-swiftshader', '--use-angle=swiftshader']
      : ['--enable-gpu', '--ignore-gpu-blocklist', ...(process.platform === 'darwin' ? ['--use-angle=metal'] : [])];
    const safari = process.env.HK_BROWSER === 'webkit';
    browser = await (safari ? webkit.launch({ executablePath: process.env.HK_WEBKIT, headless }) : chromium.launch({ args, headless }));
    const folder = 'artifacts/world-play' + (safari ? '/webkit' : '');
    mkdirSync(folder, { recursive: true });
    const play = async (guest, { touch = false, width = 1280, height = 720, scale = 1, prepare, lobby = false, arena = false } = {}) => {
      const context = await browser.newContext({
        viewport: { width, height },
        // Whoever has chosen no language reads in that of the browser, and these checks read Vietnamese. While nobody can
        // choose, the title is English all the same.
        locale: 'vi-VN',
        deviceScaleFactor: scale,
        hasTouch: touch,
        isMobile: safari && touch,
      });
      if (guest)
        await context.addCookies([
          {
            name: 'hk_world',
            value: guest.cookie.split('=')[1],
            domain: '127.0.0.1',
            path: '/world',
            httpOnly: true,
            sameSite: 'Strict',
          },
        ]);
      const page = await context.newPage();
      // `lobby`: the page is the lobby for now, which asks for the runs of the tower. The world never does, but for the
      // leaderboard on its page of the boards (`board`).
      const player = { page, context, lobby, slots: new Map(), messages: [], frames: 0, epochs: 0 };
      page.setDefaultTimeout(45000);
      page.on('pageerror', (e) => {
        console.log('Page error', e.message);
        issues.push(e.message);
      });
      page.on('console', (m) => {
        if (m.type() === 'error' && /WebGL|Three|shader|Content Security Policy|Content-Security-Policy/i.test(m.text())) {
          console.error(m.text().slice(0, 500));
          issues.push(m.text().slice(0, 500));
        }
      });
      page.on('request', (r) => {
        if (r.url().includes('/api/') && !player.board && (!player.lobby || r.url().includes('/scores'))) issues.push(r.url());
      });
      page.on('websocket', (ws) =>
        ws.on('framereceived', ({ payload }) => {
          const m = typeof payload === 'string' ? JSON.parse(payload) : decodeFrame(payload);
          if (m.op === 'welcome') {
            player.me = m.me;
            player.hero = m.hero;
            player.epochs++;
            player.slots.clear();
            delete player.self;
          }
          if (m.op === 'team') player.team = m;
          if (m.op === 'arena') player.arena = m.view;
          if (m.op === 'friends') player.friends = m.view;
          if (m.op === 'notice' || m.op === 'hero') player.messages.push(m.message);
          if (m.op === 'hero') player.hero = m.hero;
          if (m.op !== 'frame') return;
          if (m.full) player.slots.clear();
          for (const i of m.removed) player.slots.delete(i);
          m.actors.forEach((a, i) => player.slots.set(m.slots[i], unpack(a)));
          for (const [slot, x, z, face, hp, anim, until, warn, radius] of m.motion) {
            const a = player.slots.get(slot);
            if (a) Object.assign(a, { x: x / 100, z: z / 100, face: face / 100, hp, anim, until, warn, radius });
          }
          player.frame = m;
          player.frames++;
          player.self = [...player.slots.values()].find((a) => a.id === player.me);
          // A timer that looks at the latest frame misses some when several arrive at once.
          player.onFrame?.(m);
        }),
      );
      // Without a GPU each drawn frame takes about a second. HK_STILL skips drawing except for pictures.
      // The page, its input and the connection keep running, only what a player sees between two pictures is not tested.
      const draw = (on) =>
        page.evaluate(
          (on) =>
            new Promise((r) => {
              window.__still = !on;
              requestAnimationFrame(() => requestAnimationFrame(r));
            }),
          on,
        );
      if (process.env.HK_STILL)
        await page.addInitScript(() => {
          window.__still = true;
          const gl = WebGL2RenderingContext.prototype;
          for (const k of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced']) {
            const call = gl[k];
            gl[k] = function (...args) {
              if (!window.__still) call.apply(this, args);
            };
          }
        });
      player.shot = async (name) => {
        if (process.env.HK_STILL) await draw(true);
        await page.screenshot({ path: folder + '/' + name + '.jpg', quality: 92 });
        if (process.env.HK_STILL) await draw(false);
      };
      /** What can be done where he stands. With the realms open several things share one button there, and it opens the list
       * of them. `press` does it another way than by a click. */
      player.use = async (name, { press = (button) => button.click(), ms = 10000 } = {}) => {
        const actions = page.locator('.world-actions button'),
          own = actions.filter({ hasText: name }).filter({ hasNotText: '…' }),
          shared = actions.filter({ hasText: /…|Hình nhân|Dummy/ });
        await own.or(shared).first().waitFor({ timeout: ms });
        if (await own.count()) return press(own.first());
        await press(shared.first());
        await page.locator('.world-panel').getByRole('button', { name }).first().click({ timeout: ms });
      };
      /** Presses the key for a command, wherever it lies on this page. */
      player.ask = async (command, options) => page.keyboard.press(await keyOf(page, command, player.hero?.calling), options);
      /** Presses a button of the book. With the relics open a card shows the change first, and he agrees to it. */
      player.pay = async (button) => {
        const { version } = player.hero,
          agree = page.locator('.world-panel').getByRole('button', { name: 'Xác nhận', exact: true });
        await button.click();
        await until(async () => player.hero.version > version || (await agree.count()), 'Nothing came of the button', 4000);
        if (await agree.count()) await agree.click();
      };
      // Switches of `src/flags.ts`, as a tab remembers them that was opened with `?try=`.
      if (process.env.HK_TRY)
        await page.addInitScript((names) => {
          if (location.protocol === 'http:') sessionStorage.setItem('hon-kiem.try', names);
        }, process.env.HK_TRY);
      if (prepare) await prepare(page);
      if (lobby) {
        await page.goto(origin);
        await page.locator('.lobby__modes').getByRole('button', { name: /^(Thế Giới Mở|Open World)/ }).waitFor();
        return player;
      }
      await page.goto(origin + '/?world');
      await page.locator('form .button--primary').waitFor();
      if (!guest) return player;
      const start = performance.now();
      await page.locator(arena ? 'form [data-to="arena"]' : 'form .button--primary').click();
      await page.locator('.world .vitals, .world-panel [role="alert"], .world-panel .settings__part').first().waitFor();
      if (!(await page.locator('.world .vitals').isVisible()))
        throw Error('Entry blocked ' + (await page.locator('.world-panel .settings__part').innerText()));
      await until(() => player.self, 'No controlled actor');
      player.enterMs = Math.round(performance.now() - start);
      return player;
    };
    return { db, server, origin, browser, play, stop };
  } catch (e) {
    await stop();
    throw e;
  }
}
