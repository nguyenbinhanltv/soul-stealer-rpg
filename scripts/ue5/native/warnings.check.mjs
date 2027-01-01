import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { Scene } from 'three';
import { it } from 'vitest';
import { createTelegraphs } from '../../../src/render/vfx/telegraphs';

it('keeps storm circles, interrupted claws and priority patterns in the web slots', () => {
  const scene = new Scene(), env = { patterns: false, uniforms: {} };
  const clock = { now: 0 };
  const view = createTelegraphs({ ctx: { scene, env }, clock, uniforms: {} });
  const geometry = scene.getObjectByName('vfx.telegraphs').geometry;
  const player = { x: 1, z: 3, threatId: 0 };
  const rows = [], frames = [];
  const stats = new Set();
  for (let tick = 0; tick <= 165; ++tick) {
    clock.now = tick / 60;
    const frame = { foeAlpha: (tick % 10) / 10, simDt: 1 / 60 };
    const telegraphs = [];
    const add = (id, ownerId, circle, x, z, radius, duration, age) => {
      telegraphs.push({ id, ownerId, shape: circle ? 'circle' : 'sector', x, z, facing: circle ? 0 : -.3,
        radius, duration, time: age, halfAngle: circle ? Math.PI : .85, width: 0 });
    };
    if (tick < 78) add(14, 5, true, Math.min(52, tick) / 30, 1, 1.9, 1.3, tick / 60);
    if (tick < 25) add(27, 12, false, 3, .1, 1.9, .56, tick / 60);
    if (tick >= 24 && tick < 138) add(31, 5, true, -.35, 0, 4.8, 1.9, (tick - 24) / 60);
    if (tick >= 92 && tick < 99) {
      for (let i = 0; i < 34; ++i) add(41 + i, 13 + i, false, i + .25, 2, 1.9, .56, (tick - 92) / 60);
    }
    player.threatId = tick < 55 ? 12 : tick < 92 ? -1 : 46;
    env.patterns = tick > 4;
    view.update(frame, { telegraphs, player, enemies: [] });
    const { array, stride } = geometry.attributes.aPlace.data;
    assert.equal(stride, 13);
    const expected = [];
    for (let j = 0; j < geometry.instanceCount; ++j) {
      for (const k of [0, 1, 2, 3, 4, 7, 8, 9, 10, 11, 12]) expected.push(array[j * stride + k]);
      stats.add(array[j * stride + 12]);
    }
    frames.push(expected);
    rows.push([clock.now, frame.foeAlpha, frame.simDt, +env.patterns, player.threatId, player.x, player.z, telegraphs.length].join(' '));
    for (const t of telegraphs) rows.push([t.id, t.ownerId, t.x, t.z, t.facing, t.radius, t.duration, t.time, +(t.shape === 'circle')].join(' '));
  }
  view.dispose();
  assert.deepEqual([...stats].sort(), [0, 1, 2, 3]);
  const result = spawnSync(process.env.HK_NATIVE_DIR + '/warnings', [], { encoding: 'utf8', input: rows.join('\n') + '\n' });
  assert.equal(result.status, 0, result.stderr);
  const lines = result.stdout.trim().split(/\r?\n/);
  assert.equal(lines.length, frames.length);
  let compared = 0, worst = 0;
  lines.forEach((line, tick) => {
    const values = line.split(' ').map(Number);
    assert.equal(values.pop() * 11, frames[tick].length, 'active count at ' + tick);
    assert.equal(values.length, frames[tick].length);
    values.forEach((value, j) => {
      const delta = Math.abs(value - frames[tick][j]);
      assert.ok(delta < 2e-6, `tick ${tick} field ${j}: ${value} vs ${frames[tick][j]}`);
      worst = Math.max(worst, delta);
      compared++;
    });
  });
  if (process.env.HK_POND_TRACE) console.log({ compared, worst });
});
