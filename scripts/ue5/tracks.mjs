import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { InterpolateDiscrete, InterpolateLinear } from 'three';
import { readRig, sampleClips } from './rig.mjs';

// Interchange GLTF yields (X, Z, Y) cm in component space. A single -90 degree
// actor yaw supplies the remaining conversion into the target arena basis.
function local(node, previous, actor) {
  const p = node.position, s = node.scale;
  // Wisp stretches its body along the vertical axis. Keep the three authored
  // scale channels, including squash in the bolt windup and in the death clip.
  if (actor === 'wisp' && node.name === 'body') {
    assert.ok(s.x === s.z && Math.min(s.x, s.y) > .5 && Math.max(s.x, s.y) < 1.3, 'Wisp body scale');
  } else assert.ok(s.x === s.y && s.y === s.z, node.name + ': nonuniform transform');
  assert.ok(Math.abs(node.quaternion.length() - 1) <= 1 / 32767, node.name + ': quaternion');
  const { x, y, z, w } = node.quaternion.clone().normalize();
  const q = [-x, -z, -y, w];
  if (previous && q.reduce((dot, v, i) => dot + v * previous[i + 3], 0) < 0) {
    for (let i = 0; i < 4; ++i) q[i] = -q[i];
  }
  const row = [100 * p.x, 100 * p.z, 100 * p.y, ...q, s.x, s.z, s.y];
  assert.ok(row.every(Number.isFinite) && Math.min(s.x, s.y, s.z) > 0, node.name);
  return row;
}

const folder = process.argv[2];
const { assets } = JSON.parse(readFileSync(join(folder, 'recipe.json'), 'utf8'));
const actors = assets.length === 1 && assets[0].id === 'wisp' ? ['wisp'] : ['ronin', 'husk'];
for (const id of actors) {
  const asset = assets.find(a => a.id === id);
  const rig = await readRig(id);
  assert.equal(asset.sha256, rig.sha256);
  const indexed = new Map();
  for (const clip of rig.animations) {
    const names = new Set(['root']);
    for (const track of clip.tracks) {
      const [name, channel] = track.name.split('.');
      assert.ok(asset.joints.includes(name) && ['position', 'quaternion', 'scale'].includes(channel), track.name);
      assert.ok(track.times.every(t => Math.abs(60 * t - Math.round(60 * t)) < 0.0001), clip.name);
      // A non-constant STEP channel would need a discrete playback path.
      const mode = track.getInterpolation();
      assert.ok(mode === InterpolateLinear || (mode === InterpolateDiscrete &&
        track.values.every((v, i) => v === track.values[i % track.getValueSize()])), track.name);
      names.add(name);
    }
    indexed.set(clip.name, [...names].map(name => rig.part(name)));
  }
  assert.equal(indexed.size, Object.keys(asset.clips).length);
  const output = join(folder, 'Derived', id + '.tracks');
  let current, keys;
  for (const { clip, frame } of sampleClips(rig)) {
    if (clip !== current) {
      assert.ok(Object.hasOwn(asset.clips, clip));
      current = clip;
      keys = Object.fromEntries(indexed.get(clip).map(n => [n.name, []]));
    }
    for (const node of indexed.get(clip)) {
      const rows = keys[node.name];
      assert.equal(rows.length, frame);
      rows.push(local(node, rows.at(-1), id));
    }
    if (frame === Math.round(asset.clips[clip] * 60)) {
      writeFileSync(output, JSON.stringify({ clip, frame, keys, sha256: rig.sha256 }) + '\n',
        { flag: clip === rig.animations[0].name ? 'wx' : 'a' });
    }
  }
}
