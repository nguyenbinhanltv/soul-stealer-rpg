import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { Vector3 } from 'three';
import { it } from 'vitest';
import { Silk } from '../../../src/render/actors/silks';

it('tracks all silk links through wind, jumps, a held frame and two rest lengths', () => {
  const silk = new Silk(.5);
  const input = [], expected = [];
  for (let tick = 0; tick <= 3600; tick++) {
    const t = tick / 60;
    const length = tick < 1800 ? .74 : .46;
    const dt = tick === 0 || tick === 1800 ? -1 : [1/60, 1/120, 1/30, 0, 1/90][tick % 5];
    const from = new Vector3(Math.sin(t) + (tick >= 340 ? 5 : 0), 2 + Math.cos(3*t) * .37, Math.cos(2*t));
    const air = new Vector3(Math.cos(.23*t), Math.sin(t) * .5, Math.sin(t * .51) - .9);
    input.push([length, dt, ...from, ...air].join(' '));
    if (dt < 0) silk.hang({ at: from, length, width: .045 }, from);
    else silk.update(dt, from, air);
    expected.push([...silk.points.flatMap(p => p.toArray()), silk.flow]);
  }
  const p = spawnSync(process.env.HK_NATIVE_DIR + '/silk', [], {
    encoding: 'utf8', input: input.join('\n'), maxBuffer: 4 * 1024 * 1024,
  });
  assert.equal(p.status, 0, p.stderr);
  const rows = p.stdout.trim().split(/\r?\n/);
  assert.equal(rows.length, expected.length);
  rows.forEach((row, i) => {
    const actual = row.split(' ').map(Number);
    assert.equal(actual.length, 13);
    for (let j = 0; j < actual.length; j++) {
      assert.ok(Math.abs(actual[j] - expected[i][j]) < 1e-8, 'link mismatch at frame ' + i + ', value ' + j);
    }
  });
});
