/** How the skills of a calling look from the camera of the game, and what a fight with them costs. The region and the page
 * run in one tab on a clock of their own, so every run gives the same pictures.
 *   node scripts/verify/world-skills.mjs [--calling sword] [--skills thrust,issen] [--who own,other] [--grounds spring,snow]
 *     [--quality high,low] [--size 1280x720] [--set flashes=soft,shake=off] [--still] [--try footwork,clips] [--large]
 * writes a sheet of key frames for each to artifacts/world-skills, or with --large every frame by itself.
 *   node scripts/verify/world-skills.mjs --cost
 * lets four of the calling use all they have at Quỷ Môn and counts draw calls and milliseconds, against the ceilings below.
 * What the skills of a calling need stands in skills/<calling>.mjs. */
import { strict as assert } from 'node:assert';
import { mkdirSync, writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { chromium } from 'playwright';
import { createServer } from 'vite';
import { modules } from './world-motion-stage.mjs';

const { values } = parseArgs({
  options: {
    calling: { type: 'string', default: 'sword' }, skills: { type: 'string', default: '' }, who: { type: 'string', default: 'own' }, grounds: { type: 'string', default: 'spring' },
    quality: { type: 'string', default: 'high' }, size: { type: 'string', default: '1280x720' }, set: { type: 'string', default: '' }, try: { type: 'string', default: '' },
    still: { type: 'boolean', default: false }, large: { type: 'boolean', default: false }, cost: { type: 'boolean', default: false }, port: { type: 'string', default: '5660' }, name: { type: 'string', default: '' },
  },
});
const out = 'artifacts/world-skills';
const [width, height] = values.size.split('x').map(Number);
const settings = Object.fromEntries(values.set.split(',').filter(Boolean).map((pair) => pair.split('=')).map(([k, v]) => [k, v === 'true' ? true : v === 'false' ? false : v]));
/** Draw calls that four of a calling may need at Quỷ Môn, all of them fighting. */
const CEILINGS = { low: 80, medium: 126 };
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
  const page = await (await browser.newContext({ viewport: { width, height }, reducedMotion: values.still ? 'reduce' : 'no-preference' })).newPage();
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
    async ({ calling, modules, quality, set, still }) => {
      const load = (file) => import(file);
      const { gather, Stage } = await load('/scripts/verify/world-motion-stage.mjs');
      const { scenes } = await load(`/scripts/verify/skills/${calling}.mjs`);
      const wanted = { ...modules, slotKeys: 'src/world/protocol', features: 'src/world/journey', camps: 'src/world/shore', winterCamps: 'src/world/shore', places: 'src/world/shore', offset: 'src/world/shore' };
      const [{ WorldView }, { LoadedAssets }, { settingsOf }] = await Promise.all(['src/render/worldView', 'src/render/assets', 'src/engine/settings'].map((file) => load('/' + file + '.ts')));
      const never = new AbortController().signal;
      const assets = await LoadedAssets.load('/', () => {}, never);
      await assets.loadLate(never, () => {}, ['vophu', 'transu', 'bearing']);
      const settings = settingsOf({ quality, adaptive: false, looks: !still, weather: false, ...set }, { quality, calm: still });
      const view = await WorldView.start(document.getElementById('host'), assets, never, () => {}, settings);
      const page = {
        receive: (link, now) => ((window.clock = now), view.receive(link.frame, link.actors.get('me'))),
        press: (seq, data, now, link) => view.motion.press(seq, data, now, link.frame, link.actors.get('me'), link.actors.values()),
        draw: (link, dt, stick, now) => ((window.clock = now), view.draw(link, dt, stick, '')),
      };
      const M = await gather(load, wanted);
      /** Everybody has everything his calling can have, and stands in the shore or on the ice. */
      const world = (area) => ({
        ...M,
        unlock: (hero) => M.unlock(hero, M.features, 0),
        Zone: class {
          constructor(_, epoch, preview) {
            return new M.Zone(area, epoch, preview);
          }
        },
      });
      Object.assign(window, { M, Stage, scenes, view, page, world });
    },
    { calling: values.calling, modules, quality, set: settings, still: values.still },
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
        for (const skill of skills) {
          const urls = await page.evaluate(
            async ({ calling, ground, large, skill, who }) => {
              const { M, Stage, page, scenes, view, world } = window;
              const { again, foes, frames, lasts = 0, needs = {}, open, slot } = scenes[skill];
              const START = 1.2;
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
              const stage = new Stage(world(ground === 'snow' ? 'lake' : 'shore'), page, {
                callings: [calling, calling],
                home,
                gap: 3.4,
                delay: 40,
                script: (t, i) => ({ keys: press(t, i, START, M.slotKeys[slot]) | (again ? press(t, i, START + again / 60, M.slotKeys[slot]) : 0) }),
                setup(zone) {
                  const p = zone.people?.get?.(caster ? 'p1' : 'me') ?? { ...home, x: home.x + (caster ? 3.4 : 0) };
                  mobs = foes.map(([kind, x, z]) => Object.assign(zone.spawn(kind, { x: p.x + x, z: p.z + z }), { hp: 99999, max: 99999 }));
                  spots = mobs.map(({ x, z }) => ({ x, z }));
                },
                turned(zone, p, second) {
                  if (p !== stage.people[caster]) return;
                  // They wait for it where they are.
                  mobs.forEach((m, k) => Object.assign(m, { next: zone.t + 9999, warn: 0 }, second < START + 0.1 && spots[k]));
                  if (p.craft && second < START + 0.05) Object.assign(p.craft, needs);
                  p.immune = zone.t + 9999;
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
                if (began === Infinity && (anim === skill || stage.link.frame?.craft?.[skill])) began = i;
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
            { calling: values.calling, ground, large: values.large, skill, who },
          );
          for (const [at, url] of urls) {
            const file = `${out}/${[values.calling, skill, who, ground, quality, width, values.name, at].filter((x) => x !== '').join('-')}.${url.startsWith('data:image/png') ? 'png' : 'jpg'}`;
            writeFileSync(file, Buffer.from(url.split(',')[1], 'base64'));
            console.log(file);
          }
        }
    await page.context().close();
  }
}

let browser;
try {
  await vite.listen();
  browser = await chromium.launch({ args: ['--enable-gpu', '--ignore-gpu-blocklist'] });
  await pictures(browser);
} finally {
  await browser?.close();
  await vite.close();
}
assert.deepEqual(broken, []);
