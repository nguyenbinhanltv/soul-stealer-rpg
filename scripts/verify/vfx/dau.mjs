/** What a match in the arena with all four skills looks like: the sign of every blow on the ground while it is wound up, and the
 * blow itself, as the one it is meant for sees it or as his own page shows it to whoever strikes. No server and no database.
 *   node scripts/verify/vfx/dau.mjs [--skills moon,issen] [--who other,own] [--size 844x390] [--warning yellow]
 *     [--delay 75] [--quality high] [--still] [--large] [--ca DIR] [--nhip]
 * writes a sheet for each to artifacts/world-arena-skills, or with --large every picture by itself. --ca writes whole frames at
 * the moments of nhip.mjs to DIR, as chup.mjs asks for them, --nhip prints how bright every tick is. `--delay` counts in
 * milliseconds, one way. What is shown stands in skills/arena.mjs. */
import { strict as assert } from 'node:assert';
import { mkdirSync, writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { chromium } from 'playwright';
import { createServer } from 'vite';
import { modules, scenes } from '../skills/arena.mjs';
import { duelFrames } from './nhip.mjs';

const { values } = parseArgs({
  options: {
    skills: { type: 'string', default: Object.keys(scenes).join() }, who: { type: 'string', default: 'other' }, size: { type: 'string', default: '1280x720' },
    warning: { type: 'string', default: 'vermilion' }, delay: { type: 'string', default: '75' }, quality: { type: 'string', default: 'high' }, port: { type: 'string', default: '5662' },
    still: { type: 'boolean', default: false }, large: { type: 'boolean', default: false }, ca: { type: 'string', default: '' }, nhip: { type: 'boolean', default: false },
  },
});
const out = values.ca || 'artifacts/world-arena-skills';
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
const T0 = Date.now(), tick = (t) => process.env.GIO && console.log('giờ', t, ((Date.now() - T0) / 1000).toFixed(1));
process.env.BOARD_FILE = ':memory:';
const vite = await createServer({ logLevel: 'error', cacheDir: 'node_modules/.vite-vfx-' + values.port, plugins: [crypto], server: { host: '127.0.0.1', port: Number(values.port), watch: null, hmr: false, ws: false } });
const broken = [];
let browser;
try {
  await vite.listen(); tick('vite');
  browser = await chromium.launch({ args: ['--enable-gpu', '--ignore-gpu-blocklist'] });
  const page = await (await browser.newContext({ viewport: { width, height }, reducedMotion: values.still ? 'reduce' : 'no-preference' })).newPage();
  page.setDefaultTimeout(180000);
  page.on('pageerror', (e) => broken.push('Page: ' + e.message));
  page.on('console', (m) => m.type() === 'error' && /shader|WebGL|Three/i.test(m.text()) && broken.push(m.text().slice(0, 300)));
  await page.addInitScript(() => {
    const now = performance.now.bind(performance);
    performance.now = () => window.clock ?? now();
    let lots = 77;
    Math.random = () => (lots = (lots * 16807) % 2147483647) / 2147483647;
    // Every scene begins with the same lots, whatever the ones before it have drawn.
    window.anew = () => (lots = 77);
  });
  await page.route('**/stage?automation*', (route) =>
    route.fulfill({ contentType: 'text/html', body: '<!doctype html><style>*{margin:0}#host{position:fixed;inset:0}#host canvas{position:absolute;inset:0;width:100%;height:100%}</style><div id=host></div>' }),
  );
  await page.goto(vite.resolvedUrls.local[0] + 'stage?automation'); tick('goto');
  await page.evaluate(
    async ({ modules, quality, warning, still }) => {
      const load = (file) => import(file),
        { Match, scenes } = await load('/scripts/verify/skills/arena.mjs');
      const M = Object.fromEntries(await Promise.all(Object.entries(modules).map(async ([name, file]) => [name, (await load(`/${file}.ts`))[name]])));
      const [{ WorldView }, { LoadedAssets }, { settingsOf }] = await Promise.all(['src/render/worldView', 'src/render/assets', 'src/engine/settings'].map((file) => load(`/${file}.ts`)));
      const never = new AbortController().signal,
        assets = await LoadedAssets.load('/', () => {}, never);
      await assets.loadLate(never, () => {}, [...(await load('/src/render/figures.ts')).FIGURES].filter((name) => !assets.has(name)));
      const settings = settingsOf({ quality, adaptive: false, looks: !still, weather: false, warning }, { quality, calm: still });
      const view = await WorldView.start(document.getElementById('host'), assets, never, () => {}, settings);
      const page = {
        receive: (link, now) => ((window.clock = now), view.receive(link.frame, link.actors.get('me'))),
        press: (seq, data, now, link) => view.motion.press(seq, data, now, link.frame, link.actors.get('me'), link.actors.values()),
        draw: (link, dt, stick, now) => ((window.clock = now), view.draw(link, dt, stick, '')),
      };
      Object.assign(window, { M, Match, scenes, view, page });
    },
    { modules, quality: values.quality, warning: values.warning, still: values.still },
  );
  const told = async () => values.nhip && console.log(JSON.stringify(await page.evaluate(() => window.lit)));
  for (const who of values.who.split(','))
    // What it draws with is fetched for the first who needs it, and until it is there the former look stands in. So everything is played once before.
    for (const [skill, warms] of [...(values.ca && who === values.who.split(',')[0] ? values.skills.split(',').map((s) => [s, true]) : []), ...values.skills.split(',').map((s) => [s, false])]) {
      const pictures = await page.evaluate(
        async ({ skill, who, large, delay, ca, nhip, moments }) => {
          window.anew();
          const { M, Match, page, scenes, view } = window,
            { apart, blows = [], calling, frames, more = [], needs, slot } = scenes[skill],
            // `own2` and `other2`: the same, and he strikes from the other side of the ring.
            caster = who.startsWith('own') ? 0 : 1,
            keyOf = (name) => (name === 'slash' ? M.key.slash : M.slotKeys[name]),
            START = Math.max(0, ...more.map(([at]) => -at)) + 30,
            across = ca ? 2 : 3,
            [w, h] = [view.w, view.h],
            size = large ? [w, h] : ca ? [720, 405] : [640, Math.round((640 * h) / w)],
            sheet = document.createElement('canvas'),
            pictures = [];
          if (!large) Object.assign(sheet, { width: across * size[0], height: Math.ceil((ca ? 8 : frames.length) / across) * size[1] });
          const match = new Match(M, page, {
            mine: caster ? 'sword' : calling,
            theirs: caster ? calling : 'sword',
            delay,
            press(tick, i) {
              if (i !== caster) return {};
              const { people, spar } = match;
              if (tick < START) needs?.(people[caster], spar.z.t, people[1 - caster], spar.z);
              // The key of the plain blows is pressed again and again, so that a judge sees all three of them.
              const since = tick - START, { ward } = people[caster].craft;
              if (ward && blows.includes(since)) { ward.notches++; spar.z.animate(people[caster], 'ward_hit', 14); spar.z.act(people[caster], 'ward', ward.began, 1 + ward.notches, people[caster], undefined, 'crush'); }
              const now = ca && slot === 'slash' ? since >= 0 && since < 130 && since % 6 < 3 && [0, slot] : [[0, slot], ...more].find(([at]) => since >= at && since < at + 3);
              return now ? { keys: keyOf(now[1]) } : {};
            },
            setup(people) {
              const side = (caster ? 1 : -1) * (who.endsWith('2') ? -1 : 1);
              Object.assign(people[caster], { x: M.ringCenter.x + (side * apart) / 2, z: M.ringCenter.z, face: (-side * Math.PI) / 2 });
              Object.assign(people[1 - caster], { x: M.ringCenter.x - (side * apart) / 2, z: M.ringCenter.z, face: (side * Math.PI) / 2 });
            },
          });
          view.actors.forEach((a) => view.remove(a));
          view.actors.clear();
          view.restart();
          view.motion.reset();
          const wanted = [...(ca ? moments : frames)];
          for (let i = 0; wanted.length && i < 1500; i++) {
            if (i % 30 === 0) await new Promise((go) => setTimeout(go));
            match.step(1 / 60);
            const at = match.tick - START;
            if (nhip && at >= -1) { const c = (window.small ??= Object.assign(document.createElement('canvas'), { width: 240, height: 135 })), q = c.getContext('2d', { willReadFrequently: true }); q.drawImage(view.canvas.domElement, 0, 0, 240, 135); const d = q.getImageData(0, 0, 240, 135).data; let n = 0; for (let k = 0; k < d.length; k += 4) if (0.2126 * d[k] + 0.7152 * d[k + 1] + 0.0722 * d[k + 2] > 150) n++; (window.lit ??= {})[`${skill} ${who}`] = [...(window.lit[`${skill} ${who}`] ?? []), [at, n]]; if (at < 190) continue; wanted.length = 0; break; }
            if (at < wanted[0]) continue;
            wanted.shift();
            const target = large ? Object.assign(document.createElement('canvas'), { width: w, height: h }) : sheet,
              g = target.getContext('2d'),
              n = pictures.length,
              [left, top] = large ? [0, 0] : [(n % across) * size[0], Math.floor(n / across) * size[1]];
            for (const canvas of ca ? [view.canvas.domElement] : [view.canvas.domElement, view.hud]) g.drawImage(canvas, left, top, ...size);
            g.font = '15px monospace';
            g.fillStyle = '#fff';
            const { hp } = match.people[1 - caster];
            g.fillText(ca ? '+' + at : `${skill} ${at} ${match.link.frame.duel.strokes.length} signs, ${Math.ceil(hp)} left`, left + 8, top + 20);
            pictures.push(large ? [at, target.toDataURL('image/png')] : []);
          }
          match.close();
          return large ? pictures : [['', sheet.toDataURL('image/jpeg', 0.92)]];
        },
        { skill, who, large: values.large, delay: Number(values.delay), ca: !!values.ca, nhip: values.nhip, moments: duelFrames(skill) },
      );
      if (warms) { await page.waitForTimeout(700); continue; }
      for (const [at, url] of pictures) {
        const name = values.ca ? `dau-${who}-${skill}` : [skill, who, width, values.warning === 'vermilion' ? '' : values.warning, at].filter((x) => x !== '').join('-'),
          file = `${out}/${name}.${values.large ? 'png' : 'jpg'}`;
        writeFileSync(file, Buffer.from(url.split(',')[1], 'base64'));
        console.log(file);
      }
    }
  await told();
} finally {
  await browser?.close();
  await vite.close();
}
assert.deepEqual(broken, []);
