// Verify the inputs to the shader. This does not measure fragment colour or bloom.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const [folder, log] = process.argv.slice(2);
const meta = JSON.parse(readFileSync(join(folder, 'source.json')));
const ref = JSON.parse(readFileSync('docs/ue5/ordinary-12345.json'));
assert.equal(meta.revision, ref.revision);
assert.equal(meta.rules, ref.rules);
assert.equal(meta.idBoundary, 'title');
const web = readFileSync(join(folder, 'frames.ndjson'), 'utf8').trim().split(/\r?\n/).map(s => JSON.parse(s));
const raw = readFileSync(log, 'utf8');
assert.deepEqual([meta.frames, web.length, raw.split('Pond match checks complete').length], [275, 275, 2]);
const rounds = raw.split(/Pond result \d+ tick \d+ hp /);
assert.equal(rounds.length, 4);
const keys = ['glow', 'aura', 'clock'];
for (const round of [0, 2]) {
  const samples = [...rounds[round].matchAll(/Pond steel ([^\r\n]+)/g)].map(m => m[1].trim().split(/\s+/).map(Number));
  assert.equal(samples.length, 550);
  const max = [0, 0, 0];
  samples.forEach(([tick, slot, ...values], i) => {
    const frame = web[i >> 1];
    assert.deepEqual([tick, slot, values.length], [frame.tick, i % 2, keys.length]);
    const expected = frame.steel[slot];
    values.forEach((value, k) => {
      const error = Math.abs(value - expected[k]);
      assert.ok(error < 1e-6, JSON.stringify({ round, tick, slot, key: keys[k], value, expected: expected[k] }));
      max[k] = Math.max(error, max[k]);
    });
  });
  console.log(JSON.stringify({ round, samples: samples.length, max }));
}
