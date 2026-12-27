import { strict as assert } from 'node:assert';
import { closeSync, mkdirSync, openSync, renameSync, writeFileSync } from 'node:fs';
import { Matrix4, Vector3 } from 'three';
import { it } from 'vitest';
import { PLAYER, SLASH, TICK } from '../src/game/config';
import { RoninMotion } from '../src/render/actors/roninMotion';
import { bladeOffsets, checkBind, readRig, sampleClips } from '../scripts/ue5/rig.mjs';
import { centimeters, difference, toUE, triangle } from '../scripts/ue5/space.mjs';

it('changes basis exactly once for points, headings, winding and nested transforms', () => {
  const point = v => new Vector3(...toUE(v));
  const origin = point([0, 0, 0]);
  assert.equal(origin.length(), 0);
  for (const [source, target] of [
    [[1, 0, 0], [0, -100, 0]], [[0, 1, 0], [0, 0, 100]],
    [[0, 0, 1], [100, 0, 0]], [[1, 2, 3], [300, -100, 200]],
  ]) assert(point(source).equals(new Vector3(...target)));
  const vertices = [[1, 2, 3], [-4, 6, 5], [2, 0, 7]];
  const normal = ([a, b, c]) => b.clone().sub(a).cross(c.clone().sub(a)).normalize();
  const expected = point(normal(vertices.map(v => new Vector3(...v))).toArray()).normalize();
  assert(normal(triangle(vertices).map(point)).distanceTo(expected) < 1e-10);
  const parent = new Matrix4().makeRotationY(Math.PI / 2).setPosition(1, 2, 3);
  const child = new Matrix4().makeTranslation(0, 0, 1);
  const actual = centimeters(parent).multiply(centimeters(child));
  assert(new Vector3().setFromMatrixPosition(actual).distanceTo(new Vector3(300, -200, 200)) < 1e-10);
  assert(difference(centimeters(parent.clone().multiply(child)), actual).degrees < 1e-5);
  assert.throws(() => difference(parent, new Matrix4().makeScale(-1, 1, 1)), /reflected/);
  assert.throws(() => difference(parent, new Matrix4().makeShear(1, 0, 0, 0, 0, 0)), /shear/);
});

function capture(name, run) {
  if (process.env.HK_UE5_CAPTURE !== '1') return run(() => {});
  const dir = 'artifacts/ue5/u03';
  mkdirSync(dir, { recursive: true });
  const output = dir + '/' + name + '.ndjson';
  const temp = output + '.' + process.pid;
  const file = openSync(temp, 'w');
  try {
    run(row => writeFileSync(file, JSON.stringify(row) + '\n'));
  } finally {
    closeSync(file);
  }
  renameSync(temp, output);
}

for (const [id, joints, clips] of [['ronin', 122, 30], ['husk', 32, 8]]) {
  it('samples ' + id + ' world matrices through every clip end, with source inverse binds', async () => {
    const rig = await readRig(id);
    const report = checkBind(rig);
    assert.equal(report.joints, joints);
    const rest = id === 'ronin' ? bladeOffsets(rig) : [];
    const ends = new Map();
    let count = 0;
    capture(id, write => {
      write({ id, sha256: rig.sha256, hz: 60, units: 'm', bind: rig.bind });
      for (const row of sampleClips(rig)) {
        assert(row.world.every(m => m.every(Number.isFinite)), row.clip);
        if (rest.length) bladeOffsets(rig).forEach((matrix, i) => {
          const error = difference(centimeters(rest[i]), centimeters(matrix));
          assert(error.cm < 1e-5 && error.degrees < 1e-4, row.clip + '/' + row.frame);
        });
        ends.set(row.clip, row.time);
        count++;
        write(row);
      }
    });
    assert.equal(ends.size, clips);
    assert.equal(count, id === 'ronin' ? 2008 : 371);
    for (const clip of rig.animations) assert.equal(ends.get(clip.name), clip.duration);
    console.log({ id, ...report, clips, samples: count });
  }, 60_000);
}

it('keeps the hand and both blade markers on one rigid weapon through interrupted web blends', async () => {
  const rig = await readRig('ronin');
  const motion = new RoninMotion(rig, rig.animations);
  const rest = bladeOffsets(rig);
  const act = { legs: null, steady: true, again: false, vx: 0, vz: 0, gait: 'run', gaze: 0 };
  const sequence = [
    ['idle', 20], ['run', 30], ['sheathe', 66], ['poised', 6], ['draw', 20],
    ['slash_1', 24], ['slash_2', 24], ['slash_3', 32], ['slash_1', 3], ['dash', 12], ['idle', 24],
  ];
  let tick = 0;
  capture('blends', write => {
    write({ id: rig.id, sha256: rig.sha256, hz: 60, units: 'm', bind: rig.bind });
    for (const [clip, frames] of sequence) {
      const duration = clip.startsWith('slash_') ? SLASH.duration[Number(clip.at(-1)) - 1]
        : clip === 'dash' ? PLAYER.dashDuration : motion.secondsOf(clip);
      for (let i = 0; i < frames; i++) {
        const progress = Math.min(1, i * TICK / duration);
        const vz = clip === 'run' ? PLAYER.speed : 0;
        motion.update(TICK, { ...act, clip, duration, progress, vz }, 0, vz * TICK);
        rig.model.updateMatrixWorld(true);
        tick++;
        for (const [j, matrix] of bladeOffsets(rig).entries()) {
          assert(difference(centimeters(rest[j]), centimeters(matrix)).cm < 1e-5);
        }
        write({ tick, clip, progress, world: rig.nodes.map(n => n.matrixWorld.toArray()) });
      }
    }
  });
  assert.equal(tick, 261);
}, 30_000);

it('keeps a single rigid katana under its original driver over 100 draw and sheathe cycles', async () => {
  const rig = await readRig('ronin');
  const motion = new RoninMotion(rig, rig.animations);
  const katana = rig.part('ronin_katana'), socket = rig.part('socket_hand_R');
  const rest = bladeOffsets(rig);
  for (let cycle = 0; cycle < 100; cycle++) {
    for (const clip of ['draw', 'sheathe']) {
      const duration = motion.secondsOf(clip);
      const frames = Math.round(duration / TICK);
      for (let frame = 0; frame < frames; frame++) {
        motion.update(TICK, {
          clip, progress: frame / frames, duration, steady: true, again: false,
          legs: null, vx: 0, vz: 0, gait: 'run', gaze: 0,
        }, 0, 0);
        rig.model.updateMatrixWorld(true);
        assert.equal(katana.parent, socket);
        for (const [i, matrix] of bladeOffsets(rig).entries()) {
          const diff = difference(centimeters(rest[i]), centimeters(matrix));
          assert(diff.cm < 1e-5 && diff.degrees < 1e-4, clip + '/' + cycle + '/' + frame);
        }
      }
      assert.equal(rig.model.getObjectsByProperty('name', 'ronin_katana').length, 1);
    }
  }
}, 60_000);
