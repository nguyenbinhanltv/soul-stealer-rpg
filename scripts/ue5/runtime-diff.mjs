// Compare socket transforms read *from the live component*, also in cooked builds.
import assert from 'node:assert/strict';
import { createReadStream, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
import { Matrix4 } from 'three';
import { MANIFEST } from '../assets/lib.mjs';
import { fromComponent, group, record, sourcePose } from './pose-metrics.mjs';
import { centimeters, difference } from './space.mjs';

const folder = process.argv[2];
const files = readdirSync(folder);
const manifest = JSON.parse(readFileSync(MANIFEST, 'utf8'));
const base = ['root', 'hand_R', 'hand_L'];
const ronin = [...base, 'socket_hand_R', 'socket_hand_L', 'socket_sheath', 'socket_blade_base', 'socket_blade_tip'];

async function compare(file, source, id, keys, expected) {
  const metrics = {}, rows = new Map();
  for (const line of readFileSync(join(folder, file), 'utf8').trimEnd().split(/\r?\n/)) {
    const [clip, frame, ...samples] = JSON.parse(line);
    assert.ok(Number.isInteger(frame) && frame >= 0);
    const key = clip.toLowerCase() + '/' + frame;
    assert(!rows.has(key), 'duplicate ' + key);
    assert.equal(samples.length, keys.length, key);
    rows.set(key, samples);
  }
  assert.equal(rows.size, expected, file);
  let indices;
  const input = createReadStream(join('artifacts/ue5/u03', source + '.ndjson'));
  for await (const line of createInterface({ input, crlfDelay: Infinity })) {
    const entry = JSON.parse(line);
    if (!indices) {
      assert.equal(entry.id, id);
      assert.equal(entry.sha256, manifest.assets[id].sha256);
      assert.equal(entry.hz, 60);
      indices = keys.map(key => entry.bind.findIndex(n => n.name === key));
      assert(indices.every(i => i >= 0));
      continue;
    }
    const { clip, world, frame = entry.tick } = entry;
    const key = clip + '/' + frame;
    const samples = rows.get(key);
    assert(samples, 'missing ' + key);
    rows.delete(key);
    keys.forEach((bone, i) => {
      const data = samples[i];
      assert(data.length === 10 && data.every(Number.isFinite));
      const actual = fromComponent(j => data[j]);
      const { pose, residual } = sourcePose(centimeters(new Matrix4().fromArray(world[indices[i]])));
      record(metrics, group(bone), bone, clip, frame, { ...difference(pose, actual), residual });
    });
  }
  assert.equal(rows.size, 0, 'unexpected samples ' + file);
  for (const [kind, stats] of Object.entries(metrics)) {
    console.log(file, kind, stats.count, 'failed', stats.failures, 'max cm', stats.cm.value.toFixed(6),
      'degrees', stats.degrees.value.toFixed(6));
    if (stats.failures) process.exitCode = 1;
  }
  return metrics;
}

const result = {};
for (const [name, actor, keys, count] of [['ronin', 'ronin', ronin, 2008], ['husk', 'husk', base, 371],
  ['blends', 'ronin', ronin, 261]]) {
  const levels = files.filter(f => f.startsWith(name + '-') && f.endsWith('.ndjson'));
  assert(levels.length > 0, 'missing ' + name);
  for (let i = 0; i < levels.length; ++i) {
    const file = name + '-' + i + '.ndjson';
    result[file] = await compare(file, name, actor, keys, count);
  }
}
writeFileSync(join(folder, 'runtime-diff.json'), JSON.stringify(result, null, 2) + '\n');
