import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { Color, Scene, Vector3 } from 'three';
import { it, vi } from 'vitest';
import { createLightning } from '../../../src/render/vfx/lightning';
import { STORM_COLOR, BLESSING_COLORS } from '../../../src/render/palette';

it('compares all branches of a falling, chained and caught strike to lightning.ts', () => {
  const res = spawnSync(process.env.HK_NATIVE_DIR + '/lightning', [], { encoding: 'utf8' });
  assert.equal(res.status, 0, res.stderr);
  const lines = res.stdout.trim().split(/\r?\n/);
  assert.equal(lines.length, 90);
  const scene = new Scene(), clock = { now: 0 };
  const pool = { add: () => ({ tint: new Color(), born: 0 }) };
  const anchors = { chest: new Vector3(-.3, 1.2, .34), bladeTip: new Vector3(0, 2.2, 0) };
  const kit = {
    ctx: { scene, anchors, env: { palette: {}, flash() {}, glare() {} } }, clock, uniforms: {},
    glints: pool, marks: pool, walls: pool, sparks: { burst() {} },
    blades: { list: [{ phase: 'orbit', present: true, middle: new Vector3(-.2, 2.1, .45) }] },
  };
  const lightning = createLightning(kit);
  const geometry = scene.getObjectByName('vfx.lightning').geometry;
  const random = vi.spyOn(Math, 'random').mockReturnValue(.38);
  let compared = 0, peak = 0, worst = 0;
  try {
    lines.forEach((line, tick) => {
      clock.now = tick / 60;
      if (!tick) lightning.onEvent({ type: 'skyfall', x: .2, z: -1.5, radius: 1.9 });
      if (tick === 9) lightning.onEvent({ type: 'thunder', fromX: 3, fromY: 1.8, fromZ: 2, x: 1.8, y: .8, z: 0 });
      if (tick === 28 || tick === 48) lightning.onEvent({ type: 'boltCaught', x: -.55, z: .6, great: tick === 48 });
      lightning.update({ foeDt: 1 / 60, simDt: 1 / 60 }, { laden: 0 });
      const values = line.split(' ').map(Number), count = values.pop();
      assert.equal(count, geometry.instanceCount, 'link count at ' + tick);
      assert.equal(values.length, count * 9);
      peak = Math.max(peak, count);
      const { array, stride } = geometry.attributes.aFrom.data;
      for (let i = 0; i < count; ++i) {
        const row = values.slice(i * 9, i * 9 + 9);
        const tint = row.pop() ? STORM_COLOR : BLESSING_COLORS.thunder;
        row.push(tint.r, tint.g, tint.b);
        row.forEach((v, j) => {
          const delta = Math.abs(v - array[i * stride + j]);
          assert.ok(delta < 2e-6, `tick ${tick} link ${i} [${j}] ${v} vs ${array[i * stride + j]}`);
          worst = Math.max(worst, delta);
          compared++;
        });
      }
    });
  } finally {
    random.mockRestore();
    lightning.dispose();
  }
  assert.equal(geometry.instanceCount, 0);
  if (process.env.HK_POND_TRACE) console.log({ compared, peak, worst });
});
