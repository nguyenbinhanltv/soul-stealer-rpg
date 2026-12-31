/** What is seen of a foe of the open world that is struck, and of one that is felled: the region as players have it and the page run in
 * one tab, on a clock of their own.
 *   node scripts/verify/world-felled.mjs [--foes husk,wisp,brute] [--size 1280x720] [--quality high] [--still] [--try=-felled]
 *     [--preview] [--name …] [--port 5920]
 * writes a sheet for each to artifacts/world-felled, and says for how long the one that fell is still there, how far it has burnt away and
 * what twelve that fall at once cost. `--preview` has the region as `WORLD_AREA_PREVIEW` opens it. `--look` only takes the pictures. */
import { strict as assert } from 'node:assert';
import { mkdirSync, writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { chromium } from 'playwright';
import { createServer } from 'vite';
import { modules } from './world-motion-stage.mjs';

const { values } = parseArgs({
  options: {
    foes: { type: 'string', default: 'husk,wisp,brute' }, size: { type: 'string', default: '1280x720' }, quality: { type: 'string', default: 'high' }, try: { type: 'string', default: '' },
    still: { type: 'boolean', default: false }, preview: { type: 'boolean', default: false }, look: { type: 'boolean', default: false }, name: { type: 'string', default: '' }, port: { type: 'string', default: '5920' },
  },
});
const out = 'artifacts/world-felled';
const [width, height] = values.size.split('x').map(Number);
mkdirSync(out, { recursive: true });
const crypto = {
  name: 'crypto-in-a-page',
  enforce: 'pre',
  resolveId: (id, _, { ssr }) => (id === 'node:crypto' && !ssr ? '\0crypto' : null),
  load: (id) =>
    id === '\0crypto'
      ? `export const randomUUID = () => crypto.randomUUID(), randomBytes = (n) => crypto.getRandomValues(new Uint8Array(n)),
          randomInt = (a, b) => Math.floor(a + Math.random() * (b - a)), createHash = () => { throw new Error('A page has no such hash'); };`
      : null,
};
const vite = await createServer({
  logLevel: 'error',
  cacheDir: out + '/vite' + values.port,
  plugins: [crypto],
  // What else lies in the folder of the artifacts is no business of this page.
  optimizeDeps: { entries: ['src/main.tsx'] },
  server: { host: '127.0.0.1', port: Number(values.port), watch: null, hmr: false, ws: false },
});
const broken = [];

async function open(browser) {
  const page = await (await browser.newContext({ viewport: { width, height }, locale: 'vi-VN', reducedMotion: values.still ? 'reduce' : 'no-preference' })).newPage();
  page.on('pageerror', (e) => broken.push('Page: ' + e.message));
  page.on('console', (m) => m.type() === 'error' && /shader|WebGL|Three/i.test(m.text()) && broken.push(m.text().slice(0, 300)));
  await page.addInitScript(() => {
    const now = performance.now.bind(performance);
    performance.now = () => window.clock ?? now();
    window.spent = now;
    window.calls = 0;
    const gl = WebGL2RenderingContext.prototype;
    for (const name of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced', 'drawRangeElements']) {
      const draw = gl[name];
      gl[name] = function (...all) {
        window.calls++;
        return draw.apply(this, all);
      };
    }
    let lots = 77;
    Math.random = () => (lots = (lots * 16807) % 2147483647) / 2147483647;
  });
  await page.route('**/stage?automation*', (route) =>
    route.fulfill({ contentType: 'text/html', body: '<!doctype html><style>*{margin:0}#host{position:fixed;inset:0}#host canvas{position:absolute;inset:0;width:100%;height:100%}</style><div id=host></div>' }),
  );
  await page.goto(vite.resolvedUrls.local[0] + 'stage?automation&try=' + values.try);
  await page.evaluate(
    async ({ modules, preview, quality, still }) => {
      const load = (file) => import(file);
      const { gather, Stage } = await load('/scripts/verify/world-motion-stage.mjs');
      const [{ WorldView }, { LoadedAssets }, { settingsOf }] = await Promise.all(['src/render/worldView', 'src/render/assets', 'src/engine/settings'].map((file) => load('/' + file + '.ts')));
      const never = new AbortController().signal;
      const assets = await LoadedAssets.load('/', () => {}, never);
      await assets.loadLate(never, () => {}, [...(await load('/src/render/figures.ts')).FIGURES].filter((name) => !assets.has(name)));
      const view = await WorldView.start(document.getElementById('host'), assets, never, () => {}, settingsOf({ quality, adaptive: false, looks: !still, weather: false }, { quality, calm: still }));
      const page = {
        receive: (link, now) => ((window.clock = now), view.receive(link.frame, link.actors.get('me'), [...link.actors.values()])),
        press: (seq, data, now, link) => view.motion.press(seq, data, now, link.frame, link.actors.get('me'), link.actors.values()),
        draw: (link, dt, stick, now) => ((window.clock = now), view.draw(link, dt, stick, '')),
      };
      const M = await gather(load, { ...modules, features: 'src/world/journey' });
      const world = {
        ...M,
        unlock: (hero) => M.unlock(hero, M.features, 0),
        Zone: class {
          constructor(area, epoch) {
            return new M.Zone(area, epoch, preview);
          }
        },
      };
      /** `foes`: kind, metres to the side and ahead, and what is left of its life. `then` is asked for every picture. */
      window.play = async ({ foes, press, seconds, then }) => {
        let mobs = [];
        const home = { x: 0, z: 40 },
          stage = new Stage(world, page, {
            callings: ['sword'],
            home,
            delay: 40,
            script: (t) => ({ keys: press !== undefined && t >= press && t < press + 0.05 ? M.key.slash : 0 }),
            setup: (zone) => (mobs = foes.map(([kind, x, z, hp]) => Object.assign(zone.spawn(kind, { x: home.x + x, z: home.z + z }), { hp, max: Math.max(hp, 60) }))),
            turned(zone, p) {
              for (const m of mobs) m.next = zone.t + 9999;
              Object.assign(p, { immune: zone.t + 9999, face: 0 });
            },
          });
        view.actors.forEach((a) => view.remove(a));
        view.actors.clear();
        view.restart();
        view.motion.reset();
        for (let i = 0; i < seconds * 60; i++) {
          if (i % 30 === 0) await new Promise((go) => setTimeout(go));
          window.calls = 0;
          const from = spent();
          if (stage.step(1 / 60) && (await then({ i, stage, mobs, ms: spent() - from })) === false) break;
        }
        stage.close();
      };
      Object.assign(window, { M, view });
    },
    { modules, preview: values.preview, quality: values.quality, still: values.still },
  );
  return page;
}

/** One cut at one foe, which outlives it or does not. */
const scene = (page, kind, dies) =>
  page.evaluate(
    async ({ dies, frames, kind }) => {
      const { play, view } = window;
      const sheet = document.createElement('canvas'),
        across = 4,
        [w, h] = [320, 300],
        g = Object.assign(sheet, { width: across * w, height: Math.ceil(frames.length / across) * h }).getContext('2d'),
        wanted = [...frames],
        seen = [];
      let told = Infinity,
        ring = [];
      await play({
        foes: [[kind, 0, 1.7, dies ? 1 : 99999]],
        press: 1.2,
        seconds: 4,
        then({ i, stage, mobs: [m] }) {
          const known = stage.link.actors.get(m.id),
            body = view.actors.get(m.id);
          // The word of the region has come: it is gone from the list, or has lost some of its life.
          if (told === Infinity && stage.second > 1.2 && (dies ? !known : known?.hp < known?.max)) told = i;
          // A picture is kept for as long as nobody knows yet that it is one of those just before.
          const shot = Object.assign(document.createElement('canvas'), { width: w, height: h }),
            c = shot.getContext('2d'),
            { domElement } = view.canvas,
            scale = domElement.width / view.w,
            left = view.w / 2 - w / 2,
            top = view.h * 0.62 - h / 2;
          for (const [layer, by] of [[domElement, scale], [view.hud, view.hud.width / view.w]]) c.drawImage(layer, left * by, top * by, w * by, h * by, 0, 0, w, h);
          ring.push([i, shot, body?.actor.last]);
          if (ring.length > 12) ring.shift();
          if (told === Infinity) return;
          if (body) seen.push([i - told, body.actor.last, +body.actor.body.fx.dissolve.value.toFixed(2)]);
          for (const [at, picture, anim] of ring) {
            if (at - told !== wanted[0]) continue;
            const n = frames.length - wanted.length;
            wanted.shift();
            const [x, y] = [(n % across) * w, Math.floor(n / across) * h];
            g.drawImage(picture, x, y);
            g.font = '15px monospace';
            g.fillStyle = '#fff';
            g.fillText(`${kind} ${at - told} ${anim ?? 'nothing'}`, x + 8, y + 20);
          }
          return i - told < 170;
        },
      });
      return { told, seen, url: sheet.toDataURL('image/jpeg', 0.92) };
    },
    { dies, frames: dies ? [-4, 0, 6, 12, 20, 28, 36, 48] : [-4, 0, 2, 4, 6, 9, 12, 18], kind },
  );

/** Twelve that fall in the same tick, three times: what is drawn for it, and what is left behind. */
const crowd = (page) =>
  page.evaluate(async () => {
    const { play, view } = window,
      foes = Array.from({ length: 12 }, (_, i) => [i % 4 === 3 ? 'wisp' : 'husk', ((i % 6) - 2.5) * 1.1, 2 + Math.floor(i / 6) * 1.3, 40]);
    const rounds = [];
    for (let round = 0; round < 3; round++) {
      const before = [], after = [];
      let bodies = 0,
        struck = false;
      await play({
        foes,
        seconds: 5,
        then({ stage, mobs, ms }) {
          const { second, zone, people: [p] } = stage;
          if (!struck && second > 2.5) for (const m of mobs) zone.resolve(m, [{ from: p, power: 9999 }]);
          struck ||= second > 2.5;
          if (second > 1.5 && second < 2.4) before.push([window.calls, ms]);
          if (second > 2.55 && second < 3.4) after.push([window.calls, ms]), (bodies = Math.max(bodies, [...view.actors.values()].filter((a) => a.departed).length));
        },
      });
      const most = (all, k) => all.map((row) => row[k]).sort((a, b) => a - b)[Math.floor(all.length * 0.95)];
      const { geometries, textures } = view.canvas.info.memory;
      rounds.push({ bodies, 'calls before': most(before, 0), 'calls after': most(after, 0), 'script ms before': +most(before, 1).toFixed(1), 'script ms after': +most(after, 1).toFixed(1), left: view.actors.size, geometries, textures });
    }
    return rounds;
  });

let browser;
try {
  await vite.listen();
  browser = await chromium.launch({ args: ['--enable-gpu', '--ignore-gpu-blocklist'] });
  const page = await open(browser);
  const report = {};
  for (const kind of values.foes.split(','))
    for (const dies of [false, true]) {
      const { told, seen, url } = await scene(page, kind, dies);
      const file = `${out}/${[values.name, dies ? 'felled' : 'struck', kind, width, values.quality, values.still && 'still'].filter(Boolean).join('-')}.jpg`;
      writeFileSync(file, Buffer.from(url.split(',')[1], 'base64'));
      if (told === null) broken.push(`${kind}: the cut has found nobody`);
      const row = dies
        ? { 'frames after its end': seen.length ? seen.at(-1)[0] + 1 : 0, 'burnt away': seen.at(-1)?.[2] ?? null, clips: [...new Set(seen.map(([, anim]) => anim))].join(' ') }
        : { 'frames of the flinch': seen.filter(([at, anim]) => at < 60 && anim === 'hurt').length, clips: [...new Set(seen.map(([, anim]) => anim))].join(' ') };
      report[`${dies ? 'felled' : 'struck'} ${kind}`] = row;
      if (values.look) continue;
      if (!dies) {
        if (!row['frames of the flinch']) broken.push(`${kind}: nobody sees that it has been struck`);
        continue;
      }
      const lasts = row['frames after its end'] / 60;
      if (lasts < (values.still ? 0.15 : 0.5)) broken.push(`${kind}: gone ${lasts.toFixed(2)} s after it was felled`);
      // Longer than this and somebody strikes at it once more.
      if (lasts > (values.still ? 0.3 : 1.1)) broken.push(`${kind}: still there ${lasts.toFixed(2)} s after it was felled`);
      if (row['burnt away'] < 0.85) broken.push(`${kind}: vanishes with ${row['burnt away']} of it burnt`);
      if (seen.some(([, , gone], i) => i && gone < seen[i - 1][2])) broken.push(`${kind}: comes back while it burns`);
    }
  console.table(report);
  const rounds = await crowd(page);
  console.table(rounds);
  if (!values.look) {
    const [first, , last] = rounds;
    if (rounds.some(({ bodies }) => bodies !== 12)) broken.push('Not all twelve are seen to fall');
    if (rounds.some((r) => r['calls after'] > r['calls before'] + 6)) broken.push('Those who fall cost more than those who stand');
    if (rounds.some(({ left }) => left !== 1)) broken.push('Somebody who fell is still there');
    if (last.geometries > first.geometries || last.textures > first.textures) broken.push('Something of them stays in memory');
  }
  writeFileSync(`${out}/${values.name || 'report'}.json`, JSON.stringify({ size: values.size, quality: values.quality, report, rounds }, null, 1) + '\n');
} finally {
  await browser?.close();
  await vite.close();
}
assert.deepEqual(broken, []);
