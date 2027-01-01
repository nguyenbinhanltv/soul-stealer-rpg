/** What the foes and lords of the Tower look like, for the loop in TOWER_ENTITIES_LOOP_STATE.md. Every foe is called out alone with a fixed seed and steps on by the clock
 * of the rules alone, so two builds show the very same moments: each of its attacks from the warning to the recovery, close by and as the game shows it, its body from four
 * sides, how it is struck, reels and dies, and a dense wave with what that costs. Needs a build of the page.
 *   node scripts/verify/tower-foes.mjs --kinds husk,brute [--what attacks,body,falls,elites,crafts,duel,wave,leaks] [--web dist] [--name before-] [--try=-flag] [--season winter] [--quality high] [--attacks slam]
 * `crafts` takes the foes of the four workshops by their role, as in --kinds marten,painter,jester-elite --what crafts.
 * There, for `attacks` and for `duel`, --stand 0,6 says where the ronin is, and --then 0,-5.5 where they go as soon as the blow has fallen.
 * --halt 18 stops the first blow so many ticks after it was let go, as a sword does.
 * `duel` tells which blows fell in its --seconds: ten of them in the second phase hold little more than a roar and an art.
 * With --after 2,5,9 an attack is shown that many ticks after it was let go, and larger; --yaw turns the near view.
 * Contact sheets and numbers are left in artifacts/tower-foes. */
import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { chromium } from 'playwright';
import { preview } from 'vite';

const text = (value) => ({ type: 'string', default: value });
const { values } = parseArgs({
  options: {
    ...{ kinds: text('husk'), what: text('attacks'), web: text('dist'), name: text(''), try: text(''), season: text('spring') },
    ...{ quality: text('high'), attacks: text(''), seconds: text('40'), out: text('artifacts/tower-foes'), pages: text('1'), size: text('1280x720'), trait: text(''), phase: text('1'), after: text(''), halt: text(''), stand: text(''), then: text(''), yaw: text('1.05') },
  },
});
const [width, height] = values.size.split('x').map(Number);
mkdirSync(values.out, { recursive: true });
process.env.BOARD_FILE = ':memory:';
const server = await preview({ configFile: false, logLevel: 'error', build: { outDir: values.web }, preview: { host: '127.0.0.1', port: 0 } });
const browser = await chromium.launch({ channel: 'chromium', args: ['--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio'] });
const broken = [];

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
    async begin({ kind, season, trait, phase }) {
      t.seed(77);
      app.rig.update = foot;
      app.start();
      // First the season: to change it afterwards draws numbers, and the second pass would not be like the first.
      await t.turn(season);
      sim.startDuel(kind, 321);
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

async function open() {
  const from = Date.now();
  const page = await (await browser.newContext({ viewport: { width, height }, locale: 'en-GB' })).newPage();
  page.setDefaultTimeout(120000);
  page.on('pageerror', (e) => broken.push(e.message));
  page.on('console', (m) => m.type() === 'error' && !/Failed to load resource|ERR_FAILED/.test(m.text()) && broken.push(m.text()));
  await page.addInitScript((quality) => localStorage.setItem('hon-kiem.settings', JSON.stringify({ version: 1, chosen: { quality, sound: 'off', looks: false } })), values.quality);
  await page.route('**/api/**', (route) => route.abort());
  await page.goto(server.resolvedUrls.local[0] + '?automation&try=' + ['languages', values.try].filter(Boolean));
  await page.waitForFunction(() => window.__HON_KIEM__?.app.complete || window.__HON_KIEM__?.hud.get().error);
  const error = await page.evaluate(() => window.__HON_KIEM__.hud.get().error);
  if (error) throw new Error(`The page says: ${JSON.stringify(error)}`);
  await page.evaluate(tools);
  console.log(`open in ${((Date.now() - from) / 1000).toFixed(0)} s`);
  return page;
}

const SCENES = {
  /** Every attack it has: how it winds up, strikes and recovers. */
  attacks: (page, options) =>
    page.evaluate(async (o) => {
      const { sim } = window.__HON_KIEM__, t = window.tools, runs = [], wanted = o.attacks ? o.attacks.split(',') : null;
      const stays = () => o.stand && ([sim.state.player.x, sim.state.player.z] = o.stand.split(',').map(Number));
      // First only the rules, without a picture: when does what begin?
      await t.begin(o);
      for (let last = ''; sim.state.tick < o.seconds * 60; ) {
        sim.state.player.autoSlash = false;
        stays();
        sim.step(t.idle);
        sim.drainEvents();
        const foe = t.foe(o.kind), { tick } = sim.state;
        if (!foe) break;
        const now = `${foe.anim}:${foe.attack}:${foe.encore}`;
        const fresh = now !== last || foe.animTime < 0.02;
        last = now;
        if (!fresh || !foe.attack || (foe.anim !== 'windup' && foe.anim !== 'attack' && foe.anim !== 'recover')) continue;
        const run = runs.at(-1);
        if (foe.anim === 'windup' || !run || (run.attack !== foe.attack && foe.anim === 'attack')) {
          if (runs.some(({ attack, encore, hit }) => attack === foe.attack && encore === foe.encore && hit)) { runs.push({ attack: foe.attack, encore: foe.encore, twice: true }); continue; }
          runs.push({ attack: foe.attack, encore: foe.encore, windup: foe.anim === 'windup' ? { tick, lasts: foe.animDuration } : null });
        }
        const open = runs.at(-1);
        if (open.twice) continue;
        if (foe.anim === 'attack' && !open.hit) open.hit = { tick, lasts: foe.animDuration };
        if (foe.anim === 'recover' && !open.rest) open.rest = { tick, lasts: foe.animDuration };
      }
      const shown = runs.filter(({ attack, hit, twice }) => hit && !twice && (!wanted || wanted.includes(attack)));
      // Then the same once more, and this time it is looked at.
      const moments = [];
      shown.forEach((run, row) => {
        const at = (tick, words, anim) => moments.push({ tick: Math.round(tick), row, words, anim });
        const { windup, hit, rest } = run, struck = hit.tick + Math.round(hit.lasts * 60);
        if (o.after) return o.after.split(',').forEach((n) => at(hit.tick + +n, `${n} ticks`));
        if (windup) for (const share of [0.12, 0.5, 0.92]) at(windup.tick + windup.lasts * 60 * share, `warns ${Math.round(share * 100)} % of ${windup.lasts.toFixed(2)} s`, 'windup');
        at(hit.tick + 1, `strikes, ${hit.lasts.toFixed(2)} s`, 'attack');
        at((hit.tick + struck) / 2, 'halfway');
        at(struck + 1, '+1 after it');
        at(struck + 8, '+8');
        at(struck + 20, rest ? `+20, rests ${rest.lasts.toFixed(2)} s` : '+20');
      });
      const rows = shown.flatMap(({ attack, encore }) => [{ words: attack + (encore ? ' again' : ''), tiles: [] }, { tiles: [] }]);
      await t.begin(o);
      const last = Math.max(...moments.map(({ tick }) => tick));
      for (let before = -1; sim.state.tick <= last; ) {
        stays();
        await t.step(moments.some((m) => m.tick === sim.state.tick + 1));
        const { tick } = sim.state;
        if (tick === before) continue;
        before = tick;
        if (o.halt && tick === shown[0].hit.tick + +o.halt) Object.assign(t.foe(o.kind), { anim: 'recover', animTime: 0, animDuration: 1.8 });
        for (const { row, words, anim } of moments.filter((m) => m.tick === tick)) {
          const foe = t.foe(o.kind), { player } = sim.state;
          if (!foe) continue;
          if (anim && foe.anim !== anim) throw Error(`${shown[row].attack} at ${tick}: ${foe.anim} instead of ${anim}, so both passes differ`);
          const game = t.look(), v = window.__HON_KIEM__.app.camera;
          // The part of the game's own picture between the two.
          const middle = v.position.clone().set((foe.x + player.x) / 2, foe.height * 0.35, (foe.z + player.z) / 2).project(v);
          const h = game.height * (o.boss ? 1 : 0.62), w = Math.min(game.width, h * 1.45);
          const x = Math.min(game.width - w, Math.max(0, ((middle.x + 1) / 2) * game.width - w / 2)), y = Math.min(game.height - h, Math.max(0, ((1 - middle.y) / 2) * game.height - h / 2));
          const words2 = row * 2 < rows.length ? words : '';
          rows[row * 2].tiles.push({ picture: game, crop: [x, y, w, h], words: `${rows[row * 2].tiles.length ? '' : shown[row].attack + (shown[row].encore ? ' again' : '') + ': '}${words2}` });
          const size = o.near ?? Math.max(1.2, foe.height);
          rows[row * 2 + 1].tiles.push({ picture: t.look({ at: [foe.x, foe.y + foe.height * 0.5, foe.z], yaw: foe.facing + +o.yaw, pitch: 0.24, far: size * 3.6 }), words: 'close' });
        }
      }
      for (const row of rows) for (const tile of row.tiles) if (!tile.crop) { const { picture } = tile, w = picture.height * 1.45; tile.crop = [(picture.width - w) / 2, 0, w, picture.height]; }
      return { sheet: rows.length ? t.sheet(rows, o.after ? [480, 331] : [290, 200], `${o.kind} · ${o.season} · ${o.quality} ${o.try}`) : null, told: shown.map(({ attack, encore, windup, hit, rest }) => `${attack}${encore ? ' again' : ''} ${windup?.lasts.toFixed(2) ?? '–'} / ${hit.lasts.toFixed(2)} / ${rest?.lasts.toFixed(2) ?? '–'}`) };
    }, options),

  /** Its body from four sides and its face. */
  body: (page, options) =>
    page.evaluate(async (o) => {
      const t = window.tools, { sim } = window.__HON_KIEM__;
      // A page of the book: it stands still in the middle of the dais.
      await t.begin(o);
      sim.show({ sort: 'foe', kind: o.kind }, false);
      for (let i = 0; i < 170; i++) await t.step(i > 165);
      const foe = t.foe(o.kind);
      if (o.trait) {
        // The book knows no elites.
        Object.assign(foe, { trait: o.trait, radius: foe.radius * 1.2, height: foe.height * 1.2 });
        for (let i = 0; i < 90; i++) await t.step(i > 80);
      }
      const size = o.near ?? Math.max(1.3, foe.height), tiles = [];
      sim.state.player.x = 99;
      for (const [words, yaw, pitch, far, lift] of [['front', 0, 0.12, 2.9, 0.5], ['three quarters', 0.8, 0.2, 2.9, 0.5], ['side', Math.PI / 2, 0.12, 2.9, 0.5], ['back', Math.PI * 0.85, 0.2, 2.9, 0.5], ['face', 0.35, 0.05, 1.35, 0.78], ['from above', 0.4, 0.82, 3.2, 0.45]]) {
        const picture = t.look({ at: [foe.x, foe.y + foe.height * lift, foe.z], yaw: foe.facing + yaw, pitch, far: size * far });
        const w = picture.height * 1.1;
        tiles.push({ picture, crop: [(picture.width - w) / 2, 0, w, picture.height], words });
      }
      return { sheet: t.sheet([{ tiles: tiles.slice(0, 3) }, { tiles: tiles.slice(3) }], [528, 480], `${o.kind} · ${o.season} · ${o.quality} ${o.try}`) };
    }, options),

  /** One of each trait among three others, as the game shows it and from close by: how it stands, and what it does by its trait. */
  elites: (page, options) =>
    page.evaluate(async (o) => {
      const t = window.tools, { sim } = window.__HON_KIEM__, rows = [];
      for (const trait of ['aegis', 'volatile', 'shade']) {
        await t.begin({ ...o, trait });
        const { enemies, player } = sim.state;
        enemies.length = 0;
        Object.assign(player, { x: 0, z: 3.4, facing: Math.PI });
        const id = sim.debug.spawn(o.kind, 0, -1.2, trait), it = () => sim.state.enemies.find((e) => e.id === id);
        for (const [x, z] of [[-2.4, -2.2], [2.5, -2], [0.4, -3.6]]) sim.debug.spawn('husk', x, z);
        const far = [], close = [];
        let spot = { x: 0, y: 0, z: 0 };
        const shoot = (words) => {
          const foe = it();
          if (foe) spot = { x: foe.x, y: foe.y, z: foe.z };
          const picture = t.look(), w = picture.height * 1.34;
          far.push({ picture, crop: [(picture.width - w) / 2, 0, w, picture.height], words: `${trait}: ${words}` });
          const near = t.look({ at: [spot.x, 0.9, spot.z], yaw: 0.5, pitch: 0.32, far: 7.5 });
          close.push({ picture: near, crop: [(near.width - w) / 2, 0, w, near.height], words: 'close' });
        };
        // They stand still: how it strikes is another scene.
        const hold = () => sim.state.enemies.forEach((e) => { if (e.anim === 'idle' || e.anim === 'move' || e.anim === 'windup') Object.assign(e, { anim: 'idle', attack: null, animTime: 0, animDuration: 0, rest: 9, vx: 0, vz: 0 }); });
        for (let i = 0; i < 110; i++) { await t.step(i > 100); sim.state.telegraphs.length = 0; hold(); }
        shoot('stands');
        const wait = async (ticks) => { for (let i = 0; i < ticks; i++) { await t.step(i > ticks - 8); sim.state.telegraphs = sim.state.telegraphs.filter(({ ownerId }) => !sim.state.enemies.some((e) => e.id === ownerId)); hold(); } };
        if (trait === 'shade') {
          Object.assign(it(), { slipRest: 0, x: 0, z: -3, px: 0, pz: -3 });
          for (let i = 0; i < 400 && it()?.anim !== 'slip'; i++) { await t.step(i % 4 === 0); if (it() && it().anim !== 'slip') Object.assign(it(), { rest: 0, slipRest: 0 }); }
          for (const [ticks, words] of [[10, 'slips +10'], [20, '+30'], [22, '+52'], [14, '+66'], [12, '+78']]) { for (let i = 0; i < ticks; i++) await t.step(i > ticks - 8); shoot(words); }
        } else {
          const foe = it();
          foe.hp = 1;
          Object.assign(player, { x: foe.x, z: foe.z + 1.5, facing: Math.PI });
          for (let i = 0; i < 240 && it()?.anim !== 'death' && it(); i++) { sim.state.player.autoSlash = true; window.__HON_KIEM__.app.frame(1 / 60, false); }
          Object.assign(player, { x: 0, z: 5 });
          for (const [ticks, words] of trait === 'aegis' ? [[2, 'falls +2'], [6, '+8'], [10, '+18'], [16, '+34'], [30, '+64']] : [[20, 'falls +20'], [36, '+56'], [18, '+74'], [6, '+80'], [8, '+88']]) { await wait(ticks); shoot(words); }
        }
        rows.push({ tiles: far }, { tiles: close });
      }
      return { sheet: t.sheet(rows, [370, 276], `${o.kind} · ${o.season} · ${o.quality} ${o.try}`) };
    }, options),

  /** Somebody of a workshop: each of their works from the warning to the rest after it, and how they reel and die. */
  crafts: (page, options) =>
    page.evaluate(async (o) => {
      const t = window.tools, { app, sim } = window.__HON_KIEM__, rows = [], [role, elite] = o.kind.split('-');
      const site = Object.entries({ paper: ['marten', 'brush', 'painter'], kiln: ['fan', 'beetle', 'potter'], puppet: ['buffalo', 'jester', 'master'], drum: ['stork', 'strongman', 'keeper'] }).find(([, all]) => all.includes(role))[0];
      const lord = ['painter', 'potter', 'master', 'keeper'].includes(role);
      t.seed(77);
      app.start();
      await t.turn(o.season);
      let id = 0;
      const it = () => sim.state.enemies.find((e) => e.id === id);
      const seek = async () => {
        for (const step of lord ? [5] : elite ? [4] : [3, 2, 4, 1]) {
          app.startWorkshop({ site, step, biome: o.season, calling: 'sword', seed: 321 });
          sim.debug.setInvulnerable(true);
          for (let i = 0; i < 1500; i++) {
            await t.step(i % 120 === 119);
            const foe = sim.state.enemies.find((e) => e.workshopRole === role && !!e.workshopElite === !!elite && e.anim !== 'spawn');
            if (foe) return foe.id;
          }
        }
      };
      id = await seek();
      if (!id) throw Error('Nobody of that role came');
      if (+o.phase === 2) sim.debug.hurtBoss(0.55);
      const alone = async (drawn) => {
        await t.step(drawn);
        const { enemies, player } = sim.state;
        for (let i = enemies.length; i--; ) if (enemies[i].id !== id) enemies.splice(i, 1);
        Object.assign(player, { hp: player.maxHp });
        const spot = (o.fell && o.then) || o.stand;
        if (spot) [player.x, player.z] = spot.split(',').map(Number);
        const foe = it();
        if (foe && foe.anim !== 'death' && !o.dying) foe.hp = Math.max(foe.hp, foe.maxHp * (+o.phase === 2 ? 0.4 : 0.9));
      };
      const shoot = (row, words) => {
        const foe = it(), { player } = sim.state, game = t.look(), { camera: v } = app;
        const middle = v.position.clone().set((foe.x + player.x) / 2, foe.height * 0.35, (foe.z + player.z) / 2).project(v);
        const h = game.height * (lord ? 0.9 : 0.72), w = Math.min(game.width, h * 1.45);
        const x = Math.min(game.width - w, Math.max(0, ((middle.x + 1) / 2) * game.width - w / 2)), y = Math.min(game.height - h, Math.max(0, ((1 - middle.y) / 2) * game.height - h / 2));
        row[0].push({ picture: game, crop: [x, y, w, h], words });
        const near = t.look({ at: [foe.x, foe.y + foe.height * 0.5, foe.z], yaw: foe.facing + +o.yaw, pitch: 0.2, far: Math.max(1, foe.height) * 3.3 }), nw = near.height * 1.45;
        row[1].push({ picture: near, crop: [(near.width - nw) / 2, 0, nw, near.height], words: 'close' });
      };
      const told = [], costs = { calls: 0, triangles: 0 }, seen = new Set(), wanted = o.attacks ? o.attacks.split(',') : null;
      for (let i = 0; i < o.seconds * 60 && seen.size < (lord ? 4 : 1); i++) {
        await alone(i % 30 === 0);
        const foe = it();
        if (!foe) break;
        const cast = foe.anim === 'windup' && sim.state.workshop.casts.find((c) => c.owner === id);
        if (!cast || seen.has(cast.move) || foe.animTime > 0.05) continue;
        seen.add(cast.move);
        if (wanted && !wanted.includes(cast.move)) continue;
        const lasts = cast.due - sim.state.workshop.clock, row = [[], []], moments = [0.12, 0.5, 0.92].map((s) => [Math.round(lasts * s), `${cast.move} ${Math.round(s * 100)} % of ${(lasts / 60).toFixed(2)} s`]);
        if (o.after) moments.length = 0;
        for (const n of o.after ? o.after.split(',').map(Number) : [1, 5, 11, 20, 34]) moments.push([lasts + n, `+${n}`]);
        for (let tick = 1; tick <= moments.at(-1)[0]; tick++) {
          o.fell = tick > lasts;
          const now = moments.find(([at]) => at === tick);
          await alone(!!now || moments.some(([at]) => at - tick < 4 && at > tick));
          if (tick > lasts) {
            app.renderer.info.reset();
            app.frame(0, true);
            const { calls, triangles } = app.renderer.info.render;
            Object.assign(costs, { calls: Math.max(costs.calls, calls), triangles: Math.max(costs.triangles, triangles) });
          }
          if (now && it()) shoot(row, `${now[1]}${row[0].length ? '' : ` ${role}`} ${it().anim}`);
        }
        rows.push({ tiles: row[0] }, { tiles: row[1] });
        told.push(`${cast.move} ${lasts}`);
      }
      if (!wanted) {
        const row = [[], []], foe = it();
        for (let i = 0; i < 20; i++) await alone();
        Object.assign(foe, { anim: 'stagger', animTime: 0, animDuration: 1.1, attack: null, flash: 1 });
        for (let i = 1; i <= 34; i++) { await alone(true); if (i === 4 || i === 14 || i === 34) shoot(row, `reels +${i}`); }
        o.dying = true;
        for (let i = 0; i < 900 && it() && it().anim !== 'death' && !it().kneels; i++) {
          const e = it();
          if (i % 50 === 0) e.hp = 1;
          Object.assign(sim.state.player, { x: e.x, z: e.z + 1.5, facing: Math.PI });
          sim.state.player.autoSlash = true;
          app.frame(1 / 60, false);
        }
        for (let i = 1; i <= 50 && it(); i++) { await alone(true); if ([2, 10, 20, 32, 48].includes(i) && it()) shoot(row, `dies +${i} ${it().anim}`); }
        rows.push({ tiles: row[0] }, { tiles: row[1] });
      }
      return { sheet: t.sheet(rows, o.after ? [560, 386] : [290, 200], `${o.kind} · ${o.season} · ${o.quality} ${o.try}`), told, costs: { ...costs, programs: app.renderer.info.programs.length, mb: +(app.memory.report().total / 1e6).toFixed(1) } };
    }, options),

  /** How it rises, is struck, reels and dies. */
  falls: (page, options) =>
    page.evaluate(async (o) => {
      const t = window.tools, { sim } = window.__HON_KIEM__, rows = [];
      const show = async (row, moments, foeOf) => {
        const tiles = [], last = Math.max(...moments);
        for (let tick = 0; tick <= last; tick++) {
          await t.step(moments.includes(tick));
          const foe = foeOf();
          if (!moments.includes(tick) || !foe) continue;
          const size = o.near ?? Math.max(1.3, foe.height);
          const picture = t.look({ at: [foe.x, foe.y + foe.height * 0.45, foe.z], yaw: 0.6, pitch: 0.3, far: size * 3.4 }), w = picture.height * 1.2;
          tiles.push({ picture, crop: [(picture.width - w) / 2, 0, w, picture.height], words: `${tiles.length ? '' : row + ' '}${foe.anim} ${foe.animTime.toFixed(2)}` });
        }
        if (tiles.length) rows.push({ tiles });
      };
      await t.begin(o);
      const foe = () => sim.state.enemies.find((e) => e.kind === o.kind);
      await show('rises:', [4, 14, 26, 40, 54, 70], foe);
      for (let i = 0; i < 120 && foe()?.anim === 'spawn'; i++) await t.step();
      const strike = (anim, lasts) => { const e = foe(); Object.assign(e, { anim, animTime: 0, animDuration: lasts, attack: null, flash: 1 }); sim.state.telegraphs.length = 0; };
      strike('stagger', 1.1);
      await show('reels:', [2, 8, 18, 32, 46, 62], foe);
      for (let i = 0; i < 20; i++) await t.step();
      const e = foe();
      if (e) {
        Object.assign(e, { hp: 1 });
        const { player } = sim.state;
        Object.assign(player, { x: e.x, z: e.z + 1.6, facing: Math.PI });
        let fell = false;
        // A lord roars first, and then has to be felled once more.
        for (let i = 0; i < 480 && !fell; i++) {
          if (foe().hp > 1 && i % 60 === 0) foe().hp = 1;
          sim.state.player.autoSlash = true;
          window.__HON_KIEM__.app.frame(1 / 60, false);
          fell = foe()?.anim === 'death' || foe()?.kneels > 0;
        }
        await show('dies:', [2, 8, 16, 26, 38, 54], foe);
      }
      return { sheet: t.sheet(rows, [290, 240], `${o.kind} · ${o.season} · ${o.quality} ${o.try}`) };
    }, options),

  /** A fight against one of them, a lord for instance: what a frame costs over ten seconds of it. */
  duel: (page, options) =>
    page.evaluate(async (o) => {
      const t = window.tools, { app, sim } = window.__HON_KIEM__, { renderer } = app, gl = renderer.getContext(), pixel = new Uint8Array(4);
      await t.begin(o);
      const ms = [], calls = [], triangles = [], blows = new Set();
      for (let i = 0; i < o.seconds * 60 && t.foe(o.kind); i++) {
        if (t.foe(o.kind).anim === 'attack') blows.add(t.foe(o.kind).attack);
        if (o.stand) [sim.state.player.x, sim.state.player.z] = o.stand.split(',').map(Number);
        renderer.info.reset();
        const from = performance.now();
        app.frame(1 / 60, true);
        gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
        ms.push(performance.now() - from);
        calls.push(renderer.info.render.calls);
        triangles.push(renderer.info.render.triangles);
        if (i % 20 === 0) await new Promise((done) => setTimeout(done));
      }
      const at = (list, share) => list.toSorted((a, b) => a - b)[Math.min(list.length - 1, Math.floor(list.length * share))];
      const foe = t.foe(o.kind);
      return { costs: { frames: ms.length, blows: [...blows].join(' '), p50: +at(ms, 0.5).toFixed(2), p95: +at(ms, 0.95).toFixed(2), calls: at(calls, 0.5), callsP95: at(calls, 0.95), most: Math.max(...calls), triangles: at(triangles, 0.5), trianglesMost: Math.max(...triangles), programs: renderer.info.programs.length, mb: +(app.memory.report().total / 1e6).toFixed(1) }, sheet: t.sheet([{ tiles: [{ picture: t.look(), words: foe ? `${foe.anim} ${foe.attack}` : 'gone' }] }], [1280, 720], `${o.kind} · ${o.season} · ${o.quality} ${o.try}`) };
    }, options),

  /** A full field of one kind and a mixed one: what a frame costs. */
  wave: (page, options) =>
    page.evaluate(async (o) => {
      const t = window.tools, { app, sim } = window.__HON_KIEM__, { renderer } = app, gl = renderer.getContext(), pixel = new Uint8Array(4);
      const costs = {};
      let picture;
      for (const [name, kinds] of Object.entries({ nobody: [], [`12 ${o.kind}`]: Array(12).fill(o.kind), mixed: ['husk', 'husk', 'husk', 'husk', 'husk', 'husk', 'wisp', 'wisp', 'wisp', 'kasa', 'kasa', 'kasa', 'brute', 'brute', 'toad', 'spider', 'mada', 'husk', 'husk', 'husk'] })) {
        t.seed(5);
        app.start();
        sim.startRun({ seed: 321, biome: o.season });
        await t.turn(o.season);
        // A floor of the pond: the second ten floors of every climb belong to a workshop.
        sim.debug.gotoWave(13);
        sim.debug.setInvulnerable(true);
        sim.state.enemies.length = 0;
        kinds.forEach((kind, i) => sim.debug.spawn(kind, Math.sin(i * 2.4) * (3 + i * 0.28), Math.cos(i * 2.4) * (3 + i * 0.28)));
        for (let i = 0; i < 110; i++) await t.step(i > 100);
        const ms = [], calls = [], triangles = [];
        for (let i = 0; i < 60; i++) {
          sim.state.enemies.forEach((e) => (e.hp = e.maxHp));
          renderer.info.reset();
          const from = performance.now();
          app.frame(1 / 60, true);
          // The card has to be done with it.
          gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
          ms.push(performance.now() - from);
          calls.push(renderer.info.render.calls);
          triangles.push(renderer.info.render.triangles);
        }
        const at = (list, share) => list.toSorted((a, b) => a - b)[Math.min(list.length - 1, Math.floor(list.length * share))];
        costs[name] = { p50: +at(ms, 0.5).toFixed(2), p95: +at(ms, 0.95).toFixed(2), calls: at(calls, 0.5), callsP95: at(calls, 0.95), triangles: at(triangles, 0.5) };
        if (name === 'mixed') picture = t.look();
      }
      const held = app.memory.report();
      return { costs: { ...costs, programs: renderer.info.programs.length, geometries: renderer.info.memory.geometries, textures: renderer.info.memory.textures, memory: held }, sheet: t.sheet([{ tiles: [{ picture, words: 'mixed wave' }] }], [1280, 720], `${o.season} · ${o.quality} ${o.try}`) };
    }, options),

  /** Floor after floor, again and again: nothing may be left behind on the card. */
  leaks: (page, options) =>
    page.evaluate(async (o) => {
      const t = window.tools, { app, sim } = window.__HON_KIEM__, rounds = [];
      for (let round = 0; round < 6; round++) {
        app.start();
        sim.startRun({ seed: 321 + round, biome: o.season });
        sim.debug.setInvulnerable(true);
        for (const wave of [3, 5, 8, 10, 13, 15]) {
          sim.debug.gotoWave(wave);
          for (let i = 0; i < 60; i++) await t.step(i % 10 === 0);
        }
        const { geometries, textures } = app.renderer.info.memory;
        rounds.push({ geometries, textures, programs: app.renderer.info.programs.length, children: app.scene.children.length, mb: +(app.memory.report().total / 1e6).toFixed(1) });
      }
      return { leaks: rounds };
    }, options),
};

const LORDS = ['warden', 'rival', 'dragon', 'giant', 'fox'];
const NEAR = { dragon: 3.2, giant: 7, gate: 4.2, warden: 4, toad: 1.6, spider: 1.7, mada: 1.5 };
const jobs = values.kinds.split(',').flatMap((kind) => values.what.split(',').map((what) => ({ kind, what })));
const numbers = {};
await Promise.all(
  Array.from({ length: Math.min(jobs.length, +values.pages) }, async () => {
    const page = await open();
    for (let job = jobs.shift(); job; job = jobs.shift()) {
      const { kind, what } = job, name = `${values.name}${kind}-${what}`, from = Date.now();
      try {
        const { sheet, ...told } = await SCENES[what](page, { ...values, kind, boss: LORDS.includes(kind) || kind === 'gate', near: NEAR[kind], seconds: +values.seconds });
        if (sheet) writeFileSync(`${values.out}/${name}.jpg`, Buffer.from(sheet.split(',')[1], 'base64'));
        numbers[`${kind}-${what}`] = told;
        console.log(`${name} in ${((Date.now() - from) / 1000).toFixed(0)} s ${JSON.stringify(told)}`);
      } catch (error) {
        broken.push(`${name}: ${error.message.split('\n')[0]}`);
      }
    }
    await page.context().close();
  }),
);
await browser.close();
await new Promise((done) => server.httpServer.close(done));
writeFileSync(`${values.out}/${values.name}numbers-${values.what}.json`, JSON.stringify(numbers, null, 1));
assert.deepEqual(broken, []);
