// Bake the same canvas strokes and the actual Three petal used by createLotuses.
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { build } from 'vite';
import { chromium } from 'playwright';

const folder = process.argv[2];
const entry = resolve('src/render/vfx/lotuses.ts');
const bundle = await build({
  configFile: false, publicDir: false, logLevel: 'error',
  plugins: [{
    name: 'bake-gifts',
    transform(code, id) {
      if (id.replaceAll('\\', '/') !== entry.replaceAll('\\', '/')) return;
      return code + `
        export function bake() {
          const texture = drawSigns();
          const shape = petalShape();
          const values = name => Array.from(shape.getAttribute(name).array);
          return {
            png: texture.image.toDataURL('image/png'),
            width: texture.image.width, height: texture.image.height, ids: SIGNS,
            colors: BLESSING_ORDER.map(id => BLESSING_COLORS[id].toArray()),
            position: values('position'), normal: values('normal'), index: Array.from(shape.getIndex().array),
          };
        }
      `;
    },
  }],
  build: {
    lib: { entry, name: 'LotusArt', formats: ['iife'] },
    write: false, target: 'chrome110', minify: false,
  },
});
const output = (Array.isArray(bundle) ? bundle[0] : bundle).output;
const script = output.find(f => f.type === 'chunk');
assert(script && output.length === 1);
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM });
try {
  const page = await browser.newPage();
  await page.route('**/*', route => route.abort());
  await page.addScriptTag({ content: script.code });
  const { png, ...model } = await page.evaluate(() => LotusArt.bake());
  assert.equal(model.width, 11 * 128);
  assert.equal(model.height, 128);
  assert.equal(model.position.length, 63 * 3);
  assert.equal(model.normal.length, model.position.length);
  assert.equal(model.index.length, 96 * 3);
  assert.equal(model.colors.length, 8);
  assert(png.startsWith('data:image/png;base64,'));
  writeFileSync(join(folder, 'GiftSigns.png'), Buffer.from(png.split(',')[1], 'base64'), { flag: 'wx' });
  writeFileSync(join(folder, 'Lotus.json'), JSON.stringify(model) + '\n', { flag: 'wx' });
} finally {
  await browser.close();
}
