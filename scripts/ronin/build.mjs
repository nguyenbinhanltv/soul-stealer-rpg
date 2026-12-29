/**
 * Puts the ronin of the game together: the figure from the workshop (see figure.py),
 * the sockets the game looks for, what sways on him, and his thirty clips. The eight of bearing.mjs come in a file of
 * their own, because the first visit has no room for them.
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { EXTTextureWebP } from '@gltf-transform/extensions';
import { Matrix4, Quaternion, Vector3 } from 'three';
import { roninBearing } from './bearing.mjs';
import { allClips } from './clips.mjs';
import { dress } from './dress.mjs';
import { BONE, boneOf } from './names.mjs';
import { NAMES, PARENT } from './skeleton.mjs';
import { FPS } from './stance.mjs';

const here = (file) => new URL(file, import.meta.url);

/** Places the game looks for, seen from the bone that carries them. */
const SOCKETS = [
  ['socket_scarf_L', 'chest', [0.092, 0.132, -0.1]],
  ['socket_scarf_R', 'chest', [0.03, 0.128, -0.104]],
  ['socket_back', 'chest', [0, 0.06, -0.274]],
  ['socket_chest', 'chest', [0, 0.03, 0.036]],
  ['socket_hand_L', 'hand_L', [0.15, -0.02, 0]],
];
/** Metres past the guard at which the cutting part of the blade begins, for the light it trails. */
const BLADE_FROM = 0.143;
/** Parts that hang from a single bone. */
const RIGID = { ronin_hat: 'socket_hat', ronin_katana: 'socket_hand_R', ronin_sheath: 'socket_sheath', ronin_scarf_L: 'socket_scarf_L', ronin_scarf_R: 'socket_scarf_R' };

/** The furthest point of the blade from the hand, and the middle of its cutting edge near the guard. */
function edgeOf(steel) {
  const points = Array.from({ length: steel.getCount() }, (_, i) => new Vector3(...steel.getElement(i, [])));
  const tip = points.reduce((far, p) => (p.lengthSq() > far.lengthSq() ? p : far));
  const along = tip.clone().normalize();
  const near = points.filter((p) => Math.abs(p.dot(along) - BLADE_FROM) < 0.03);
  const base = near.reduce((sum, p) => sum.add(p), new Vector3()).divideScalar(near.length);
  return { base, tip };
}

async function figure(io) {
  const doc = await io.read(fileURLToPath(here('figure.glb')));
  const root = doc.getRoot();
  const [scene, ...unused] = root.listScenes().sort((a, b) => b.listChildren().length - a.listChildren().length);
  for (const other of unused) other.dispose();
  root.setDefaultScene(scene);
  const buffer = root.listBuffers()[0];
  const [skin, ...others] = root.listSkins();

  // The sword and the scabbard came with skins of their own, though of the same bones.
  const joints = skin.listJoints();
  for (const other of others) {
    if (other.listJoints().some((joint, i) => joint !== joints[i])) throw new Error('The parts of the figure have different bones');
  }
  const matrix = new Matrix4();
  const at = new Map(joints.map((joint) => [joint, new Vector3().setFromMatrixPosition(matrix.fromArray(joint.getWorldMatrix()))]));
  const parts = Object.fromEntries(root.listNodes().filter((node) => node.getMesh()).map((node) => [node.getName(), node]));
  const stands = new Map(Object.values(parts).map((node) => [node, new Matrix4().fromArray(node.getWorldMatrix())]));

  // At rest no bone is turned: what a clip says is then simply the turn of the bone.
  const bones = {};
  for (const joint of joints) {
    const over = joint.getParentNode();
    const from = at.get(over) ?? new Vector3();
    joint.setTranslation(at.get(joint).clone().sub(from).toArray()).setRotation([0, 0, 0, 1]).setScale([1, 1, 1]);
    joint.setName(boneOf(joint.getName()));
    bones[joint.getName()] = joint;
    if (!at.has(over)) scene.addChild(joint);
  }
  const place = (name) => at.get(bones[name]);
  for (const [name, bone, offset] of SOCKETS) {
    bones[name] = doc.createNode(name).setTranslation(offset);
    bones[bone].addChild(bones[name]);
    at.set(bones[name], place(bone).clone().add(new Vector3(...offset)));
  }

  for (const [name, socket] of Object.entries(RIGID)) {
    const node = parts[name];
    const mesh = node.getMesh();
    if (node.getSkin()) {
      const { x, y, z } = place(socket);
      for (const position of new Set(mesh.listPrimitives().map((p) => p.getAttribute('POSITION')))) {
        for (let i = 0; i < position.getCount(); i++) {
          const p = position.getElement(i, []);
          position.setElement(i, [p[0] - x, p[1] - y, p[2] - z]);
        }
      }
      for (const primitive of mesh.listPrimitives()) primitive.setAttribute('JOINTS_0', null).setAttribute('WEIGHTS_0', null);
      node.setSkin(null).setMatrix(new Matrix4().toArray());
    } else if (name.startsWith('ronin_scarf')) {
      node.setMatrix(new Matrix4().toArray()).setExtras({ cloth: true });
    } else {
      node.setMatrix(new Matrix4().setPosition(place(socket).clone().negate()).multiply(stands.get(node)).toArray());
    }
    bones[socket].addChild(node);
    mesh.setName(name);
  }

  const { base, tip } = edgeOf(parts.ronin_katana.getMesh().listPrimitives().find((p) => p.getMaterial().getName() === 'M_Steel').getAttribute('POSITION'));
  for (const [name, spot] of [['socket_blade_base', base], ['socket_blade_tip', tip]]) {
    bones[name] = doc.createNode(name).setTranslation(spot.toArray());
    bones.socket_hand_R.addChild(bones[name]);
    at.set(bones[name], place('socket_hand_R').clone().add(spot));
  }

  // One skin for the body, with every bone and socket in it.
  const body = parts.ronin_body;
  const all = [...joints, ...Object.values(bones).filter((node) => !joints.includes(node))];
  const inverse = new Float32Array(all.length * 16);
  all.forEach((node, i) => new Matrix4().setPosition(at.get(node).clone().negate()).toArray(inverse, i * 16));
  for (const old of root.listSkins()) old.dispose();
  const own = doc.createSkin('ronin').setSkeleton(bones.root).setInverseBindMatrices(doc.createAccessor().setType('MAT4').setArray(inverse).setBuffer(buffer));
  for (const node of all) own.addJoint(node);
  body.setSkin(own).setMatrix(new Matrix4().toArray());
  scene.addChild(body);
  // What is left of the workshop's file: the armature that held the bones.
  const kept = new Set([...all, ...Object.values(parts)]);
  for (const node of root.listNodes()) if (!kept.has(node)) node.dispose();

  const { chains, colliders } = JSON.parse(readFileSync(here('sway.json'), 'utf8'));
  const near = (point, bone) => new Vector3(...point).sub(place(bone)).toArray().map((v) => Math.round(v * 1e4) / 1e4);
  bones.root.setExtras({
    sway: {
      chains: chains.map(({ tip: end, ...chain }) => ({ ...chain, tip: near(end, chain.bones.at(-1)) })),
      colliders: colliders.map(({ bone, at: from, to, radius }) => ({ bone, at: near(from, bone), ...(to && { to: near(to, bone) }), radius })),
    },
  });

  doc.createExtension(EXTTextureWebP).setRequired(true);
  const picture = doc.createTexture('ronin').setImage(new Uint8Array(readFileSync(here('figure.webp')))).setMimeType('image/webp');
  for (const material of root.listMaterials()) {
    if (material.getName() === 'M_Glow') material.setBaseColorFactor([0.1, 0.5, 0.62, 1]).setEmissiveFactor([0.2, 0.85, 1]);
    else material.setBaseColorTexture(picture);
  }

  return { doc, buffer, bones };
}

export async function buildRonin(io) {
  const { doc, buffer, bones } = await figure(io);
  for (const [name, clip] of Object.entries(allClips())) animate(doc, buffer, bones, name, clip);
  return doc;
}

/** Only his bones, and how he bears himself. */
export async function buildBearing(io) {
  const { doc, buffer, bones } = await figure(io);
  const root = doc.getRoot();
  const kept = new Set(Object.values(bones));
  for (const node of root.listNodes()) if (!kept.has(node)) node.dispose();
  for (const thing of [...root.listSkins(), ...root.listMeshes(), ...root.listMaterials(), ...root.listTextures()]) thing.dispose();
  for (const extension of root.listExtensionsUsed()) extension.dispose();
  bones.root.setExtras({});
  for (const [name, clip] of Object.entries(roninBearing())) animate(doc, buffer, bones, name, clip);
  return doc;
}

/** `loose` holds what comes off in a clip: for a bone of its own, frame by frame, where it is seen from the bone it hangs on. */
export function animate(doc, buffer, bones, name, clip) {
  const { poses, seconds } = clip;
  const animation = doc.createAnimation(name);
  const input = doc.createAccessor().setType('SCALAR').setArray(Float32Array.from(poses, (_, i) => Math.min(seconds, i / FPS))).setBuffer(buffer);
  const track = (bone, path, type, values) => {
    const output = doc.createAccessor().setType(type).setArray(Float32Array.from(values)).setBuffer(buffer);
    const sampler = doc.createAnimationSampler().setInput(input).setOutput(output).setInterpolation('LINEAR');
    animation.addSampler(sampler).addChannel(doc.createAnimationChannel().setTargetNode(bones[bone]).setTargetPath(path).setSampler(sampler));
  };
  const turns = (bone, list) => {
    let last = null;
    track(bone, 'rotation', 'VEC4', list.flatMap((q) => {
      if (last && last.dot(q) < 0) q.set(-q.x, -q.y, -q.z, -q.w);
      last = q;
      return q.toArray();
    }));
  };
  for (const joint of NAMES) {
    turns(BONE[joint], poses.map(({ spin }) => (PARENT[joint] ? new Quaternion().copy(spin[PARENT[joint]]).invert().multiply(spin[joint]) : spin[joint].clone())));
  }
  track('hips', 'translation', 'VEC3', poses.flatMap(({ place }) => place.hips.toArray()));
  const gear = dress(clip);
  turns('socket_hat', gear.map(({ hat }) => hat.turn));
  track('socket_hat', 'translation', 'VEC3', gear.flatMap(({ hat }) => hat.at.toArray()));
  turns('socket_sheath', gear.map(({ sheath }) => sheath.turn));
  for (const [bone, list] of Object.entries(clip.loose ?? {})) {
    turns(bone, list.map(({ turn }) => turn));
    track(bone, 'translation', 'VEC3', list.flatMap(({ at }) => at.toArray()));
  }
}
