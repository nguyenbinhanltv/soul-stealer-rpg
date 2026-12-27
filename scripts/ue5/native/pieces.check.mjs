import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { Matrix4, Quaternion, Vector3 } from 'three';
import { it } from 'vitest';
import { habitsOf, Pieces } from '../../../src/render/actors/living';

it('keeps all 29 moving steel parts on their original pivots through spin, rest, changes of form and pauses', () => {
  const glb = readFileSync('public/assets/blades.glb');
  const { nodes } = JSON.parse(glb.subarray(20, 20 + glb.readUInt32LE(12)).toString());
  const forms = nodes.filter(n => /^blade_(slash|pierce|crush)_[123]$/.test(n.name)).map(n => n.extras.pieces ?? []);
  assert.equal(forms.length, 9);
  assert.equal(forms.flat().length, 29 * 13);
  const parts = new Pieces(), one = new Vector3(1, 1, 1);
  const input = [], expected = [];
  for (let frame = 0; frame <= 3600; frame++) {
    const form = forms[Math.floor(frame / 401)];
    const change = frame % 401 === 0, reset = frame % 502 === 0;
    const line = change ? [form.length / 13, ...form] : [-1];
    if (reset) parts.scatter(3.2);
    if (change) parts.wear(habitsOf(form));
    const dt = [1/60, 1/144, 1/30, 0, 1/90][frame % 5];
    const t = frame / 60, open = 1.35 + Math.sin(t), turn = frame % 190 < 70 ? 1 : 0;
    const speed = new Vector3(Math.sin(t) * 14, Math.cos(3*t), Math.cos(2*t) * 2);
    parts.update(dt, open, turn, speed);
    input.push([...line, Number(reset), dt, open, turn, ...speed].join(' '));
    expected.push(parts.places.value.slice(1, 1 + form.length / 13).map(m => m.toArray()));
  }
  const p = spawnSync(process.env.HK_NATIVE_DIR + '/pieces', [], {
    encoding: 'utf8', input: input.join('\n'), maxBuffer: 6 * 1024 * 1024,
  });
  assert.equal(p.status, 0, p.stderr);
  const rows = p.stdout.trim().split(/\r?\n/);
  assert.equal(rows.length, expected.length);
  rows.forEach((row, frame) => {
    const [count, ...values] = row.split(' ').map(Number);
    assert.equal(count, expected[frame].length);
    assert.equal(values.length, count * 7);
    for (let i = 0; i < count; i++) {
      const offset = new Vector3().fromArray(values, 7*i);
      const turn = new Quaternion().fromArray(values, 7*i+3);
      const matrix = new Matrix4().compose(offset, turn, one).elements;
      const reference = expected[frame][i];
      for (let k = 0; k < 16; k++)
        assert.ok(Math.abs(matrix[k] - reference[k]) < 1e-8, 'matrix mismatch at frame ' + frame + ', part ' + i);
    }
  });
});
