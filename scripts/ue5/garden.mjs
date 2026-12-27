// Match assets.anchors() and the per-variant variation in world/foliage.ts.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Quaternion, Vector3 } from 'three';
import { io } from '../assets/lib.mjs';

const root = process.argv[2];
const scene = readFileSync(join(root, 'Input/diorama.glb'));
const recipe = JSON.parse(readFileSync(join(root, 'recipe.json')));
assert.equal(createHash('sha256').update(scene).digest('hex'), recipe.assets.find(a => a.id === 'diorama').sha256);
const nodes = (await io.readBinary(scene)).getRoot().listNodes();
const vary = (i, salt) => {
  const v = Math.sin(i * 127.1 + salt * 311.7) * 43758.5453;
  return v - Math.floor(v);
};
const trees = nodes.filter(n => n.getName().startsWith('anchor_tree_'))
  .sort((a, b) => a.getName().localeCompare(b.getName()))
  .map((n, index) => {
    const forward = new Vector3(0, 0, 1).applyQuaternion(new Quaternion(...n.getWorldRotation()));
    const [x, y, z] = n.getWorldTranslation();
    const yaw = Math.atan2(forward.x, forward.z);
    const scale = n.getWorldScale()[0];
    const i = index >> 1;
    const row = [x, y, z, yaw, scale, vary(i, 1), vary(i, 2), vary(i, 3)];
    assert(row.every(Number.isFinite) && scale > 0);
    return row;
  });
assert.equal(trees.length, 14);
writeFileSync(join(root, 'anchors.json'), JSON.stringify(trees) + '\n');
