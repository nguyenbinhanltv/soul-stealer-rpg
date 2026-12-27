import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { PerspectiveCamera, Vector3 } from 'three';
import { it } from 'vitest';
import { CameraRig } from '../../../src/render/camera';
import { Field } from '../../../tests/field';

it('matches the original picture camera through drags, scroll, keyboard drift and waterline clamps', () => {
  const camera = new PerspectiveCamera(30, 16/9, .5, 140);
  const rig = new CameraRig(camera);
  const { state } = new Field();
  const root = new Vector3(2, 0, -1);
  state.phase = 'playing';
  state.player.action = 'run';
  const update = (dt) => rig.update({dt, simDt: 0, time: 5, alpha: 1, foeAlpha: 1, foeDt: 0}, state, {root});
  update(1/60);
  const { distance, yaw, pitch, fov } = rig.view;
  const base = camera.position.clone();
  const inputs = [[...rig.eye, distance, yaw, pitch, fov].join(' ')];
  const expected = [];
  rig.roam(true);
  for (let i = 0; i < 600; i++) {
    const dt = [1/60, 1/120, 1/30, .08, 0][i % 5];
    const turn = i % 18 < 6 ? Math.sin(i / 12) * .19 : 0;
    const tilt = i % 170 < 60 ? -.12 : .07;
    const factor = i % 48 === 0 ? (i % 96 ? .015 : 30) : i % 7 === 0 ? .94 : 1;
    const right = i % 4 ? 0 : i % 28 === 0 ? 1.2 : -.06;
    const up = i % 37 === 0 ? (i % 74 ? 1.7 : -1.7) : i % 5 === 0 ? .06 : 0;
    inputs.push([dt, turn, tilt, factor, right, up].join(' '));
    rig.turn(turn, tilt);
    if (factor !== 1) rig.approach(factor);
    if (right || up) rig.drift(right, up);
    update(dt);
    expected.push([...camera.position, ...camera.getWorldDirection(new Vector3()), rig.reach, -camera.projectionMatrix.elements[8]]);
  }
  rig.roam(false);
  update(0);
  assert.ok(base.distanceTo(camera.position) < 1e-8);
  const proc = spawnSync(process.env.HK_NATIVE_DIR + '/roam', [], {encoding: 'utf8', input: inputs.join('\n') + '\n'});
  assert.equal(proc.status, 0, proc.stderr);
  const rows = proc.stdout.trim().split(/\r?\n/);
  assert.equal(rows.length, expected.length);
  assert.ok(expected.some(row => row[1] === .3));
  for (const [i, line] of rows.entries()) {
    const values = line.split(' ').map(Number);
    assert.equal(values.length, expected[i].length);
    expected[i].forEach((value, j) => assert.ok(Math.abs(value - values[j]) < 1e-8, [i, j, value, values[j]].join(' ')));
  }
});
