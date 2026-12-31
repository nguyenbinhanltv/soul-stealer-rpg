/** The end of a run in the Tower: whoever has felled him is told by the blow, with how to get away from it, and the swordsman may
 * cross swords with him from there. `blows`: every foe of the list fells somebody who only stands there. `ways`: into that duel and back.
 * `room`: what else has to be in sight there on a phone. On one of 568x320, 360x640 or less the place he has got takes scrolling.
 * Needs `pnpm build:world:web`.
 *   node scripts/verify/tower-escapes.mjs [--part blows,ways,room] [--foes giant,fox,rival,dragon,warden,brute,wisp] [--falls 3] [--language vi] [--try=-escapes] [--web artifacts/world-web]
 * Writes pictures to artifacts/tower-escapes. */
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { chromium } from 'playwright';
import { preview } from 'vite';

const { values } = parseArgs({
  options: {
    part: { type: 'string', default: 'blows,ways,room' }, sizes: { type: 'string', default: '844x390,667x375,390x844' },
    foes: { type: 'string', default: 'giant,fox,rival,dragon,warden,brute,wisp' }, falls: { type: 'string', default: '3' }, language: { type: 'string', default: 'vi' },
    try: { type: 'string', default: '' }, web: { type: 'string', default: 'artifacts/world-web' }, name: { type: 'string', default: '' },
  },
});
const out = 'artifacts/tower-escapes';
mkdirSync(out, { recursive: true });
process.env.BOARD_FILE = ':memory:';
const server = await preview({ configFile: false, logLevel: 'error', build: { outDir: values.web }, preview: { host: '127.0.0.1', port: 0 } });
const browser = await chromium.launch({ channel: 'chromium', args: ['--enable-gpu', '--ignore-gpu-blocklist'] });
const broken = [];

async function open(size, calling = 'sword') {
  const [width, height] = size.split('x').map(Number), touch = Math.min(width, height) < 500;
  const page = await (await browser.newContext({ viewport: { width, height }, hasTouch: touch, isMobile: touch, locale: 'en-GB' })).newPage();
  page.setDefaultTimeout(60000);
  page.on('pageerror', (e) => broken.push(e.message));
  const chosen = { language: values.language, quality: 'low', sound: 'off', looks: false };
  await page.addInitScript((all) => Object.entries(all).forEach(([key, value]) => localStorage.setItem(key, JSON.stringify(value))), { 'hon-kiem.settings': { version: 1, chosen } });
  await page.addInitScript((calling) => localStorage.setItem('hon-kiem.calling', calling), calling);
  await page.route('**/api/**', (route) => route.abort());
  await page.goto(server.resolvedUrls.local[0] + '?automation&try=' + ['hub', 'languages', values.try].filter(Boolean));
  await page.waitForFunction(() => window.__HON_KIEM__?.app.complete);
  return page;
}

/** In the page: he stands on the pond with his hands down until somebody strikes him, as fast as the fight can be reckoned. */
const strike = async (kind) => {
  const { app, sim, hud } = window.__HON_KIEM__;
  if (kind) {
    app.start();
    sim.debug.gotoWave(12);
    sim.debug.spawn(kind, 0, -5);
  }
  const by = kind ?? sim.state.duel.kind, over = kind ? 'dead' : 'verdict';
  const until = performance.now() + 40000;
  const began = performance.now();
  let tick = 0;
  for (; tick < 60 * 90 && hud.get().screen !== over && performance.now() < until; tick++) {
    // Whoever has not been fetched yet is waited for.
    if (hud.get().awaits || tick % 60 === 0) await new Promise((done) => setTimeout(done, hud.get().awaits ? 100 : 0));
    const { player, enemies, telegraphs, phase } = sim.state;
    // Nobody else takes part, and what falls out of the sky he shall live through.
    for (let i = enemies.length; i--; ) if (enemies[i].kind !== by) enemies.splice(i, 1);
    const others = telegraphs.some(({ ownerId }) => !enemies.some(({ id }) => id === ownerId));
    player.autoSlash = false;
    if (phase === 'playing') Object.assign(player, { hp: others ? player.maxHp : 1, mail: 0 });
    app.frame(1 / 60, false);
  }
  window.pace = `${tick} ticks in ${Math.round(performance.now() - began)} ms`;
  return hud.get().screen === over;
};

async function fall(page, kind) {
  assert(await page.evaluate(strike, kind), `The ${kind} has not felled him: ` + (await page.evaluate(() => window.pace)));
  await page.locator('.fallen .menu__actions:not([inert])').waitFor();
  return page.evaluate(() => {
    const { by } = window.__HON_KIEM__.hud.get().downfall;
    return { by, blow: window.__HON_KIEM__.hud.get().blow ?? null, line: document.querySelector('.fallen__escape p')?.textContent ?? null, duel: !!document.querySelector('.fallen__escape button') };
  });
}

const shut = values.try.includes('-escapes');
const parts = {
  async blows() {
    const told = {}, foes = values.foes.split(',');
    await Promise.all(
      [0, 1].map(async () => {
        const page = await open('844x390');
        for (let foe; (foe = foes.shift()); )
          for (let n = 0; n < Number(values.falls); n++) {
            const end = await fall(page, foe), at = `${end.by} > ${end.blow}`;
            if (!told[at]) await page.screenshot({ path: `${out}/${values.name}${end.blow}.jpg`, quality: 85 });
            (told[at] ??= { ...end, times: 0 }).times++;
          }
        await page.context().close();
      }),
    );
    for (const [at, { line, times }] of Object.entries(told)) console.log(`${times} × ${at}: ${line}`);
    for (const [at, { line, duel }] of Object.entries(told)) assert(shut ? !line && !duel : line?.length > 20, at);
  },

  async ways() {
    const page = await open('844x390');
    const { by } = await fall(page, 'giant');
    await page.locator('.fallen__escape button').click();
    await page.waitForFunction((by) => window.__HON_KIEM__.sim.state.duel?.kind === by && window.__HON_KIEM__.hud.get().screen === 'playing', by);
    assert(await page.evaluate(strike), 'The duel goes on for ever');
    await page.waitForTimeout(1500);
    await page.screenshot({ path: `${out}/${values.name}after-the-duel.jpg`, quality: 85 });
    // The way on after it still leads into the Tower.
    await page.evaluate(() => window.__HON_KIEM__.app.toTitle());
    await page.evaluate(() => window.__HON_KIEM__.app.start());
    await page.waitForFunction(() => !window.__HON_KIEM__.sim.state.duel && window.__HON_KIEM__.hud.get().screen === 'playing');
    await page.context().close();
    console.log('From the end of a run into a duel with whoever felled him, and back into the Tower');

    const other = await open('844x390', 'fist');
    const fist = await fall(other, 'giant');
    assert.equal(await other.evaluate(() => window.__HON_KIEM__.sim.state.calling), 'fist');
    assert(fist.line && !fist.duel, 'The others are told as well, but would have to fight a duel as the swordsman');
    await other.context().close();
    console.log('The others are told, and offered none');
  },

  /** The name he is asked for, and the place he has got, are in sight without scrolling, and so is the way on. */
  async room() {
    const place = (n) => ({ place: n, total: 214 });
    const placed = { state: 'placed', standing: { state: 'placed', all: place(37), week: place(12), ahead: { name: 'Lý Thanh Phong', wave: 15, points: 5210 }, own: { calling: 'sword', all: place(21), week: place(8) } } };
    const sizes = values.sizes.split(','), faults = [];
    await Promise.all(
      [0, 1].map(async () => {
        for (let size; (size = sizes.shift()); ) {
          const page = await open(size);
          await page.evaluate(() => {
            const { app, hud, sim } = window.__HON_KIEM__;
            app.start();
            for (const lord of ['warden', 'fox']) sim.debug.takeLord(lord);
            for (const gift of ['gale', 'thunder']) sim.debug.bless(gift);
            app.frame(1 / 60, false);
            app.pause();
            hud.set({ screen: 'dead', settingsOpen: false, trail: [], downfall: { by: 'giant', worst: 'warden', share: 0.41 }, blow: 'giantCage' });
          });
          await page.locator('.fallen .menu__actions:not([inert])').waitFor();
          for (const [name, entry, scope] of [['asked', { state: 'unsigned' }, '.line__field'], ['placed', placed, '.signature__news']]) {
            await page.evaluate((entry) => window.__HON_KIEM__.hud.set({ entry, rewindReady: true, playerName: 'Huyền Sương' }), entry);
            await page.waitForTimeout(300);
            await page.evaluate(() => document.querySelector('.fallen').scrollTo(0, 0));
            await page.screenshot({ path: `${out}/${values.name}${name}-${size}.jpg`, quality: 85 });
            const [top, bottom, line, fold, whole] = await page.evaluate((scope) => {
              const box = (q) => document.querySelector(q)?.getBoundingClientRect(), menu = document.querySelector('.fallen');
              return [box(scope).top, box(scope).bottom, box('.fallen__escape p')?.bottom ?? 0, box('.fallen > .menu__actions').top, menu.scrollHeight - menu.clientHeight].map(Math.round);
            }, scope);
            console.log(`${size} ${name}: ${scope} from ${top} to ${bottom}, the advice down to ${line}, the ways on begin at ${fold}, ${whole} px to scroll`);
            if (top > fold) faults.push(`${size} ${name}`);
          }
          await page.context().close();
        }
      }),
    );
    assert.deepEqual(faults, [], 'Out of sight');
  },
};
try {
  for (const part of values.part.split(',')) await parts[part]();
  assert.deepEqual(broken, []);
} finally {
  await browser.close();
  await new Promise((done) => server.httpServer.close(done));
}
