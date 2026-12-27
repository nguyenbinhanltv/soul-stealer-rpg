import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { PerspectiveCamera, Vector3 } from 'three';
import { it } from 'vitest';
import { Clear, threatens } from '../../../src/render/vfx/clear';

it('dims decorative light at the web edge of each claw and sky bolt, then restores it', () => {
  const clear = new Clear(), camera = new PerspectiveCamera(), root = new Vector3();
  const input = [], expected = [];
  function frame(id, shape, x, z, facing, left) {
    const dt = [1/60, 1/30, 1/120, 0, .15][input.length % 5];
    const player = { x, z, threatId: id };
    const field = { shape: shape === 1 ? 'sector' : 'circle', x: 0, z: 0, facing, halfAngle: .85,
      radius: 1.9, duration: left, time: 0, width: 0 };
    const telegraphs = shape ? [field] : [];
    clear.update(dt, .5, {player, telegraphs, enemies: []}, camera, root);
    expected.push([+(id !== 0 || (shape !== 0 && left < .6 && threatens(field, player))), clear.calm]);
    input.push([dt, id, shape, x, z, facing, left].join(' '));
  }

  for (const id of [-1, 9, 0]) frame(id, 0, 0, 0, 0, .1);
  for (const left of [.599999, .6, .600001]) {
    for (const z of [2.399999, 2.4, 2.400001]) frame(0, 2, 0, z, 0, left);
  }
  for (const z of [2.1, 2.4, 2.400001, -.3, 0]) frame(0, 1, 0, z, 0, .2);
  for (const angle of [0, .8, -1.1, 2.4]) {
    for (const side of [-1, 1]) {
      for (const margin of [.499999, .500001]) {
        const yaw = angle + side * (.85 + Math.asin(margin / 1.8));
        frame(0, 1, 1.8*Math.sin(yaw), 1.8*Math.cos(yaw), angle, .3);
      }
    }
  }
  for (let i = 0; i < 40; i++) frame(0, 0, 0, 0, 0, 0);
  const out = spawnSync(process.env.HK_NATIVE_DIR + '/calm', [], { input: input.join('\n') + '\n', encoding: 'utf8' });
  assert.equal(out.status, 0, out.stderr);
  const rows = out.stdout.trim().split(/\r?\n/);
  assert.equal(rows.length, expected.length);
  rows.forEach((row, i) => {
    const [danger, calm] = row.split(' ').map(Number);
    assert.equal(danger, expected[i][0], input[i]);
    assert.ok(Math.abs(calm - expected[i][1]) < 1e-12, input[i]);
  });
});
