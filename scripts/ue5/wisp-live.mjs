// Read the full matrix from the packaged Wisp, including post-skin stretch.
// A row of an Unreal FMatrix is a column in this Three.js representation.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Matrix4 } from 'three';
import { readRig, sampleClips } from './rig.mjs';
import { centimeters } from './space.mjs';
import { record, verify } from './wisp-metrics.mjs';

const folder = process.argv[2];
const levels = readdirSync(folder).filter(f => /^wisp-\d+\.ndjson$/.test(f));
assert.ok(levels.length);
const rig = await readRig('wisp');
const turn = new Matrix4().makeRotationZ(-Math.PI * .5);
const inverse = turn.clone().invert();
const report = { sha256: rig.sha256, levels: [] };
for (let level = 0; level < levels.length; ++level) {
  const path = join(folder, 'wisp-' + level + '.ndjson');
  const [keys, ...rows] = readFileSync(path, 'utf8').trimEnd().split(/\r?\n/).map(x => JSON.parse(x));
  // FName spelling can be inherited from a prior engine registration.
  const names = keys.map(n => n.toLowerCase());
  assert.deepEqual([...names].sort(), rig.nodes.map(n => n.name).sort());
  const refs = names.map(name => rig.nodes.findIndex(n => n.name === name));
  const frames = new Map();
  for (const f of sampleClips(rig)) frames.set(f.clip + '/' + f.frame, f);
  assert.equal(rows.length, 437);
  const result = { frames: rows.length, joints: names.length };
  for (const [label, frame, ...flat] of rows) {
    const clip = label.toLowerCase();
    const key = clip + '/' + frame;
    const ref = frames.get(key);
    assert.ok(ref, key);
    assert.equal(flat.length, names.length * 12);
    names.forEach((bone, i) => {
      const data = [];
      for (let col = 0; col < 4; ++col) {
        const k = i * 12 + col * 3;
        data.push(flat[k], flat[k + 1], flat[k + 2], col === 3 ? 1 : 0);
      }
      const actual = new Matrix4().fromArray(data).premultiply(turn).multiply(inverse);
      const source = centimeters(new Matrix4().fromArray(ref.world[refs[i]]));
      record(result, source, actual, bone, clip, frame);
    });
    frames.delete(key);
  }
  assert.equal(frames.size, 0);
  report.levels.push(result);
}
writeFileSync(join(folder, 'wisp-live.json'), JSON.stringify(report, null, 2) + '\n', {flag: 'wx'});
report.levels.forEach((result, i) => verify('LOD ' + i, result, result.frames * result.joints));
