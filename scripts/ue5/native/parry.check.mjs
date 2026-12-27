import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { Scene, Color } from 'three';
import { it } from 'vitest';
import { Glints } from '../../../src/render/vfx/glints';
import { createParry } from '../../../src/render/vfx/parry';

function reference(contact = false) {
  const clock = { now: 0 };
  const glints = new Glints({ scene: new Scene() }, { uNoise: { value: null } });
  const mist = { burst() {} };
  const marks = { add: () => ({ tint: new Color() }) };
  const view = createParry({ clock, glints, ctx: { env: { flash() {} } }, sparks: mist, debris: mist, marks });
  const rows = [];
  // Capture the values handed to the batch, ahead of Float32 conversion.
  glints.write = (kind, x, y, z, bx, by, bz, size, tint, cover, t, power, turn, seed, head, tail, pull) => {
    const closing = !contact && kind === 2 && bx === 1;
    rows.at(-1).push(closing ? 5 : kind, x, y, z, size, power, cover, pull, t, turn, head, tail,
      ...(kind === 4 ? [bx, by, bz] : [0, 0, 0]), +(tint.r > .5));
  };
  return { clock, glints, view, rows };
}

function compare(input, expected) {
  const proc = spawnSync(process.env.HK_NATIVE_DIR + '/parry', [], {
    input: input.map(a => a.join(' ')).join('\n') + '\n', encoding: 'utf8',
  });
  assert.equal(proc.status, 0, proc.stderr);
  const rows = proc.stdout.trim().split(/\r?\n/);
  assert.equal(rows.length, expected.length);
  rows.forEach((row, i) => {
    const actual = row.split(' ').map(Number);
    assert.equal(actual.length, expected[i].length, 'drawing count at ' + i);
    expected[i].forEach((v, j) => assert(Math.abs(actual[j] - v) < 1e-10,
      'frame ' + i + ' field ' + j + ' expected ' + v + ' got ' + actual[j]));
  });
}

it('closes the same ring and shows the star at the web parry window for claws and sky bolts', () => {
  const { clock, glints, view, rows } = reference();
  const input = [];
  for (let i = 0; i <= 180; ++i) {
    clock.now = i / 120;
    const threatId = i < 61 ? 9 : i < 122 ? -1 : i < 135 ? 0 : i < 157 ? 5 : 7;
    const left = i < 61 ? (60 - i) / 120 : i < 122 ? (60 - Math.floor((i - 61) / 2)) / 120 :
      i < 135 ? 0 : i === 157 ? .28 : (180 - i) / 120;
    const player = { x: i * .02, z: .7, threatId, threatIn: left };
    const foe = { id: threatId, x: i < 14 ? player.x : 2, z: i < 14 ? .7 : 1.6 };
    const found = threatId > 0 && i !== 39;
    rows.push([clock.now]);
    view.update(0, { player, enemies: found ? [foe] : [] });
    glints.flush(clock.now);
    input.push([clock.now, found || threatId === -1 ? threatId : 0, left, player.x, player.z, foe.x, foe.z]);
  }
  assert.equal(rows[39].length, 1);
  assert.equal(rows[157][1], 0);
  assert.equal(rows[61][3], 2.35);
  compare(input, rows);
});

for (const side of [0, 1]) {
  it('matches the two cuts, star and opening ring on parry side ' + side, () => {
    const { view, glints, clock, rows } = reference(true);
    const input = [], x = .8, z = -1.2, facing = -2.7;
    const random = Math.random;
    try {
      Math.random = () => .5;
      view.onEvent({ type: 'parry', enemyId: 4, x, z, facing, side }, { enemies: [{ id: 4, kind: 'husk' }] });
    } finally {
      Math.random = random;
    }
    for (let i = 0; i <= 85; ++i) {
      clock.now = i / 240;
      rows.push([clock.now]);
      glints.flush(clock.now);
      input.push([clock.now, -side - 2, 0, x, z, facing, .45]);
    }
    assert.equal(rows[0].length, 65);
    assert.equal(rows.at(-1).length, 1);
    compare(input, rows);
  });
}
