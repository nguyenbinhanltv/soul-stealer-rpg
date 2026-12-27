import { strict as assert } from 'node:assert';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { it } from 'vitest';
import { ASSET_DIR } from '../../assets/lib.mjs';
import { DRAGON, GATE } from '../../../src/game/config';
import { Colossus, newPose } from '../../../src/render/actors/colossus';
import { Serpent } from '../../../src/render/actors/serpent';

async function source(id) {
  const rows = readFileSync('docs/ue5/assets-09d97f4.csv', 'utf8').trim().split(/\r?\n/);
  const row = rows.find(r => r.startsWith(id + ',')).split(',');
  const data = readFileSync(join(ASSET_DIR, id + '.glb'));
  assert.equal(createHash('sha256').update(data).digest('hex'), row.at(-1));
  const loader = new GLTFLoader().register(() => ({ name: 'EXT_texture_webp', loadTexture: async () => null }));
  const { scene, animations } = await loader.parseAsync(data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength), '');
  scene.updateMatrixWorld(true);
  assert.equal(animations.length, 0);
  const bones = new Map();
  scene.traverse(node => {
    if (!node.isBone) return;
    assert(!bones.has(node.name));
    bones.set(node.name, node);
  });
  assert.equal(bones.size, Number(row[5]));
  function part(name) {
    assert(bones.has(name), id + ': missing ' + name);
    return bones.get(name);
  }
  function sample() {
    scene.updateMatrixWorld(true);
    return [...bones.values()].map(b => {
      const world = b.matrixWorld;
      assert(world.elements.every(Number.isFinite) && world.determinant() > 0, id + '/' + b.name);
      return world.toArray();
    });
  }
  return { scene, sample, part };
}

it('retains the procedural gate hinges, posts, mask and flame anchors', async () => {
  const { scene, sample, part } = await source('gate');
  for (const name of ['root', 'roof', 'mask', 'door_L', 'door_R', 'post_L', 'post_R', 'socket_core']) part(name);
  const { lamps } = scene.getObjectByName('gate_body').userData;
  assert.equal(lamps.length, 3 * GATE.holds);
  assert(lamps.every(Number.isFinite));
  assert.equal(sample().length, 8);
});

// Inputs here exercise the actual web drivers in isolation, not the attack timeline.
async function trial(id) {
  const { sample, part } = await source(id);
  const frames = [];
  part('socket_mouth');
  part('socket_core');
  if (id === 'dragon') {
    const serpent = new Serpent(part);
    assert.equal(serpent.at.length, 30);
    for (let tick = 0; tick <= 60; tick++) {
      const t = tick / 60;
      serpent.at.forEach((p, i) => p.set(.2 * Math.sin(t + i), 1 + t, t - i * DRAGON.spine.step));
      serpent.bend(0);
      serpent.pose({ pitch: t / 3, jaws: t }, 0, -t / 4, t, t);
      frames.push(sample());
    }
  } else {
    const giant = new Colossus(part), pose = newPose();
    pose.hands.forEach((hand, i) => {
      hand.at.copy(part(i === 0 ? 'palm_L' : 'palm_R').position);
      hand.stump.copy(hand.at);
      hand.pole.set(0, -1, -1);
    });
    for (let tick = 0; tick <= 60; tick++) {
      const t = tick / 60;
      Object.assign(pose, { lean: t / 4, twist: -t / 5, rise: .1 * t, jaw: t });
      giant.bend(pose);
      giant.carryHead(pose.twist, .5, pose.head);
      for (const hand of pose.hands) hand.curl = t;
      giant.put(pose, { time: t, dt: 1 / 60, beat: 1 + t / 10, breath: Math.sin(t * 1.3), rattle: 0, split: 0 });
      frames.push(sample());
    }
  }
  assert.notDeepEqual(frames[0], frames[60]);
  return frames;
}

for (const id of ['giant', 'dragon']) {
  it('repeats 61 independent web pose samples with every ' + id + ' joint', async () => {
    assert.deepEqual(await trial(id), await trial(id));
  });
}
