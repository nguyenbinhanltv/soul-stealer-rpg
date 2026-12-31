/**
 * Builds figures and draws their clips frame by frame, with hair and cloth moving as in the game. For the workshop only.
 *
 *   node scripts/figures/look.mjs make sword-m,sword-f [clip,clip]
 *   node scripts/figures/look.mjs draw OUT.jpg AZIMUTH [w=220,h=260,size=2.3,cy=.9,gauze=false,follow=true,from=clip] who:clip:frames ...
 *
 *   node scripts/figures/look.mjs face OUT.png who:clip:frame [azimuth=-28,size=.92,cy=0,cx=0]
 *
 * `make` writes artifacts/figures/NAME.glb. In `draw`, frames are 0,4,8 or *8 for eight even ones, every row needs as many
 * as the first, and `who` is a figure or old-ronin, old-vophu, old-transu. FIGURES_OUT puts the files somewhere else.
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import { createRequire, stripTypeScriptTypes } from 'node:module';
import { dirname, extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const OUT = resolve(process.env.FIGURES_OUT ?? join(ROOT, 'artifacts/figures'));
const MODULES = resolve(dirname(createRequire(import.meta.url).resolve('three')), '../..');
const TYPES = { '.js': 'text/javascript', '.ts': 'text/javascript', '.html': 'text/html', '.glb': 'model/gltf-binary' };
const [, , what, ...args] = process.argv;

async function make(names, clips) {
  const { buildFigure, FIGURES } = await import('./build.mjs');
  const { io } = await import('../assets/lib.mjs');
  const { lighten } = await import('../assets/lighten.mjs');
  const { dedup, prune, resample } = await import('@gltf-transform/functions');
  fs.mkdirSync(OUT, { recursive: true });
  for (const name of names?.split(',') ?? FIGURES) {
    const doc = await buildFigure(io, name, clips?.split(','), (note) => console.log(' ', name, note));
    await doc.transform(dedup(), prune({ keepLeaves: true, keepExtras: true, keepAttributes: true }), resample(), lighten());
    const bytes = await io.writeBinary(doc);
    fs.writeFileSync(join(OUT, `${name}.glb`), bytes);
    const triangles = doc.getRoot().listMeshes().flatMap((mesh) => mesh.listPrimitives()).reduce((sum, p) => sum + p.getIndices().getCount() / 3, 0);
    console.log(name, `${Math.round(bytes.length / 1024)} KB`, triangles, 'triangles', doc.getRoot().listAnimations().length, 'clips');
  }
}

function file(url) {
  const path = decodeURIComponent(url.split('?')[0]);
  if (path.includes('..')) return null;
  if (path.startsWith('/made/')) return join(OUT, path.slice(6));
  if (path.startsWith('/node_modules/')) return join(MODULES, path.slice(14));
  return join(ROOT, path);
}

/** A page with the figures, which is closed again after `use`. */
async function onPage(use) {
  const { chromium } = await import('playwright');
  const server = http.createServer((request, response) => {
    const path = file(request.url);
    if (!path || !fs.existsSync(path)) return response.writeHead(404).end();
    response.writeHead(200, { 'content-type': TYPES[extname(path)] ?? 'application/octet-stream' });
    if (extname(path) === '.ts') return response.end(stripTypeScriptTypes(fs.readFileSync(path, 'utf8'), { mode: 'transform' }));
    fs.createReadStream(path).pipe(response);
  });
  await new Promise((ready) => server.listen(0, '127.0.0.1', ready));
  const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio', '--use-angle=d3d11', '--enable-gpu'] });
  try {
    const page = await browser.newPage({ viewport: { width: 300, height: 300 } });
    page.on('pageerror', (error) => console.error(String(error.stack ?? error).slice(0, 600)));
    await page.goto(`http://127.0.0.1:${server.address().port}/scripts/figures/look.html`);
    await page.waitForFunction('window.ready');
    await use(page);
  } finally {
    await browser.close();
    server.close();
  }
}

const value = (text) => (/^(true|false)$/.test(text) ? text === 'true' : Number.isNaN(+text) ? text : +text);
const read = (text) => Object.fromEntries(text.split(',').map((pair) => pair.split('=')).map(([key, text]) => [key, value(text)]));

/** The portrait of the interface, without a ground behind it. */
const face = (out, shot, options = 'azimuth=-28') =>
  onPage(async (page) => {
    const [who, clip, frame] = shot.split(':');
    const url = await page.evaluate(([w, c, f, o]) => window.face(w, c, f, o), [who, clip, +frame, read(options)]);
    fs.writeFileSync(out, Buffer.from(url.split(',')[1], 'base64'));
    console.log(out);
  });

const draw = (out, azimuth, ...rows) =>
  onPage(async (page) => {
    const options = rows[0].includes(':') ? {} : read(rows.shift());
    const strips = [];
    for (const row of rows) {
      const [who, clip, wanted] = row.split(':');
      let frames = wanted.split(',').map(Number);
      if (wanted[0] === '*') {
        const [count, last] = [+wanted.slice(1), await page.evaluate(([w, c]) => window.dur(w, c), [who, clip])];
        frames = Array.from({ length: count }, (_, i) => Math.round((i * last) / (count - 1)));
      }
      const url = await page.evaluate(([w, c, f, a, o]) => window.sheet(w, c, f, a, o), [who, clip, frames, +azimuth, options]);
      const strip = `${out}.${strips.length}.jpg`;
      fs.writeFileSync(strip, Buffer.from(url.split(',')[1], 'base64'));
      strips.push(strip);
    }
    execFileSync('ffmpeg', ['-y', '-v', 'error', ...strips.flatMap((strip) => ['-i', strip]), '-filter_complex', strips.length > 1 ? `vstack=${strips.length}` : 'null', '-frames:v', '1', '-update', '1', '-q:v', '3', out]);
    strips.forEach((strip) => fs.unlinkSync(strip));
    console.log(out);
  });

if (what === 'make') await make(...args);
else if (what === 'draw') await draw(...args);
else if (what === 'face') await face(...args);
else throw new Error('make, draw or face, see the top of this file');
