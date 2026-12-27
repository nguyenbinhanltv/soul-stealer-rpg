import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { BufferGeometry, MeshStandardMaterial, Scene, Vector3 } from 'three';
import { it } from 'vitest';
import { TICK } from '../../../src/game/config';
import { createGrove } from '../../../src/render/actors/grove';

it('matches the original bamboo instance buffers through growth, a dash and three different falls', () => {
  const rows = spawnSync(process.env.HK_NATIVE_DIR + '/bamboo', [], { encoding: 'utf8', maxBuffer: 4 << 20 });
  assert.equal(rows.status, 0, rows.stderr);
  const frames = rows.stdout.trim().split(/\r?\n/);
  assert.equal(frames.length, 420);
  const scene = new Scene(), wind = new Vector3();
  // The real meshes are imported and measured by editor_grove.py. This test
  // reads the buffers that the web renderer adds to the mesh for each frame.
  const art = createGrove({ scene, assets: { parts: () => [{ geometry: new BufferGeometry(), material: new MeshStandardMaterial() }] },
    env: { previous: 'spring', biome: 'spring', blend: 1, uniforms: { uWind: { value: wind } } } });
  const whole = scene.getObjectByName('bamboo_stalk'), shoots = scene.getObjectByName('bamboo_shoot');
  const stalks = [[108, -3, -4, 5.5, .85, -.12], [109, 4, -3.2, 6.4, .97, -.45], [110, -3.4, -3.5, 6.1, .69, -.07]]
    .map(([id, x, z, height, at, age]) => ({ id, x, z, height, at, age, cut: -1, stump: 0, by: 'cut' }));
  const state = { grove: { stalks, fades: -1 }, player: { x: -2.8, z: -4 },
    enemies: [{ x: 4.1, z: -3.6, radius: .4, kind: 'wisp', anim: 'idle' }] };
  art.update({}, state);
  let samples = 0, peak = 0;
  for (let i = 1; i <= frames.length; i++) {
    const time = i * TICK;
    const gust = .5 + .5 * Math.sin(time * .37) * Math.sin(time * .83 + 1.7), strength = .5 * (.55 + .9 * gust);
    wind.set(.86 * strength, gust, .51 * strength);
    for (const s of stalks) {
      s.age += TICK;
      if (s.cut >= 0 && (s.by !== 'foe' || i % 2 === 0)) s.cut += TICK;
    }
    if (i === 133) art.onEvent({ type: 'bambooSpring', stalkId: 108, dirX: .6, dirZ: -.8 }, state);
    stalks.forEach((s, j) => {
      if (i !== 155 + 10 * j) return;
      Object.assign(s, { cut: 0, heading: j === 1 ? 1.2 : -2.7, by: ['cut', 'foe', 'body'][j], lands: j === 1 ? 1.1 : .62 });
      art.onEvent({ type: 'bambooCut', stalkId: s.id, x: s.x, z: s.z }, state);
    });
    art.update({ time, alpha: i % 7 / 7, foeAlpha: i % 4 / 4, foeDt: i % 30 ? TICK : .075 }, state);
    const expected = [whole.count, shoots.count];
    for (const mesh of [whole, shoots]) for (let j = 0; j < mesh.count; j++) {
      const pos = mesh.instanceMatrix.array;
      for (let k = j * 16; k < j * 16 + 16; k += 4) expected.push(...pos.subarray(k, k + 3));
      if (mesh === whole) {
        const attrs = whole.geometry.attributes;
        for (const attr of [whole.instanceColor, attrs.aCut, attrs.aBend, attrs.aStalk])
          expected.push(...attr.array.subarray(j * attr.itemSize, (j + 1) * attr.itemSize));
      }
    }
    const actual = frames[i - 1].split(' ').map(Number);
    assert.equal(actual.length, expected.length, 'frame ' + i);
    expected.forEach((v, j) => {
      const delta = Math.abs(v - actual[j]);
      assert.ok(delta <= 1e-6, 'frame ' + i + ' field ' + j + ' expected ' + v + ' got ' + actual[j]);
      peak = Math.max(peak, delta);
    });
    samples += expected.length;
  }
  art.dispose();
  if (process.env.HK_POND_TRACE) console.log({ samples, peak });
});
