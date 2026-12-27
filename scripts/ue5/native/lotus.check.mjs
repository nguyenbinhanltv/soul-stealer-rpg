import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { Color, PerspectiveCamera, Scene, Vector3 } from 'three';
import { it, vi } from 'vitest';
import { createLotuses } from '../../../src/render/vfx/lotuses';
import { Field } from '../../../tests/field';

it('matches the web flower, seal and sign buffers through opening, taking and folding', () => {
  // The real canvas is baked by lotus.mjs. Only the instance buffers are read here.
  const pen = new Proxy({}, { get: () => () => {} });
  vi.stubGlobal('document', { createElement: () => ({ getContext: () => pen }) });
  vi.stubGlobal('Path2D', class {});
  try {
    const { state } = new Field();
    const clock = { now: 0, dt: 0 };
    const scene = new Scene();
    const anchors = { chest: new Vector3(2, 1.3, 0), back: new Vector3(1.9, 1.5, .1), root: new Vector3() };
    const batch = { draw() {}, burst() {}, add: () => ({ born: 0, tint: new Color(), to: new Vector3() }) };
    const art = createLotuses({ clock, uniforms: {}, ctx: { scene, anchors, camera: new PerspectiveCamera(), env: { flash() {} } },
      sparks: batch, glints: batch, walls: batch, marks: batch, debris: batch });
    art.update({}, state);
    const lotuses = ['ember', 'lotus', 'moons'].map((blessing, i) =>
      ({ x: (i - 1) * 3, z: i === 1 ? -2.9 : -1.74, blessing, level: 1, held: 0 }));
    state.offer = { lotuses };
    art.onEvent({ type: 'offer', lotuses });
    const p = spawnSync(process.env.HK_NATIVE_DIR + '/lotus', [], { encoding: 'utf8', maxBuffer: 8 << 20 });
    assert.equal(p.status, 0, p.stderr);
    const rows = p.stdout.trim().split(/\r?\n/);
    assert.equal(rows.length, 240);
    for (let frame = 1; frame <= 240; frame++) {
      lotuses[0].held = Math.min(1, Math.max(0, (frame - 108) / 27));
      if (frame === 135) {
        state.offer = null;
        art.onEvent({ type: 'blessing', ...lotuses[0] });
      }
      clock.dt = 1 / 60;
      clock.now = frame / 60;
      art.update({}, state);
      const want = [];
      for (const [name, keys] of [['lotus', [0,1,2,3,4,5,6,7,11]], ['lotus.seals', [0,1,2,3,4,5,6]], ['lotus.signs', [0,1,2,3,4,5,6,7]]]) {
        const g = scene.getObjectByName('vfx.' + name).geometry;
        const { array, stride } = g.attributes.aState?.data ?? g.attributes.aRoot.data;
        for (let i = 0; i < g.instanceCount; i++)
          for (const k of keys) want.push(array[i * stride + k]);
      }
      const actual = rows[frame-1].split(' ').map(Number);
      assert.equal(actual.pop(), -100);
      assert.equal(actual.length, want.length, 'count at frame ' + frame);
      for (let i = 0; i < want.length; i++)
        assert.ok(Math.abs(want[i] - actual[i]) < 2e-6, [frame, i, want[i], actual[i]].join(' '));
    }
    art.dispose();
  } finally {
    vi.unstubAllGlobals();
  }
});
