/**
 * Everything that an array master writes with, see src/render/vfx/array: what is cut into the ground, and ink, mist and dust that have been
 * simulated. It takes about a quarter of an hour.
 *
 *   node scripts/blender/array/build.mjs [work folder] [only these, by name, comma separated]
 *
 * It needs `blender` (5.3) and `cwebp` on the path. The simulations stay in the work folder, and whatever is there already is not made
 * again. Which row of ink.webp belongs to which of them stands in src/render/vfx/array/index.ts, the sizes of carved.webp in
 * src/render/vfx/plates.ts.
 */
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { blender, both, dust, rows, save } from '../sheets.mjs';

const here = import.meta.dirname;
const target = join(here, '../../../src/render/vfx/array');
const recipes = JSON.parse(readFileSync(join(here, 'recipes.json'), 'utf8'));
const [folder = 'artifacts/array', names = ''] = process.argv.slice(2);
const work = resolve(folder);
const wanted = (name) => !names || names.split(',').includes(name);
mkdirSync(work, { recursive: true });

const WIDE = 2048;
const TILE = 256;
const SIDE = 512;
const raw = (name) => join(work, `${name}.raw`);

const jobs = [
  ['relief', () => blender(join(here, 'relief.py'), { name: 'relief', side: SIDE, fine: 2, middle: 1.86, small: 1.86, great: 3.06, wide: 0.62, high: 1.24, out: raw('relief') })],
  ...Object.entries(recipes).map(([name, recipe]) => [name, dust(work, name, recipe, TILE)]),
];
await both(jobs.filter(([name]) => wanted(name) && !existsSync(raw(name))));

if (existsSync(raw('relief'))) save(join(target, 'carved.webp'), SIDE, SIDE * 4, readFileSync(raw('relief')), 82, 90);
if (Object.keys(recipes).every((name) => existsSync(raw(name)))) {
  const { sheet, height } = rows(work, recipes, WIDE, TILE);
  save(join(target, 'ink.webp'), WIDE, height, sheet, 72, 78);
}
