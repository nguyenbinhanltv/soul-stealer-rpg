import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { Vector3 } from 'three';
import { it } from 'vitest';
import { createCoils } from '../../../src/render/vfx/coils';

it('draws each blade stroke on the same edges during breath, gather and reduced motion', () => {
  const input = [], expected = [];
  const list = [], clock = {now: 0}, camera = {position: new Vector3()}, env = {glareScale: 1};
  const clear = {calm: 1, light: 3};
  const strokes = {
    fits: () => true, pinch() {},
    rung(row, look) { expected.at(-1).push(...row.slice(1), look.seed, look.strength); },
  };
  const vfx = createCoils({blades: {list}, strokes, clock, clear, ctx: {camera, env}});
  for (let i = 0; i <= 720; i++) {
    const now = clock.now = i/60;
    const id = i % 9 + 1, kind = i % 3, tier = i % 5 + 1;
    const aim = i % 41 < 19, time = aim ? (i % 41)/60 : i % 11 === 0 ? .5 : now;
    const thin = i % 6 * .11, still = i % 4 === 0;
    env.glareScale = still ? 0 : 1;
    clear.calm = (i % 8) / 7;
    clear.light = 1 + 2 * clear.calm;
    const grip = new Vector3(.7*Math.cos(i), 1.3, .2*Math.sin(i));
    const direction = new Vector3(Math.sin(i*.6), .9, Math.cos(i*.25)).normalize();
    const length = 1.2 + .4*Math.sin(now);
    const tip = grip.clone().addScaledVector(direction, length);
    const middle = grip.clone().lerp(tip, .55);
    camera.position.set(2 + Math.sin(now), 1.2 + Math.cos(i), 7.5);
    list[0] = {id, tier, time, thin, present: true, phase: aim ? 'aim' : 'orbit',
      archetype: ['slash','pierce','crush'][kind], grip, direction, tip, middle};
    expected.push([id]);
    input.push([id, kind, tier, Number(aim), time, now, clear.calm, thin, Number(still),
      ...grip, ...direction, ...camera.position, length].join(' '));
    vfx.update({}, {myriad: {active: false}, phase: 'playing'});
  }
  const p = spawnSync(process.env.HK_NATIVE_DIR + '/coils', [], {
    encoding: 'utf8', input: input.join('\n'), maxBuffer: 10 * 1024 * 1024,
  });
  assert.equal(p.status, 0, p.stderr);
  const rows = p.stdout.trim().split(/\r?\n/);
  assert.equal(rows.length, expected.length);
  rows.forEach((row, frame) => {
    const actual = row.split(' ').map(Number);
    assert.equal(actual.length, expected[frame].length, 'count at frame ' + frame);
    actual.forEach((value, k) => {
      assert.ok(Math.abs(value - expected[frame][k]) < 1e-8, 'stroke at frame ' + frame + ', value ' + k);
    });
  });
});
