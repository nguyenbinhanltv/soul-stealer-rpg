import assert from 'node:assert/strict';
import { createReadStream, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
import { Matrix4 } from 'three';
import { fromComponent, group, record, sourcePose } from './pose-metrics.mjs';
import { centimeters, difference } from './space.mjs';

const folder = process.argv[2];
const path = (id, suffix) => join(folder, id + suffix);
function component(bytes, offset) {
  return fromComponent(i => bytes.readDoubleLE(offset + i * 8));
}

async function check(id) {
  const { sha256, joints, samples, hz } = JSON.parse(readFileSync(path(id, '.poses.json'), 'utf8'));
  const bytes = readFileSync(path(id, '.poses'));
  const stride = joints.length * 80;
  assert.equal(hz, 60);
  assert.equal(new Set(joints).size, joints.length);
  assert.equal(bytes.length, stride * (samples.length + 1));
  const result = { sha256, RAW: {}, COMPRESSED: {} };
  const stream = createReadStream(join(folder, '..', id + '.ndjson'));
  let index, count = 0;
  for await (const line of createInterface({ input: stream, crlfDelay: Infinity })) {
    const row = JSON.parse(line);
    if (!index) {
      assert.equal(row.id, id);
      assert.equal(row.sha256, sha256);
      assert.equal(row.hz, hz);
      const bones = row.bind.filter(n => n.inverse);
      assert.deepEqual(bones.map(n => n.name).sort(), [...joints].sort());
      index = joints.map(n => row.bind.findIndex(b => b.name === n));
      joints.forEach((name, i) => {
        const ref = centimeters(new Matrix4().fromArray(row.bind[index[i]].world));
        record(result, 'bind', name, 'bind', 0, difference(ref, component(bytes, i * 80)));
      });
      continue;
    }
    const { clip, frame, time, world } = row;
    const refs = index.map(i => sourcePose(centimeters(new Matrix4().fromArray(world[i]))));
    for (const mode of ['RAW', 'COMPRESSED']) {
      const pos = count + (mode === 'RAW' ? 0 : samples.length / 2);
      assert.deepEqual(samples[pos], [mode, clip, frame, time], id + '/' + clip + ' @' + frame);
      joints.forEach((name, i) => {
        const measured = component(bytes, (pos + 1) * stride + i * 80);
        const { pose, residual } = refs[i];
        record(result[mode], group(name), name, clip, frame, { ...difference(pose, measured), residual });
      });
    }
    ++count;
  }
  assert.ok(count > 0 && count * 2 === samples.length);
  return { frames: count, ...result };
}

const report = {};
for (const id of ['ronin', 'husk']) {
  const data = report[id] = await check(id);
  for (const [type, entries] of [['reference', { bind: data.bind }], ['RAW', data.RAW], ['COMPRESSED', data.COMPRESSED]]) {
    for (const [category, metric] of Object.entries(entries)) {
      console.log(id, type, category, metric.count, metric.failures, 'failed, max cm', metric.cm.value.toFixed(6),
        'max degrees', metric.degrees.value.toFixed(6));
      if (metric.failures) process.exitCode = 1;
    }
  }
}
writeFileSync(join(folder, 'pose-diff.json'), JSON.stringify(report, null, 2) + '\n');
