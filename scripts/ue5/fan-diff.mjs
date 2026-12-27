// Compare the two flying weapons separately from the katana and hand sockets.
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Matrix4 } from 'three';
import { fromComponent, record } from './pose-metrics.mjs';
import { centimeters, difference } from './space.mjs';

const [folder, log] = process.argv.slice(2);
const meta = JSON.parse(readFileSync(join(folder, 'source.json')));
const baseline = JSON.parse(readFileSync('docs/ue5/ordinary-12345.json'));
assert.equal(meta.revision, baseline.revision);
assert.equal(meta.rules, baseline.rules);
assert.equal(meta.idBoundary, 'title', 'capture must preserve run ID boundary');
const web = readFileSync(join(folder, 'frames.ndjson'), 'utf8').trim().split(/\r?\n/).map(s => JSON.parse(s));
const input = readFileSync(log, 'utf8');
const rows = [...input.matchAll(/Pond fan (\[[^\r\n]+\])/g)].map(m => JSON.parse(m[1]));
assert.equal(input.split('Pond match checks complete').length, 2);
assert.deepEqual([meta.frames, web.length, rows.length], [275, 275, 550]);
const report = [];
for (const run of [0, 2]) {
  const frames = rows.filter(row => row[0] === run);
  assert.equal(frames.length, web.length);
  const metrics = {};
  let first = null;
  web.forEach(({ tick, alpha, fan, action }, i) => {
    const [, step, blend, ...poses] = frames[i];
    assert.deepEqual([step, blend, fan.length, poses.length], [tick, alpha, 2, 2]);
    for (let j = 0; j < 2; j++) {
      const expected = centimeters(new Matrix4().fromArray(fan[j]));
      const actual = fromComponent(k => poses[j][k]);
      const error = difference(expected, actual);
      record(metrics, 'blade', j === 0 ? 'slash' : 'pierce', action, tick, error);
      if (!first && (metrics.blade.failures || error.scale > 1e-4)) first = { tick, j, ...error };
    }
  });
  report.push({ metrics, first });
  console.log(run, JSON.stringify(report.at(-1)));
}
writeFileSync(log + '.fan.json', JSON.stringify(report, null, 2) + '\n');
assert.deepEqual(report[0], report[1]);
assert.equal(report[0].first, null);
