// Print the report table for two runs of scripts/verify/profile.mjs.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import assert from 'node:assert/strict';

function summarize(folder) {
  const { frames, load, gc, errors } = JSON.parse(readFileSync(join(folder, 'timing.json')));
  assert.deepEqual(errors, []);
  assert.equal(frames.length, 115);
  const measured = frames.slice(10);
  const sum = values => values.reduce((total, value) => total + value, 0);
  const mean = values => sum(values) / values.length;
  const sorted = key => measured.map(frame => frame[key]).sort((a, b) => a - b);
  const ms = sorted('ms');
  const pauses = gc.map(([, us]) => us / 1000);
  const bytes = load.resources.reduce((total, [, size]) => total + size, load.html);
  const js = sum(load.resources.filter(([name]) => name.endsWith('.js')).map(([, , size]) => size));
  const peak = ['geometries', 'textures', 'programs'].map(key => sorted(key).at(-1));
  return {
    'Title payload / JS bytes': [bytes, js],
    'Title / full readiness in seconds': [load.title, load.ready].map(t => t ? (t / 1000).toFixed(2) : 'unmeasured'),
    'Mean / p99 frame in ms': [mean(ms), ms[Math.ceil(ms.length * 0.99) - 1]].map(t => t.toFixed(1)),
    'Mean FPS / 1% low': [mean(ms), mean(ms.slice(-Math.ceil(ms.length / 100)))].map(t => (1000 / t).toFixed(3)),
    'Median submission in ms': [sorted('cpu')[Math.floor(ms.length / 2)].toFixed(1)],
    'Mean calls / triangles': [mean(sorted('calls')).toFixed(2), Math.round(mean(sorted('tris')))],
    'Mean shadow triangles': [Math.round(mean(measured.map(f => f.passes.shadow.triangles)))],
    'Peak geometries / textures / programs': peak,
    'V8 GC events / total ms / maximum ms': [pauses.length, sum(pauses).toFixed(1), Math.max(0, ...pauses).toFixed(1)],
    'GC events over 5 ms': [pauses.filter(ms => ms > 5).length],
  };
}

const folders = process.argv.slice(2);
assert(folders.length >= 2, 'Pass at least two folders containing timing.json');
const results = folders.map(summarize);
const row = values => console.log('| ' + values.join(' | ') + ' |');
row(['Metric', ...folders]);
row(['---', ...folders.map(() => '---:')]);
for (const key of Object.keys(results[0])) row([key, ...results.map(r => r[key].join(' / '))]);
