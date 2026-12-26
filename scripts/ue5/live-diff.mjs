// Full pose markers in the arena during the measured 60 Hz training round.
import { strict as assert } from 'node:assert';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Matrix4 } from 'three';
import { fromComponent, group, record, sourcePose } from './pose-metrics.mjs';
import { centimeters, difference } from './space.mjs';

const [folder, log] = process.argv.slice(2);
const input = readFileSync(log, 'utf8');
const meta = JSON.parse(readFileSync(join(folder, 'source.json')));
const baseline = JSON.parse(readFileSync('docs/ue5/ordinary-12345.json'));
assert.equal(meta.revision, baseline.revision);
assert.equal(meta.rules, baseline.rules);
const web = readFileSync(join(folder, 'frames.ndjson'), 'utf8').trim().split(/\r?\n/).map(s => JSON.parse(s));
assert.deepEqual([meta.ticks, meta.frames, web.length, web.at(-1).tick], [268, 275, 275, 268]);
const keys = ['root', 'hand_R', 'hand_L', 'socket_hand_R', 'socket_hand_L', 'socket_sheath',
  'socket_blade_base', 'socket_blade_tip'];
const records = [...input.matchAll(/Pond live (\[[^\r\n]+\])/g)].map(m => JSON.parse(m[1]));
assert.equal(records.length, web.length * 2);
const report = {};
for (const test of [0, 2]) {
  const rows = records.filter(row => row[0] === test);
  assert.equal(rows.length, web.length);
  const metrics = {}, actions = {};
  let first = null;
  web.forEach(({ tick, action, alpha, bones }, i) => {
    const [, t, blend, ...data] = rows[i];
    assert.deepEqual([t, blend, data.length, bones.length], [tick, alpha, keys.length, keys.length]);
    for (const [j, key] of keys.entries()) {
      const { pose, residual } = sourcePose(centimeters(new Matrix4().fromArray(bones[j])));
      const actual = fromComponent(k => data[j][k]);
      const error = { ...difference(pose, actual), residual };
      const category = group(key);
      record(metrics, category, key, action, tick, error);
      record(actions[action] ??= {}, category, key, action, tick, error);
      if (!first && metrics[category].failures) first = { tick, frame: i + 1, action, key, ...error };
    }
  });
  console.log('Match', test, 'first', JSON.stringify(first));
  for (const [category, result] of Object.entries(metrics)) {
    console.log(category, result.count, 'failed', result.failures, 'cm', result.cm.value.toFixed(6),
      'degrees', result.degrees.value.toFixed(6), 'tick', result.cm.frame, result.degrees.frame);
  }
  report[test] = { metrics, actions, first };
}
writeFileSync(log + '.live.json', JSON.stringify(report, null, 2) + '\n');
assert.equal(input.split('Pond match checks complete').length, 2);
assert(!/Pond match stopped|Failed to compile Material|Fatal error/i.test(input));
assert.deepEqual(report[0], report[2]);
assert.equal(report[0].first, null);
