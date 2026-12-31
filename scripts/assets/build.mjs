// Rebuilds the 3D assets: Blender models -> optimised GLB -> manifest.json.
//
//   pnpm assets:build                    everything
//   pnpm assets:build --only ronin,husk  just these
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync } from 'node:fs';
import { cpus, tmpdir } from 'node:os';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { EXTTextureWebP } from '@gltf-transform/extensions';
import { dedup, prune, resample } from '@gltf-transform/functions';
import { findBlender } from './find-blender.mjs';
import { buildFigure, FIGURES } from '../figures/build.mjs';
import { buildBearing, buildRonin } from '../ronin/build.mjs';
import { buildTransu } from '../transu/build.mjs';
import { buildVophu } from '../vophu/build.mjs';
import { ASSET_DIR, CONTRACT, ROOT, describe, io, kb, writeManifest } from './lib.mjs';
import { lighten } from './lighten.mjs';

const { values } = parseArgs({ options: { only: { type: 'string' } } });
const names = values.only ? values.only.split(',') : Object.keys(CONTRACT);
const unknown = names.filter((n) => !CONTRACT[n]);
if (unknown.length) {
  console.error(`Unknown asset: ${unknown.join(', ')}. Known: ${Object.keys(CONTRACT).join(', ')}`);
  process.exit(2);
}

/** All fighters come from a finished figure and from clips in code; everything else is described in Blender scripts. */
const inCode = {
  ...{ ronin: buildRonin, bearing: buildBearing, vophu: buildVophu, transu: buildTransu },
  ...Object.fromEntries(FIGURES.map((name) => [name, (io) => buildFigure(io, name)])),
};
const blender = names.every((n) => inCode[n]) ? null : findBlender();
if (blender) console.log(`Blender ${blender.version} at ${blender.bin}`);
else if (names.some((n) => !inCode[n])) {
  console.error('Blender not found. Run scripts/setup.sh, or set BLENDER_BIN.');
  process.exit(1);
}
mkdirSync(ASSET_DIR, { recursive: true });
const work = mkdtempSync(join(tmpdir(), 'hon-kiem-assets-'));

function runBlender(name) {
  return new Promise((resolve, reject) => {
    const args = ['-b', '--factory-startup', '-P', join(ROOT, 'scripts/blender/build_assets.py'), '--', '--out', work, '--only', name];
    const child = spawn(blender.bin, args, { stdio: ['ignore', 'pipe', 'pipe'] });
    let output = '';
    child.stdout.on('data', (d) => (output += d));
    child.stderr.on('data', (d) => (output += d));
    child.on('error', reject);
    child.on('close', (code) => {
      if (code === 0 && existsSync(join(work, `${name}.glb`))) resolve(output);
      else reject(new Error(`Blender failed on ${name} (exit ${code}):\n${output.split('\n').slice(-40).join('\n')}`));
    });
  });
}

async function modelOf(name) {
  if (inCode[name]) return inCode[name](io);
  await runBlender(name);
  const doc = await io.read(join(work, `${name}.glb`));
  const picture = join(work, `${name}.webp`);
  if (existsSync(picture)) wear(doc, name, picture);
  return doc;
}

/** A model that is painted finds its picture next to it. */
function wear(doc, name, file) {
  doc.createExtension(EXTTextureWebP).setRequired(true);
  const picture = doc.createTexture(name).setImage(new Uint8Array(readFileSync(file))).setMimeType('image/webp');
  for (const material of doc.getRoot().listMaterials()) material.setBaseColorTexture(picture);
}

async function buildOne(name) {
  const started = Date.now();
  const doc = await modelOf(name);
  await doc.transform(
    dedup(),
    // Sockets and anchors are empty leaf nodes, and extras carry blade measurements.
    prune({ keepLeaves: true, keepExtras: true, keepAttributes: true }),
    resample(),
    lighten(),
  );
  await io.write(join(work, `${name}.opt.glb`), doc);
  renameSync(join(work, `${name}.opt.glb`), join(ASSET_DIR, `${name}.glb`));
  const info = await describe(`${name}.glb`);
  console.log(
    `${name.padEnd(8)} ${String(info.triangles).padStart(6)} tris  ${kb(info.bytes).padStart(8)}  ` +
      `${Object.keys(info.clips).length} clips  ${((Date.now() - started) / 1000).toFixed(1)}s`,
  );
}

let failed = false;
try {
  // One Blender process per asset, a few at a time.
  const queue = [...names];
  const workers = Math.min(queue.length, Math.max(1, Math.floor(cpus().length / 2)));
  await Promise.all(
    Array.from({ length: workers }, async () => {
      for (let name = queue.shift(); name; name = queue.shift()) {
        try {
          await buildOne(name);
        } catch (error) {
          failed = true;
          console.error(error.message);
        }
      }
    }),
  );
  await writeManifest(blender && `Blender ${blender.version}`);
} finally {
  rmSync(work, { recursive: true, force: true });
}
if (failed) process.exit(1);
console.log('manifest.json updated');
