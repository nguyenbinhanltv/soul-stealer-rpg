import { strict as assert } from 'node:assert';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { beforeAll, it } from 'vitest';
import { Feeling, LAST_OF_WAVE } from '../../../src/engine/feel';
import { TICK, isBossWave } from '../../../src/game/config';
import { createSim } from '../../../src/game/sim';
import { openTape, recorded } from '../../../src/game/tape';
import reference from '../../../docs/ue5/frames-12345.json';

const tape = 'docs/ue5/ordinary-12345.tape';
function webStops(bytes) {
  const sim = createSim(), feeling = new Feeling();
  const rows = [];
  const next = openTape(sim, bytes, 12345, () => {
    feeling.advance(TICK);
    const stops = [];
    let slow = 0;
    for (const event of sim.drainEvents()) {
      const feel = feeling.of(event);
      if (feel?.stop) stops.push(feel.stop, feel.weight ?? 0);
      if (feel?.crawl) slow = Math.max(slow, feel.crawl);
      if (event.type === 'waveClear' && !isBossWave(event.number) && feeling.grave) slow = LAST_OF_WAVE;
    }
    const { since, span, clock } = sim.state.still;
    rows.push([since, span, clock, slow, stops.length / 2, ...stops].join(' '));
  });
  while (next()) assert(rows.length <= 3600);
  assert.equal(rows.length, 3600);
  return [rows.length, ...rows].join('\n') + '\n';
}
let signals;
beforeAll(() => { signals = webStops(readFileSync(tape)); }, 60000);

const digest = frames => createHash('sha256').update(JSON.stringify(frames)).digest('hex');
const columns = f => [f.dt, f.from, f.to, f.hitstop, f.alpha, f.foeAlpha];
const modes = ['30', '60', '120', 'hitch'];
const trace = process.env.HK_FRAME_TRACES;
if (trace) modes.push('wall');

it.each(modes)('matches the browser clock through 3,600 ticks at %s', mode => {
  const original = trace && readFileSync(join(trace, mode + '-frames.ndjson'), 'utf8')
    .trim().split('\n').map(line => JSON.parse(line));
  const deltas = original ? original.map(f => f.delta) :
    Array.from({ length: reference[mode].frames }, (_, i) => mode === 'hitch' ? (i === 100 ? 0.15 : TICK) : 1 / Number(mode));
  const actual = compareClock(signals, deltas, [tape], mode);
  if (original) {
    for (const [i, frame] of original.entries()) assert.deepEqual(actual[i], columns(frame), mode + ' frame ' + i);
    assert.equal(actual.length, original.length);
  }
  if (mode !== 'wall') {
    assert.equal(actual.length, reference[mode].frames);
    assert.equal(digest(actual), reference[mode].sha256);
  }
});

function compareClock(signals, deltas, args, mode) {
  const proc = spawnSync(process.env.HK_NATIVE_DIR + '/frame', [], {
    input: signals + deltas.join('\n') + '\n', encoding: 'utf8', maxBuffer: 4 * 1024 * 1024,
  });
  if (proc.error) throw proc.error;
  assert.equal(proc.status, 0, proc.stderr || 'frame exit ' + proc.status);
  const actual = proc.stdout.trim().split(/\r?\n/).map(line => line.split(' ').map(Number));
  const independent = spawnSync(process.env.HK_NATIVE_DIR + '/frame', args, {
    input: deltas.join('\n') + '\n', encoding: 'utf8', maxBuffer: 4 * 1024 * 1024,
  });
  if (independent.error) throw independent.error;
  const native = independent.stdout.trim().split(/\r?\n/).map(line => line.split(' ').map(Number));
  for (const [i, frame] of actual.entries()) assert.deepEqual(native[i], frame, mode + ' native frame ' + i);
  assert.equal(native.length, actual.length);
  assert.equal(independent.status, 0, independent.stderr || 'native replay exit ' + independent.status);
  return actual;
}

it('matches every Myriad stop after pressing X once on tick 1957', () => {
  const sim = recorded(createSim()), step = sim.step;
  sim.step = input => step(sim.state.tick === 1956 ? { ...input, myriad: true } : input);
  const next = sim.resumeTape(readFileSync(tape), 12345);
  while (next()) sim.drainEvents();
  const bytes = sim.takeTape();
  assert.ok(bytes);
  const folder = mkdtempSync(join(process.env.HK_NATIVE_DIR, 'myriad-'));
  try {
    const file = join(folder, 'call.tape');
    writeFileSync(file, bytes, { flag: 'wx' });
    const source = webStops(bytes);
    for (const rate of [30, 60, 120]) {
      const frames = compareClock(source, Array(rate * 80).fill(1 / rate), [file, '--myriad'], 'Myriad ' + rate);
      const fall = frames.find(frame => frame[1] < 2163 && frame[2] >= 2163);
      assert.equal(fall?.[3], 0.13);
    }
  } finally {
    rmSync(folder, { recursive: true });
  }
}, 60000);
