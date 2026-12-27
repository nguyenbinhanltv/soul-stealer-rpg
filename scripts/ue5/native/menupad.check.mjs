import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { it } from 'vitest';
import { PAD, PadReader } from '../../../src/engine/gamepad';

it('uses the web menu delay, repeats, stick turns and trigger zoom without sending combat input', () => {
  const device = { mapping: 'standard', id: 'pad', connected: true, index: 0, axes: [], buttons: [] };
  const pad = new PadReader(() => [device]);
  const input = [], expected = [];
  const names = [null, 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'];
  let age = 0;
  function frame(dt, axes, held) {
    const mask = held.reduce((m, button) => m | (1 << PAD[button]), 0);
    input.push([dt, ...axes, mask].join(' '));
    device.axes = axes;
    device.buttons = Array.from({ length: 16 }, (_, i) => ({ pressed: !!(mask & (1 << i)), value: 0 }));
    pad.poll();
    age += dt;
    const step = pad.walk(dt);
    const away = Number(pad.held('l2')) - Number(pad.held('r2'));
    expected.push([age >= .35 ? names.indexOf(step) : 0, -pad.lookX * 2.4 * dt,
      pad.lookZ * 1.3 * dt, Math.exp(away * dt)]);
  }
  for (const dt of [1 / 30, 1 / 60, 1 / 120, .1]) {
    for (const [x, z, held] of [[1, 0, ['r2']], [0, 0, ['up']], [-.94, .94, ['l2']],
      [0, -.19, ['left']], [0, 0, ['up', 'right']], [.21, 0, ['right']], [.65, .65, ['l2', 'r2']],
      [0, 0, ['down', 'up']], [-.8, .125, []]]) {
      for (let i = 0; i < 120; ++i) frame(dt, [x, z, z, -x], held);
    }
  }
  const result = spawnSync(process.env.HK_NATIVE_DIR + '/menupad', [], {
    input: input.join('\n') + '\n', encoding: 'utf8',
  });
  assert.equal(result.status, 0, result.stderr);
  const rows = result.stdout.trim().split(/\r?\n/);
  assert.equal(rows.length, expected.length);
  for (const [i, line] of rows.entries()) {
    const got = line.split(' ').map(Number);
    for (const [j, value] of expected[i].entries()) {
      assert(Math.abs(got[j] - value) < 1e-10, 'menu frame ' + i + ' field ' + j);
    }
  }
});
