/** The same moments of all three modes, drawn by a production build: pictures of them, what each costs, and how long it takes.
 * Two builds can be compared by eye and by number, because place, season, clock and chance are the same every time.
 *   pnpm build:world, VITE_WORLD=1 vite build --outDir artifacts/world-web, and HK_POSTGRES for the open world and the arena
 *   node scripts/verify/map-gfx.mjs --out artifacts/gfx/after [--web artifacts/world-web] [--only tower-spring,world-dock,arena]
 *     [--calling fist] [--other] [--quality high,low] [--size 1280x720] [--try=-scenery] [--time] [--against artifacts/old-web]
 * `--other` draws the woman where a calling was a man before there was a choice, and the man where it was a woman.
 * `--stay` keeps browser and world open. Whenever a file `again-` with the name of its first moment appears in `--out`, the pages load the build anew and draw every moment once more.
 * `--moments file.json` draws the moments of that file in place of those named here, see scripts/verify/map-spots.mjs.
 * `--variants 'now=;calm=quiet,-hewn'` draws all of them once for each set of switches, into `--out` with the name of the set behind it, in one and
 * the same world: to start one takes longer than to draw in it.
 * `--time` takes no pictures. It draws every moment again and again, makes the card finish each frame, and takes turns with the build
 * named by `--against`, so that whatever else the machine does falls on both. */
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { chromium } from 'playwright';
import { preview } from 'vite';
import { otherThan, usual } from '../../src/world/bodies.ts';
import { camps, lakePlaces, places, towerDoor } from '../../src/world/shore.ts';
import { launch, watched } from './world-browser.mjs';
import { lookOf } from './look.mjs';
import { graphics } from './memory.mjs';

/** The same as in src/world/versus.ts, which Node cannot read by itself. */
const ringCenter = lakePlaces.contest;

const { values } = parseArgs({
  options: {
    out: { type: 'string', default: 'artifacts/gfx/now' }, web: { type: 'string', default: 'artifacts/world-web' }, against: { type: 'string', default: '' },
    only: { type: 'string', default: '' }, quality: { type: 'string', default: 'high' }, size: { type: 'string', default: '1280x720' }, ratio: { type: 'string', default: '1' },
    try: { type: 'string', default: '' }, time: { type: 'boolean', default: false }, stay: { type: 'boolean', default: false }, rounds: { type: 'string', default: '8' }, calling: { type: 'string', default: 'sword' }, other: { type: 'boolean', default: false }, moments: { type: 'string', default: '' }, variants: { type: 'string', default: '' },
  },
});
const [width, height] = values.size.split('x').map(Number);
const only = values.only.split(',').filter(Boolean);
const wanted = (name) => !only.length || only.some((part) => name.startsWith(part));
/** Where the pictures of each set of switches go, and the switches. */
const variants = values.variants ? values.variants.split(';').map((one) => [`${values.out}-${one.split('=')[0]}`, one.slice(one.indexOf('=') + 1)]) : [[values.out, values.try]];
for (const [out] of variants) mkdirSync(out, { recursive: true });

/** Where whoever plays stands in the Tower, what is about, and the sky. */
const tower = Object.fromEntries(
  ['spring', 'summer', 'autumn', 'winter'].flatMap((season) => [
    [`tower-${season}`, { season, at: [0, 1] }],
    [`tower-${season}-north`, { season, at: [0, -5.2] }],
    [`tower-${season}-fight`, { season, at: [1.2, 0.6], fight: true }],
  ]),
);
Object.assign(tower, {
  'tower-passage': { season: 'autumn', from: 'summer', at: [0, 1], blend: 0.5 },
  'tower-passage-early': { season: 'autumn', from: 'summer', at: [0, 1], blend: 0.3 },
  'tower-passage-winter': { season: 'winter', from: 'autumn', at: [0, 1], blend: 0.34 },
  'tower-passage-spring': { season: 'spring', from: 'winter', at: [0, 1], blend: 0.26 },
  'tower-storm': { season: 'spring', omen: 'storm', at: [0, 1], fight: true },
  'tower-eclipse': { season: 'winter', omen: 'eclipse', at: [0, 1], fight: true },
  'tower-blood': { season: 'autumn', omen: 'blood', at: [0, 1], fight: true },
  'tower-boss': { season: 'summer', wave: 5, at: [0, 2] },
  'tower-title': { title: true },
  // What the floor does to whoever stands on it.
  'tower-holes': { season: 'winter', at: [0, -5.4], holes: [[-2.6, -7.6, 1.5, 0.6], [2.4, -7.4, 1.2, 3.1]] },
  'tower-whirls': { season: 'autumn', at: [0, 1], whirls: [[-3.2, -1.6, -1], [3.4, 0.4, 0.4]] },
  'tower-flood': { season: 'spring', at: [0, 1], flood: true },
  'tower-flood-fight': { season: 'spring', at: [1.2, 0.6], flood: true, fight: true },
  ...Object.fromEntries(['paper', 'kiln', 'puppet', 'drum'].map((site) => ['tower-craft-' + site, { season: 'summer', site, at: [0, 3] }])),
  ...Object.fromEntries(['paper', 'kiln', 'puppet', 'drum'].map((site) => ['tower-work-' + site, { season: 'summer', site, at: [0, 3], fight: true }])),
});
const shore = (p, more = {}) => ({ area: 'shore', at: p, ...more });
const lake = (p, more = {}) => ({ area: 'lake', winter: true, at: p, ...more });
const near = (p, x, z) => ({ x: p.x + x, z: p.z + z });
/** Places of the open world, and the stage of the arena. */
const world = {
  'world-dock': shore(near(places.dock, 0, -2)),
  'world-forge': shore(near(places.forge, 1, 1.5)),
  'world-door': shore(near(towerDoor, 0, 5)),
  'world-way': shore({ x: -14, z: 55 }),
  'world-camp': shore(near(camps[0], 0, 2), { foes: true }),
  'world-warn': shore({ x: -14, z: 48 }, { foes: true, warn: true }),
  'world-shrine': shore(near(places.shrine, 0, 3)),
  'world-summer': shore(near(camps[2], 0, 2), { foes: true }),
  'world-grove': shore(near(places.grove, 0, 2)),
  'world-border': shore({ x: -22, z: 27 }),
  'world-border-trail': shore({ x: -25, z: 42 }),
  'world-border-gold': shore({ x: 22, z: 27 }),
  'world-border-warn': shore(near(camps[6], 0, 2), { foes: true, warn: true }),
  'world-border-corner': shore({ x: -29, z: 21 }),
  'world-autumn': shore(near(camps[6], 0, 0), { foes: true }),
  'world-warn-autumn': shore(near(places.gate, 11, 11), { foes: true, warn: true }),
  'world-gate': shore(near(places.gate, 0, 5)),
  'world-bridge': shore(near(places.bridge, 0, 4)),
  'world-boss': shore(near(places.boss, 0, 4)),
  'world-lake': lake(near(lakePlaces.dock, 0, -6)),
  'world-ice': lake(near(lakePlaces.ice, 0, 2), { foes: true }),
  'world-crossing': lake(near(lakePlaces.crossing, 0, 6)),
  'world-stones': lake(near(lakePlaces.crossing, 0, 5.5), { winter: false }),
  'world-bell': lake(near(lakePlaces.shrine, 0, 4)),
  arena: lake(near(ringCenter, -2.5, 0), { arena: true }),
  'arena-rim': lake(near(ringCenter, -9.5, -5), { arena: true }),
  'arena-south': lake(near(ringCenter, 0, 9), { arena: true }),
  // Both of them in the middle of their skills: what the floor has to carry at its fullest.
  'arena-fight': lake(near(ringCenter, -2.5, 1), { arena: true, blows: true }),
  // And what is left of it: a second after the last of some more blows.
  'arena-after': lake(near(ringCenter, -2.5, 1), { arena: true, blows: true, later: 190 }),
  'arena-after-rim': lake(near(ringCenter, 4.5, 7.5), { arena: true, blows: true, later: 190 }),
  'arena-fight-rim': lake(near(ringCenter, 4.5, 7.5), { arena: true, blows: true }),
  // The same two places without a skill, so that one can tell what the skills change.
  'arena-quiet': lake(near(ringCenter, -2.5, 1), { arena: true }),
  'arena-quiet-rim': lake(near(ringCenter, 4.5, 7.5), { arena: true }),
  // What stands around the floor: seen from its northern edge, and from low down once a match is over.
  'arena-north': lake(near(ringCenter, -2.5, -9.5), { arena: true }),
  'arena-ended': lake(near(ringCenter, -2.5, 1), { arena: true, ended: true }),
};

/** What is counted in a page: every call that draws, in the whole of a frame. */
const counter = () => {
  const gl = WebGL2RenderingContext.prototype;
  window.cost = { calls: 0, triangles: 0 };
  for (const name of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) {
    const draw = gl[name];
    gl[name] = function (...args) {
      window.cost.calls++;
      const copies = name.endsWith('Instanced') ? args.at(-1) : 1;
      if (args[0] === this.TRIANGLES) window.cost.triangles += (args[name.startsWith('drawArrays') ? 2 : 1] / 3) * copies;
      return draw.apply(this, args);
    };
  }
  /** Waits until the card has drawn all that it was given. */
  const pixel = new Uint8Array(4);
  window.settle = (gl) => (gl.bindFramebuffer(gl.FRAMEBUFFER, null), gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel));
};
const settings = (quality) => ({ quality, adaptive: false, sound: 'off', music: 0, effects: 0, looks: true });

/** `place` sets a moment up, and `again` draws it once more with a 60th of a second gone by. */
const inTower = async ({ season, from, omen = null, at, fight, blend, wave, title, site, holes = [], whirls = [], flood, calling, seed = 4321 }) => {
  const { app, sim, hud } = window.__HON_KIEM__;
  cancelAnimationFrame(app.raf);
  app.framesEnabled = false;
  app.adaptive = false;
  const wait = () => new Promise((done) => setTimeout(done, 60));
  const turn = async (n, each = () => {}) => {
    for (let i = 0; i < n; i++) {
      while (hud.get().awaits) {
        await wait();
        app.frame(1 / 60, false);
      }
      each(i);
      app.frame(1 / 60, i > n - 3);
    }
  };
  window.again = () => app.frame(1 / 60);
  window.gl = app.renderer.getContext();
  window.held = () => app.memory.report();
  window.picture = () => app.renderer.domElement.toDataURL('image/jpeg', 0.93);
  if (title) {
    await turn(60);
    return;
  }
  const run = seed === 4321 ? 321 : seed;
  Math.random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  if (sim.state.phase !== 'playing') app.start();
  // The four crafts lie on the way of a real run. Everywhere else it is the pond that is looked at.
  sim.startRun({ seed: run, biome: from ?? season, calling, ...(site ? { workshop: { site, step: 1 } } : { pondOnly: true }) });
  sim.debug.setInvulnerable(true);
  const { state } = sim;
  const stand = () => Object.assign(state.player, { x: at[0], px: at[0], z: at[1], pz: at[1], autoSlash: false });
  const sign = { ownerId: -5, halfAngle: 0.7, width: 1.6, duration: 1, time: 0.5 };
  const warnings = [
    { ...sign, id: 900001, shape: 'circle', x: -2.4, z: 2.2, facing: 0, radius: 1.7 },
    { ...sign, id: 900002, shape: 'line', x: 4.4, z: -3.2, facing: 0.1, radius: 5 },
    { ...sign, id: 900003, shape: 'cone', x: -1, z: -3, facing: 0.4, radius: 3 },
  ];
  if (wave || site) {
    if (wave) sim.debug.gotoWave(wave);
    await turn(site ? 200 : 420, () => {
      stand();
      // Those of its foes are gone, so that these lie on the same ground every time.
      if (fight) state.telegraphs.splice(0, 99, ...warnings);
    });
    return;
  }
  sim.debug.gotoWave(8);
  await turn(4);
  const foes = [];
  const stay = (i) => {
    // A wave that is over opens lotuses, and one that goes on brings foes of its own.
    Object.assign(state.wave, { phase: 'fighting', remaining: 5 });
    state.offer = null;
    state.telegraphs.length = 0;
    state.enemies.length = 0;
    stand();
    if (!i && !foes.length) {
      // Somebody has to be left, or the wave is won and the pond rises over the stones.
      for (const [x, z] of fight ? [[-1, -3], [-2.6, 0.4], [3.8, -2.4], [4.4, 2.6], [-4.2, -2.2]] : [[0, 40]]) sim.debug.spawn('husk', x, z);
      foes.push(...state.enemies.map((foe) => ({ foe, x: foe.x, z: foe.z })));
    }
    for (const { foe, x, z } of foes) {
      Object.assign(foe, { x, z, px: x, pz: z, hp: foe.maxHp, attack: null, facing: Math.atan2(at[0] - x, at[1] - z) });
      if (foe.anim !== 'spawn') Object.assign(foe, { anim: 'idle', animDuration: 0 });
    }
    state.enemies.length = 0;
    state.enemies.push(...foes.map(({ foe }) => foe));
    state.holes.splice(0, 9, ...holes.map(([x, z, radius, age], i) => ({ id: 900010 + i, x, z, radius, age })));
    state.whirls.splice(0, 9, ...whirls.map(([x, z, runs], i) => ({ id: 900020 + i, x, z, px: x, pz: z, heading: 0.6, sways: i, age: 3, left: 6, runs, caught: [] })));
    if (flood) state.dragon = { enemyId: foes[0].foe.id, coilX: 0, coilZ: 40, grip: 0 };
    if (fight) state.telegraphs.push(...warnings);
  };
  app.env.setBiome(from ?? season, 0, 0, false, from ? null : omen);
  await turn(260, stay);
  if (from) {
    app.env.setBiome(season, 0, 0, true, omen);
    while (app.env.blend < blend) await turn(1, stay);
    await turn(3, stay);
  }
};

const inWorld = async ({ area, at, arena = false, winter = false, foes = false, warn = false, blows = false, ended = false, later = 0, calling, look, seed = 4321, behind, walk }) => {
  const view = window.__HON_KIEM__.world;
  if (!window.really) {
    const draw = view.draw.bind(view);
    // From here on nobody else draws, and the clock is our own.
    window.really = draw;
    await new Promise((done) => (view.draw = (link) => link.frame && ((window.link = link), done())));
    view.draw = () => {};
    view.receive = () => [];
    window.clock = performance.now();
    performance.now = () => window.clock;
  }
  const { link, really } = window;
  if (behind) {
    // So many metres east and north of the tree that is nearest: the map has to be there before one can ask for it.
    const there = { area, winter };
    if (view.map?.area !== area || !!view.map.winter !== winter) {
      const frame = { ...link.frame, ...there, iceOpen: true, events: [] };
      really(Object.assign(Object.create(link), { frame, actors: new Map([[link.me, { ...link.actors.get(link.me), ...at }]]) }), 1 / 60, { x: 0, z: 0 }, '');
    }
    const far = (q) => Math.hypot(q.x - at.x, q.z - at.z);
    // A crown is known by how wide it is for its height.
    const trees = view.map.land.cover.obstacles.filter((o) => Math.abs(o.height / o.radius - 6.1 / 3.4) < 0.01).map((o) => o.body.position);
    const near = trees.sort((a, b) => far(a) - far(b))[0];
    at = { x: near.x + behind.x, z: near.z - behind.z };
  }
  const mine = { ...link.actors.get(link.me), ...at, face: Math.PI, anim: 'idle', hp: 100, max: 100, until: 0, warn: 0, calling, look };
  const actors = new Map([[link.me, mine]]);
  const frame = { ...link.frame, area, winter, iceOpen: true, events: [], combat: foes || arena, dead: 0 };
  // How long the last frame was on its way depends on the load of the machine, and a warning would be drawn further on or less far.
  for (const name of ['transit', 'practice', 'trip', 'lobby', 'run', 'duel', 'arena', 'rift', 'challenge', 'warden', 'craft', 'ward', 'petHint', 'walkAge']) delete frame[name];
  const foe = (id, kind, x, z, more) => actors.set(id, { id, kind, x: at.x + x, z: at.z + z, face: Math.atan2(-x, -z), hp: 40, max: 40, anim: 'idle', until: 0, name: '', style: '', warn: 0, radius: 0, ...more });
  if (foes) {
    const soon = warn ? { anim: 'windup', warn: frame.tick + 164 } : {};
    foe('h1', 'husk', -2.6, -2.2, soon);
    foe('h2', 'husk', 2.9, -2.6, soon);
    foe('h3', warn ? 'warden' : 'husk', 0.3, -4.6, { ...soon, radius: warn ? 3 : 0 });
  }
  if (arena) {
    frame.arena = true;
    Object.assign(frame, { duel: { blade: 'slash', id: 'm', war: false, opponents: ['p1'], score: [100, 100], side: 0, count: 0, left: 3000, protection: 0, lights: [], respawn: 0, arena: true, round: 1, wins: [0, 0], strokes: [] } });
    actors.set('p1', { ...mine, id: 'p1', x: at.x + 5, z: at.z - 0.4, face: -Math.PI / 2, name: 'Vân', calling: calling === 'fist' ? 'seal' : 'fist' });
    mine.face = Math.PI / 2;
  }
  const staged = Object.assign(Object.create(link), { frame, actors });
  Object.defineProperty(staged, 'staged', { value: false });
  // Sparks and threads are thrown by chance. Both builds get the same chance.
  Math.random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  view.lingers = ended;
  view.resume(staged);
  view.restart();
  at = { ...at };
  let taken = 0;
  const step = () => {
    window.clock += 1000 / 60;
    frame.tick += 1;
    view.stamp = window.clock;
    // Metres a second, once all is in its place.
    if (walk && ++taken > 150) Object.assign(mine, { x: (at.x += walk.x / 60), z: (at.z += walk.z / 60) });
    Object.assign(view.motion.position, at);
    really(staged, 1 / 60, { x: 0, z: 0 }, '');
  };
  view.eye.set(at.x, 0, at.z);
  const wait = (ms) => new Promise((done) => setTimeout(done, ms));
  const him = { x: at.x + 5, z: at.z - 0.4 };
  const says = !blows ? {} : {
    60: [],
    96: [{ type: 'cast', by: 'seal', x: him.x, z: him.z, to: { x: at.x + 1.6, z: at.z + 1.6 }, remote: true, hostile: true, family: 'pierce' }],
    128: [{ type: 'pulse', by: 'seal', x: at.x + 1.6, z: at.z + 1.6, remote: true, hostile: true, family: 'pierce', radius: 3 }],
    134: [{ type: 'rush', by: 'fist', x: him.x, z: him.z, to: { x: at.x + 2, z: at.z }, remote: true, hostile: true }],
    138: [{ type: 'swing', x: at.x, z: at.z, to: him, amount: 3 }],
    141: [{ type: 'cast', x: at.x, z: at.z, to: him, family: 'slash' }],
    144: [{ type: 'parry', x: at.x + 1.4, z: at.z }, { type: 'hit', x: him.x, z: him.z, amount: 12 }],
    ...(later && {
      166: [{ type: 'swing', x: at.x, z: at.z, to: { x: at.x + 1.5, z: at.z - 3 }, amount: 3 }],
      184: [{ type: 'pulse', by: 'seal', x: at.x - 2.4, z: at.z + 1.2, remote: true, hostile: true, family: 'crush', radius: 3, chained: true }],
      202: [{ type: 'swing', x: at.x, z: at.z, to: him, amount: 3, form: 'wide' }],
      220: [{ type: 'swing', x: at.x, z: at.z, to: { x: at.x - 3, z: at.z - 1 }, amount: 3, form: 'narrow' }],
    }),
  };
  for (let i = 0; i < 150 + later; i++) {
    frame.events = says[i] ?? [];
    if (i === 90) seed = 99;
    if (says[i]) Object.getPrototypeOf(view).receive.call(view, frame, mine, [...actors.values()]);
    step();
    // A new season takes three seconds to arrive, and nothing here waits for it.
    if (view.cast.env.turning) view.cast.env.update(60);
    // Models are fetched when somebody who needs one comes into sight.
    if (i === 20) await wait(arena ? 1200 : 250);
    else if (i % 20 === 0) await wait(0);
  }
  window.again = step;
  window.gl = view.canvas.getContext();
  window.held = () => view.memory.report();
  window.picture = () => view.canvas.domElement.toDataURL('image/jpeg', 0.93);
};

const broken = [];
const listen = (page, name) => {
  page.setDefaultTimeout(90000);
  page.on('pageerror', (e) => broken.push(name + ': ' + e.message));
  page.on('console', (m) => m.type() === 'error' && /shader|WebGL|Three/i.test(m.text()) && broken.push(name + ': ' + m.text().slice(0, 300)));
};
/** A page for one of the two apps, from one build. */
async function openTower(browser, web, quality, tried) {
  const server = await preview({ configFile: false, logLevel: 'error', build: { outDir: web }, preview: { host: '127.0.0.1', port: 0 } });
  const page = await (await browser.newContext({ viewport: { width, height }, deviceScaleFactor: Number(values.ratio), locale: 'vi-VN' })).newPage();
  listen(page, 'tower');
  await page.addInitScript(counter);
  await page.addInitScript(({ chosen, calling, body }) => {
    localStorage.setItem('hon-kiem.settings', JSON.stringify({ version: 1, chosen }));
    localStorage.setItem('hon-kiem.calling', calling);
    localStorage.setItem('hon-kiem.body', body);
  }, { chosen: settings(quality), calling: values.calling, body: values.other ? otherThan(usual[values.calling]) : usual[values.calling] });
  await page.route('**/api/**', (route) => route.abort());
  await page.goto(server.resolvedUrls.local[0] + '?automation' + (tried ? '&try=' + tried : ''));
  const ready = () => page.waitForFunction(() => window.__HON_KIEM__?.app.complete);
  await ready();
  return { page, anew: async () => (await page.reload(), ready()), close: async () => (await page.context().close(), new Promise((done) => server.httpServer.close(done))) };
}
/** The worlds that have been started, one for each build. */
const worlds = new Map();
let guests = 0;
async function openWorld(web, quality, tried) {
  process.env.HK_TRY = tried;
  if (!worlds.has(web)) worlds.set(web, await launch({ features: 'all', webDir: web }));
  const fixture = worlds.get(web);
  const guest = await fixture.server.create(`Lam ${quality} ${++guests}`, { x: 0, z: 76 }, ['shrine', 'bridge', 'bamboo', 'gate', 'ferry', 'lake']);
  const player = await fixture.play(guest, {
    width, height, scale: Number(values.ratio),
    prepare: async (page) => {
      listen(page, 'world');
      await watched(page);
      await page.addInitScript(counter);
      await page.addInitScript((chosen) => location.protocol === 'http:' && localStorage.setItem('hon-kiem.settings', JSON.stringify({ version: 1, chosen })), settings(quality));
    },
  });
  const ready = () => player.page.waitForFunction(() => window.__HON_KIEM__?.world?.map);
  await ready();
  const anew = async () => {
    await player.page.goto(fixture.origin + '/?world');
    await player.page.locator('form .button--primary').click();
    await ready();
  };
  return { page: player.page, anew, close: () => player.page.context().close() };
}

/** Pictures, and the cost of the last frame of each moment. */
async function pictures({ page }, scenes, place, quality, rows, out) {
  for (const [name, scene] of scenes) {
    await page.evaluate(place, scene);
    const { url, cost, held } = await page.evaluate(() => {
      Object.assign(window.cost, { calls: 0, triangles: 0 });
      window.again();
      return { url: window.picture(), cost: { ...window.cost }, held: window.held() };
    });
    const file = `${out}/${name}-${quality}.jpg`;
    writeFileSync(file, Buffer.from(url.split(',')[1], 'base64'));
    rows.push({ name, quality, calls: cost.calls, thousands: Math.round(cost.triangles / 1000), MB: graphics(quality, held).total, look: await page.evaluate(lookOf, url) });
  }
}
/** Milliseconds for so many frames in a row, each of them finished by the card. */
const clocked = (frames) => {
  const times = [];
  const now = window.really ? Performance.prototype.now.bind(performance) : performance.now.bind(performance);
  for (let i = 0; i < frames; i++) {
    const from = now();
    window.again();
    window.settle(window.gl);
    times.push(now() - from);
  }
  return times;
};
const at = (list, share) => [...list].sort((a, b) => a - b)[Math.ceil(list.length * share) - 1];
async function timed(pages, scenes, place, quality, rows) {
  for (const [name, scene] of scenes) {
    await Promise.all(pages.map(({ page }) => page.evaluate(place, scene)));
    const rounds = pages.map(() => []);
    for (let r = 0; r < Number(values.rounds); r++)
      for (const i of r % 2 ? pages.keys() : [...pages.keys()].reverse()) rounds[i].push(await pages[i].page.evaluate(clocked, 40));
    // Of every frame of the row the best of all rounds is what it costs when nothing else is in the way.
    const all = rounds.map((list) => list.flat());
    const best = rounds.map((list) => list[0].map((_, k) => Math.min(...list.map((row) => row[k]))));
    rows.push({ name, quality, ...Object.fromEntries(['now', 'against'].slice(0, pages.length).flatMap((who, i) => [[who + ' P50', at(all[i], 0.5)], [who + ' P95', at(all[i], 0.95)], [who + ' best', at(best[i], 0.5)]].map(([k, v]) => [k, +v.toFixed(2)]))) });
  }
}

const moments = values.moments ? JSON.parse(readFileSync(values.moments, 'utf8')) : { tower, world };
const towerScenes = Object.entries(moments.tower).filter(([name]) => wanted(name)).map(([name, scene]) => [name, { ...scene, calling: values.calling }]);
/** The bit of src/world/looks.ts, which Node cannot read by itself. */
const look = values.other ? 16384 : 0;
const worldScenes = Object.entries(moments.world).filter(([name]) => wanted(name)).map(([name, scene]) => [name, { ...scene, calling: values.calling, look }]);
// The title is over once a run has begun.
towerScenes.sort(([, a], [, b]) => Number(!!b.title) - Number(!!a.title));
const webs = [values.web, ...(values.time && values.against ? [values.against] : [])];
const rows = [];
const work = values.time ? timed : pictures;
const run = async (quality, scenes, place, open) => {
  if (!scenes.length) return;
  for (const [out, tried] of variants) await once(quality, scenes, place, open, out, tried);
};
const once = async (quality, scenes, place, open, out, tried) => {
  const pages = [];
  try {
    for (const web of webs) pages.push(await open(web, quality, tried));
    await work(values.time ? pages : pages[0], scenes, place, quality, rows, out);
    while (values.stay && !existsSync(values.out + '/end')) {
      console.log('drawn', scenes.length);
      const sign = `${values.out}/again-${scenes[0][0]}`;
      while (!existsSync(sign) && !existsSync(values.out + '/end')) await new Promise((done) => setTimeout(done, 200));
      if (!existsSync(sign)) break;
      rmSync(sign);
      await pages[0].anew();
      await work(pages[0], scenes, place, quality, rows, out).catch((e) => console.log('FAILED', e.message));
      console.log(broken.splice(0).join('\n'));
      writeFileSync(sign.replace('again', 'done'), '');
    }
  } finally {
    for (const page of pages) await page.close();
  }
};
const browser = towerScenes.length ? await chromium.launch({ args: ['--enable-gpu', '--ignore-gpu-blocklist'] }) : undefined;
try {
  for (const quality of values.quality.split(',')) {
    const jobs = [() => run(quality, towerScenes, inTower, (web, _, tried) => openTower(browser, web, quality, tried)), () => run(quality, worldScenes, inWorld, openWorld)];
    // Pictures do not mind company, a clock does.
    if (values.time) for (const job of jobs) await job();
    else await Promise.all(jobs.map((job) => job()));
  }
} finally {
  await browser?.close();
  for (const fixture of worlds.values()) await fixture.stop();
}
rows.sort((a, b) => a.name.localeCompare(b.name));
console.table(rows);
writeFileSync(`${variants[0][0]}/${values.time ? 'time' : 'cost'}-${values.quality}.json`, JSON.stringify(rows, null, 1));
assert.deepEqual(broken, []);
