// Report the manual-step browser probe separately from UE workload timings.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const folder = process.argv[2];
const read = name => readFileSync(join(folder, name), 'utf8');
const meta = JSON.parse(read('source.json'));
const ref = JSON.parse(readFileSync('docs/ue5/ordinary-12345.json'));
assert.equal(meta.revision, ref.revision);
assert.equal(meta.rules, ref.rules);
assert.equal(meta.idBoundary, 'title');
const frames = read('frames.ndjson').trim().split(/\r?\n/).map(line => JSON.parse(line));
assert.equal(meta.frames, 275);
assert.equal(frames.length, meta.frames);
assert.equal(frames.at(-1).tick, 268);
const passes = ['mirror', 'shadow', 'scene', 'bloom', 'grade'];
const counters = ['calls', 'triangles'];
const count = x => assert.ok(Number.isSafeInteger(x) && x >= 0);
const peaks = {};
let last = 0;
for (const { tick, render } of frames) {
  assert.ok(tick === last + 1 || (tick === last && [180, 206].includes(tick)));
  last = tick;
  assert.deepEqual(Object.keys(render.passes).sort(), [...passes].sort());
  assert.ok(Number.isFinite(render.submitMs) && render.submitMs >= 0);
  for (const key of ['textures', 'geometries']) count(render[key]);
  if (render.heapBytes !== null) count(render.heapBytes);
  for (const key of counters) {
    let sum = 0;
    for (const pass of passes) {
      const value = render.passes[pass][key];
      count(value);
      sum += value;
      peaks[pass] ??= {};
      peaks[pass][key] = Math.max(peaks[pass][key] ?? 0, value);
    }
    assert.equal(sum, render[key], key + ' at tick ' + tick);
  }
}
const max = key => frames.some(f => f.render[key] === null) ? null : Math.max(...frames.map(f => f.render[key]));
const durations = frames.map(f => f.render.submitMs).sort((a, b) => a - b);
console.log(JSON.stringify({
  ...meta, peaks, frameCallsMax: max('calls'), frameTrianglesMax: max('triangles'),
  texturesMax: max('textures'), geometriesMax: max('geometries'), jsHeapBytesMax: max('heapBytes'),
  // Includes JS and driver waits. No presentation, GPU duration or VRAM is inferred.
  manualStepP95Ms: durations[Math.ceil(0.95 * durations.length) - 1],
}, null, 2));
