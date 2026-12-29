// Shared by the asset build and the asset check.
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { NodeIO, VertexLayout } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { getBounds } from '@gltf-transform/functions';

export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
export const ASSET_DIR = join(ROOT, 'public/assets');
export const MANIFEST = join(ASSET_DIR, 'manifest.json');
export const CONTRACT = JSON.parse(readFileSync(join(ROOT, 'scripts/assets/contract.json'), 'utf8'));

/** Numbers of one sort lie side by side, because they pack better that way than vertex by vertex. */
export const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).setVertexLayout(VertexLayout.SEPARATE);

/** A file of clips has nothing in it that could be measured. */
const round = (n) => (Number.isFinite(n) ? Math.round(n * 1000) / 1000 : 0);

/** Everything the manifest records about one GLB. */
export async function describe(file) {
  const bytes = readFileSync(join(ASSET_DIR, file));
  const doc = await io.readBinary(new Uint8Array(bytes));
  const root = doc.getRoot();
  const joints = new Set(root.listSkins().flatMap((s) => s.listJoints().map((j) => j.getName())));
  let triangles = 0;
  let vertices = 0;
  let drawCalls = 0;
  for (const node of root.listNodes()) {
    for (const prim of node.getMesh()?.listPrimitives() ?? []) {
      const count = prim.getIndices()?.getCount() ?? prim.getAttribute('POSITION').getCount();
      triangles += count / 3;
      vertices += prim.getAttribute('POSITION').getCount();
      drawCalls += 1;
    }
  }
  const { min, max } = getBounds(root.listScenes()[0]);
  const clips = {};
  for (const animation of root.listAnimations()) {
    let seconds = 0;
    for (const sampler of animation.listSamplers()) {
      const times = sampler.getInput().getArray();
      seconds = Math.max(seconds, times[times.length - 1]);
    }
    clips[animation.getName()] = round(seconds);
  }
  return {
    file,
    bytes: bytes.length,
    sha256: createHash('sha256').update(bytes).digest('hex'),
    triangles,
    vertices,
    drawCalls,
    bounds: { min: min.map(round), max: max.map(round) },
    materials: root.listMaterials().map((m) => m.getName()).sort(),
    nodes: root.listNodes().map((n) => n.getName()).filter((n) => !joints.has(n)).sort(),
    bones: [...joints].sort(),
    clips,
  };
}

/** Rewrites the manifest from the GLB files that are on disk, atomically. Without a generator it keeps the one that is named there. */
export async function writeManifest(generator) {
  generator ||= JSON.parse(readFileSync(MANIFEST, 'utf8')).generator;
  const files = readdirSync(ASSET_DIR).filter((f) => f.endsWith('.glb')).sort();
  const assets = {};
  for (const file of files) assets[file.slice(0, -4)] = await describe(file);
  const manifest = { version: 1, generator, assets };
  const tmp = `${MANIFEST}.${process.pid}.tmp`;
  writeFileSync(tmp, `${JSON.stringify(manifest, null, 2)}\n`);
  renameSync(tmp, MANIFEST);
  return manifest;
}

export const kb = (bytes) => `${(bytes / 1024).toFixed(0)} KB`;
