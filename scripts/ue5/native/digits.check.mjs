import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { PerspectiveCamera, Scene, Vector3 } from 'three';
import { it, vi } from 'vitest';
import { createNumbers } from '../../../src/render/vfx/numbers';

// A number over a struck foe stands half a metre higher on the web, clear of the ink; the desktop keeps the height it had (`render_source.py`).
const RAISED = .5;

// Same 11 measurements for both paths. The actual atlas is made offline by digits.mjs.
const { advance } = vi.hoisted(() => ({
  advance: Float32Array.from([.5986875, .3858124, .567, .581625, .610875, .58325, .5970625, .510125, .575125, .5970625, .52]),
}));
vi.mock('../../../src/render/vfx/glyphs', () => ({
  STAR: 10, CELLS: 11, CELL_WIDTH: 100, CELL_HEIGHT: 128,
  createGlyphs: () => ({ texture: null, advance, dispose() {} }),
}));

it('matches damage numbers, outlines, joins, re-strikes and pool reuse across a sword rain', () => {
  const scene = new Scene(), hat = new Vector3(.4, 1.84, -1.2);
  const clock = { now: 0 };
  const numbers = createNumbers({ ctx: { scene, camera: new PerspectiveCamera(), anchors: { hat } }, clock, uniforms: {} });
  const geometry = scene.getObjectByName('vfx.numbers').geometry;
  numbers.update();
  const rows = [advance.join(' ')], frames = [];
  const random = vi.spyOn(Math, 'random').mockReturnValue(.5);
  try {
    for (let tick = 0; tick <= 150; ++tick) {
      clock.now = tick / 60;
      const events = [];
      const hit = (enemyId, damage, crit, strong, source = 'katana') => events.push({
        type: 'hit', enemyId, damage, crit, strong, source,
        x: .45 * (enemyId % 4) + tick / 100, y: 1, z: enemyId % 5, dirX: enemyId % 2 ? -1 : 1,
      });
      if (tick === 0) {
        hit(1, 5.5, false, false);
        hit(2, .05, false, true, 'myriad');
        events.push({ type: 'playerHit', damage: 8.5, dirX: -1 });
      }
      if (tick === 12 || tick === 26) hit(1, 19.5, true, true, 'slash');
      if (tick === 41) hit(1, 100090, false, true, 'turned');
      if (tick === 46 || tick === 52)
        for (let id = tick; id < tick + 32; id++) hit(id, id * 31, id % 2 === 1, id % 3 === 0, 'myriad');
      rows.push([clock.now, events.length].join(' '));
      for (const e of events) {
        numbers.onEvent(e, {});
        const hurt = e.type === 'playerHit';
        const at = hurt ? hat : e;
        const cold = !hurt && ['myriad', 'slash'].includes(e.source);
        rows.push([hurt ? -1 : e.enemyId, e.damage, +!!e.crit, +!!e.strong, +cold, at.x, at.y + (hurt ? 0 : RAISED), at.z, .7 * e.dirX].join(' '));
      }
      numbers.update();
      const { array, stride } = geometry.attributes.aPlace.data;
      assert.equal(stride, 11);
      frames.push(array.slice(0, stride * geometry.instanceCount));
    }
  } finally {
    random.mockRestore();
    numbers.dispose();
  }
  const result = spawnSync(process.env.HK_NATIVE_DIR + '/digits', [], {
    input: rows.join('\n') + '\n', encoding: 'utf8', maxBuffer: 4 * 1024 * 1024,
  });
  assert.equal(result.status, 0, result.stderr);
  const output = result.stdout.trim().split(/\r?\n/);
  assert.equal(output.length, frames.length);
  let compared = 0, peak = 0, worst = 0;
  output.forEach((line, tick) => {
    const data = line.split(' ').map(Number);
    const count = data.pop();
    peak = Math.max(peak, count);
    assert.equal(count * 11, frames[tick].length, 'glyph count at ' + tick);
    assert.equal(data.length, frames[tick].length);
    data.forEach((v, j) => {
      const delta = Math.abs(v - frames[tick][j]);
      assert.ok(delta < 1e-6, `tick ${tick} field ${j}: ${v} vs ${frames[tick][j]}`);
      worst = Math.max(worst, delta);
      compared++;
    });
  });
  assert.ok(compared > 45000);
  assert.equal(frames.at(-1).length, 0);
  if (process.env.HK_POND_TRACE) console.log({ compared, peak, worst });
});
