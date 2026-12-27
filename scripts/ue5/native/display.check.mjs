import { strict as assert } from 'node:assert';
import { spawnSync } from 'node:child_process';
import { PerspectiveCamera, Quaternion, Vector3 } from 'three';
import { it } from 'vitest';
import { BladeView } from '../../../src/render/actors/bladeView';
import { Stage } from '../../../src/render/stage';

for (const start of ['peacock', 'bell', 'geese']) {
  it('draws both sides of ' + start + ' through launch, return and hitstop', () => compare(start));
}

function compare(start) {
  const stage = new Stage(), camera = new PerspectiveCamera(), inputs = [], expected = [];
  for (let i = 0; i < 480; i++) {
    const dt = i % 31 === 0 ? 0 : i % 89 === 0 ? .15 : [1 / 60, 1 / 120, 1 / 30][i % 3];
    const alpha = (i % 19) / 19;
    const bearer = { x: Math.cos(i / 8), z: .3, facing: i / 35 };
    camera.position.set(8 * Math.sin(i / 60), 9, 8 * Math.cos(i / 60));
    camera.lookAt(bearer.x, 1.1, bearer.z);
    camera.rotateZ(.08 * Math.sin(i / 9));
    camera.updateMatrixWorld();
    const eye = Math.atan2(camera.position.x - bearer.x, camera.position.z - bearer.z);
    const forms = ['peacock', 'bell', 'geese'];
    // The peacock run also covers the original fixed-layout rehearsal.
    const form = start === 'peacock' || i < 91 ? start : forms[Math.floor(i / 13) % forms.length];
    const input = [dt, bearer.facing, eye, bearer.x, bearer.z, forms.indexOf(form)];
    const foe = { x: Math.sin(i / 11), y: i % 5 === 0 ? .35 : 0, z: Math.cos(i / 31),
      radius: i % 5 === 0 ? .4 : .45, height: i % 5 === 0 ? 1.9 : 1.6 };
    for (const k of [0, 1, 2]) input.push(...new Vector3().setFromMatrixColumn(camera.matrixWorld, k)
      .multiplyScalar(k === 2 ? -1 : 1).toArray());
    input.push(foe.x, foe.y, foe.z, foe.height, foe.radius);
    const blades = [1, -1].map((side, slot) => ({
      id: slot + 1, phase: (i + slot * 5) % 120 < 84 ? 'orbit' : i % 120 < 95 ? 'aim' : 'flight',
      px: .45 * side, py: 1.9, pz: .4, x: side * .6, y: 1.3 + Math.sin(i / 50), z: .6,
      pdx: side, pdy: .4, pdz: .1, dx: .8 * side, dy: .6, dz: .2,
    }));
    stage.update(dt, alpha, bearer, form, blades, camera, [foe]);
    for (const b of blades) {
      const at = new Vector3(b.px, b.py, b.pz).lerp(new Vector3(b.x, b.y, b.z), alpha);
      const axis = new Vector3(b.pdx, b.pdy, b.pdz).lerp(new Vector3(b.dx, b.dy, b.dz), alpha).normalize();
      input.push(+(b.phase === 'orbit'), +(b.phase === 'aim'), ...at.toArray(), ...axis.toArray());
      const shown = stage.show(b, alpha);
      const sway = Math.sin(i * .3) * 2;
      const quaternion = new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), shown.direction);
      const edge = new Vector3(1, 0, 0).applyQuaternion(quaternion);
      input.push(...camera.position.toArray(), ...edge.toArray(), sway);
      const mesh = { position: shown.at, quaternion };
      BladeView.prototype.settle.call({ mesh, direction: shown.direction }, sway, dt, stage.yaw, camera.position);
      const rotated = new Vector3(1, 0, 0).applyQuaternion(quaternion);
      const angle = Math.atan2(edge.clone().cross(rotated).dot(shown.direction), edge.dot(rotated));
      expected.push([angle, stage.yaw, stage.lean, shown.size, ...shown.at.toArray(), ...shown.direction.toArray(), shown.thin]);
    }
    inputs.push(input.join(' '));
  }
  const thinned = expected.filter(row => row.at(-1) > 0);
  assert.ok(thinned.length > 50 && thinned.length < expected.length);
  assert.ok(thinned.some(row => row.at(-1) > .5));
  const proc = spawnSync(process.env.HK_NATIVE_DIR + '/display', [],
    { input: inputs.join('\n') + '\n', encoding: 'utf8' });
  if (proc.error) throw proc.error;
  assert.equal(proc.status, 0, proc.stderr);
  const rows = proc.stdout.trim().split(/\r?\n/);
  assert.equal(rows.length, expected.length);
  rows.forEach((line, i) => {
    const actual = line.split(' ').map(Number);
    assert.equal(actual.length, expected[i].length);
    expected[i].forEach((v, k) => assert(Math.abs(v - actual[k]) <= 1e-8, 'sample ' + i + ' field ' + k));
  });
}
