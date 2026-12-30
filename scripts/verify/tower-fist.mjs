/** Võ phu in the Tower: what opens for him, his keys, a fight with each of the five lords, and runs that the server plays again.
 * Needs a build (`pnpm build`).
 *   node scripts/verify/tower-fist.mjs [--parts open,lost,keys,lords,tapes] [--lords rival,fox] [--size 1280x720] [--season spring] [--lang en] [--quality high]
 *     [--try hub,keys] [--runs 12] [--seconds 60] [--calling fist] [--port 4396]
 * `open` compares what the page fetches for each calling, `lost` holds back a file of his, `lords` leaves pictures in artifacts/tower-fist.
 * `tapes` sets out on so many runs from the title, in an empty browser and again in one that has everything a player can have, and gives
 * each to server/trial.js. */
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { Worker } from 'node:worker_threads';
import { deflateRawSync } from 'node:zlib';
import { chromium } from 'playwright';
import { build, preview } from 'vite';
import { graphics } from './memory.mjs';

const LORDS = ['warden', 'rival', 'dragon', 'giant', 'fox'];
const { values } = parseArgs({
  options: {
    parts: { type: 'string', default: 'open,lost,keys,lords,tapes' }, lords: { type: 'string', default: LORDS.join() }, size: { type: 'string', default: '1280x720' }, season: { type: 'string', default: 'spring' }, lang: { type: 'string', default: 'en' },
    quality: { type: 'string', default: 'high' }, try: { type: 'string', default: '' }, runs: { type: 'string', default: '12' }, seconds: { type: 'string', default: '60' }, calling: { type: 'string', default: 'fist' }, port: { type: 'string', default: '4396' },
  },
});
const parts = values.parts.split(','),
  [width, height] = values.size.split('x').map(Number),
  touch = height < 500,
  { calling, season } = values,
  out = 'artifacts/tower-fist';
/** What the title may weigh, as in budgets.mjs. */
const PAYLOAD = 13750000;
/** The models that only one calling is drawn with, see src/render/late.ts. */
const OWN = { sword: ['ronin', 'onesword'], fist: ['vophu'] };
mkdirSync(out, { recursive: true });

/** The players made of code are not part of the game, so they are brought along. */
const entry = 'players-made-of-code';
const [{ output }] = [
  await build({
    configFile: false,
    logLevel: 'error',
    plugins: [
      {
        name: 'players',
        resolveId: (id) => (id.endsWith(entry) ? '\0' + entry : null),
        load: (id) =>
          id === '\0' + entry
            ? `export { Bot, FistBot } from '${resolve('tests/bot.ts').replaceAll('\\', '/')}'; export { outcomeOf } from '${resolve('src/game/replay.ts').replaceAll('\\', '/')}'; export { lordOf } from '${resolve('src/game/signs.ts').replaceAll('\\', '/')}';`
            : null,
      },
    ],
    build: { write: false, minify: false, lib: { entry, formats: ['iife'], name: 'Players' } },
  }),
].flat();
const players = output[0].code.replace(/^var Players/m, 'window.Players');

process.env.BOARD_FILE = ':memory:';
const server = await preview({ logLevel: 'error', preview: { host: '127.0.0.1', port: Number(values.port) } });
const troubles = [];
let browser;

const tried = ['tower_classes', ...(values.lang === 'en' ? [] : ['languages']), ...values.try.split(',').filter(Boolean)];
/** A page of its own with nothing in it but what is given. `missing`: files that the server does not have. */
async function open(kept = {}, missing) {
  const context = await browser.newContext({ viewport: { width, height }, locale: values.lang, ...(touch && { hasTouch: true, isMobile: true, deviceScaleFactor: 1 }) });
  const page = await context.newPage();
  page.setDefaultTimeout(60000);
  page.on('pageerror', (e) => troubles.push('Page: ' + e.message));
  page.on('console', (m) => ['error', 'warning'].includes(m.type()) && !/GPU stall|swiftshader/i.test(m.text()) && troubles.push(m.text().slice(0, 300)));
  await page.addInitScript((all) => {
    for (const [key, value] of Object.entries(all)) if (localStorage.getItem(key) === null) localStorage.setItem(key, value);
  }, { 'hon-kiem.settings': JSON.stringify({ version: 1, chosen: { quality: values.quality } }), ...kept });
  if (missing) await page.route(missing, (route) => route.fulfill({ status: 404 }));
  await page.addInitScript(players);
  await page.addInitScript(() => {
    /** All that has been fetched by now. */
    window.fetched = () => {
      const all = performance.getEntriesByType('resource');
      return { bytes: all.reduce((sum, r) => sum + r.encodedBodySize, performance.getEntriesByType('navigation')[0].encodedBodySize), names: all.map((r) => r.name.split('/').pop().split('?')[0]) };
    };
    // What comes later is asked for in the same moment in which the title shows.
    Object.defineProperty(window, '__HON_KIEM__', {
      configurable: true,
      set(api) {
        Object.defineProperty(window, '__HON_KIEM__', { value: api, configurable: true });
        const set = api.hud.set.bind(api.hud);
        api.hud.set = (patch) => {
          set(patch);
          if (patch.screen === 'title') window.opening ??= window.fetched();
        };
      },
    });
  });
  await page.goto(`${server.resolvedUrls.local[0]}?automation${tried.length ? '&try=' + tried.join(',') : ''}`);
  await page.waitForFunction(() => window.__HON_KIEM__?.hud.get().screen === 'title');
  return page;
}
const complete = (page) => page.waitForFunction(() => window.__HON_KIEM__.app.complete);
const measured = (page) =>
  page.evaluate(() => {
    const { app } = window.__HON_KIEM__;
    app.frame(0);
    const { render, programs } = app.renderer.info;
    return { draws: render.calls, triangles: render.triangles, programs: programs.length, held: app.memory.report() };
  });
const shot = (page, name) => page.screenshot({ path: `${out}/${[name, values.size, season, values.lang].join('-')}.png` });

/** What each of them brings with the title, and that nobody pays for another. */
async function opens() {
  const rows = {};
  for (const id of Object.keys(OWN)) {
    const page = await open({ 'hon-kiem.calling': id });
    const { bytes, names } = await page.evaluate(() => window.opening);
    const others = Object.keys(OWN).filter((other) => other !== id);
    for (const model of OWN[id]) assert.ok(names.includes(model + '.glb'), `${id} opens without ${model}`);
    for (const other of others) for (const model of OWN[other]) assert.ok(!names.includes(model + '.glb'), `${id} opens with ${model}`);
    for (const other of others) assert.ok(!names.some((name) => name.startsWith(other + '-') && name.endsWith('.js')), `${id} opens with the code of ${other}`);
    assert.ok(bytes < PAYLOAD, `${id} opens with ${bytes} bytes`);
    await complete(page);
    // The rest is for everybody as well, once it has come.
    const late = await page.evaluate(() => window.fetched().names);
    for (const other of others) for (const model of OWN[other]) assert.ok(!late.includes(model + '.glb'), `${id} fetches ${model} without being asked`);
    await shot(page, 'title-' + id);
    rows[id] = { bytes, MB: +(bytes / 1e6).toFixed(2) };
    await page.context().close();
  }
  console.table(rows);
}

/** His code or his model cannot be had: right after he was chosen, and when he was chosen another day. The Tower opens all the same,
 * says what is wrong, lets him go back to the swordsman, and has the fist fighter as soon as the file is there. */
async function lost() {
  const told = troubles.length,
    chosen = { 'hon-kiem.calling': calling },
    code = new RegExp(`/static/${calling}-[^/]*\\.js`),
    model = new RegExp(`/${OWN[calling][0]}\\.glb`);
  for (const [name, kept, missing, says] of [['chosen', {}, code, /reload the page|tải lại trang/i], ['code', chosen, code, /reload the page|tải lại trang/i], ['model', chosen, model, /retrying|thử lại/]]) {
    const page = await open(kept, missing);
    const choose = async (id) => {
      const button = page.getByRole('button', { name: id === 'sword' ? /^(Swordsman|Kiếm Sĩ)$/i : /^(Brawler|Võ phu)$/i }).first();
      await (touch ? button.tap() : button.click());
      await page.waitForFunction((id) => window.__HON_KIEM__.sim.state.calling === id, id);
    };
    const here = (awaits) => page.waitForFunction((awaits) => window.__HON_KIEM__.hud.get().awaits === awaits, awaits);
    if (!kept['hon-kiem.calling']) await choose(calling);
    await page.locator('.awaits').filter({ hasText: says }).waitFor();
    // Until the page that was there while it loaded has gone.
    await page.waitForTimeout(700);
    await shot(page, 'lost-' + name);
    assert.equal(await page.evaluate(() => window.__HON_KIEM__.hud.get().screen), 'title');
    await choose('sword');
    await here(false);
    await choose(calling);
    await here(true);
    await page.unroute(missing);
    await here(false);
    await shot(page, 'found-' + name);
    await page.context().close();
  }
  for (const line of troubles.splice(told)) assert.match(line, /^Failed to load resource: .*404/);
}

/** From the choice on the title into a run, with the real keys. */
async function keys() {
  const page = await open();
  await complete(page);
  const chosen = page.getByRole('button', { name: /^(Brawler|Võ phu)$/ }).first();
  await (touch ? chosen.tap() : chosen.click());
  await page.waitForFunction((id) => window.__HON_KIEM__.sim.state.calling === id && !window.__HON_KIEM__.hud.get().awaits, calling);
  // The blades of the one who stood there before need a moment to go.
  await page.waitForTimeout(900);
  await shot(page, 'chosen');
  await page.evaluate((biome) => {
    const { app, sim } = window.__HON_KIEM__;
    window.told = [];
    const react = app.react.bind(app);
    app.react = (event) => {
      if (event.type === 'act' || event.type === 'refused') window.told.push(event.type === 'act' ? event.skill + event.stage : event.slot + ' ' + event.reason);
      react(event);
    };
    app.start();
    sim.setBiome?.(biome);
    sim.debug.setInvulnerable(true);
    sim.state.player.autoSlash = false;
    /** Two in front of him who wait to be struck. */
    window.foes = () => {
      const { player, enemies } = sim.state;
      for (const [kind, ahead, aside] of [['husk', 1.6, -0.5], ['brute', 2.4, 0.8]]) {
        const id = sim.debug.spawn(kind, player.x + Math.sin(player.facing) * ahead + Math.cos(player.facing) * aside, player.z + Math.cos(player.facing) * ahead - Math.sin(player.facing) * aside);
        Object.assign(enemies.find((e) => e.id === id), { stun: 4 });
      }
    };
  }, season);
  /** Presses until the page says that it has happened. */
  const press = async (key, wanted) => {
    await page.waitForFunction(() => ['idle', 'run'].includes(window.__HON_KIEM__.sim.state.player.action));
    await page.evaluate(() => window.foes());
    await page.waitForFunction(() => window.__HON_KIEM__.sim.state.enemies.every(({ anim }) => anim !== 'spawn'));
    await page.evaluate(() => (window.told.length = 0));
    await page.keyboard.press(key);
    await page.waitForFunction((all) => all.every((one) => window.told.includes(one)), wanted, { timeout: 5000 }).catch(async () => assert.fail(`${key} gave ${await page.evaluate(() => window.told)} and not ${wanted}`));
  };
  await press('KeyF', ['f hit']);
  await press('KeyQ', ['rush0', 'rush1', 'rush2']);
  await press('KeyF', ['chain_thrust0', 'chain_thrust3']);
  await press('KeyE', ['ward0', 'ward1']);
  await page.keyboard.press('KeyR');
  await page.waitForFunction(() => window.told.includes('r held'));
  await page.keyboard.press('KeyE');
  await page.waitForFunction(() => window.told.includes('ward_out1'));
  await press('KeyF', ['chain_push0', 'chain_push3']);
  await page.evaluate(() => (window.__HON_KIEM__.sim.state.fist.blows = 0));
  await press('KeyR', ['r blows']);
  await page.waitForTimeout(150);
  await shot(page, 'refused');
  // A press is kept for a moment, in case it becomes possible.
  await page.waitForTimeout(400);
  await page.evaluate(() => (window.__HON_KIEM__.sim.state.fist.blows = 100));
  await press('KeyR', ['quake0', 'quake1']);
  await shot(page, 'keys');
  await press('KeyF', ['chain_whirl0', 'chain_whirl3']);
  await page.evaluate(() => (window.told.length = 0));
  await page.keyboard.down('KeyJ');
  await page.waitForFunction(() => window.__HON_KIEM__.sim.state.player.combo === 2 && window.__HON_KIEM__.sim.state.player.action === 'slash');
  await page.keyboard.up('KeyJ');
  await page.context().close();
}

/** Each of the lords, met on his own floor and fought by a player made of code. Only the pictures are drawn. */
async function lords() {
  const page = await open({ 'hon-kiem.calling': calling });
  await complete(page);
  const rows = {};
  for (const kind of values.lords.split(',')) {
    await page.evaluate(
      ({ biome, calling, kind }) => {
        const { app, sim } = window.__HON_KIEM__;
        const floor = kind === 'warden' ? 5 : 10;
        let seed = 1;
        while (window.Players.lordOf(seed, floor) !== kind) seed++;
        app.start();
        sim.startRun({ seed, biome, calling });
        sim.debug.gotoWave(floor);
        const bot = new window.Players[calling === 'sword' ? 'Bot' : 'FistBot'](seed);
        const near = (s, reach) => s.enemies.find((e) => e.kind === kind && Math.hypot(e.x - s.player.x, e.z - s.player.z) - e.radius < reach);
        app.nextInput = () => {
          const { enemies, player } = sim.state;
          const input = bot.decide(sim.state);
          const down = enemies.find((e) => e.kneels > 0);
          if (!down) return input;
          // The one made of code does not always see it in time.
          const away = near(sim.state, 2.5) ? null : Math.atan2(player.x - down.x, player.z - down.z);
          if (away !== null) Object.assign(player, { x: down.x + Math.sin(away) * (down.radius + 1.6), z: down.z + Math.cos(away) * (down.radius + 1.6) });
          return { ...input, moveX: 0, moveZ: 0, dash: false, volley: !!sim.state.fist?.ward, chain: sim.state.tick % 6 === 0 };
        };
        window.moment = null;
        const react = (window.reacts ??= app.react.bind(app));
        app.react = (event) => {
          window.moment = window.moments[event.type]?.(event, sim.state) ?? window.moment;
          react(event);
        };
        window.seen = new Set();
        const once = (name) => (window.seen.has(name) ? null : (window.seen.add(name), name));
        window.moments = {
          act: (e, s) => (near(s, 5) && (e.skill === 'ward' && e.stage >= 2 && e.stage <= 4 ? once('ward') : e.skill === 'quake' && e.stage === 1 ? once('quake') : null)) || null,
          kneel: () => once('kneel'),
          lastStroke: () => once('last'),
          thrustLeave: () => once('skill'),
        };
      },
      { biome: season, calling, kind },
    );
    // The page has to go for the models of a lord that nobody has asked for yet.
    await page.evaluate(async () => {
      const { app, sim } = window.__HON_KIEM__;
      cancelAnimationFrame(app.raf);
      app.tick = () => {};
      for (const until = performance.now() + 30000; app.held || sim.state.time < 0.2; ) {
        if (performance.now() > until) throw new Error('Still waiting for ' + app.scheduler.needed(sim.state));
        app.frame(1 / 60, false);
        await new Promise((go) => setTimeout(go));
      }
    });
    const row = (rows[kind] = { seen: '', seconds: 0, draws: 0, triangles: 0, programs: 0 });
    for (;;) {
      const { seconds, what } = await page.evaluate(() => {
        const { app, sim } = window.__HON_KIEM__;
        window.moment = null;
        const from = sim.state.tick;
        while (!window.moment && sim.state.tick - from < 60 * 40) {
          const { player } = sim.state;
          player.hp = player.maxHp;
          app.frame(1 / 60, false);
        }
        // One evening is not long enough for all of them.
        const lord = sim.state.enemies.find((e) => e.id === sim.state.boss?.enemyId);
        if (!window.moment && lord) lord.hp = Math.min(lord.hp, lord.maxHp * 0.02);
        const what = window.moment;
        for (let i = 0; what && i < (what === 'last' ? 7 : 5); i++) app.frame(1 / 60, false);
        app.frame(1 / 60);
        return { seconds: sim.state.time, what };
      });
      row.seconds = Math.round(seconds);
      if (what) {
        const { draws, programs, triangles } = await measured(page);
        Object.assign(row, { draws: Math.max(row.draws, draws), triangles: Math.max(row.triangles, triangles), programs });
        row.seen += `${what} ${Math.round(seconds)} `;
        await shot(page, `${kind}-${what}`);
      }
      if (what === 'last') break;
      assert.ok(seconds < 300, `${kind} does not fall: ${row.seen}`);
    }
  }
  console.table(rows);
  const { held } = await measured(page);
  console.log('graphics memory at', values.quality, graphics(values.quality, held));
  if (calling !== 'sword' && rows.rival) assert.ok(await page.evaluate(() => window.__HON_KIEM__.app.assets.has('ronin')), 'The reflection came without his model');
  await page.context().close();
}

/** Everything a browser can remember of a player. None of it may reach the rules of a run, but for the arms of whoever has blades. */
const EVERYTHING = {
  'hon-kiem.record': JSON.stringify({ wave: 87, points: 912345, time: 5400 }),
  'hon-kiem.souls': JSON.stringify({ foes: Object.fromEntries(['husk', 'wisp', 'kasa', 'brute', 'toad', 'spider', 'mada', 'gate', ...LORDS].map((id) => [id, 400])), blades: { slash: 5, pierce: 5, crush: 5 } }),
  'hon-kiem.duels': JSON.stringify(Object.fromEntries(['husk', 'wisp', 'kasa', 'brute', 'toad', 'spider', 'mada', ...LORDS].map((id) => [id, { time: 9.5, unscathed: true }]))),
  ...(calling !== 'sword' && { 'hon-kiem.arms': 'moon' }),
};
const judged = (file, tape, seed) =>
  new Promise((done, failed) => {
    const worker = new Worker(new URL('../../server/trial.js', import.meta.url), { workerData: { file, seed, tape: deflateRawSync(tape), mostTicks: 60 * 60 * 60, mostBytes: 1 << 24 }, execArgv: [] });
    worker.once('message', (answer) => (void worker.terminate(), done(answer)));
    worker.once('error', failed);
  });

async function tapes() {
  const runs = Number(values.runs);
  const played = [];
  const began = Date.now();
  for (const kept of [{}, EVERYTHING]) {
    const page = await open({ ...kept, 'hon-kiem.calling': calling });
    played.push(
      await page.evaluate(
        async ({ calling, runs, seconds }) => {
          const { app, sim } = window.__HON_KIEM__;
          cancelAnimationFrame(app.raf);
          app.tick = () => {};
          const { Bot, FistBot, outcomeOf } = window.Players;
          const seasons = ['spring', 'summer', 'autumn', 'winter'];
          const { arms, best, duels, souls } = app.hud.get();
          const kept = { arms, floor: best?.wave ?? 0, duels: Object.keys(duels).length, foes: Object.keys(souls.foes).length };
          const all = [];
          let spent = 0;
          for (let i = 0; i < runs; i++) {
            const seed = 4000 + i * 7919;
            // The way a player sets out, with whatever the page hands to the rules on it. Only the seed is not left to chance.
            app.ladder.begin = () => seed;
            sim.setBiome(seasons[i % 4]);
            app.start();
            const bot = new (calling === 'sword' ? Bot : FistBot)(seed, undefined);
            const from = performance.now();
            let ticks = 0;
            while (ticks++ < seconds * 60 && sim.state.phase === 'playing') {
              sim.step(bot.decide(sim.state));
              sim.drainEvents();
            }
            spent += (performance.now() - from) / ticks;
            const tape = sim.snapshotTape();
            all.push({ seed, tape: btoa(Array.from(tape, (b) => String.fromCharCode(b)).join('')), outcome: JSON.stringify(outcomeOf(sim.state)), calling: sim.state.calling });
            await new Promise((go) => setTimeout(go));
          }
          return { all, kept, ms: spent / runs };
        },
        { calling, runs, seconds: Number(values.seconds) },
      ),
    );
    await page.context().close();
  }
  const [fresh, full] = played;
  assert.deepEqual([fresh.kept, full.kept], [{ arms: 'pair', floor: 0, duels: 0, foes: 0 }, { arms: calling === 'sword' ? 'pair' : 'moon', floor: 87, duels: 12, foes: 13 }]);
  const file = resolve('dist/rules.js');
  let floors = 0;
  for (const [i, run] of fresh.all.entries()) {
    assert.equal(run.calling, calling);
    assert.deepEqual(full.all[i], run, `Run ${i} is another for somebody who has everything`);
    const { doubt, outcome } = await judged(file, Buffer.from(run.tape, 'base64'), run.seed);
    assert.equal(doubt, undefined, `Run ${i}: ${doubt}`);
    assert.deepEqual(outcome, JSON.parse(run.outcome), `Run ${i} is another on the server`);
    floors += outcome.wave;
  }
  console.log(`${runs} runs of ${calling}, ${(floors / runs).toFixed(1)} floors each: the same for a new browser and one with everything, and the same on the server. ${fresh.ms.toFixed(3)} ms a tick with the player made of code, ${Math.round((Date.now() - began) / 1000)} s`);
}

try {
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM, args: ['--enable-gpu', '--ignore-gpu-blocklist'] });
  const all = { open: opens, lost, keys, lords, tapes };
  for (const part of parts) {
    const from = Date.now();
    await all[part]();
    console.log(`${part} ${((Date.now() - from) / 1000).toFixed(1)} s`);
  }
  assert.deepEqual([...new Set(troubles)], []);
} finally {
  await browser?.close();
  await server.close();
}
