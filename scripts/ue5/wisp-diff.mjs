// Verify the Wisp at every authored 60 Hz frame. Nonuniform body scale is
// outside the joint chain at draw time. Never decompose its product into TRS.
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Matrix4 } from 'three';
import { record, verify } from './wisp-metrics.mjs';
import { io, ASSET_DIR } from '../assets/lib.mjs';
import { readRig, sampleClips, checkBind } from './rig.mjs';
import { fromComponent } from './pose-metrics.mjs';
import { centimeters } from './space.mjs';

const folder = process.argv[2];
const rig = await readRig('wisp');
const bind = checkBind(rig);
assert.ok(bind.maxCm < .1 && bind.maxDegrees < .1);
const [root, body, ...rest] = rig.nodes;
assert.equal(root.name, 'root');
assert.equal(body.name, 'body');
assert.equal(body.parent, root);
assert.ok(rest.every(n => n.parent !== root));
const model = (await io.read(join(ASSET_DIR, 'wisp.glb'))).getRoot();
const bones = model.listSkins()[0].listJoints();
// The component can carry body motion because the one joint above it
// has no skin weights. Fail closed if that stops being true.
for (const p of model.listMeshes()[0].listPrimitives()) {
  const ids = p.getAttribute('JOINTS_0').getArray(), weights = p.getAttribute('WEIGHTS_0').getArray();
  assert.equal(p.getAttribute('JOINTS_1'), null);
  ids.forEach((id, k) => { if (weights[k]) assert.notEqual(bones[id].getName(), 'root'); });
}
const frames = new Map();
for (const f of sampleClips(rig)) frames.set(f.clip + '/' + f.frame, f);
assert.equal(frames.size, 437);
const name = join(folder, 'wisp.poses');
const { joints, samples, hz, sha256, space } = JSON.parse(readFileSync(name + '.json', 'utf8'));
const bytes = readFileSync(name);
assert.equal(hz, 60);
assert.equal(sha256, rig.sha256);
assert.equal(space, 'local');
assert.equal(samples.length, 2 * frames.size);
assert.equal(bytes.length, (samples.length + 1) * joints.length * 80);
assert.deepEqual([...joints].sort(), rig.nodes.map(n => n.name).sort());

const report = { sha256, bind, frames: frames.size, RAW: {}, COMPRESSED: {} };
const seen = new Set();
for (const [i, [mode, clip, frame, time]] of samples.entries()) {
  assert.ok(mode === 'RAW' || mode === 'COMPRESSED');
  const key = clip + '/' + frame;
  const f = frames.get(key);
  assert.ok(f && Math.abs(f.time - time) < .00001);
  assert.ok(!seen.has(mode + key));
  seen.add(mode + key);
  const result = report[mode];
  const world = new Map();
  for (const [j, node] of rig.nodes.entries()) {
    const pos = ((i + 1) * joints.length + joints.indexOf(node.name)) * 80;
    const actual = fromComponent(k => bytes.readDoubleLE(pos + k * 8));
    if (node !== root) actual.premultiply(world.get(node.parent));
    world.set(node, actual);
    const source = centimeters(new Matrix4().fromArray(f.world[j]));
    record(result, source, actual, node.name, clip, frame);
  }
}
writeFileSync(join(folder, 'wisp-diff.json'), JSON.stringify(report, null, 2) + '\n', { flag: 'wx' });
for (const mode of ['RAW', 'COMPRESSED']) verify(mode, report[mode], frames.size * joints.length);
