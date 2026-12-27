import { strict as assert } from 'node:assert';
import { spawnSync } from 'node:child_process';
import { Scene } from 'three';
import { it } from 'vitest';
import { createLockOn } from '../../../src/render/vfx/lockon';

it('tracks the web lock through switches, launch, freeze, fade and reacquisition', () => {
  const scene = new Scene(), clock = { dt: 0 };
  const lock = createLockOn({ ctx: { scene }, clock, uniforms: { uNoise: { value: null } } });
  const mesh = scene.getObjectByName('vfx.lockon');
  const cases = [], expected = [];
  for (let i = 0; i < 360; i++) {
    clock.dt = i % 17 === 0 ? 0 : [1 / 60, 1 / 120, 1 / 30][i % 3];
    const id = i % 90 >= 70 ? 0 : i % 90 < 26 ? 3 : 4;
    const radius = id === 3 ? 0.45 : 0.4;
    const x = 3 * Math.cos(i / 14) + id, z = -2 * Math.sin(i / 7);
    const launch = i % 90 === 17;
    const flying = i % 90 >= 17 && i % 90 < 31;
    const foeAlpha = (i % 8) / 8;
    if (launch) lock.onEvent({ type: 'volleyLaunch' });
    lock.update({ foeAlpha }, { enemies: id ? [{ id, x, z, px: x - .5, pz: z + .25, radius }] : [],
      lockId: id, volley: { phase: flying ? 'flying' : 'ready' } });
    cases.push([clock.dt, id, x - .5 * (1 - foeAlpha), z + .25 * (1 - foeAlpha),
      radius, +launch, +flying].join(' '));
    expected.push(mesh.visible ? Array.from(mesh.geometry.attributes.aPlace.data.array) : null);
  }
  lock.dispose();
  const result = spawnSync(process.env.HK_NATIVE_DIR + '/reticle', [],
    { input: cases.join('\n') + '\n', encoding: 'utf8' });
  if (result.error) throw result.error;
  assert.equal(result.status, 0, result.stderr);
  const rows = result.stdout.trim().split(/\r?\n/);
  assert.equal(rows.length, expected.length);
  rows.forEach((row, i) => {
    const values = row.split(' ').map(Number);
    if (!expected[i] || !expected[i][4]) assert.equal(values[4], 0);
    else assert.deepEqual(values.map(Math.fround), expected[i], 'frame ' + i);
  });
});
