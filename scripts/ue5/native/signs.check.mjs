import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { Color, OrthographicCamera, Scene, Vector3 } from 'three';
import { it } from 'vitest';
import { createBell } from '../../../src/render/vfx/bell';
import { createPointing } from '../../../src/render/vfx/pointing';

it('keeps shared marks below the screen edge and matches the bell opening, impact and fade', () => {
  const proc = spawnSync(process.env.HK_NATIVE_DIR + '/signs', [], { encoding: 'utf8' });
  assert.equal(proc.status, 0, proc.stderr);
  const rows = proc.stdout.trim().split(/\r?\n/);
  assert.equal(rows.length, 151);
  const scene = new Scene(), camera = new OrthographicCamera(-3, 3, 2, -2, .1, 20);
  const clock = { now: 0, dt: 1 / 60 };
  const add = () => ({ tint: new Color() });
  const kit = {
    ctx: { scene, camera, anchors: { root: new Vector3() }, env: { flash() {} } },
    clock, uniforms: {}, glints: { add }, walls: { add }, marks: { add },
    sparks: { burst() {} }, debris: { burst() {} },
    blades: { find: id => id ? ({ tip: new Vector3(id - 2, 1, -2), phase: clock.now < 25 / 60 ? 'aim' : 'flight' }) : undefined },
  };
  const bell = createBell(kit), pointing = createPointing(kit);
  const shell = scene.getObjectByName('vfx.bell').geometry;
  const signs = scene.getObjectByName('vfx.pointing').geometry;
  assert.deepEqual([shell.attributes.position.count, shell.index.count], [949, 5184]);
  const state = { phase: 'playing', player: { action: 'idle' },
    formation: { id: 'bell', restLeft: 1.5 },
    blades: [1, 2, 3].map(id => ({ id, phase: 'orbit', markId: 7, archetype: 'slash', tier: 1 })),
    enemies: [{ id: 7, x: 0, y: 0, z: -4, px: 0, py: 0, pz: -4, height: 1.6 }] };
  const same = (x, y) => assert.ok(Math.abs(x - y) < .000002, x + ' vs ' + y);
  bell.update({}, state); // The first empty LiveBatch draw prewarms the web pipeline.
  rows.forEach((line, i) => {
    const values = line.split(' ').map(Number);
    const previous = clock.now;
    clock.now = i / 60;
    clock.dt = clock.now - previous;
    state.formation.restLeft = i < 96 ? Math.max(0, 1.5 - i / 60) : 12;
    if (i === 96) {
      clock.now = previous;
      bell.onEvent({ type: 'bellRing', x: 0, z: 0, dirX: .6, dirZ: -.8, radius: 3.2, bladeId: 0 });
      clock.now = i / 60;
    }
    const frame = { foeAlpha: .65 };
    bell.update(frame, state);
    pointing.update(frame, state);
    assert.equal(values[0], shell.instanceCount, `tick ${i} at ${values[2]}`);
    if (shell.instanceCount) {
      const { array } = shell.attributes.aPlace.data;
      [2, 6, 4, 5].forEach((k, j) => same(values[j + 1], array[k]));
    }
    assert.equal(signs.instanceCount, 6);
    const { array, stride } = signs.attributes.aFrom.data;
    for (let j = 0; j < 3; j++) {
      const a = stride * j * 2, b = a + stride;
      [b + 5, a + 8, a + 9, b + 7, b + 8, b + 10, a + 7].forEach((k, n) => same(values[5 + j * 7 + n], array[k]));
    }
  });
  bell.dispose();
  pointing.dispose();
});
