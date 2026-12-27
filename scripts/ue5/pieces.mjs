// Copy each indexed triangle once with the original winding, surface, normals,
// colours and UVs. Transforms are applied at display time as in actors/living.ts.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Document } from '@gltf-transform/core';
import { KHRMeshQuantization } from '@gltf-transform/extensions';
import { io } from '../assets/lib.mjs';

const dir = process.argv[2];
const one = process.argv[3] === '--onesword';
const expected = one ? 'db17a6b4557fe6588c510da6d567e602a137b033dda760a4596051ee27d2f219' : 'b446afb29a5a66a81dcfb24d0bf330b55da24aa3dd5ec33b32ce3abc998016a9';
const glb = readFileSync(join(dir, one ? 'Input/onesword.glb' : 'Input/blades.glb'));
assert.equal(createHash('sha256').update(glb).digest('hex'), expected);
const root = (await io.readBinary(glb)).getRoot();
const out = new Document(), scene = out.createScene('Steel'), buffer = out.createBuffer();
out.createExtension(KHRMeshQuantization).setRequired(true);
const materials = new Map(), forms = [], meshes = {};
const attrs = ['POSITION', 'NORMAL', 'TEXCOORD_0', 'COLOR_0'];
let total = 0;

function take(indices, prim) {
  const mat = prim.getMaterial().getName();
  if (!materials.has(mat)) materials.set(mat, out.createMaterial(mat));
  const ids = new Map(), flat = [];
  for (const i of indices) {
    if (!ids.has(i)) ids.set(i, ids.size);
    flat.push(ids.get(i));
  }
  const result = out.createPrimitive().setMaterial(materials.get(mat));
  for (const key of attrs) {
    const a = prim.getAttribute(key), size = a.getElementSize(), source = a.getArray();
    const values = new source.constructor(ids.size * size);
    for (const [src, dst] of ids) values.set(source.subarray(src*size, (src+1)*size), dst*size);
    const attr = out.createAccessor().setType(a.getType()).setNormalized(a.getNormalized()).setArray(values).setBuffer(buffer);
    result.setAttribute(key, attr);
    // Indexed attributes must still be bit-for-bit the source for each triangle corner.
    for (let i = 0; i < flat.length; i++) {
      for (let k = 0; k < size; k++) assert.equal(values[flat[i]*size+k], source[indices[i]*size+k]);
    }
  }
  assert(ids.size < 65536);
  return result.setIndices(out.createAccessor().setType('SCALAR').setArray(new Uint16Array(flat)).setBuffer(buffer));
}

const ids = one ? ['blade_one'] : ['slash', 'pierce', 'crush'].flatMap(
  family => [1, 2, 3].map(tier => 'blade_' + family + '_' + tier),
);
for (const id of ids) {
  const node = root.listNodes().find(o => o.getName() === id);
  const parts = node.getExtras().pieces ?? [];
  assert.equal(parts.length % 13, 0);
  assert(parts.every(Number.isFinite) && parts.length <= 9 * 13);
  const pieces = Array.from({ length: 1 + parts.length / 13 }, (_, k) => {
    const name = id + '_piece_' + k;
    const mesh = out.createMesh(name);
    scene.addChild(out.createNode(name).setMesh(mesh));
    meshes[name] = { surfaces: [], triangles: 0 };
    return mesh;
  });
  let count = 0;
  for (const prim of node.getMesh().listPrimitives()) {
    const values = prim.getIndices().getArray(), channel = prim.getAttribute('_PIECE');
    const groups = pieces.map(() => []);
    assert.equal(prim.getMode(), 4);
    for (let i = 0; i < values.length; i += 3) {
      const k = channel.getScalar(values[i]);
      assert.equal(k, channel.getScalar(values[i+1]));
      assert.equal(k, channel.getScalar(values[i+2]));
      groups[k].push(values[i], values[i+1], values[i+2]);
    }
    count += values.length / 3;
    for (const [k, indices] of groups.entries()) if (indices.length) {
      const part = take(indices, prim);
      pieces[k].addPrimitive(part);
      const info = meshes[pieces[k].getName()];
      info.surfaces.push(part.getMaterial().getName());
      info.triangles += indices.length / 3;
    }
  }
  for (const mesh of pieces) assert(meshes[mesh.getName()].triangles > 0);
  assert.equal(pieces.reduce((n,m) => n + meshes[m.getName()].triangles, 0), count);
  total += count;
  forms.push({ id, count, parts: pieces.slice(1).map((_, i) => parts.slice(i*13, i*13+13)) });
}
const binary = await io.writeBinary(out);
const check = (await io.readBinary(binary)).getRoot().listMeshes();
assert.equal(check.length, Object.keys(meshes).length);
for (const mesh of check) {
  const info = meshes[mesh.getName()];
  assert.equal(mesh.listPrimitives().reduce((n,p) => n + p.getIndices().getCount()/3, 0), info.triangles);
  // UE discards triangles whose vertices coincide when building LOD0.
  // Count exactly those, keeping them in the generated GLB too.
  info.visible = info.triangles;
  for (const p of mesh.listPrimitives()) {
    const ids = p.getIndices().getArray(), a = p.getAttribute('POSITION');
    for (let i = 0; i < ids.length; i += 3) {
      const corners = [0, 1, 2].map(k => a.getElement(ids[i + k], []).join(','));
      if (new Set(corners).size < 3) info.visible--;
    }
  }
  const positions = mesh.listPrimitives().map(p => p.getAttribute('POSITION'));
  const lows = positions.map(a => a.getMin([])), highs = positions.map(a => a.getMax([]));
  info.bounds = [
    ...[0, 2, 1].map(i => Math.min(...lows.map(v => v[i])) * 100),
    ...[0, 2, 1].map(i => Math.max(...highs.map(v => v[i])) * 100),
  ];
  assert.deepEqual(mesh.listPrimitives().map(p => p.getMaterial().getName()), info.surfaces);
}
function silhouette(name) {
  const node = root.listNodes().find(n => n.getName() === name);
  assert.equal(node.getMesh().listPrimitives().length, 1);
  const p = node.getMesh().listPrimitives()[0];
  const pos = p.getAttribute('POSITION'), uv = p.getAttribute('TEXCOORD_0'), k = p.getAttribute('_PIECE');
  assert.equal(p.getMode(), 4);
  const vertices = Array.from({ length: pos.getCount() }, (_, i) => {
    const [x,y,z] = pos.getElement(i, []), piece = k.getScalar(i);
    assert(z === 0 && (piece === 0 || (name === 'light_one' && piece === 1)));
    const row = [x, y, ...uv.getElement(i, []), piece].map(Math.fround);
    assert(row.every(Number.isFinite));
    return row;
  });
  const indices = Array.from(p.getIndices().getArray());
  assert(indices.length % 3 === 0 && indices.every(i => i < vertices.length));
  return { vertices, indices };
}
const extras = one ? { ghosts: silhouette('ghosts'), light: silhouette('light_one') } : {};
writeFileSync(join(dir, 'pieces.glb'), binary, { flag: 'wx' });
const digest = createHash('sha256').update(binary).digest('hex');
writeFileSync(join(dir, 'pieces.json'), JSON.stringify({ blades: expected, digest, forms, total, meshes, ...extras }) + '\n', { flag: 'wx' });
console.log('Blade parts:', check.length, 'meshes,', total, 'steel triangles');
