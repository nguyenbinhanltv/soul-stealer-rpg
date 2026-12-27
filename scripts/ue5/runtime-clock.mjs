// Capture inputs are local test data. Never add tapes to a shipping build.
import { strict as assert } from 'node:assert';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const [mode, folder, wall] = process.argv.slice(2);
assert(folder && ['stage', 'check'].includes(mode),
  'runtime-clock.mjs stage Saved/Diagnostics [wall-frames.ndjson] or check .../Spring-* [wall-frames.ndjson]');
const hash = buffer => createHash('sha256').update(buffer).digest('hex');
const input = readFileSync('docs/ue5/ordinary-12345.tape');
const baseline = JSON.parse(readFileSync('docs/ue5/ordinary-12345.json', 'utf8'));
const schedules = JSON.parse(readFileSync('docs/ue5/frames-12345.json', 'utf8'));
assert.equal(hash(input), baseline.tapeSha256, 'U01 tape');
assert.deepEqual([baseline.ticks, baseline.seed, baseline.rules], [3600, 12345, '89316244f358ac4d']);
let trace;
let elapsed;
if (wall) {
  trace = readFileSync(wall, 'utf8').trim().split(/\r?\n/).map(line => JSON.parse(line));
  assert(trace.length > 0 && trace.length <= 20000);
  elapsed = Buffer.alloc(trace.length * 8);
  trace.forEach((f, i) => {
    assert(Number.isFinite(f.delta) && f.delta >= 0, 'bad wall delta');
    elapsed.writeDoubleLE(f.delta, i * 8);
  });
}

function place(path, bytes) {
  if (existsSync(path)) assert.deepEqual(readFileSync(path), bytes, 'refusing to replace ' + path);
  else writeFileSync(path, bytes, { flag: 'wx' });
}

if (mode === 'stage') {
  const target = join(folder, 'U01');
  mkdirSync(target, { recursive: true });
  const dt = join(target, 'wall.f64');
  if (!wall) assert(!existsSync(dt), 'wall.f64 already exists, supply its source trace');
  if (elapsed) place(dt, elapsed);
  place(join(target, 'ordinary-12345.tape'), input);
  console.log('U01 staged', input.length, 'bytes,', trace?.length ?? 0, 'wall deltas');
} else {
  assert.deepEqual(readFileSync(join(folder, 'input.tape')), input);
  if (wall) assert.deepEqual(readFileSync(join(folder, 'wall.f64')), elapsed);
  else assert(!existsSync(join(folder, 'wall.frames')), 'wall trace required for this capture');
  const keys = ['30', '60', '120', 'hitch'];
  if (wall) keys.push('wall');
  for (const key of keys) {
    const text = readFileSync(join(folder, key + '.frames'), 'utf8');
    const rows = text.trim().split(/\r?\n/).map((line, i) => {
      const row = line.trim().split(/\s+/).map(Number);
      assert(row.length === 6 && row.every(Number.isFinite), key + ' frame ' + i);
      return row;
    });
    assert.equal(rows.at(-1)[2], 3600, 'incomplete ' + key);
    if (key === 'wall') {
      assert.equal(rows.length, trace.length);
      trace.forEach(({ dt, from, to, hitstop, alpha, foeAlpha }, i) =>
        assert.deepEqual(rows[i], [dt, from, to, hitstop, alpha, foeAlpha], 'wall frame ' + i));
    } else {
      assert.equal(rows.length, schedules[key].frames, key + ' frame count');
      assert.equal(hash(JSON.stringify(rows)), schedules[key].sha256, key + ' frame digest');
    }
    console.log(key, rows.length, 'frames,', rows.at(-1)[2], 'ticks');
  }
}
