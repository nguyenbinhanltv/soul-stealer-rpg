import { strict as assert } from 'node:assert';
import { spawnSync } from 'node:child_process';
import { Scene, PerspectiveCamera } from 'three';
import { it } from 'vitest';
import { createBars } from '../../../src/render/vfx/bars';

it('matches health, loss hold and fade through a second hit, freeze, healing and death', () => {
  const scene = new Scene(), clock = { dt: 0, now: 0 };
  const bars = createBars({ ctx: { scene, camera: new PerspectiveCamera() }, clock,
    uniforms: { uNoise: { value: null }, uPixel: { value: 1 / 720 } } });
  const mesh = scene.getObjectByName('vfx.bars');
  const foe = { id: 3, kind: 'husk', trait: null, hp: 66, maxHp: 66, x: 1, y: 0, z: 2,
    px: 1, py: 0, pz: 2, height: 1.6, radius: 0.45 };
  const input = [], expected = [];
  for (let i = 0; i < 500; ++i) {
    clock.dt = i % 13 === 0 || (i >= 10 && i < 21) ? 0 : [1 / 30, 1 / 60, 1 / 120][i % 3];
    clock.now += clock.dt;
    foe.hp = i < 8 ? 66 : i < 24 ? 51 : i < 250 ? 17 : i < 260 ? 52 : i < 300 ? 10 : 0;
    input.push([clock.now, clock.dt, foe.hp / foe.maxHp].join(' '));
    bars.update({ foeAlpha: .5 }, { enemies: [foe] });
    const data = mesh.geometry.attributes.aState.data.array;
    expected.push(mesh.visible && data[6] ? Array.from(data.slice(4, 7)) : null);
  }
  bars.dispose();
  const proc = spawnSync(process.env.HK_NATIVE_DIR + '/bars', [],
    { input: input.join('\n') + '\n', encoding: 'utf8' });
  assert.equal(proc.status, 0, proc.stderr || String(proc.error));
  const rows = proc.stdout.trim().split(/\r?\n/);
  assert.equal(rows.length, expected.length);
  rows.forEach((row, i) => {
    const values = row.split(' ').map(Number);
    if (expected[i]) assert.deepEqual(values.map(Math.fround), expected[i], 'frame ' + i);
    else assert(values[2] < 0.01, 'unexpected bar ' + i);
  });
});
