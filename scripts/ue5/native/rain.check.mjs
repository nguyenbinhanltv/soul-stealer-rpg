import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { BufferGeometry, Color, Float32BufferAttribute, Scene, Vector3 } from 'three';
import { it, vi } from 'vitest';
import { createMyriad } from '../../../src/render/vfx/myriad';
import { SOUL_COLOR } from '../../../src/render/palette';

const bearing = vi.hoisted(() => ({ value: [] }));
vi.mock('../../../src/render/actors/greatSword', () => ({
  GreatSword: class {
    show(_, { x, y, z, size, here, glow, flame, heat, whirl }) {
      bearing.value = [x, y, z, size, here, glow, flame, heat, whirl];
    }
    hide() { bearing.value = Array(9).fill(0); }
    dispose() {}
  },
}));
vi.mock('../../../src/render/vfx/pens', () => ({
  Pen: class { trail = { record() {} }; begin() {} draw() {} },
}));

it('matches all 216 rain instances, their landings and the great sword bearing against the web batch', () => {
  const proc = spawnSync(process.env.HK_NATIVE_DIR + '/rain', [], { encoding: 'utf8', maxBuffer: 32 << 20 });
  assert.equal(proc.status, 0, proc.stderr);
  const rows = proc.stdout.trim().split(/\r?\n/);
  assert.equal(rows.length, 325);
  const scene = new Scene(), camera = { position: new Vector3() }, clock = { now: 0 };
  // Only inspect instance attributes. Geometry and the moving guard are checked in test_pieces.
  const geometry = new BufferGeometry();
  for (const [name, size] of [['position', 3], ['uv', 2], ['_piece', 1]]) {
    geometry.setAttribute(name, new Float32BufferAttribute(Array(3 * size).fill(0), size));
  }
  geometry.setIndex([0, 1, 2]);
  let hits = 0, state = 12345, total = 0, worst = 0;
  const effect = createMyriad({
    clock, uniforms: {}, marks: { add: () => ({ tint: new Color() }) },
    ctx: { camera, scene, quality: { particles: 1 }, assets: { parts: () => [{ geometry }] }, env: { flash() {} } },
    sparks: { burst: (_, n) => { if (n === 3) hits++; } }, seals: { show() {} },
  });
  const batch = scene.getObjectByName('vfx.myriad').geometry;
  const { array, stride } = batch.attributes.aGrip.data;
  const sim = { myriad: { active: true } };
  effect.update({ simDt: 0 }, sim);
  const prng = vi.spyOn(Math, 'random').mockImplementation(() =>
    (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296);
  try {
    effect.onEvent({ type: 'myriad', x: 1, z: 2 });
    rows.forEach((row, i) => {
      const received = row.split(' ').map(Number);
      assert.equal(received[0], i);
      const t = i / 60;
      clock.now = t;
      camera.position.set(1 + t, 10, 11);
      sim.myriad = { active: t < 4.05, time: t, x: Math.min(t, 3.2) - 2, z: 4 };
      sim.enemies = [[1, 2 - t, 4, .5], [2, 1, 5, .45], [9, -5, 1, .4], [4, 38, 2, 1], [8, 1, 2, .5]]
        .map(([id, x, z, radius]) => ({ id, x, z, radius, kind: 'husk', y: 0, anim: i < 99 && id !== 8 ? 'idle' : 'death', kneels: 0 }));
      effect.update({ simDt: 1 / 60 }, sim);
      assert.equal(received.at(-1), hits, 'impact count at ' + i);
      assert.equal(received.length, 11 + batch.instanceCount * 14, 'swords at ' + i);
      function check(a, b, k) {
        const error = Math.abs(a - b);
        if (!(error < .000003)) assert.fail('tick ' + i + ' field ' + k + ': ' + a + ' vs ' + b);
        worst = Math.max(worst, error);
        total++;
      }
      bearing.value.forEach((v, k) => check(received[1 + k], v, k));
      for (let n = 0; n < batch.instanceCount; n++) {
        const a = n * stride, b = 10 + n * 14;
        for (let k = 0; k < 12; k++) check(received[b + k], array[a + k], k);
        SOUL_COLOR.toArray().forEach((c, k) => check(received[b + 12] * c, array[a + 12 + k], 12 + k));
        check(received[b + 13], array[a + 15], 15);
      }
    });
    assert.equal(hits, 216);
    assert(total > 500000);
    console.log({ total, worst, hits });
  } finally {
    prng.mockRestore();
    effect.dispose();
    geometry.dispose();
  }
});
