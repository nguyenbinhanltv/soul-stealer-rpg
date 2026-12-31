/**
 * Everything that a heavy fist moves, see src/render/vfx/heavy: dust is simulated, lit from six sides and stone is broken, all in Blender,
 * and what comes of it is put together into two pictures, smoke.webp and stone.webp. It takes about twenty minutes.
 *
 *   node scripts/blender/heavy/build.mjs [work folder] [only these, by name, comma separated]
 *
 * It needs `blender` (5.3) and `cwebp` on the path. The simulations stay in the work folder, a few gigabytes of them, and whatever is
 * there already is not made again. Which row of smoke.webp belongs to which of them stands in src/render/vfx/heavy/index.ts.
 */
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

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

const blender = (script, options) =>
  new Promise((done, failed) => {
    const child = spawn('blender', ['-b', '--factory-startup', '--python-exit-code', '1', '-P', join(here, script), '--', JSON.stringify(options)], { stdio: ['ignore', 'ignore', 'inherit'] });
    child.on('error', failed);
    child.on('exit', (code) => (code ? failed(new Error(`${script} ${options.name}: ${code}`)) : done()));
  });
const raw = (name) => join(work, `${name}.raw`);

/** Each of them uses every core for a while and one of them for longer, so two at a time are the quickest. */
const jobs = [
  ...Object.entries(dust).map(([name, { simulate, light }]) => async () => {
    const cache = join(work, name);
    if (!existsSync(join(cache, 'done.json'))) await blender('dust.py', { name, folder: cache, ...simulate });
    await blender('light.py', { name, folder: cache, out: raw(name), height: TILE, ...light, box: simulate.size, at: simulate.at });
  }),
  ...Object.entries(stone).map(([name, options]) => () => blender('stone.py', { name, out: raw(name), res: QUARTER, ...options })),
];
const due = [...Object.keys(dust), ...Object.keys(stone)].map((name, i) => [name, jobs[i]]).filter(([name]) => wanted(name) && !existsSync(raw(name)));
const worker = async () => {
  for (let job = due.shift(); job; job = due.shift()) {
    console.log(job[0]);
    await job[1]();
  }
};
await Promise.all([worker(), worker()]);

const paste = (all, tile, width, height, skip, x, y) => {
  for (let row = 0; row < height; row++) tile.copy(all, ((y + row) * WIDE + x) * 4, skip + row * width * 4, skip + (row + 1) * width * 4);
};
/** `cwebp` reads neither raw bytes nor a stream, but it does read this. */
const save = (name, height, data, quality, alpha) => {
  const file = join(work, `${name}.pam`);
  const out = join(target, `${name}.webp`);
  writeFileSync(file, Buffer.concat([Buffer.from(`P7\nWIDTH ${WIDE}\nHEIGHT ${height}\nDEPTH 4\nMAXVAL 255\nTUPLTYPE RGB_ALPHA\nENDHDR\n`), data]));
  // Without -exact it would throw away the colour wherever there is no alpha, and that colour means something here.
  const { status, stderr } = spawnSync('cwebp', ['-quiet', '-exact', '-m', '6', '-q', `${quality}`, '-alpha_q', `${alpha}`, file, '-o', out], { encoding: 'utf8' });
  rmSync(file);
  if (status) throw new Error(stderr);
  console.log(`${name}.webp`, WIDE, height, statSync(out).size);
};

let row = 0;
const rows = Object.entries(dust).map(([name, { light }]) => {
  const across = WIDE / light.width;
  const first = row;
  row += Math.ceil(light.frames.length / across);
  return { name, across, first, width: light.width, count: light.frames.length };
});
const smoke = Buffer.alloc(WIDE * row * TILE * 4);
for (const { name, across, first, width, count } of rows) {
  const tiles = readFileSync(raw(name));
  if (tiles.length !== count * width * TILE * 4) throw new Error(`${name}: ${tiles.length} bytes, which are not ${count} pictures`);
  for (let i = 0; i < count; i++) paste(smoke, tiles, width, TILE, i * width * TILE * 4, (i % across) * width, (first + Math.floor(i / across)) * TILE);
  console.log(name, { row: first, across, count });
}
save('smoke', row * TILE, smoke, 72, 75);

// Blender's pictures begin with their lowest line.
const turned = (picture) => Buffer.concat(Array.from({ length: QUARTER }, (_, r) => picture.subarray((QUARTER - 1 - r) * QUARTER * 4, (QUARTER - r) * QUARTER * 4)));
// The fourth quarter is free: whole ground, which weighs nothing.
const broken = Buffer.alloc(WIDE * WIDE * 4, Buffer.from([128, 128, 128, 255]));
for (const [i, name] of Object.keys(stone).entries()) paste(broken, turned(readFileSync(raw(name))), QUARTER, QUARTER, 0, (i % 2) * QUARTER, (i >> 1) * QUARTER);
save('stone', WIDE, broken, 66, 70);
