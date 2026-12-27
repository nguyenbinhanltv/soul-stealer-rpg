import { strict as assert } from 'node:assert';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { AnimationMixer, LoopOnce, Matrix4 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { ASSET_DIR, MANIFEST } from '../assets/lib.mjs';
import { centimeters, difference } from './space.mjs';

const rigid = ['ronin_katana', 'ronin_sheath'];
const markers = ['socket_blade_base', 'socket_blade_tip'];

export async function readRig(id) {
  assert(['ronin', 'husk', 'wisp'].includes(id));
  const data = readFileSync(join(ASSET_DIR, id + '.glb'));
  const sha256 = createHash('sha256').update(data).digest('hex');
  assert.equal(sha256, JSON.parse(readFileSync(MANIFEST, 'utf8')).assets[id].sha256, id);
  // Node has no image decoder. Skip texture instantiation only, preserving the file and tracks.
  const loader = new GLTFLoader().register(() => ({ name: 'EXT_texture_webp', loadTexture: async () => null }));
  const { scene: model, animations } = await loader.parseAsync(data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength), '');
  model.updateMatrixWorld(true);
  const meshes = [];
  model.traverse(o => { if (o.isSkinnedMesh) meshes.push(o); });
  const skeleton = meshes[0]?.skeleton;
  assert(skeleton && meshes.every(o => o.skeleton === skeleton), id + ': expected one skeleton');
  const part = name => {
    const found = model.getObjectByName(name);
    assert(found, id + ': missing ' + name);
    return found;
  };
  const nodes = [...skeleton.bones, ...(id === 'ronin' ? rigid.map(part) : [])];
  assert.equal(new Set(nodes.map(n => n.name)).size, nodes.length, id + ': duplicate node');
  if (id === 'ronin') {
    for (const name of ['ronin_katana', ...markers]) assert.equal(part(name).parent, part('socket_hand_R'), name);
    assert.equal(part('socket_hand_R').parent, part('hand_R'));
    assert.equal(part('ronin_sheath').parent, part('socket_sheath'));
    assert.equal(part('socket_sheath').parent, part('hips'));
  }
  const bind = nodes.map((node, index) => {
    const inverse = skeleton.boneInverses[index];
    return {
      name: node.name, parent: node.parent.name || null, local: node.matrix.toArray(),
      world: node.matrixWorld.toArray(), inverse: inverse?.toArray() ?? null,
    };
  });
  return { id, model, part, nodes, animations, bind, sha256 };
}

export function checkBind(rig) {
  const errors = [];
  for (const bone of rig.bind) {
    if (!bone.inverse) continue;
    const world = new Matrix4().fromArray(bone.world);
    const inverse = new Matrix4().fromArray(bone.inverse);
    const residual = centimeters(world).multiply(centimeters(inverse));
    const error = difference(new Matrix4(), residual);
    assert(error.cm <= 0.1 && error.degrees <= 0.1 && error.scale < 1e-4,
      rig.id + '/' + bone.name + ': bind mismatch ' + JSON.stringify(error));
    errors.push(error);
  }
  return { joints: errors.length, maxCm: Math.max(...errors.map(e => e.cm)), maxDegrees: Math.max(...errors.map(e => e.degrees)) };
}

// Pose time includes the exact end of the clip, including durations stored as float32.
export function* sampleClips(rig) {
  const mixer = new AnimationMixer(rig.model);
  for (const clip of rig.animations) {
    const action = mixer.clipAction(clip).setLoop(LoopOnce, 1);
    action.clampWhenFinished = true;
    action.play();
    const end = Math.ceil(clip.duration * 60 - 1e-4);
    for (let frame = 0; frame <= end; frame++) {
      const time = frame === end ? clip.duration : frame / 60;
      mixer.setTime(time);
      rig.model.updateMatrixWorld(true);
      yield { clip: clip.name, frame, time, world: rig.nodes.map(n => n.matrixWorld.toArray()) };
    }
    action.stop();
  }
  mixer.uncacheRoot(rig.model);
}

// Markers are siblings of the rigid weapon, not its children. Measure their motion in its frame.
export function bladeOffsets(rig) {
  const inverse = rig.part('ronin_katana').matrixWorld.clone().invert();
  return markers.map(name => new Matrix4().multiplyMatrices(inverse, rig.part(name).matrixWorld));
}
