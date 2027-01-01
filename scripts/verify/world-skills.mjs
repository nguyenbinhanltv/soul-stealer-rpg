/** How the skills of a calling look from the camera of the game, and what a fight with them costs. The region and the page
 * run in one tab on a clock of their own, so every run gives the same pictures.
 *   node scripts/verify/world-skills.mjs [--calling sword] [--skills thrust,issen] [--who own,other] [--grounds spring,snow]
 *     [--body male|female|both] [--quality high,low] [--size 1280x720] [--set flashes=soft,shake=off] [--pair crush,pierce] [--still] [--try footwork,clips] [--large]
 *     [--frames 26,29 instead of those of the scene] [--warm rush, played once before anything is kept, so that all pictures are there]
 * writes a sheet of key frames for each to artifacts/world-skills, or with --large every frame by itself.
 *   node scripts/verify/world-skills.mjs --cost [--quality low,medium]
 * lets four of the calling use all they have at Quỷ Môn, with one skill and with four by turns, and counts draw calls and
 * milliseconds. The ceilings are those of world-budget.mjs, and the frames may not get longer.
 * What the skills of a calling need stands in skills/<calling>.mjs. */
import { strict as assert } from 'node:assert';
import { mkdirSync, writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { chromium } from 'playwright';
import { createServer } from 'vite';
import { battleBudget } from './world-budget.mjs';
import { modules } from './world-motion-stage.mjs';

const { values } = parseArgs({
  options: {
    calling: { type: 'string', default: 'sword' }, body: { type: 'string', default: '' }, skills: { type: 'string', default: '' }, who: { type: 'string', default: 'own' }, grounds: { type: 'string', default: 'spring' },
    quality: { type: 'string', default: 'high' }, size: { type: 'string', default: '1280x720' }, set: { type: 'string', default: '' }, pair: { type: 'string', default: '' }, try: { type: 'string', default: '' },
    warm: { type: 'string', default: '' }, frames: { type: 'string', default: '' }, still: { type: 'boolean', default: false }, large: { type: 'boolean', default: false }, cost: { type: 'boolean', default: false }, port: { type: 'string', default: '5660' }, name: { type: 'string', default: '' },
  },
});
const out = 'artifacts/world-skills';
const [width, height] = values.size.split('x').map(Number);
const settings = Object.fromEntries(values.set.split(',').filter(Boolean).map((pair) => pair.split('=')).map(([k, v]) => [k, v === 'true' ? true : v === 'false' ? false : v]));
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
process.env.BOARD_FILE = ':memory:';
const vite = await createServer({
  logLevel: 'error',
  cacheDir: out + '/vite',
  plugins: [crypto],
  server: { host: '127.0.0.1', port: Number(values.port), watch: null, hmr: false, ws: false },
});
const broken = [];

async function open(browser, quality) {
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
    async ({ body, calling, modules, quality, set, still }) => {
      const load = (file) => import(file);
      const { gather, Stage } = await load('/scripts/verify/world-motion-stage.mjs');
      const { scenes } = await load(`/scripts/verify/skills/${calling}.mjs`);
      const wanted = { ...modules, slotKeys: 'src/world/protocol', features: 'src/world/journey', camps: 'src/world/shore', winterCamps: 'src/world/shore', places: 'src/world/shore', offset: 'src/world/shore' };
      const [{ WorldView }, { LoadedAssets }, { settingsOf }] = await Promise.all(['src/render/worldView', 'src/render/assets', 'src/engine/settings'].map((file) => load('/' + file + '.ts')));
      const never = new AbortController().signal;
      const assets = await LoadedAssets.load('/', () => {}, never);
      await assets.loadLate(never, () => {}, [...(await load('/src/render/figures.ts')).FIGURES].filter((name) => !assets.has(name)));
      const settings = settingsOf({ quality, adaptive: false, looks: !still, weather: false, ...set }, { quality, calm: still });
      const view = await WorldView.start(document.getElementById('host'), assets, never, () => {}, settings);
      const page = {
        receive: (link, now) => ((window.clock = now), view.receive(link.frame, link.actors.get('me'), [...link.actors.values()])),
        press: (seq, data, now, link) => view.motion.press(seq, data, now, link.frame, link.actors.get('me'), link.actors.values()),
        draw: (link, dt, stick, now) => ((window.clock = now), view.draw(link, dt, stick, '')),
      };
      const M = await gather(load, wanted);
      /** A man, a woman or one after the other. Whoever is not told is what everybody of his calling was at first. */
      let seen = 0;
      const dressed = (hero) => Object.assign(hero, body && { body: body === 'both' ? ['male', 'female'][seen++ % 2] : body });
      /** Everybody has everything his calling can have, and stands in the shore or on the ice. */
      const world = (area, stays) => ({
        ...M,
        unlock: (hero) => M.unlock(dressed(hero), M.features.filter((f) => stays || f !== 'skills_still'), 0),
        Zone: class {
          constructor(_, epoch, preview) {
            return new M.Zone(area, epoch, preview);
          }
        },
      });
      Object.assign(window, { M, Stage, dressed, scenes, view, page, world });
    },
    { body: values.body, calling: values.calling, modules, quality, set: settings, still: values.still },
  );
  return page;
}

/** One use of a skill on open ground, and the frames that show it, in one sheet. */
async function pictures(browser) {
  const { scenes } = await import(`./skills/${values.calling}.mjs`);
  const skills = values.skills ? values.skills.split(',') : Object.keys(scenes);
  for (const quality of values.quality.split(',')) {
    const page = await open(browser, quality);
    for (const ground of values.grounds.split(','))
      for (const who of values.who.split(','))
        for (const skill of [...(values.warm ? [values.warm] : []), ...skills]) {
          const warms = skill === values.warm;
          const urls = await page.evaluate(
            async ({ asked, calling, ground, large, pair, skill, who }) => {
              const { M, Stage, page, scenes, view, world } = window;
              const { after = [], again, first = 0, foes, frames: usual, lasts = 0, needs = {}, of = skill, open, slot, struck, stays } = scenes[skill];
              const frames = asked ?? usual;
              const START = Math.max(1.2, first / 60 + 0.2);
              const [w, h] = [view.w, view.h];
              const scale = large ? 1 : 640 / w;
              const across = large ? 1 : 3;
              const pictures = [];
              const sheet = document.createElement('canvas');
              const size = [Math.round(w * scale), Math.round(h * scale)];
              if (!large) Object.assign(sheet, { width: across * size[0], height: Math.ceil(frames.length / across) * size[1] });
              const g = sheet.getContext('2d');
              const caster = who === 'own' ? 0 : 1;
              const home = ground === 'snow' ? { x: M.winterCamps[1].x, z: M.winterCamps[1].z } : ground === 'spring' ? { x: 0, z: 40 } : { x: M.camps[2].x, z: M.camps[2].z };
              let mobs = [];
              let spots = [];
              let began = Infinity;
              const pressed = new Set();
              const press = (t, i, at, key) => {
                if (i !== caster || t < at || pressed.has(at)) return 0;
                pressed.add(at);
                return key;
              };
              const stage = new Stage(world(ground === 'snow' ? 'lake' : 'shore', stays), page, {
                callings: [calling, calling],
                home,
                gap: 3.4,
                delay: 40,
                script: (t, i) => ({ keys: (first ? press(t, i, START - first / 60, M.slotKeys.e) : 0) | after.reduce((keys, [frame, slot]) => keys | press(t, i, START - frame / 60, M.slotKeys[slot]), 0) | (t >= START ? press(t, i, START, M.slotKeys[slot]) : 0) | (again ? press(t, i, START + again / 60, M.slotKeys[slot]) : 0) }),
                setup(zone) {
                  const p = zone.people?.get?.(caster ? 'p1' : 'me') ?? { ...home, x: home.x + (caster ? 3.4 : 0) };
                  mobs = foes.map(([kind, x, z]) => Object.assign(zone.spawn(kind, { x: p.x + x, z: p.z + z }), { hp: 99999, max: 99999 }));
                  spots = mobs.map(({ x, z }) => ({ x, z }));
                },
                turned(zone, p, second) {
                  if (p !== stage.people[caster]) return;
                  // They wait for it where they are.
                  mobs.forEach((m, k) => Object.assign(m, { next: zone.t + 9999, warn: 0 }, second < START + 0.1 && spots[k]));
                  if (pair) p.hero.presets[p.hero.active].pair = pair.split(',');
                  if (p.craft && second < START + 0.05) Object.assign(p.craft, needs);
                  p.immune = struck ? 0 : zone.t + 9999;
                  // One after the other strikes at him in these frames.
                  struck?.forEach((at, k) => {
                    const m = mobs[k % mobs.length];
                    if (Math.abs(second - START - at / 60) < 1 / 120) Object.assign(m, { target: p.id, warn: zone.t + 1, radius: 5, face: Math.atan2(p.x - m.x, p.z - m.z) });
                  });
                  if (open && Math.abs(second - (START - 0.4)) < 1 / 120) zone.stances.wear(mobs[0], Infinity, false, zone.t);
                },
              });
              view.actors.forEach((a) => view.remove(a));
              view.actors.clear();
              view.restart();
              view.motion.reset();
              const wanted = [...frames];
              const end = Math.max(frames.at(-1), lasts) + 2;
              for (let i = 0; i < (START + 2) * 60 + end; i++) {
                // A picture is gone as soon as the page has a moment for itself.
                if (i % 30 === 0) await new Promise((go) => setTimeout(go));
                stage.step(1 / 60);
                const seen = view.actors.get(caster ? 'p1' : 'me');
                if (!seen) continue;
                const anim = seen.actor.last;
                if (began === Infinity && stage.second > START - 0.1 && (anim === of || stage.link.frame?.craft?.[of])) began = i;
                const at = began === Infinity ? (stage.second > START - 0.1 ? -1 : -99) : i - began;
                if (at < wanted[0]) continue;
                wanted.shift();
                const target = large ? Object.assign(document.createElement('canvas'), { width: w, height: h }) : sheet;
                const n = pictures.length;
                const c = large ? target.getContext('2d') : g;
                const [left, top] = large ? [0, 0] : [(n % across) * size[0], Math.floor(n / across) * size[1]];
                c.drawImage(view.canvas.domElement, left, top, ...(large ? [w, h] : size));
                c.drawImage(view.hud, left, top, ...(large ? [w, h] : size));
                c.font = '15px monospace';
                c.fillStyle = '#fff';
                c.fillText(`${skill} ${at} ${anim}`, left + 8, top + 20);
                pictures.push(large ? [at, target.toDataURL('image/png')] : [at]);
                if (!wanted.length) break;
              }
              stage.close();
              return large ? pictures : [['', sheet.toDataURL('image/jpeg', 0.92)]];
            },
            { asked: warms ? [2] : values.frames ? values.frames.split(',').map(Number) : null, calling: values.calling, ground, large: values.large, pair: values.pair, skill, who },
          );
          // The pictures that it draws with are fetched for the first who needs them.
          if (warms) {
            await page.waitForTimeout(1200);
            continue;
          }
          for (const [at, url] of urls) {
            const file = `${out}/${[values.calling, values.body, skill, who, ground, quality, width, values.name, at].filter((x) => x !== '').join('-')}.${url.startsWith('data:image/png') ? 'png' : 'jpg'}`;
            writeFileSync(file, Buffer.from(url.split(',')[1], 'base64'));
            console.log(file);
          }
        }
    await page.context().close();
  }
}

/** Four of them at the gate while it is open. Everybody has what he needs for each skill as soon as its turn comes, so there is
 * never less to see than in a real fight. */
async function cost(browser, quality) {
  const page = await open(browser, quality);
  const [device, seen] = await page.evaluate(
    async ({ calling, FOUR }) => {
      const { M, Stage, dressed, page, scenes, spent, view } = window;
      const { fight } = await import(`/scripts/verify/skills/${calling}.mjs`);
      const gl = view.canvas.getContext();
      const pixel = new Uint8Array(4);
      const seen = [false, true].map(() => ({ calls: [], script: [], whole: [], used: {} }));
      for (let round = 0; round < 6; round++) {
        const skilled = round % 2 === 1;
        const { calls, script, whole, used } = seen[+skilled];
        const home = { x: M.places.gate.x, z: M.places.gate.z + 4 };
        const stage = new Stage({ ...M, unlock: (hero, names) => M.unlock(dressed(hero), skilled ? [...names, 'skills', 'skills_' + calling, 'skills_still'] : names, 0) }, page, {
          callings: Array(FOUR).fill(calling),
          home,
          gap: 1.7,
          delay: 40,
          script: (t, i) => fight.script(t - i * 0.35, M),
          setup: (zone) => [-2.4, 0, 2.4].forEach((x) => Object.assign(zone.spawn('husk', { x: home.x + x, z: home.z + 2 }), { hp: 99999, max: 99999 })),
          turned(zone, p, second) {
            const { gate } = zone;
            if (gate.phase === 'calling') gate.end = zone.t;
            for (const m of zone.mobs.values()) m.hp = m.max;
            p.immune = zone.t + 9999;
            p.souls = 0;
            if (p.craft) fight.feed(zone, p, second - Math.max(0, stage.people.indexOf(p)) * 0.35);
          },
        });
        view.actors.forEach((a) => view.remove(a));
        view.actors.clear();
        view.restart();
        view.motion.reset();
        for (let i = 0; i < (3 + fight.lasts) * 60; i++) {
          window.calls = 0;
          const at = spent();
          stage.step(1 / 60);
          const drawn = spent();
          // Nothing is over until the last pixel can be read.
          gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
          if (i % 60 === 0) await new Promise((go) => setTimeout(go));
          if (i < 180) continue;
          for (const { anim, craft } of stage.people) {
            if (anim in scenes) used[anim] = (used[anim] ?? 0) + 1;
            if (craft?.wheel) used.wheel = (used.wheel ?? 0) + 1;
          }
          calls.push(window.calls);
          script.push(drawn - at);
          whole.push(spent() - at);
        }
        if (stage.zone.gate.phase !== 'fight') throw new Error('The gate is ' + stage.zone.gate.phase);
        stage.close();
      }
      const info = gl.getExtension('WEBGL_debug_renderer_info');
      return [info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : 'unknown', seen];
    },
    { calling: values.calling, FOUR },
  );
  await page.context().close();
  const at = (all, share) => [...all].sort((a, b) => a - b)[Math.ceil(all.length * share) - 1];
  const [one, four] = seen.map(({ calls, script, whole, used }) => ({
    'calls p50': at(calls, 0.5), 'calls p95': at(calls, 0.95), 'calls most': at(calls, 1),
    'script ms': +at(script, 0.5).toFixed(2), 'whole ms': +at(whole, 0.5).toFixed(2), 'whole ms p95': +at(whole, 0.95).toFixed(2), used: Object.keys(used).join(' '),
  }));
  const { drawBudget } = battleBudget(quality, FOUR, four['calls p95'], 0, 0);
  console.log(`\n${FOUR} × ${values.calling} at Quỷ Môn on \`${quality}\`, ${width}x${height}, ceiling ${drawBudget} draw calls, ${device}`);
  console.table({ one, four });
  if (four['calls p95'] > drawBudget) broken.push(`${quality}: ${four['calls p95']} draw calls instead of ${drawBudget}`);
  return { quality, width, height, device, drawBudget, one, four };
}
const FOUR = 4;

let browser;
try {
  await vite.listen();
  browser = await chromium.launch({ args: ['--enable-gpu', '--ignore-gpu-blocklist'] });
  if (values.cost) {
    const report = [];
    for (const quality of values.quality.split(',')) report.push(await cost(browser, quality));
    writeFileSync(`${out}/cost-${values.calling}-${width}.json`, JSON.stringify(report, null, 2) + '\n');
  } else await pictures(browser);
} finally {
  await browser?.close();
  await vite.close();
}
assert.deepEqual(broken, []);
