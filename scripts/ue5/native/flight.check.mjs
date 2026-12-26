import { strict as assert } from 'node:assert';
import { spawnSync } from 'node:child_process';
import { it } from 'vitest';
import { createBlade, distanceToPath, rememberPose } from '../../../src/game/blade';
import { TICK } from '../../../src/game/config';
import { homeOf, resetFan, snapToFan, updateFan } from '../../../src/game/fan';
import { comeToRest, fly, flyHome, linger, startFlight, startReturn } from '../../../src/game/flight';
import { createWorld } from '../../../src/game/world';

function trace([slot, side, lane, aimX, aimZ, recall]) {
  const w = createWorld(), { player, blades } = w.state;
  player.facing = 0.4;
  blades.push(createBlade(w, 'slash', 1, 0), createBlade(w, 'pierce', 1, 1));
  resetFan(w);
  const b = blades[slot];
  snapToFan(w, b);
  Object.assign(b, { aimX, aimZ, side, lane });
  startFlight(b);
  const rows = [];
  let phase = 0;
  for (let tick = 1; tick <= 200; tick++) {
    w.state.time += TICK;
    player.x += 0.02;
    player.z -= 0.015;
    player.facing += 0.01;
    updateFan(w);
    if (tick === recall) {
      const home = homeOf(w, b, {});
      phase = 2;
      b.phaseTime = 0;
      b.delay = slot * 0.05;
      startReturn(b, home.x, home.z);
    }
    rememberPose(b);
    b.phaseTime += TICK;
    let crossed = false, done = false;
    if (phase === 0) {
      b.aimX += 0.018;
      b.aimZ -= 0.007;
      crossed = fly(b);
      if (b.landed) {
        comeToRest(b);
        b.phaseTime = 0;
        phase = 1;
      }
    } else if (phase === 1) linger(b);
    else done = flyHome(w, b);
    rows.push([tick, phase, +crossed, +done, +b.landed, b.aimX, b.aimZ, b.headX, b.headZ, b.span, b.duration,
      b.flown, b.beyond, b.x, b.y, b.z, b.dx, b.dy, b.dz, b.vx, b.vy, b.vz, b.spin, b.roll, distanceToPath(b, 0.4, 0.7)]);
    if (done) return rows;
  }
  throw Error('did not return');
}

it('matches slash and pierce through moving targets, rim, early recall, rest and return', () => {
  const cases = [];
  for (const slot of [0, 1]) for (const side of [-1, 1]) for (const lane of [0, 1, 2]) {
    for (const args of [[0, 0, 90], [3, 8, 95], [14.99, 0.01, 78], [-5, -9, 9]]) cases.push([slot, side, lane, ...args]);
  }
  const expected = cases.flatMap(trace);
  const proc = spawnSync(process.env.HK_NATIVE_DIR + '/flight', [],
    { input: cases.map(c => c.join(' ')).join('\n') + '\n', encoding: 'utf8', maxBuffer: 6 * 1024 * 1024 });
  if (proc.error) throw proc.error;
  assert.equal(proc.status, 0, proc.stderr);
  const rows = proc.stdout.trim().split(/\r?\n/);
  assert.equal(rows.length, expected.length);
  rows.forEach((r, i) => assert.deepEqual(r.split(' ').map(Number), expected[i], 'flight row ' + i));
});
