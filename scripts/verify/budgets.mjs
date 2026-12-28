// Fixed Low sample and High slash poses. Timings on shared runners are diagnostic.
import { readFileSync, writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
const dir = process.argv[2] ?? 'artifacts/verify';
const read = name => JSON.parse(readFileSync(dir + '/' + name + '.json'));
const median = list => list.toSorted((a,b) => a-b)[Math.floor(list.length / 2)];
const reports = {};
for (const mode of ['visual', 'timing']) {
  const { frames, load, graphics, errors } = read(mode);
  assert.deepEqual(errors, []);
  assert.equal(frames.length, mode === 'visual' ? 11 : 115);
  const sample = mode === 'visual' ? frames.filter(f => [32,51,68].includes(f.tick)) : frames.slice(10);
  const mean = key => sample.reduce((n, f) => n + f[key], 0) / sample.length;
  const ms = sample.map(f => f.ms).sort((a,b) => a-b);
  const report = reports[mode] = {
    payload: load.resources.reduce((n,r) => n + r[1], load.html),
    calls: mean('calls'), triangles: mean('tris'), programs: Math.max(...sample.map(f => f.programs)),
    p50: median(ms), p99: ms[Math.ceil(ms.length * .99)-1],
    titleMs: load.title, readyMs: load.ready, graphicsMB: graphics?.total,
  };
  const high = mode === 'visual';
  assert.ok(report.payload > 0 && report.payload < 13750000, 'Title payload');
  assert.ok(report.calls > 0 && report.calls <= (high ? 147 : 105), 'Draw calls');
  assert.ok(report.triangles > 0 && report.triangles <= (high ? 1490000 : 955000), 'Triangles');
  assert.ok(report.programs > 0 && report.programs <= 156, 'Shader variants');
}
console.table(reports);
writeFileSync(dir + '/performance.json', JSON.stringify(reports,null,2));
