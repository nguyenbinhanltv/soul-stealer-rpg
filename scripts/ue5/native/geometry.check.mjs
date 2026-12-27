import { strict as assert } from 'node:assert';
import { spawnSync } from 'node:child_process';
import { it } from 'vitest';
import { Math as exact } from '../../../src/game/exact';
import { turnBetween } from '../../../src/game/math';
import { Rng } from '../../../src/game/rng';
import { within } from '../../../src/game/forms';
import { bendRoundLanterns, constrain, freeRun } from '../../../src/game/arena';
import { ARENA, ENEMIES, FORMS, IAIDO, OBSTACLES, PLAYER } from '../../../src/game/config';

const buffer = new DataView(new ArrayBuffer(8));
function bits(n) {
  buffer.setFloat64(0, n);
  return buffer.getBigUint64(0).toString();
}
function compare(rows) {
  const input = rows.map(([type, data]) => [type, ...data.map(bits)].join(' ')).join('\n') + '\n';
  const proc = spawnSync(process.env.HK_NATIVE_DIR + '/geometry', [], {
    input, encoding: 'utf8', maxBuffer: 8 * 1024 * 1024,
  });
  if (proc.error) throw proc.error;
  assert.equal(proc.status, 0, proc.stderr || 'geometry exit ' + proc.status);
  const actual = proc.stdout.trim().split(/\r?\n/);
  let line = 0;
  for (const [type, data, outputs] of rows) for (const values of outputs) {
    assert.equal(actual[line]?.trim(), values.map(bits).join(' '), type + ' row ' + line + ' input ' + data);
    line++;
  }
  assert.equal(actual.length, line);
}

it('matches the binary64 bits of the web math, including negative zero and half steps', () => {
  const rng = new Rng(12345), rows = [];
  function add(a, x, y, s, power) {
    const result = [exact.sin(a), exact.cos(a), exact.atan2(y, x), exact.asin(s), exact.acos(s),
      exact.exp(x), exact.pow(exact.abs(y), power), exact.round(a), turnBetween(x, y)];
    rows.push(['M', [a, x, y, s, power], [result]]);
  }
  for (const v of [0, -0, 0.5, -0.5, 0.49999999999999994, -1.5, 1.5, 0.4375, 0.6875, 1.1875, 2.4375]) {
    add(v, 1, v, 1, 2);
    add(-v, -1, v, -1, 3);
  }
  for (let i = 0; i < 8192; i++) {
    add(rng.range(-300, 300), rng.range(-20, 20), rng.range(-20, 20), rng.range(-1, 1), rng.range(-3, 3));
  }
  compare(rows);
});

const radii = [PLAYER.radius, ENEMIES.husk.radius, ENEMIES.brute.radius];
it('matches body motion, slide, obstacle order, steering and free paths 1 mm around each boundary', () => {
  const rows = [['D', [], OBSTACLES.map(o => [o.x, o.z, o.radius])]];
  function add(x, z, radius, heading) {
    const body = { x, z, vx: 3.1, vz: -4.5 };
    const way = { x: exact.sin(heading), z: exact.cos(heading) };
    const reach = 20;
    const data = [x, z, body.vx, body.vz, radius, way.x, way.z, reach];
    const run = freeRun(x, z, way.x, way.z, radius, reach);
    bendRoundLanterns(way, x, z, radius, reach);
    const normal = constrain(body, radius);
    rows.push(['B', data, [[body.x, body.z, body.vx, body.vz, +!!normal, normal?.x ?? 0, normal?.z ?? 0,
      way.x, way.z, run.distance, +run.stone]]]);
  }
  for (const radius of radii) {
    for (const stone of OBSTACLES) add(stone.x, stone.z, radius, 0);
    for (let i = 0; i < 16; i++) for (const mm of [-0.001, 0, 0.001]) {
      const angle = i * exact.PI / 8, x = exact.sin(angle), z = exact.cos(angle);
      const rim = ARENA.radius - radius + mm;
      add(x * rim, z * rim, radius, angle);
      for (const stone of OBSTACLES) {
        const distance = stone.radius + radius + mm;
        add(stone.x + x * distance, stone.z + z * distance, radius, angle + exact.PI);
      }
    }
  }
  compare(rows);
});

it('matches the two angular edges, thrust sides, overlap and range of every cut', () => {
  const rows = [];
  for (const arc of [...Object.values(FORMS), { ...IAIDO, halfWidth: 0 }]) for (const r of radii) {
    for (const d of [0, r, 2, arc.range + r - 0.001, arc.range + r, arc.range + r + 0.001]) {
      const edge = arc.halfWidth ? exact.asin(Math.min(1, (arc.halfWidth + r) / d)) :
        arc.halfAngle + (d > r ? exact.asin(r / d) : exact.PI);
      for (const sign of [1, -1]) for (const offset of [-0.001, 0, 0.001]) {
        const aside = sign * (edge + offset / Math.max(d, r));
        rows.push(['A', [arc.range, arc.halfAngle, arc.halfWidth, d, aside, r], [[+within(arc, d, aside, r)]]]);
      }
    }
  }
  compare(rows);
});
