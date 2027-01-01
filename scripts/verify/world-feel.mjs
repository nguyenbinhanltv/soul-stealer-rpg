/** How a blow is felt in the open world, with the flag `feel` and without it: the same fight twice, on a clock of its own, picture by
 * picture. Nobody may stand anywhere else for it, and the region may not notice anything.
 *   node scripts/verify/world-feel.mjs [--calling sword,fist,seal] [--moves cuts,narrow,wide,thrust] [--who own,other]
 *     [--foe husk] [--try shine, for any other flag than `feel`] [--hits, to see what the struck give off as well] [--size 1280x720] [--set shake=soft] [--still] [--frames -3,-2,-1,0,1,2,3,4,5,6,8,11] [--whole] [--name …] [--port 5900]
 * writes a sheet of the frames around each blow to artifacts/world-feel, the old one above the new one, and says when its trace is at its
 * brightest, for how long both keep their pose, what is heard and how far the view goes. */
import { strict as assert } from 'node:assert';
import { mkdirSync, writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { chromium } from 'playwright';
import { createServer } from 'vite';
import { modules } from './world-motion-stage.mjs';

const { values } = parseArgs({
  options: {
    calling: { type: 'string', default: 'sword,fist,seal' }, moves: { type: 'string', default: 'cuts' }, who: { type: 'string', default: 'own,other' },
    try: { type: 'string', default: 'feel' }, hits: { type: 'boolean', default: false }, size: { type: 'string', default: '1280x720' }, set: { type: 'string', default: '' }, still: { type: 'boolean', default: false }, quality: { type: 'string', default: 'high' },
    frames: { type: 'string', default: '-3,-2,-1,0,1,2,3,4,5,6,8,11' }, whole: { type: 'boolean', default: false }, name: { type: 'string', default: '' }, foe: { type: 'string', default: 'husk' }, port: { type: 'string', default: '5900' },
  },
});
const out = 'artifacts/world-feel';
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

async function open(browser, feel) {
  const page = await (await browser.newContext({ viewport: { width, height }, reducedMotion: values.still ? 'reduce' : 'no-preference' })).newPage();
  page.on('pageerror', (e) => broken.push('Page: ' + e.message));
  page.on('console', (m) => m.type() === 'error' && /shader|WebGL|Three/i.test(m.text()) && broken.push(m.text().slice(0, 300)));
  await page.addInitScript(() => {
    const now = performance.now.bind(performance);
    performance.now = () => window.clock ?? now();
    window.again = () => {
      let lots = 77;
      Math.random = () => (lots = (lots * 16807) % 2147483647) / 2147483647;
    };
  });
  await page.route('**/stage?automation*', (route) =>
    route.fulfill({ contentType: 'text/html', body: '<!doctype html><style>*{margin:0}#host{position:fixed;inset:0}#host canvas{position:absolute;inset:0;width:100%;height:100%}</style><div id=host></div>' }),
  );
  await page.goto(vite.resolvedUrls.local[0] + 'stage?automation&try=' + (feel ? values.try : '-' + values.try));
  await page.evaluate(
    async ({ modules, quality, set, still }) => {
      const load = (file) => import(file);
      const { gather, Stage } = await load('/scripts/verify/world-motion-stage.mjs');
      const wanted = { ...modules, slotKeys: 'src/world/protocol', features: 'src/world/journey', moveOf: 'src/world/moves' };
      const [{ WorldView }, { LoadedAssets }, { settingsOf }, { worldCue, silent }] = await Promise.all(['src/render/worldView', 'src/render/assets', 'src/engine/settings', 'src/audio/worldCues'].map((file) => load('/' + file + '.ts')));
      const never = new AbortController().signal;
      const assets = await LoadedAssets.load('/', () => {}, never);
      await assets.loadLate(never, () => {}, [...(await load('/src/render/figures.ts')).FIGURES].filter((name) => !assets.has(name)));
      const settings = settingsOf({ quality, adaptive: false, looks: !still, weather: false, ...set }, { quality, calm: still });
      const view = await WorldView.start(document.getElementById('host'), assets, never, () => {}, settings);
      const M = await gather(load, wanted);
      const T = await load('/@id/three');
      const heard = [];
      const hear = (events) => events.forEach((e) => silent(e) || ['soul', 'shield'].includes(e.type) || heard.push([worldCue(e, true), !!e.remote]));
      view.onLead = (e) => hear([e]);
      const page = {
        receive: (link, now) => ((window.clock = now), hear(view.receive(link.frame, link.actors.get('me'), [...link.actors.values()]))),
        press: (seq, data, now, link) => view.motion.press(seq, data, now, link.frame, link.actors.get('me'), link.actors.values()),
        draw: (link, dt, stick, now) => ((window.clock = now), view.draw(link, dt, stick, '')),
      };
      // The light of a hit is none of the trace.
      const { receive } = view.effects;
      view.effects.receive = (events, ...rest) => receive.call(view.effects, window.bare ? events.filter((e) => e.type !== 'hit') : events, ...rest);
      const target = new T.WebGLRenderTarget(320, 180, { type: T.HalfFloatType });
      const pixels = new Uint16Array(320 * 180 * 4);
      /** All light that is in the air, drawn alone. */
      const light = () => {
        const { camera, canvas, scene } = view;
        const seen = [];
        for (const child of scene.children) {
          seen.push([child, child.visible]);
          child.visible = child.visible && ['vfx.arcs', 'vfx.glints'].includes(child.name);
        }
        const { background } = scene;
        scene.background = null;
        const [color, alpha] = [canvas.getClearColor(new T.Color()), canvas.getClearAlpha()];
        canvas.setClearColor(0, 0);
        canvas.setRenderTarget(target);
        canvas.clear();
        canvas.render(scene, camera);
        canvas.readRenderTargetPixels(target, 0, 0, 320, 180, pixels);
        canvas.setRenderTarget(null);
        canvas.setClearColor(color, alpha);
        scene.background = background;
        for (const [child, visible] of seen) child.visible = visible;
        let sum = 0;
        for (let i = 0; i < pixels.length; i += 4) sum += T.DataUtils.fromHalfFloat(pixels[i]) + T.DataUtils.fromHalfFloat(pixels[i + 1]) + T.DataUtils.fromHalfFloat(pixels[i + 2]);
        return sum;
      };
      const world = {
        ...M,
        unlock: (hero) => M.unlock(hero, M.features.filter((f) => f !== 'skills_still'), 0),
      };
      Object.assign(window, { M, Stage, T, heard, light, page, view, world });
    },
    { modules, quality: values.quality, set: settings, still: values.still },
  );
  return page;
}

/** What is pressed, what he has for it, and which poses belong to it. */
const MOVES = {
  cuts: { cuts: 3 },
  narrow: { cuts: 3, form: false },
  wide: { cuts: 3, form: true },
  sword: { thrust: { slot: 'q' }, cast: { slot: 'e' }, wheel: { slot: 'r', needs: { heat: 100 }, again: 60 }, myriad: { slot: 'r', needs: { intent: 100 } }, issen: { slot: 'f', open: true } },
  fist: {
    rush: { slot: 'q' }, ward_out: { slot: 'e', again: 24 }, quake: { slot: 'r', needs: { blows: 100 } },
    ...Object.fromEntries([['chain_thrust', 'rush', 'pierce'], ['chain_push', 'ward_out', 'crush'], ['chain_whirl', 'quake', 'slash']].map(([name, by, family]) => [name, { slot: 'f', needs: { link: { by, until: 1e9, family } } }])),
  },
  seal: { inscribe: { slot: 'e' }, grand: { slot: 'r', first: true, needs: { charge: 100 } }, unseal: { slot: 'f', first: true } },
};

/** One fight, picture by picture. `empty`: nobody stands there, so that only the trace is to be seen. */
const play = (page, job) =>
  page.evaluate(
    async ({ calling, empty, foe, frames, hits, name, what, whole, who }) => {
      const { M, Stage, heard, light, page, view, world } = window;
      const START = 1.5;
      const caster = who === 'own' ? 0 : 1;
      const home = { x: 0, z: 40 };
      const near = calling === 'seal' && what.slot ? 3.2 : 1.45;
      let mobs = [];
      let spots = [];
      const held = (t, at) => t >= at && t < at + 0.04;
      window.again();
      window.bare = !hits;
      heard.length = 0;
      const stage = new Stage(world, page, {
        callings: [calling, calling], home, gap: 3.4, delay: 40,
        script: (t, i) => ({
          keys: i !== caster ? 0 : what.cuts ? (t >= START && t < START + 1.35 && (t - START) % 0.1 < 0.05 ? M.key.slash : 0)
            : (what.first && held(t, START - 1) ? M.slotKeys.e : 0) | (held(t, START) || (what.again && held(t, START + what.again / 60)) ? M.slotKeys[what.slot] : 0),
        }),
        setup(zone) {
          if (empty) return;
          const x = home.x + (caster ? 3.4 : 0), z = home.z + (caster ? 0.8 : 0);
          mobs = [[0.15, near], [-0.75, near + 0.1]].map(([dx, dz]) => Object.assign(zone.spawn(foe, { x: x + dx, z: z + dz }), { hp: 99999, max: 99999 }));
          spots = mobs.map(({ x, z }) => ({ x, z }));
        },
        turned(zone, p, second) {
          if (p !== stage.people[caster]) return;
          if (second < START) p.face = 0;
          mobs.forEach((m, k) => Object.assign(m, { next: zone.t + 9999, warn: 0 }, second < START + 0.1 && spots[k]));
          if (what.form !== undefined) {
            if (!p.hero.owned.includes('form')) p.hero.owned.push('form');
            p.hero.presets[p.hero.active].sweep = what.form;
          }
          if (p.craft && second < START + 0.05) Object.assign(p.craft, what.needs);
          p.immune = zone.t + 9999;
          if (what.open && mobs[0] && Math.abs(second - (START - 0.4)) < 1 / 120) zone.stances.wear(mobs[0], Infinity, false, zone.t);
        },
      });
      view.actors.forEach((a) => view.remove(a));
      view.actors.clear();
      view.restart();
      view.motion.reset();
      const region = [], pictures = [];
      const bones = (actor, arms) => {
        const { model } = actor.body;
        model.updateMatrixWorld(true);
        const list = [];
        // His legs and his hips are not his own then.
        model.traverse((o) => o.isBone && (!arms || /arm|hand|shoulder|clavicle/i.test(o.name)) && list.push(+o.quaternion.x.toFixed(5), +o.quaternion.y.toFixed(5), +o.quaternion.z.toFixed(5)));
        return list.join();
      };
      const size = whole ? [view.w, view.h] : [Math.min(view.w, 420), Math.min(view.h, 330)];
      const keep = document.createElement('canvas');
      Object.assign(keep, { width: size[0], height: size[1] });
      for (let i = 0; i < (START + (what.cuts ? 1.9 : name === 'myriad' ? 4.6 : 2)) * 60; i++) {
        if (i % 20 === 0) await new Promise((go) => setTimeout(go));
        const before = heard.length;
        const { events } = stage.zone;
        stage.step(1 / 60);
        region.push([...stage.people, ...stage.zone.mobs.values()].map((a) => [a.x, a.z, a.face, a.hp, a.anim, a.until].join()).join(';'));
        void events;
        const seen = view.actors.get(caster ? 'p1' : 'me');
        if (!seen || stage.second < START - 0.2) continue;
        const { actor, root } = seen;
        const move = M.moveOf({ calling, anim: actor.last });
        const [x, y] = view.project(root.position, 0.9);
        const c = keep.getContext('2d');
        const [left, top] = whole ? [0, 0] : [Math.round(Math.min(view.w - size[0], Math.max(0, x - size[0] / 2))), Math.round(Math.min(view.h - size[1], Math.max(0, y - size[1] * 0.35)))];
        const dpr = view.canvas.domElement.width / view.w;
        c.drawImage(view.canvas.domElement, left * dpr, top * dpr, size[0] * dpr, size[1] * dpr, 0, 0, ...size);
        const url = keep.toDataURL('image/jpeg', 0.9);
        const struck = mobs.map((m) => view.actors.get(m.id)).filter(Boolean);
        pictures.push({
          url, anim: actor.last, frame: move ? +(actor.progress * move.total).toFixed(2) : -1, hits: move?.marks.hits ?? [], total: move?.total,
          pose: bones(actor, true), foe: struck[0] && bones(struck[0].actor), foeAnim: struck[0]?.actor.last,
          places: [...view.actors.values()].map((v) => [v.root.position.x, v.root.position.z].map((n) => n.toFixed(4)).join()).join(';'),
          camera: view.camera.position.toArray().map((n) => +n.toFixed(4)), eye: view.eye.toArray(),
          light: +light().toFixed(1), heard: heard.slice(before).map(([{ sound, rate, gain = 1 }, remote]) => `${sound}${rate === 1 ? '' : '@' + rate}${gain === 1 ? '' : '*' + gain}${remote ? ' (other)' : ''}`),
        });
      }
      stage.close();
      return { region, pictures, wanted: frames };
    },
    job,
  );

/** The blows of one fight: for each of them the picture in which it lands and what goes on around it. */
function blows({ pictures }) {
  const found = [];
  pictures.forEach((p, i) => {
    const before = pictures[i - 1];
    p.hits.forEach((at, nth) => {
      const starts = before?.anim !== p.anim || before.frame > p.frame + 4;
      if (p.frame >= at && (starts ? p.frame < at + 3 : before.frame < at)) found.push({ i, anim: p.anim, nth, at });
    });
  });
  return found;
}
/** In how many pictures from this one on he looks the same, if it is more than one. */
const same = (pictures, i, key) => {
  let n = 1;
  while (pictures[i + n]?.[key] === pictures[i]?.[key] && n < 30) n++;
  return n > 1 ? n : 0;
};

let browser;
try {
  await vite.listen();
  browser = await chromium.launch({ args: ['--enable-gpu', '--ignore-gpu-blocklist'] });
  const pages = [await open(browser, false), await open(browser, true)];
  const sheet = await (await browser.newContext()).newPage();
  const frames = values.frames.split(',').map(Number);
  for (const calling of values.calling.split(','))
    for (const name of values.moves.split(',').flatMap((m) => (m === 'skills' ? Object.keys(MOVES[calling]) : [m]))) {
      const what = MOVES[name] ?? MOVES[calling][name];
      if (!what) continue;
      for (const who of values.who.split(','))
        for (const empty of [false, true]) {
          const job = { calling, foe: values.foe, name, what, who, frames, hits: values.hits, whole: values.whole, empty };
          const [old, now] = [await play(pages[0], job), await play(pages[1], job)];
          assert.deepEqual(now.region, old.region, 'The region has noticed something');
          assert.deepEqual(now.pictures.map((p) => p.places), old.pictures.map((p) => p.places), 'Somebody stands elsewhere');
          const [was, is] = [blows(old), blows(now)];
          is.forEach((blow, k) => {
            const line = (run, { i }) => {
              const around = run.pictures.slice(Math.max(0, i - 8), i + 14).map((p) => p.light),
                peak = around.indexOf(Math.max(...around)) - Math.min(8, i),
                rest = run.pictures[i - 9]?.camera ?? run.pictures[0].camera;
              const moved = run.pictures.slice(i - 2, i + 16).map((p) => Math.hypot(...p.camera.map((n, j) => n - p.eye[j] - (rest[j] - (run.pictures[i - 9] ?? run.pictures[0]).eye[j]))));
              const sounds = run.pictures.slice(Math.max(0, i - 14), i + 9).flatMap((p, j) => p.heard.map((h) => `${j - Math.min(14, i)}:${h}`));
              return empty
                ? { 'brightest at': peak, light: around.slice(3, 16).map(Math.round).join(' ') }
                : { 'pose held': same(run.pictures, i, 'pose'), 'foe held': Math.max(...[-1, 0, 1, 2, 3, 4, 5, 6, 7, 8].map((d) => same(run.pictures, i + d, 'foe') - 1), 0), 'view, cm': +(100 * Math.max(...moved)).toFixed(1), heard: sounds.join(' ') };
            };
            console.log(`\n${calling} ${blow.anim}${blow.nth ? ' ' + (blow.nth + 1) : ''} ${who}${empty ? ' (nobody there)' : ''}`);
            console.table({ before: was[k] ? line(old, was[k]) : {}, after: line(now, blow) });
          });
          if (empty) continue;
          for (const [k, blow] of is.entries()) {
            const rows = [[old, was[k]], [now, blow]].map(([run, b]) => frames.map((d) => [d, run.pictures[b.i + d]?.url]));
            const url = await sheet.evaluate(async (rows) => {
              const pictures = await Promise.all(rows.map((row) => Promise.all(row.map(async ([d, src]) => { const i = new Image(); if (src) (i.src = src), await i.decode(); return [d, i]; }))));
              const { width: w, height: h } = pictures[0][0][1], across = Math.ceil(pictures[0].length / 2);
              const c = Object.assign(document.createElement('canvas'), { width: across * w, height: 4 * h }), g = c.getContext('2d');
              g.font = '20px monospace';
              pictures.forEach((row, r) => row.forEach(([d, i], n) => {
                const x = (n % across) * w, y = (r * 2 + Math.floor(n / across)) * h;
                if (i.width) g.drawImage(i, x, y);
                g.fillStyle = r ? '#8f8' : '#fff';
                g.fillText((r ? 'after ' : 'before ') + (d > 0 ? '+' : '') + d, x + 8, y + 22);
              }));
              return c.toDataURL('image/jpeg', 0.9);
            }, rows);
            const again = is.slice(0, k).filter((b) => b.anim === blow.anim && b.nth === blow.nth).length;
            const file = `${out}/${[calling, blow.anim, blow.nth || '', again ? 'again' : '', who, width, values.name].filter(Boolean).join('-')}.jpg`;
            writeFileSync(file, Buffer.from(url.split(',')[1], 'base64'));
            console.log(file);
          }
        }
    }
} finally {
  await browser?.close();
  await vite.close();
}
assert.deepEqual(broken, []);
