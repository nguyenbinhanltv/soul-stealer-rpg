import { strict as assert } from 'node:assert';
import { spawnSync } from 'node:child_process';
import { it } from 'vitest';
import { createBlade, distanceToPath, rememberPose } from '../../../src/game/blade';
import { TICK } from '../../../src/game/config';
import { followFan, resetFan, snapToFan, updateFan } from '../../../src/game/fan';
import { createWorld } from '../../../src/game/world';

it('keeps the two starting blades on the web fan through turns, dash folds and changes of speed', () => {
  const w = createWorld(), { player, blades } = w.state;
  player.facing = 0.4;
  blades.push(createBlade(w, 'slash', 1, 0), createBlade(w, 'pierce', 1, 1));
  resetFan(w);
  for (const b of blades) snapToFan(w, b);
  const input = [], expected = [];
  for (let tick = 1; tick <= 3600; tick++) {
    const x = 5 * Math.sin(tick * 0.017), z = 7 * Math.cos(tick * 0.023) - 7;
    const vx = (x - player.x) / TICK, vz = (z - player.z) / TICK;
    const facing = Math.atan2(vx, vz) + (tick % 201 < 7 ? Math.PI : 0);
    const dash = tick % 61 < 12;
    input.push([x, z, vx, vz, facing, +dash].join(' '));
    Object.assign(player, { x, z, vx, vz, facing, action: dash ? 'dash' : 'run' });
    w.state.time += TICK;
    updateFan(w);
    for (const b of blades) {
      rememberPose(b);
      followFan(w, b);
    }
    expected.push([w.fan.yaw, w.fan.yawSpeed, w.fan.fold,
      ...blades.flatMap(b => [b.x, b.y, b.z, b.dx, b.dy, b.dz, b.vx, b.vy, b.vz, b.spin, b.roll, distanceToPath(b, 1.25, -0.3)])]);
  }
  const p = spawnSync(process.env.HK_NATIVE_DIR + '/fan', [], {
    input: input.join('\n') + '\n', encoding: 'utf8', maxBuffer: 4 * 1024 * 1024,
  });
  if (p.error) throw p.error;
  assert.equal(p.status, 0, p.stderr);
  const rows = p.stdout.trim().split(/\r?\n/);
  assert.equal(rows.length, expected.length);
  rows.forEach((row, tick) => assert.deepEqual(row.split(' ').map(Number), expected[tick], 'tick ' + (tick + 1)));
});
