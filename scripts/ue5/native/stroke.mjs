// Per-frame diagnostic for -HonKiemRoundCapture -HonKiemMeasureInk -HonKiemMeasureStroke.
// CPU evaluation of the centreline in render/vfx/arcs.ts. Does not sample the display.
import { strict as assert } from 'node:assert';
import { Color, MathUtils, PerspectiveCamera, Scene, Vector3 } from 'three';
import { Feeling } from '../../../src/engine/feel';
import { TICK } from '../../../src/game/config';
import { CameraRig } from '../../../src/render/camera';
import { Arcs } from '../../../src/render/vfx/arcs';
import { Clock } from '../../../src/render/vfx/clock';
import { progress } from '../../../src/render/vfx/pool';
import { createSlashes } from '../../../src/render/vfx/slashes';

function captures(text) {
  assert.equal(text.split('Pond match checks complete').length, 2);
  const rounds = [];
  let update;
  for (const [, kind, data] of text.matchAll(/Pond (stroke|ink) ([^\r\n]+)/g)) {
    const row = data.trim().split(/\s+/).map(Number);
    assert(row.every(Number.isFinite));
    if (kind === 'ink') {
      assert(!update, 'a geometry update was never projected');
      update = row;
      continue;
    }
    if (!update) {
      // The editor can repaint an inactive window without updating the scene.
      assert.deepEqual(row, rounds.at(-1)?.at(-1), 'unexpected HUD redraw');
      continue;
    }
    const [tick, width, height, time, vertices, ...points] = row;
    assert(width > 0 && height > 0);
    assert.deepEqual([tick, time, vertices], update.slice(0, 3));
    assert.equal(vertices % 427, 0);
    assert.equal(points.length, vertices / 427 * 15);
    if (tick === 1) rounds.push([]);
    rounds.at(-1).push(row);
    update = null;
  }
  assert(!update);
  assert.equal(rounds.length, 3);
  for (const r of rounds) assert.equal(r.at(-1)[0], 255);
  return rounds;
}

function marker(a, time, s) {
  const { cos, sin, sqrt } = Math;
  const { smoothstep, lerp } = MathUtils;
  const age = time - a.born - a.sweep * (1 - sqrt(1 - s));
  const reach = a.reach * (1 - a.gather * (1 - smoothstep(s, 0, 0.8)));
  const r = reach * (1 + 0.05 * smoothstep(age, 0, a.fade));
  const f = a.facing, angle = lerp(a.from, a.to, s);
  const front = new Vector3(sin(f), 0, cos(f));
  const rise = new Vector3(cos(f) * cos(a.roll), sin(a.roll), -sin(f) * cos(a.roll));
  const p = a.at.clone().addScaledVector(front, cos(angle) * r).addScaledVector(rise, sin(angle) * r);
  p.y = Math.max(0.03, p.y);
  return p;
}

function checkMarker(point, camera, w, h, coordinates, tick) {
  const [x, y, z, u, v] = coordinates;
  const world = Math.hypot(point.x * 100 - x, point.y * 100 - y, point.z * 100 - z);
  const p = point.project(camera);
  const screen = Math.hypot((1 + p.x) * w / 2 - u, (1 - p.y) * h / 2 - v);
  assert(world <= 0.1, 'world drift at tick ' + tick + ' by ' + world + ' cm');
  assert(screen <= 0.02 * h, 'screen drift at tick ' + tick + ' by ' + screen + ' px');
  return { world, screen };
}

function compare(rows, run, auto) {
  const [, w, h] = rows[0];
  const root = new Vector3(), clock = new Clock(), feel = new Feeling();
  const camera = new PerspectiveCamera(30, w / h, 0.1, 100);
  const rig = new CameraRig(camera);
  const arcs = new Arcs({ scene: new Scene() }, { uNoise: { value: null } });
  const slashes = createSlashes({ arcs, clock, ctx: { anchors: { root } },
    walls: { add: () => ({ born: 0, tint: new Color() }) }, sparks: { burst() {} }, debris: { burst() {} } });
  let frame = 0, cm = 0, px = 0, count = 0;
  run({ ticks: 255, armed: true, auto, choose: (_, tick) => [0, 0, auto && (tick === 42 || tick === 49) ? 8 : 0],
    observe(sim, events) {
      const { tick, player } = sim;
      assert.equal(rows[frame]?.[0], tick, 'missing tick ' + tick);
      for (const e of events) {
        if (e.type === 'slash' || e.type === 'enemyAttack') slashes.onEvent(e, sim);
        const f = feel.of(e);
        if (f?.shake) rig.shake(f.shake);
        if (f?.kick) rig.kick(...f.kick);
      }
      let simDt = TICK;
      while (rows[frame]?.[0] === tick) {
        const [, width, height, now, vertices, ...points] = rows[frame++];
        assert.deepEqual([width, height], [w, h]);
        const info = { dt: TICK, time: frame * TICK, alpha: 0, simDt };
        rig.update(info, sim, { root });
        feel.advance(simDt);
        clock.advance(info);
        assert(Math.abs(clock.now - now) < 1e-8);
        arcs.flush(clock.now);
        const live = arcs.pool.items.filter(a => progress(a, clock.now) >= 0);
        assert.equal(live.length * 427, vertices, 'stroke count tick ' + tick);
        for (const arc of live) {
          for (const s of [0, 0.5, 1]) {
            const { world, screen } = checkMarker(marker(arc, clock.now, s),
              camera, w, h, points.splice(0, 5), tick);
            cm = Math.max(cm, world);
            px = Math.max(px, screen);
            count++;
          }
        }
        simDt = 0;
      }
      root.set(player.x, 0, player.z);
    }
  });
  arcs.dispose();
  assert.equal(frame, rows.length);
  assert(count > 0);
  return { w, h, frame, count, cm, px };
}

export function checkStrokes(text, run) {
  const rounds = captures(text);
  const sample = rounds[0].find(row => row[4] > 0);
  const original = sample.slice();
  sample[5] += 0.11;
  assert.throws(() => compare(rounds[0], run, true), /world drift/);
  sample[5] = original[5];
  sample[8] += original[2] * 0.03;
  assert.throws(() => compare(rounds[0], run, true), /screen drift/);
  sample[8] = original[8];
  const stats = rounds.map((rows, i) => compare(rows, run, i !== 1));
  assert.equal(stats[0].count, stats[2].count);
  console.log('Pond strokes', JSON.stringify(stats));
}
