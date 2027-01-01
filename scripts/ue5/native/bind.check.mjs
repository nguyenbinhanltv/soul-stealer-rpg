import { strict as assert } from 'node:assert';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Matrix4, Vector3 } from 'three';
import { it } from 'vitest';
import { ASSET_DIR, io } from '../../assets/lib.mjs';
import { checkBind } from '../rig.mjs';

// Reconstruct the source position from its joint weights at rest, without touching the GLB.
// Counts cover the source attributes, before any split or LOD generation by Unreal.
function inspect(mesh) {
  const id = mesh.getName(), skin = mesh.getSkin(), inverses = skin.getInverseBindMatrices();
  const bind = skin.listJoints().map((node, i) => ({
    name: node.getName(), world: node.getWorldMatrix(), inverse: inverses.getElement(i, []),
  }));
  assert.equal(inverses.getCount(), bind.length, id);
  const { joints, maxCm, maxDegrees } = checkBind({ id, bind });
  const palette = bind.map(({ world, inverse }) =>
    new Matrix4().fromArray(world).multiply(new Matrix4().fromArray(inverse)));
  assert.deepEqual(mesh.getWorldMatrix(), new Matrix4().toArray(), id);
  const vertex = new Vector3(), term = new Vector3(), result = new Vector3();
  const indices = [], weights = [], pos = [];
  const active = new Set();
  let vertices = 0, maxVertexCm = 0, maxPrimitive = 0, influences = 0;
  for (const prim of mesh.getMesh().listPrimitives()) {
    const used = new Set();
    const p = prim.getAttribute('POSITION'), j = prim.getAttribute('JOINTS_0'), w = prim.getAttribute('WEIGHTS_0');
    assert(!prim.getAttribute('JOINTS_1') && !prim.getAttribute('WEIGHTS_1'), id);
    assert.equal(j.getCount(), p.getCount(), id);
    assert.equal(w.getCount(), p.getCount(), id);
    for (let i = 0; i < p.getCount(); i++) {
      vertex.fromArray(p.getElement(i, pos));
      j.getElement(i, indices);
      w.getElement(i, weights);
      let sum = 0, count = 0;
      result.setScalar(0);
      for (let k = 0; k < 4; k++) {
        const weight = weights[k], index = indices[k];
        assert(weight >= 0 && weight <= 1 && palette[index], id);
        if (weight === 0) continue;
        active.add(index);
        used.add(index);
        sum += weight;
        count++;
        result.addScaledVector(term.copy(vertex).applyMatrix4(palette[index]), weight);
      }
      assert(Math.abs(sum - 1) < 1e-5, id + ' weight sum ' + sum);
      influences = Math.max(influences, count);
      maxVertexCm = Math.max(maxVertexCm, result.distanceTo(vertex) * 100);
      vertices++;
    }
    maxPrimitive = Math.max(maxPrimitive, used.size);
  }
  assert(vertices > 0 && maxVertexCm <= .1, id + ' vertex residual ' + maxVertexCm);
  return { joints, vertices, active: active.size, maxPrimitive, influences, maxCm, maxDegrees, maxVertexCm };
}

it('reconstructs all source skins including the thirteen non-root meshes', async () => {
  const rows = readFileSync('docs/ue5/assets-09d97f4.csv', 'utf8').trim().split(/\r?\n/).slice(1);
  const results = {};
  for (const row of rows) {
    const [id, file, , , , count, , , warning] = row.split(',');
    if (!Number(count)) continue;
    assert.equal(warning, id === 'ronin' ? '' : 'NODE_SKINNED_MESH_NON_ROOT', id);
    const bytes = readFileSync(join(ASSET_DIR, file));
    assert.equal(createHash('sha256').update(bytes).digest('hex'), row.split(',').at(-1), id);
    const root = (await io.readBinary(new Uint8Array(bytes))).getRoot();
    const meshes = root.listNodes().filter(n => n.getSkin());
    assert.equal(meshes.length, 1, id);
    results[id] = inspect(meshes[0]);
    assert.equal(results[id].joints, Number(count), id);
  }
  assert.equal(Object.keys(results).length, 14);
  assert(results.ronin);
  assert.equal(Object.values(results).reduce((n, row) => n + row.vertices, 0), 161498);
  assert.deepEqual(Object.keys(results).filter(id => results[id].maxPrimitive > 64), ['fox', 'giant', 'ronin']);
  if (process.env.HK_BIND_REPORT === '1') console.table(results);
});
