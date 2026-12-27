import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { Scene, Vector3 } from 'three';
import { it } from 'vitest';
import { createSim } from '../../../src/game/sim';
import { openTape } from '../../../src/game/tape';
import { createBolts } from '../../../src/render/vfx/bolts';

it('projects both Wisp flight clocks against the web instance buffer on all U01 ticks', () => {
  const sim = createSim();
  const step = openTape(sim, readFileSync('docs/ue5/ordinary-12345.tape'), 12345);
  const scene = new Scene();
  const art = createBolts({ clock: { dt: 0 }, ctx: { scene, giant: {} }, marks: { glow() {} }, uniforms: {} });
  const g = scene.getObjectByName('vfx.bolts').geometry;
  assert.equal(g.attributes.position.count, 6);
  assert.equal(g.index.count, 12);
  const result = spawnSync(process.env.HK_NATIVE_DIR + '/fire', [], { encoding: 'utf8' });
  assert.equal(result.status, 0, result.stderr);
  const rows = result.stdout.trim().split(/\r?\n/);
  let index = 0;
  const frame = { alpha: .73, foeAlpha: .18 };
  art.update(frame, sim.state);
  const count = [0, 0];
  for (let tick = 1; tick <= 3600; ++tick) {
    assert(step());
    sim.drainEvents();
    art.update(frame, sim.state);
    const { array, stride } = g.attributes.aPlace.data;
    for (let i = 0; i < g.instanceCount; ++i) {
      const data = [...array.slice(i * stride, (i+1) * stride)];
      const v = new Vector3(data[4] + 1e-4, -.8 * data[6], -.6 * data[6]).normalize();
      const seen = Math.hypot(v.x, v.y);
      const tail = Math.max(5.2 * seen, 2.2) * data[9] * (1 + 1.1 * data[10]);
      const want = [tick, ...data, v.x / Math.max(seen, .001), v.y / Math.max(seen, .001), tail];
      const actual = rows[index++].split(' ').map(Number);
      assert.equal(actual.length, want.length);
      for (let k = 0; k < want.length; k++)
        assert.ok(Math.abs(want[k] - actual[k]) < .000002, [tick, k, want[k], actual[k]].join(' '));
      count[data[10]]++;
    }
  }
  assert.equal(index, rows.length);
  assert.deepEqual(count, [428, 6]);
  art.dispose();
});
