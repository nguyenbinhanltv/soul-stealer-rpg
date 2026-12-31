/** What a match in the arena with all four skills looks like: the sign of every blow on the ground while it is wound up, and the
 * blow itself, as the one it is meant for sees it or as his own page shows it to whoever strikes. No server and no database.
 *   node scripts/verify/world-arena-skills.mjs [--skills thrust,issen] [--who other,own] [--size 844x390] [--warning yellow]
 *     [--delay 75] [--quality high] [--still] [--large]
 * writes a sheet for each to artifacts/world-arena-skills, or with --large every picture by itself. `--delay` counts in
 * milliseconds, one way. What is shown stands in skills/arena.mjs. */
import { strict as assert } from 'node:assert';
import { mkdirSync, writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { chromium } from 'playwright';
import { createServer } from 'vite';
import { modules, scenes } from './skills/arena.mjs';

const { values } = parseArgs({
  options: {
    skills: { type: 'string', default: Object.keys(scenes).join() }, who: { type: 'string', default: 'other' }, size: { type: 'string', default: '1280x720' },
    warning: { type: 'string', default: 'vermilion' }, delay: { type: 'string', default: '75' }, quality: { type: 'string', default: 'high' }, port: { type: 'string', default: '5662' },
    still: { type: 'boolean', default: false }, large: { type: 'boolean', default: false },
  },
});
const out = 'artifacts/world-arena-skills';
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
process.env.BOARD_FILE = ':memory:';
const vite = await createServer({ logLevel: 'error', cacheDir: out + '/vite', plugins: [crypto], server: { host: '127.0.0.1', port: Number(values.port), watch: null, hmr: false, ws: false } });
const broken = [];
let browser;
try {
  await vite.listen();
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
  });
  await page.route('**/stage?automation*', (route) =>
    route.fulfill({ contentType: 'text/html', body: '<!doctype html><style>*{margin:0}#host{position:fixed;inset:0}#host canvas{position:absolute;inset:0;width:100%;height:100%}</style><div id=host></div>' }),
  );
  await page.goto(vite.resolvedUrls.local[0] + 'stage?automation');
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
  for (const who of values.who.split(','))
    for (const skill of values.skills.split(',')) {
      const pictures = await page.evaluate(
        async ({ skill, who, large, delay }) => {
          const { M, Match, page, scenes, view } = window,
            { apart, calling, frames, more = [], needs, slot } = scenes[skill],
            caster = who === 'own' ? 0 : 1,
            keyOf = (name) => (name === 'slash' ? M.key.slash : M.slotKeys[name]),
            START = Math.max(0, ...more.map(([at]) => -at)) + 30,
            across = 3,
            [w, h] = [view.w, view.h],
            size = large ? [w, h] : [640, Math.round((640 * h) / w)],
            sheet = document.createElement('canvas'),
            pictures = [];
          if (!large) Object.assign(sheet, { width: across * size[0], height: Math.ceil(frames.length / across) * size[1] });
          const match = new Match(M, page, {
            mine: caster ? 'sword' : calling,
            theirs: caster ? calling : 'sword',
            delay,
            press(tick, i) {
              if (i !== caster) return {};
              const { people, spar } = match;
              if (tick < START) needs?.(people[caster], spar.z.t, people[1 - caster], spar.z);
              const now = [[0, slot], ...more].find(([at]) => tick >= START + at && tick < START + at + 3);
              return now ? { keys: keyOf(now[1]) } : {};
            },
            setup(people) {
              const side = caster ? 1 : -1;
              Object.assign(people[caster], { x: M.ringCenter.x + (side * apart) / 2, z: M.ringCenter.z, face: (-side * Math.PI) / 2 });
              Object.assign(people[1 - caster], { x: M.ringCenter.x - (side * apart) / 2, z: M.ringCenter.z, face: (side * Math.PI) / 2 });
            },
          });
          view.actors.forEach((a) => view.remove(a));
          view.actors.clear();
          view.restart();
          view.motion.reset();
          const wanted = [...frames];
          for (let i = 0; wanted.length && i < 1500; i++) {
            if (i % 30 === 0) await new Promise((go) => setTimeout(go));
            match.step(1 / 60);
            const at = match.tick - START;
            if (at < wanted[0]) continue;
            wanted.shift();
            const target = large ? Object.assign(document.createElement('canvas'), { width: w, height: h }) : sheet,
              g = target.getContext('2d'),
              n = pictures.length,
              [left, top] = large ? [0, 0] : [(n % across) * size[0], Math.floor(n / across) * size[1]];
            for (const canvas of [view.canvas.domElement, view.hud]) g.drawImage(canvas, left, top, ...size);
            g.font = '15px monospace';
            g.fillStyle = '#fff';
            const { hp } = match.people[1 - caster];
            g.fillText(`${skill} ${at} ${match.link.frame.duel.strokes.length} signs, ${Math.ceil(hp)} left`, left + 8, top + 20);
            pictures.push(large ? [at, target.toDataURL('image/png')] : []);
          }
          match.close();
          return large ? pictures : [['', sheet.toDataURL('image/jpeg', 0.92)]];
        },
        { skill, who, large: values.large, delay: Number(values.delay) },
      );
      for (const [at, url] of pictures) {
        const name = [skill, who, width, values.warning === 'vermilion' ? '' : values.warning, at].filter((x) => x !== '').join('-'),
          file = `${out}/${name}.${values.large ? 'png' : 'jpg'}`;
        writeFileSync(file, Buffer.from(url.split(',')[1], 'base64'));
        console.log(file);
      }
    }
} finally {
  await browser?.close();
  await vite.close();
}
assert.deepEqual(broken, []);
