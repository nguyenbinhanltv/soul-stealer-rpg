import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { PerspectiveCamera, Vector3 } from 'three';
import { it } from 'vitest';
import { CameraRig } from '../../../src/render/camera';
import { Field } from '../../../tests/field';

it('moves from title to play, into the wheel, ride, sword rain, storm, seasonal view, rest and defeat like the web camera', () => {
  const { state } = new Field();
  const camera = new PerspectiveCamera(30, 16/9, .5, 140);
  const rig = new CameraRig(camera);
  const root = new Vector3();
  const input = [], expected = [];
  let time = 0;
  for (let i = 0; i <= 3600; i++) {
    const dt = [1/60, 1/90, 1/30, 1/120, .07][i % 5];
    time += dt;
    const n = i % 1200;
    camera.aspect = [16/9, 390/844, 1.33][Math.floor(i / 1200) % 3];
    const mode = n < 300 ? 0 : n < 600 ? 1 : n < 656 ? 5 : n < 690 ? 1 : n < 752 ? 6 :
      n < 766 ? 1 : n < 870 ? 4 : n < 1000 ? 2 : 3;
    state.myriad.active = mode === 5;
    state.myriad.x = Math.sin(time * 2) * 7;
    state.myriad.z = -3.1;
    state.ordeal = mode === 6 ? { phase: n < 718 ? 'gathers' : 'falls' } : n >= 752 && n < 766 ? { phase: 'passes' } : null;
    state.phase = mode === 0 ? 'title' : mode === 3 ? 'dead' : 'playing';
    state.wheel.presence = n >= 440 && n < 500 ? .75 : 0;
    state.player.home = mode === 2;
    state.player.action = n >= 520 && n < 600 ? 'ride' : (mode === 2 ? 'sheathe' : 'run');
    if (mode === 4) rig.behold(dt * 1.1);
    root.set(Math.sin(time)*4, 0, Math.cos(time)*3);
    if (mode === 0) root.set(0,0,0);
    const vx = state.player.vx = 4*Math.cos(time), vz = state.player.vz = -3*Math.sin(time);
    const lotuses = [{ x: -3, z: 1.5 }, { x: 0, z: .1 }, { x: 3, z: 1.5 }];
    state.offer = n >= 340 && n < 458 ? { lotuses } : null;
    rig.update({dt, simDt: dt, time, alpha: 1, foeAlpha: 1, foeDt: dt}, state, {root});
    input.push([mode, camera.aspect, dt, time, root.x, root.z, vx, vz, Number(state.player.action === 'ride'), state.wheel.presence, Number(!!state.offer), state.myriad.x, state.myriad.z, ...lotuses.flatMap(p => [p.x, p.z])].join(' '));
    const lens = camera.clone();
    lens.rotateZ(.011);
    lens.updateMatrixWorld();
    const pins = lotuses.flatMap(({x,z}) => new Vector3(x, 2.55, z).project(lens).toArray().slice(0, 2));
    expected.push([...camera.position, camera.fov, -camera.projectionMatrix.elements[8], ...pins]);
  }
  const p = spawnSync(process.env.HK_NATIVE_DIR + '/camera', [], { encoding: 'utf8', input: input.join('\n') });
  assert.equal(p.status, 0, p.stderr);
  const rows = p.stdout.trim().split(/\r?\n/);
  assert.equal(rows.length, expected.length);
  rows.forEach((row, frame) => {
    const actual = row.split(' ').map(Number);
    assert.equal(actual.length, 11);
    for (let k = 0; k < 11; k++) {
      // CameraRig updates the projection only when its field changes by > .001 degrees.
      const tolerance = k === 3 ? .00101 : k >= 5 ? .00015 : 1e-8;
      assert.ok(Math.abs(actual[k] - expected[frame][k]) < tolerance,
        'frame ' + frame + ' component ' + k + ': ' + actual[k] + ' vs ' + expected[frame][k]);
    }
  });
});
