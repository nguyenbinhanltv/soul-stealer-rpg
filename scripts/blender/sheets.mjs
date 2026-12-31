/** What heavy/build.mjs and array/build.mjs have in common: it runs Blender, and puts what comes of it together into one picture. */
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const heavy = join(import.meta.dirname, 'heavy');

export const blender = (script, options) =>
  new Promise((done, failed) => {
    const child = spawn('blender', ['-b', '--factory-startup', '--python-exit-code', '1', '-P', script, '--', JSON.stringify(options)], { stdio: ['ignore', 'ignore', 'inherit'] });
    child.on('error', failed);
    child.on('exit', (code) => (code ? failed(new Error(`${script} ${options.name}: ${code}`)) : done()));
  });

/** One simulation and the pictures of it. What is there already is not made again. */
export const dust = (work, name, { simulate, light }, height) => async () => {
  const cache = join(work, name);
  if (!existsSync(join(cache, 'done.json'))) await blender(join(heavy, 'dust.py'), { name, folder: cache, ...simulate });
  await blender(join(heavy, 'light.py'), { name, folder: cache, out: join(work, `${name}.raw`), height, ...light, box: simulate.size, at: simulate.at });
};

/** Each of them uses every core for a while and one of them for longer, so two at a time are the quickest. */
export const both = async (jobs) => {
  const due = [...jobs];
  const worker = async () => {
    for (let job = due.shift(); job; job = due.shift()) {
      console.log(job[0]);
      await job[1]();
    }
  };
  await Promise.all([worker(), worker()]);
};

/** Pictures of all of them in rows, `unit` pixels high, those that are higher in as many of them as they need. */
export const rows = (work, all, wide, unit) => {
  let row = 0;
  const places = Object.entries(all).map(([name, { light }]) => {
    const across = wide / light.width;
    const tall = (light.height ?? unit) / unit;
    const first = row;
    row += Math.ceil(light.frames.length / across) * tall;
    return { name, across, tall, first, width: light.width, height: tall * unit, count: light.frames.length };
  });
  const sheet = Buffer.alloc(wide * row * unit * 4);
  for (const { name, across, tall, first, width, height, count } of places) {
    const tiles = readFileSync(join(work, `${name}.raw`));
    if (tiles.length !== count * width * height * 4) throw new Error(`${name}: ${tiles.length} bytes, which are not ${count} pictures`);
    for (let i = 0; i < count; i++) paste(sheet, wide, tiles, width, height, i * width * height * 4, (i % across) * width, (first + Math.floor(i / across) * tall) * unit);
    console.log(name, { row: first, across, tall, count });
  }
  return { sheet, height: row * unit };
};

export const paste = (all, wide, tile, width, height, skip, x, y) => {
  for (let row = 0; row < height; row++) tile.copy(all, ((y + row) * wide + x) * 4, skip + row * width * 4, skip + (row + 1) * width * 4);
};

/** `cwebp` reads neither raw bytes nor a stream, but it does read this. */
export const save = (out, width, height, data, quality, alpha) => {
  const file = `${out}.pam`;
  writeFileSync(file, Buffer.concat([Buffer.from(`P7\nWIDTH ${width}\nHEIGHT ${height}\nDEPTH 4\nMAXVAL 255\nTUPLTYPE RGB_ALPHA\nENDHDR\n`), data]));
  // Without -exact it would throw away the colour wherever there is no alpha, and that colour means something here.
  const { status, stderr } = spawnSync('cwebp', ['-quiet', '-exact', '-m', '6', '-q', `${quality}`, '-alpha_q', `${alpha}`, file, '-o', out], { encoding: 'utf8' });
  rmSync(file);
  if (status) throw new Error(stderr);
  console.log(out.split('/').at(-1), width, height, statSync(out).size);
};
