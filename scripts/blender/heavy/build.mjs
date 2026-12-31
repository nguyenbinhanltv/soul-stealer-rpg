/**
 * Everything that a heavy fist moves, see src/render/vfx/heavy: dust is simulated, lit from six sides and stone is broken, all in Blender,
 * and what comes of it is put together into two pictures, smoke.webp and stone.webp. It takes about twenty minutes.
 *
 *   node scripts/blender/heavy/build.mjs [work folder] [only these, by name, comma separated]
 *
 * It needs `blender` (5.3) and `cwebp` on the path. The simulations stay in the work folder, a few gigabytes of them, and whatever is
 * there already is not made again. Which row of smoke.webp belongs to which of them stands in src/render/vfx/heavy/index.ts.
 */
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { blender, both, dust as simulated, paste, rows, save } from '../sheets.mjs';

const here = import.meta.dirname;
const target = join(here, '../../../src/render/vfx/heavy');
const { dust, stone } = JSON.parse(readFileSync(join(here, 'recipes.json'), 'utf8'));
const [folder = 'artifacts/heavy', names = ''] = process.argv.slice(2);
const work = resolve(folder);
const wanted = (name) => !names || names.split(',').includes(name);
mkdirSync(work, { recursive: true });

const WIDE = 2048;
const TILE = 256;
const QUARTER = 1024;

const raw = (name) => join(work, `${name}.raw`);

const jobs = [
  ...Object.entries(dust).map(([name, recipe]) => [name, simulated(work, name, recipe, TILE)]),
  ...Object.entries(stone).map(([name, options]) => [name, () => blender(join(here, 'stone.py'), { name, out: raw(name), res: QUARTER, ...options })]),
];
await both(jobs.filter(([name]) => wanted(name) && !existsSync(raw(name))));

const smoke = rows(work, dust, WIDE, TILE);
save(join(target, 'smoke.webp'), WIDE, smoke.height, smoke.sheet, 72, 75);

// Blender's pictures begin with their lowest line.
const turned = (picture) => Buffer.concat(Array.from({ length: QUARTER }, (_, r) => picture.subarray((QUARTER - 1 - r) * QUARTER * 4, (QUARTER - r) * QUARTER * 4)));
// The fourth quarter is free: whole ground, which weighs nothing.
const broken = Buffer.alloc(WIDE * WIDE * 4, Buffer.from([128, 128, 128, 255]));
for (const [i, name] of Object.keys(stone).entries()) paste(broken, WIDE, turned(readFileSync(raw(name))), QUARTER, QUARTER, 0, (i % 2) * QUARTER, (i >> 1) * QUARTER);
save(join(target, 'stone.webp'), WIDE, WIDE, broken, 66, 70);
