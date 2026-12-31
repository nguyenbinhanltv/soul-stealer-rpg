/** How everybody moves in the open world, with the flag `footwork` off and on: how far a foot that stands slides over the
 * ground, whether somebody runs on for as long as the stick is held, whether he turns round in one go, whether a body still
 * faces where it should after twenty dashes and cuts, how far a joint jumps when one state takes over from another, and what
 * a picture costs with twelve fighters on the quality `low`. Fighters are seen as their own page draws them and as another
 * page does, 75 ms from the region either way. It takes about two minutes.
 * With --sheets it writes rows of pictures to artifacts/world-motion instead, the flag off above and on below:
 * --try turns other switches of src/flags.ts on for all of it, or off with a minus.
 *   node scripts/verify/world-motion.mjs [--try=-clips]
 *     [--sheets strike,dash,skill,hurt,turn,tap,cut,stop,fall,down,shaken,away,stroll,sprint,round] [--callings sword,fist,seal] [--who p1,me] */
import { strict as assert } from 'node:assert';
import { mkdirSync, writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { chromium } from 'playwright';
import { Group, Scene, Vector3 } from 'three';
import { createServer } from 'vite';
import { between, Blind, drawn, heading, TURNED, Turning, turns } from './world-motion-blind.mjs';
import { gather, modules, Stage } from './world-motion-stage.mjs';

const { values } = parseArgs({
  options: { sheets: { type: 'string' }, callings: { type: 'string', default: 'sword,fist,seal' }, who: { type: 'string', default: 'p1' }, port: { type: 'string', default: '5461' }, try: { type: 'string', default: '' } },
});
const callings = values.callings.split(',');
const out = 'artifacts/world-motion';
// The switches are read from an address, which Node has none of.
globalThis.location = { search: '?try=' + values.try };
mkdirSync(out, { recursive: true });

/** The region draws lots with the crypto module, which a page has under another name. */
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
// The page asks for no leaderboard, and leaves none behind.
process.env.BOARD_FILE = ':memory:';
const vite = await createServer({
  logLevel: 'error',
  cacheDir: out + '/vite',
  plugins: [crypto],
  server: { host: '127.0.0.1', port: Number(values.port), watch: null, hmr: false, ws: false },
});

const percentile = (all, p) => [...all].sort((a, b) => a - b)[Math.min(all.length - 1, Math.floor(all.length * p))] ?? NaN;
const cm = (metres) => +(metres * 100).toFixed(1);
const degrees = (angle) => +((angle * 180) / Math.PI).toFixed(2);
/** What each part has to keep to while the flag is on. */
const broken = [];
const limit = (what, value, most) => value <= most || broken.push(`${what}: ${value} instead of ${most}`);

/** Out of town, because nobody sprints there. */
const FIELD = { x: 0, z: 40 };
/** Plays a script to the end and shows every picture of it to `look`. */
function play(G, page, { fps, seconds, ...rest }, look) {
  const stage = new Stage(G, page, { home: FIELD, ...rest });
  for (let i = 0; i < seconds * fps; i++) if (stage.step(1 / fps)) look(stage);
  stage.close();
}

const straight = (x) => (t) => (t > 0.3 ? { x } : {});
const ways = {
  walking: straight(0.5),
  running: straight(1),
  corners: (t) => [{ x: 1 }, { z: 1 }, { x: -1 }, { z: -1 }][Math.floor(t / 0.7) % 4],
  striking: (t) => ({ x: 1, keys: t > 0.6 && t % 0.2 < 0.1 ? 1 : 0 }),
  'starts and stops': (t) => (t % 1.3 < 0.75 ? { x: Math.floor(t / 1.3) % 2 ? -1 : 1 } : {}),
};
function feet(G, assets, footwork) {
  const rows = {};
  for (const [way, script] of Object.entries(ways))
    for (const id of ['me', 'p1'])
      for (const fps of [60, 30]) {
        const all = [];
        for (const calling of callings) {
          const page = new Blind(G, assets, footwork);
          let slides;
          play(G, page, { callings: [calling, calling], script, fps, seconds: way === 'starts and stops' ? 5.2 : 2.8 }, () => {
            const seen = page.view.actors.get(id);
            if (seen) (slides ??= new G.Slides(G.solesOf(seen.actor.body.model))).look();
          });
          all.push(...slides.all);
        }
        const most = cm(Math.max(...all));
        rows[`${way}, ${id === 'me' ? 'oneself' : 'another'}, ${fps} fps`] = { stands: all.length, 'usual cm': cm(percentile(all, 0.5)), 'most cm': most };
        if (footwork) limit(`A foot slides, ${way}, ${id}, ${fps} fps, in cm`, most, 2);
      }
  return rows;
}

/** The same on a fast screen, and over a net that is up to 30 ms later now and then. Whoever holds the stick runs, however
 * slowly, and does not stand for a picture in between because a word of the region has put him right. */
function steady(G, assets, footwork) {
  const rows = {};
  for (const [x, fps] of [[0.16, 144], [0.5, 144], [1, 144], [0.2, 60], [1, 60]]) {
    let changes = 0;
    const all = [];
    for (const calling of callings) {
      const page = new Blind(G, assets, footwork);
      let last, slides;
      play(G, page, { callings: [calling], script: straight(x), fps, seconds: 2.4, jitter: 30 }, () => {
        const { actor } = page.view.actors.get('me');
        (slides ??= new G.Slides(G.solesOf(actor.body.model))).look();
        const { torso } = actor.figure;
        if (last && torso !== last) changes++;
        last = torso;
      });
      all.push(...slides.all);
    }
    const row = { changes, 'most cm': cm(Math.max(...all)) };
    rows[`stick at ${x}, ${fps} fps`] = row;
    if (!footwork) continue;
    // With clips of his own for it he also begins to sprint once.
    const sprints = G.flags.clips && x === 1;
    limit(`Changes of clip on the way, stick at ${x}, ${fps} fps`, changes, callings.length * (sprints ? 2 : 1));
    limit(`A foot slides, stick at ${x}, ${fps} fps, in cm`, row['most cm'], 2);
  }
  return rows;
}

/** Whoever turns round does so once, whatever he does next and however late the region hears of it. */
function turning(G, assets, footwork) {
  const rows = {};
  for (const [way, script] of Object.entries(turns(G.key.slash)))
    for (const delay of way.includes(' 50 ') ? [75, 20] : [75]) {
      const row = { 'turned to': Infinity, 'back by': 0 };
      for (const calling of callings) {
        const page = new Blind(G, assets, footwork);
        const turn = new Turning();
        play(G, page, { callings: [calling], script, fps: 60, seconds: TURNED, delay }, ({ second }) => turn.look(page.view.actors.get('me').actor.body.model, second));
        row['turned to'] = Math.min(row['turned to'], degrees(Math.abs(turn.way)));
        row['back by'] = Math.max(row['back by'], degrees(turn.back));
      }
      rows[`${way}, ${delay} ms away`] = row;
      if (!footwork) continue;
      limit(`He turns back, ${way}, ${delay} ms away, in degrees`, row['back by'], 2);
      limit(`He has not turned round, ${way}, ${delay} ms away, in degrees`, 180 - row['turned to'], 2);
    }
  return rows;
}

/** Twenty-two dashes and cuts, each another way, and then a rest over some breaths, once he no longer stands ready. */
function facing(G, assets, footwork) {
  const rows = {};
  const { dash, slash } = G.key;
  const script = (t) => {
    const i = Math.floor(t / 0.37);
    if (i < 1 || i > 22) return {};
    return { x: Math.sin(i * 2.1), z: Math.cos(i * 2.1), keys: t % 0.37 < 0.1 ? (i % 2 ? slash : dash) : 0 };
  };
  for (const calling of callings)
    for (const id of ['me', 'p1']) {
      const rest = () => ({ hips: [], chest: [] });
      const [calm, spent] = [rest(), rest()];
      const page = new Blind(G, assets, footwork);
      let off;
      const seconds = 17;
      // He would have to wait for his dash. Here he need not.
      const turned = (zone, p) => (p.dash = Math.min(p.dash, zone.t + 6));
      const both = [spent, calm];
      for (const kept of both)
        play(G, kept === calm ? new Blind(G, assets, footwork) : page, { callings: [calling, calling], script: kept === calm ? () => ({}) : script, turned, fps: 60, seconds: kept === calm ? 5 : seconds }, ({ page: { view }, people, second }) => {
          const seen = view.actors.get(id);
          if (!seen || second < (kept === calm ? 5 : seconds) - 4.8) return;
          const { body } = seen.actor;
          for (const part of ['hips', 'chest']) kept[part].push(between(heading(body.model), heading(body.part(part))));
          if (kept === spent) off = between(people[id === 'me' ? 0 : 1].face, body.model.rotation.y);
        });
      const mean = (all) => all.reduce((sum, n) => sum + n, 0) / all.length;
      const row = { 'body off': degrees(off), 'hips off': degrees(mean(spent.hips) - mean(calm.hips)), 'chest off': degrees(mean(spent.chest) - mean(calm.chest)) };
      rows[`${calling}, ${id === 'me' ? 'oneself' : 'another'}`] = row;
      if (footwork) for (const [what, n] of Object.entries(row)) limit(`${what} after dashes and cuts, ${calling}, ${id}, in degrees`, Math.abs(n), 2);
    }
  return rows;
}

const TICKS = { slash_1: 24, slash_2: 24, slash_3: 31, slash_3n: 31, slash_3w: 31, dash: 12, cast: 18, rush: 30, inscribe: 30, hurt: 18, guard: 15, fall: 32, get_up: 40, stagger: 36 };
const PACE = { run: 6.4, dash: 17, rush: 9 };
/** Every state into every other: cut off early and late, and once more while the first change is still under way. Counts
 * by how much more a joint moves in the first picture than in the one before it and the one after it. */
function jumps(G, assets, footwork) {
  const rows = {};
  const cast = new G.WorldCast(assets, new Scene(), { flashes: 'full' });
  cast.footwork = footwork;
  for (const own of [true, false])
    for (const fps of [60, 30]) {
      const all = [];
      for (const calling of callings) {
        const states = ['idle', 'run', 'hurt', 'guard', 'dash', { sword: 'cast', fist: 'rush', seal: 'inscribe' }[calling], 'slash_1', 'slash_2', 'slash_3', 'slash_3n', 'slash_3w'];
        const a = { id: 'p', kind: 'ronin', calling, x: 0, z: 0, hp: 100, max: 100, face: 0, anim: 'idle', until: 0, name: '', style: '', warn: 0, radius: 0 };
        const actor = new G.WorldActor(cast, a, own);
        const root = new Group().add(actor.body.model);
        const joints = [...G.CORE.legs, ...G.CORE.torso].filter((name) => name !== 'root').map((name) => actor.body.part(name));
        const seen = [];
        let tick = 100;
        const picture = () => {
          const way = (PACE[a.anim] ?? (a.moving ? 4.2 : 0)) / fps;
          root.position.z += way;
          actor.pose(a, 1 / fps, (tick += 60 / fps), 0, way, 0, 4);
          root.updateMatrixWorld(true);
          seen.push(joints.map((joint) => actor.body.model.worldToLocal(joint.getWorldPosition(new Vector3()))));
          if (seen.length > 4) seen.shift();
        };
        const wait = (seconds) => {
          for (let i = 0; i < Math.max(1, Math.round(seconds * fps)); i++) picture();
        };
        const show = (anim) => Object.assign(a, { anim, until: tick + (TICKS[anim] ?? 0) });
        let round = 0;
        const change = (from, to, share, then) => {
          a.moving = round++ % 2 === 0;
          show('idle');
          wait(0.25);
          show(from);
          wait((share * (TICKS[from] ?? 24)) / 60);
          const via = states[(round * 7) % states.length];
          if (then) show(via), wait(then);
          show(to);
          picture();
          picture();
          const moved = (j, i) => seen[i][j].distanceTo(seen[i - 1][j]);
          const more = joints.map((_, j) => moved(j, 2) - Math.max(moved(j, 1), moved(j, 3)));
          const worst = more.indexOf(Math.max(...more));
          all.push({ more: more[worst], what: `${joints[worst].name}: ${[from, ...(then ? [via] : []), to].join(' > ')}${a.moving ? ', moving' : ''}` });
        };
        for (const from of states)
          for (const to of states)
            for (const [share, then] of [[0.15, 0], [0.9, 0], [0.5, 0.04]]) if (from !== to || TICKS[from]) change(from, to, share, then);
        // Anything can end in a fall or a stagger. A fall always ends in getting up, and that and a stagger in whatever comes next.
        for (const from of states)
          for (const down of ['fall', 'stagger']) for (const [share, then] of [[0.15, 0], [0.9, 0], [0.5, 0.04]]) change(from, down, share, then);
        change('fall', 'get_up', 1, 0);
        change('get_up', 'dash', 0.6, 0);
        for (const from of ['get_up', 'stagger']) for (const to of states) change(from, to, 1, 0);
      }
      all.sort((a, b) => b.more - a.more);
      const jumped = all.map(({ more }) => more);
      const most = cm(jumped[0]);
      rows[`${own ? 'oneself' : 'another'}, ${fps} fps`] = { changes: all.length, 'usual cm': cm(Math.max(0, percentile(jumped, 0.5))), '99 of 100 cm': cm(percentile(jumped, 0.99)), 'most cm': most, where: all[0].what };
      // A body that sets off at once moves 10 cm in a picture, over a foot that stays where it is.
      if (footwork) limit(`A joint jumps, ${own ? 'oneself' : 'another'}, ${fps} fps, in cm`, most, fps === 60 ? 16 : 30);
    }
  return rows;
}

/** Opens a page with the real view in it, which stands still until it is told to go on. */
async function open(browser, { width, height, quality }) {
  const page = await (await browser.newContext({ viewport: { width, height }, locale: 'vi-VN' })).newPage();
  page.on('pageerror', (e) => broken.push('Page: ' + e.message));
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
  });
  await page.route('**/stage?automation*', (route) =>
    route.fulfill({ contentType: 'text/html', body: '<!doctype html><style>*{margin:0}#host{position:fixed;inset:0}#host canvas{width:100%;height:100%}</style><div id=host></div>' }),
  );
  await page.goto(vite.resolvedUrls.local[0] + 'stage?automation&try=' + values.try);
  await page.evaluate(
    async ({ modules, quality }) => {
      const load = (file) => import(file);
      const { gather, Stage } = await load('/scripts/verify/world-motion-stage.mjs');
      const [{ WorldView }, { LoadedAssets }, { settingsOf }] = await Promise.all(['src/render/worldView', 'src/render/assets', 'src/engine/settings'].map((file) => load('/' + file + '.ts')));
      const never = new AbortController().signal;
      const assets = await LoadedAssets.load('/', () => {}, never);
      await assets.loadLate(never, () => {}, [...(await load('/src/render/figures.ts')).FIGURES].filter((name) => !assets.has(name)));
      const settings = settingsOf({ quality, adaptive: false, looks: false, weather: false }, { quality, calm: false });
      const view = await WorldView.start(document.getElementById('host'), assets, never, () => {}, settings);
      const page = {
        receive: (link, now) => ((window.clock = now), view.receive(link.frame, link.actors.get('me'), [...link.actors.values()])),
        press: (seq, data, now, link) => view.motion.press(seq, data, now, link.frame, link.actors.get('me'), link.actors.values()),
        draw: (link, dt, stick, now) => ((window.clock = now), view.draw(link, dt, stick, '')),
      };
      /** Everybody is made anew, one way or the other. */
      const fresh = (footwork) => {
        view.cast.footwork = footwork;
        for (const seen of view.actors.values()) view.remove(seen);
        view.actors.clear();
        view.restart();
        view.motion.reset();
      };
      Object.assign(window, { M: await gather(load, modules), Stage, view, page, fresh });
    },
    { modules, quality },
  );
  return page;
}

/** Twelve fighters who run and strike in front of the camera, without the flag and with it by turns, on the same page. */
async function cost(browser) {
  const page = await open(browser, { width: 1280, height: 720, quality: 'low' });
  const [device, seen] = await page.evaluate(async () => {
    const { M, Stage, fresh, page, spent, view } = window;
    const gl = view.canvas.getContext();
    const pixel = new Uint8Array(4);
    const seen = [false, true].map(() => ({ poses: [], script: [], whole: [], calls: [], triangles: [] }));
    const actors = () => [...view.actors.values()];
    for (let round = 0; round < 8; round++) {
      const footwork = round % 2 === 1;
      const { calls, poses, script, triangles, whole } = seen[+footwork];
      fresh(footwork);
      const stage = new Stage(M, page, {
        callings: Array.from({ length: 12 }, (_, i) => ['sword', 'fist', 'seal'][i % 3]),
        script: (t, i) => ({ x: Math.floor(t / 1.1 + i / 12) % 2 ? -1 : 1, keys: (t + i * 0.13) % 1.4 < 0.5 ? M.key.slash : 0 }),
        gap: 1,
      });
      let own = 0;
      const { play } = view;
      view.play = function (...all) {
        const at = spent();
        play.apply(this, all);
        own += spent() - at;
      };
      for (let i = 0; i < 260; i++) {
        own = 0;
        window.calls = 0;
        const at = spent();
        stage.step(1 / 60);
        const drawn = spent();
        // Nothing is over until the last pixel can be read.
        gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
        if (i < 80) continue;
        poses.push(own);
        script.push(drawn - at);
        whole.push(spent() - at);
        calls.push(window.calls);
        triangles.push(actors().length);
        if (i % 60 === 0) await new Promise((go) => setTimeout(go));
      }
      delete view.play;
      stage.close();
    }
    const info = gl.getExtension('WEBGL_debug_renderer_info');
    return [info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : 'unknown', seen];
  });
  await page.close();
  const rows = seen.map(({ calls, poses, script, triangles: fighters, whole }) => ({
    fighters: Math.min(...fighters),
    'poses ms': +percentile(poses, 0.5).toFixed(2),
    'script ms': +percentile(script, 0.5).toFixed(2),
    'whole ms': +percentile(whole, 0.5).toFixed(2),
    '95 of 100 ms': +percentile(whole, 0.95).toFixed(2),
    'draw calls': percentile(calls, 0.5),
  }));
  limit('Draw calls with twelve fighters', rows[1]['draw calls'], rows[0]['draw calls']);
  limit('Milliseconds that their poses take', rows[1]['poses ms'], rows[0]['poses ms'] + 0.5);
  return { device, rows };
}

/** Rows of pictures of one fighter, a picture every third of a tenth of a second. */
async function sheets(browser) {
  const page = await open(browser, { width: 640, height: 480, quality: 'medium' });
  const asked = values.sheets.split(',');
  for (const calling of callings)
    for (const who of values.who.split(','))
      for (const scene of asked) {
        const url = await page.evaluate(
          ({ calling, field, scene, who }) => {
            const { M, Stage, fresh, page, view } = window;
            const { dash, slash, cast } = M.key;
            const START = 0.6;
            const during = (t, from, to) => t > START + from && t < START + to;
            const scenes = {
              strike: (t) => ({ x: 1, keys: during(t, 0, 1.2) ? slash : 0 }),
              dash: (t) => ({ x: 1, keys: during(t, 0, 0.05) ? dash : during(t, 0.18, 0.6) ? slash : 0 }),
              skill: (t) => ({ x: 1, keys: during(t, 0, 0.05) ? cast : 0 }),
              hurt: () => ({ x: 1 }),
              turn: (t) => (t < START + 0.15 ? { x: 1 } : t < START + 0.75 ? { x: -1 } : {}),
              // A short tap to turn round, and a cut before the region has heard of the turn.
              tap: (t) => (t < START + 0.05 ? { x: 1 } : t < START + 0.13 ? { x: -1 } : {}),
              cut: (t) => (t < START + 0.05 ? { x: 1 } : { x: -1, keys: during(t, 0.13, 0.23) ? slash : 0 }),
              stop: (t) => (t < START + 0.1 ? { x: 1 } : {}),
              fall: () => ({}),
              down: (t) => (t < START + 0.1 ? { x: 1 } : {}),
              shaken: (t) => (t < START + 0.1 ? { x: 1 } : {}),
              away: (t) => ({ x: 1, keys: during(t, 0.4, 2) && t % 0.1 < 0.05 ? dash : 0 }),
              stroll: () => ({ x: 0.3 }),
              sprint: () => ({ x: 1 }),
              round: (t) => (t < 0.1 ? { x: 1 } : during(t, 0.1, 0.13) ? { x: -1 } : {}),
            };
            const [w, h, across, pictures] = [200, 220, 10, 30];
            const rows = Math.ceil(pictures / across);
            const sheet = Object.assign(document.createElement('canvas'), { width: across * w, height: 2 * rows * h + 10 });
            const g = sheet.getContext('2d');
            g.font = '11px monospace';
            const camera = view.camera.clone();
            for (const footwork of [false, true]) {
              fresh(footwork);
              const struck = new Set();
              const stage = new Stage(M, page, {
                callings: [calling, calling],
                script: scenes[scene],
                home: scene === 'sprint' ? field : { x: 0, z: 70 },
                gap: 0,
                setup(zone, { z }) {
                  if (scene !== 'skill') return;
                  const foe = zone.spawn('brute', { x: 6.5, z: z + 0.4 });
                  Object.assign(foe, { hp: 9999, max: 9999, next: zone.t + 9999 });
                },
                turned(zone, p, second) {
                  const [blow, ticks] = { hurt: ['hurt', 18], fall: ['death', 480], down: ['fall'], away: ['fall'], shaken: ['stagger'] }[scene] ?? [];
                  if (!blow || second < START + 0.1 || struck.has(p.id)) return;
                  struck.add(p.id);
                  if (!ticks) return zone.bringDown(p, blow);
                  if (scene === 'fall') Object.assign(p, { hp: 0, dead: zone.t + ticks });
                  zone.animate(p, blow, ticks);
                },
              });
              // A sprint only begins after a while.
              const from = scene === 'sprint' ? 1.6 : START - 0.1;
              for (let i = 0, n = 0; n < pictures; i++) {
                stage.step(1 / 60);
                const seen = view.actors.get(who);
                if (!seen || stage.second < from || i % 3) continue;
                const { x, z } = seen.root.position;
                camera.fov = 30;
                camera.aspect = w / h;
                camera.clearViewOffset();
                camera.position.set(x + 1.6, 1.5, z + 4.6);
                camera.lookAt(x, 0.92, z);
                camera.updateProjectionMatrix();
                camera.updateMatrixWorld();
                const { fog, background } = view.scene;
                const keep = new Set([seen.root, seen.actor.local?.outfit?.scarf.mesh]);
                const hidden = view.scene.children.filter((o) => o.visible && !o.isLight && !keep.has(o));
                for (const o of hidden) o.visible = false;
                Object.assign(view.scene, { fog: null, background: new background.constructor(0x8d93a0) });
                view.canvas.render(view.scene, camera);
                Object.assign(view.scene, { fog, background });
                for (const o of hidden) o.visible = true;
                const [left, top] = [(n % across) * w, Math.floor(n / across) * h + (footwork ? rows * h + 10 : 0)];
                g.drawImage(view.canvas.domElement, left, top, w, h);
                g.fillText(`${(stage.second - START).toFixed(2)} ${seen.target.anim}`, left + 5, top + 14);
                // Marks across his way every half metre: a foot that stands stays between the same two.
                g.beginPath();
                for (let k = Math.floor(x * 2) - 5; k < x * 2 + 6; k++) {
                  const [a, b] = [-0.5, 0.5].map((aside) => camera.position.clone().set(k / 2, 0, z + aside).project(camera));
                  g.moveTo(left + ((a.x + 1) * w) / 2, top + ((1 - a.y) * h) / 2);
                  g.lineTo(left + ((b.x + 1) * w) / 2, top + ((1 - b.y) * h) / 2);
                }
                g.save();
                g.strokeStyle = 'rgba(30, 30, 60, 0.7)';
                g.stroke();
                g.restore();
                n++;
              }
              stage.close();
            }
            return sheet.toDataURL('image/png');
          },
          { calling, field: FIELD, scene, who },
        );
        const file = `${out}/${scene}-${calling}-${who}.png`;
        writeFileSync(file, Buffer.from(url.split(',')[1], 'base64'));
        console.log(file);
      }
  await page.close();
}

let browser;
try {
  await vite.listen();
  browser = await chromium.launch({ args: ['--enable-gpu', '--ignore-gpu-blocklist'] });
  if (values.sheets) await sheets(browser);
  else {
    globalThis.window ??= new EventTarget();
    const load = (file) => vite.ssrLoadModule(file);
    const G = await gather(load, {
      ...modules,
      ...drawn, WorldActor: 'src/render/worldActor', CORE: 'src/render/actors/manners',
      flags: 'src/flags', FIGURES: 'src/render/figures', assetsOf: 'tests/figures', solesOf: 'tests/figures', Slides: 'tests/figures',
    });
    const assets = await G.assetsOf(...G.FIGURES);
    const report = {};
    for (const [name, measure] of Object.entries({ feet, steady, turning, facing, jumps })) {
      const [off, on] = [false, true].map((footwork) => measure(G, assets, footwork));
      report[name] = { off, on };
      for (const [flag, rows] of [['off', off], ['on', on]]) console.log(`\n${name}, footwork ${flag}`), console.table(rows);
    }
    const { device, rows } = await cost(browser);
    report.cost = { device, off: rows[0], on: rows[1] };
    console.log('\ntwelve fighters on `low`, ' + device), console.table({ off: rows[0], on: rows[1] });
    writeFileSync(out + '/report.json', JSON.stringify(report, null, 2) + '\n');
  }
} finally {
  await browser?.close();
  await vite.close();
}
assert.deepEqual(broken, []);
