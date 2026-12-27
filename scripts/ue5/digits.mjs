// Render the pinned source after its private 800 face replaces the fallback.
import { createHash } from 'node:crypto';
import { writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { build } from 'vite';

const root = fileURLToPath(new URL('../../', import.meta.url));
const out = process.argv[2];
if (!out) throw new Error('Expected a fresh output directory');
const entry = resolve(root, 'src/render/vfx/glyphs.ts');
const bundle = await build({
  root, configFile: false, logLevel: 'error', publicDir: false,
  build: { write: false, lib: { entry, formats: ['iife'], name: 'PondDigits' } },
});
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM });
try {
  const page = await browser.newPage({ offline: true });
  await page.addScriptTag({ content: (Array.isArray(bundle) ? bundle[0] : bundle).output[0].code });
  await page.evaluate(() => { window.pondDigits = window.PondDigits.createGlyphs(); });
  await page.waitForFunction(() => window.pondDigits.texture.version >= 3, null, { timeout: 10000 });
  const data = await page.evaluate(() => {
    const glyphs = window.pondDigits;
    const canvas = glyphs.texture.image;
    const { width, height } = canvas;
    const image = canvas.getContext('2d').getImageData(0, 0, width, height).data;
    const coverage = Array.from(glyphs.advance, (_, i) => {
      let face = 0, edge = 0;
      for (let y = 0; y < height; y++) {
        for (let x = i * 100; x < (i + 1) * 100; x++) {
          const j = (y * width + x) * 4;
          if (image[j] > 127) face++;
          else if (image[j + 1] > 127) edge++;
        }
      }
      return { face, edge };
    });
    const png = canvas.toDataURL().split(',')[1];
    glyphs.dispose();
    return { width, height, png, coverage, advance: [...glyphs.advance] };
  });
  const { png, ...metadata } = data;
  const bytes = Buffer.from(png, 'base64');
  await writeFile(resolve(out, 'Digits.png'), bytes, { flag: 'wx' });
  console.log(JSON.stringify({ ...metadata, sha256: createHash('sha256').update(bytes).digest('hex') }));
} finally {
  await browser.close();
}
