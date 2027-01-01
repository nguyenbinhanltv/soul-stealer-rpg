import { strict as assert } from 'node:assert';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import validator from 'gltf-validator';
import { it } from 'vitest';
import { ASSET_DIR, describe, io } from '../scripts/assets/lib.mjs';

// Models made for the open world after the snapshot. The UE5 build does not have them.
const later = ['bearing', 'transu', 'vophu', 'sword-m', 'sword-f', 'fist-m', 'fist-f', 'seal-m', 'seal-f'].map((name) => name + '.glb');

// This snapshot has no quoted fields. Fail on a format change instead of guessing.
// The bell carries four signs where it had characters, the fox got toes, a coat in rows and another leap, the toad lids, horns and warts, and the dragon and the umbrella new colours in their eyes, so their rows were written anew.
it('matches all 09d97f4 GLBs, including the exact skin warnings and their parents', async () => {
  const rows = readFileSync('docs/ue5/assets-09d97f4.csv', 'utf8').trim().split(/\r?\n/).slice(1);
  const present = readdirSync(ASSET_DIR).filter(f => f.endsWith('.glb')).sort();
  for (const file of later) assert(present.includes(file), file);
  const files = present.filter(f => !later.includes(f));
  assert.equal(files.length, 25);
  assert.deepEqual(rows.map(row => row.split(',')[1]).sort(), files);
  let bytes = 0, clips = 0, warnings = 0;

  for (const row of rows) {
    const fields = row.split(',');
    assert.equal(fields.length, 14);
    const [id, file, size, tris, draws, joints, count, errors, code, pointer, parent, transform, channels, hash] = fields;
    assert.equal(file, id + '.glb');
    const asset = await describe(file);
    assert.equal(asset.sha256, hash, file);
    assert.deepEqual([asset.bytes, asset.triangles, asset.drawCalls, asset.bones.length, Object.keys(asset.clips).length],
      [size, tris, draws, joints, count].map(Number), file);
    bytes += asset.bytes;
    clips += Object.keys(asset.clips).length;

    const data = readFileSync(join(ASSET_DIR, file));
    const { issues } = await validator.validateBytes(new Uint8Array(data), { maxIssues: 0 });
    assert.equal(issues.numErrors, 0, file);
    assert.equal(Number(errors), 0, file);
    const locations = issues.messages.filter(m => m.severity === 1).map(m => [m.code, m.pointer]);
    assert.deepEqual(locations, code ? [[code, pointer]] : [], file);
    warnings += issues.numWarnings;
    if (!code) continue;
    assert.equal(code, 'NODE_SKINNED_MESH_NON_ROOT', file);
    const { json } = await io.binaryToJSON(data);
    const mesh = Number(pointer.split('/').at(-1));
    const index = json.nodes.findIndex(node => node.children?.includes(mesh));
    const node = json.nodes[index];
    assert.equal(node?.name, parent, file);
    assert(json.scenes[json.scene ?? 0].nodes.includes(index), file);
    assert.equal(transform, 'Không khai báo');
    for (const key of ['matrix', 'scale', 'rotation', 'translation']) assert(!(key in node), file);
    const targets = (json.animations ?? []).flatMap(a => a.channels).filter(c => c.target.node === index);
    assert.equal(targets.length, 0, file);
    assert.equal(Number(channels), 0, file);
  }
  assert.deepEqual({ bytes, clips, warnings }, { bytes: 20873556, clips: 135, warnings: 13 });
}, 60_000);
