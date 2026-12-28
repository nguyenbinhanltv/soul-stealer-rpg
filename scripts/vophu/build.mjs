/**
 * Puts Võ phu together, who fights with bare hands: his figure from the workshop, brought to the
 * ronin's joints so that both share their clips, the places the game looks for, and what sways on him.
 */
import { readFileSync } from 'node:fs';
import { EXTTextureWebP } from '@gltf-transform/extensions';
import { Matrix4, Vector3 } from 'three';
import { allClips } from '../ronin/clips.mjs';
import { animate } from '../ronin/build.mjs';
import { BONE, boneOf } from '../ronin/names.mjs';
import { JOINTS, NAMES } from '../ronin/skeleton.mjs';
import { fistClips } from './clips.mjs';
import { FISTS, fistsOf } from './fists.mjs';

const here = (file) => new URL(file, import.meta.url);

/** Of what the open world plays, the clips he shares with the ronin. Those of his fists are in clips.mjs. */
const SHARED = ['title', 'prowl', 'dash', 'cast', 'guard', 'parry_1', 'parry_2', 'hurt', 'death'];

/** Places the game looks for, seen from the bone that carries them. Those of the hat and the sword stay empty. */
const SOCKETS = [
  ['socket_scarf_L', 'chest', [0.092, 0.132, -0.1]],
  ['socket_scarf_R', 'chest', [0.03, 0.128, -0.104]],
  ['socket_back', 'chest', [0, 0.06, -0.22]],
  ['socket_chest', 'chest', [0, 0.03, 0.036]],
  ['socket_hat', 'head', [0, 0.073, 0.004]],
  ['socket_sheath', 'hips', [0.15, 0.152, 0.102]],
  ['socket_hand_L', 'hand_L', [0.1, -0.02, 0]],
  ['socket_hand_R', 'hand_R', [-0.1, -0.02, 0]],
  // The knuckles: what he strikes with.
  ['socket_blade_base', 'hand_R', [-0.06, -0.02, 0]],
  ['socket_blade_tip', 'hand_R', [-0.16, -0.02, 0]],
];

/** Joints no clip moves stay where the figure has them, and go along with the part of the body they hang on. */
const SOFT = /^(hem|sash|tail)_/;
/** Where the next joint of a limb or finger is. The way between two joints is bent evenly. */
const NEXT = { spine: 'ribs', ribs: 'chest', chest: 'neck', neck: 'head' };
for (const s of ['L', 'R']) {
  Object.assign(NEXT, { [`collar_${s}`]: `upper_arm_${s}`, [`upper_arm_${s}`]: `lower_arm_${s}`, [`lower_arm_${s}`]: `hand_${s}`, [`thigh_${s}`]: `shin_${s}`, [`shin_${s}`]: `foot_${s}`, [`foot_${s}`]: `toes_${s}` });
  for (const f of ['thumb', 'index', 'middle', 'ring', 'little']) for (const i of [1, 2]) NEXT[`${f}_${i}_${s}`] = `${f}_${i + 1}_${s}`;
}

/** How far the flesh around a joint moves. The joint itself always moves all the way. */
function shiftOf(name, from, to) {
  const way = to.clone().sub(from);
  // His shoulders stay as broad as they are, only the joints inside them stand closer.
  if (/^(upper_arm|collar)_/.test(name)) way.x = 0;
  // Soles stay on the ground.
  if (/^(foot|toes)_/.test(name)) way.y = 0;
  // The workshop spread the joints of the trunk differently along the same back.
  if (name === 'hips' || name === 'spine') way.y = -0.009;
  if (name === 'ribs') way.y = -0.016;
  if (name === 'chest') way.y = -0.023;
  if (name === 'neck') way.y = -0.025;
  return way;
}

const OBSTACLES = [
  { bone: 'hips', at: [0, 0.95, -0.004], radius: 0.1 },
  { bone: 'thigh_L', at: [0.09, 0.86, 0], to: [0.095, 0.55, -0.002], radius: 0.098 },
  { bone: 'thigh_R', at: [-0.09, 0.86, 0], to: [-0.095, 0.55, -0.002], radius: 0.098 },
  { bone: 'head', at: [0, 1.56, -0.01], radius: 0.088 },
  { bone: 'neck', at: [0, 1.43, -0.03], radius: 0.06 },
  { bone: 'chest', at: [0, 1.34, -0.045], radius: 0.1 },
];
const FEEL = {
  hem: { stiffness: 1.1, gravity: 0.25, drag: 0.45, radius: 0.016, clear: [0, 1, 2] },
  sash: { stiffness: 0.7, gravity: 0.3, drag: 0.4, radius: 0.03, clear: [0, 1, 2] },
  tail: { stiffness: 0.8, gravity: 0.15, drag: 0.4, radius: 0.006, clear: [3, 4, 5] },
};

/** The skin of both arms from the elbow to the knuckles, the right one mirrored, and how far it follows the hand. */
function armsOf(mesh, names) {
  const out = [];
  for (const primitive of mesh.listPrimitives()) {
    const [position, index, weight] = ['POSITION', 'JOINTS_0', 'WEIGHTS_0'].map((name) => primitive.getAttribute(name));
    for (const i of new Set(primitive.getIndices().getArray())) {
      const at = new Vector3().fromArray(position.getElement(i, []));
      at.x = Math.abs(at.x);
      const by = weight.getElement(i, []).map((w, k) => [w, names[index.getElement(i, [])[k]]]);
      const sum = (pattern) => by.reduce((total, [w, name]) => total + (pattern.test(name) ? w : 0), 0);
      const fingers = sum(/^(thumb|index|middle|ring|little)_/);
      const hand = sum(/^hand_/) + fingers;
      const fore = sum(/^lower_arm_/);
      if (hand + fore > 0.9 && fingers < 0.5 && at.x > 0.45) out.push({ at, hand: hand / (hand + fore) });
    }
  }
  return out;
}

export async function buildVophu(io) {
  const doc = await io.read(here('figure.glb').pathname);
  const root = doc.getRoot();
  const [scene, ...unused] = root.listScenes().sort((a, b) => b.listChildren().length - a.listChildren().length);
  for (const other of unused) other.dispose();
  root.setDefaultScene(scene);
  const buffer = root.listBuffers()[0];
  const [skin] = root.listSkins();
  const joints = skin.listJoints();
  const matrix = new Matrix4();
  const old = {};
  const bones = {};
  const above = new Map(joints.map((joint) => [joint, boneOf(joint.getParentNode()?.getName() ?? '')]));
  joints.forEach((joint, i) => {
    const name = boneOf(joint.getName());
    old[name] = new Vector3().setFromMatrixPosition(matrix.fromArray(skin.getInverseBindMatrices().getElement(i, [])).invert());
    bones[name] = joint;
  });
  const names = joints.map((joint) => boneOf(joint.getName()));

  const at = { root: new Vector3() };
  const shift = { root: new Vector3() };
  for (const joint of NAMES) {
    const name = BONE[joint];
    if (!old[name]) throw new Error(`The figure has no bone ${name}`);
    at[name] = JOINTS[joint].clone();
    shift[name] = shiftOf(name, old[name], at[name]);
  }
  for (const name of names.filter((n) => SOFT.test(n))) {
    shift[name] = shift[name.startsWith('tail') ? 'head' : 'hips'];
    at[name] = old[name].clone().add(shift[name]);
  }

  // The flesh follows its joints.
  const mesh = root.listMeshes()[0];
  const body = root.listNodes().find((node) => node.getMesh());
  const way = new Vector3();
  const spot = new Vector3();
  const bent = (name) => {
    const next = NEXT[name];
    if (!next) return shift[name];
    const along = old[next].clone().sub(old[name]);
    const t = Math.min(1, Math.max(0, spot.clone().sub(old[name]).dot(along) / along.lengthSq()));
    return shift[name].clone().lerp(shift[next], t);
  };
  const done = new Set();
  for (const primitive of mesh.listPrimitives()) {
    const position = primitive.getAttribute('POSITION');
    if (done.has(position)) continue;
    done.add(position);
    const index = primitive.getAttribute('JOINTS_0');
    const weight = primitive.getAttribute('WEIGHTS_0');
    for (let i = 0; i < position.getCount(); i++) {
      spot.fromArray(position.getElement(i, []));
      const by = index.getElement(i, []);
      const share = weight.getElement(i, []);
      way.set(0, 0, 0);
      share.forEach((w, k) => w && way.addScaledVector(bent(names[by[k]]), w));
      position.setElement(i, spot.add(way).toArray());
    }
  }

  // At rest no bone is turned: what a clip says is then simply the turn of the bone.
  for (const name of names) {
    const over = above.get(bones[name]);
    const from = at[over] ?? new Vector3();
    bones[name].setName(name).setTranslation(at[name].clone().sub(from).toArray()).setRotation([0, 0, 0, 1]).setScale([1, 1, 1]);
    if (!at[over]) scene.addChild(bones[name]);
  }
  for (const [name, bone, offset] of SOCKETS) {
    bones[name] = doc.createNode(name).setTranslation(offset);
    bones[bone].addChild(bones[name]);
    at[name] = at[bone].clone().add(new Vector3(...offset));
  }
  const all = Object.keys(bones);
  const inverse = new Float32Array(all.length * 16);
  all.forEach((name, i) => new Matrix4().setPosition(at[name].clone().negate()).toArray(inverse, i * 16));
  if (names.some((name, i) => all[i] !== name)) throw new Error('The joints of the figure changed their order');
  skin.dispose();
  const own = doc.createSkin('vophu').setSkeleton(bones.root).setInverseBindMatrices(doc.createAccessor().setType('MAT4').setArray(inverse).setBuffer(buffer));
  for (const name of all) own.addJoint(bones[name]);
  scene.addChild(body);
  body.setName('vophu_body').setSkin(own).setMatrix(new Matrix4().toArray());
  mesh.setName('vophu_body');
  const kept = new Set([...Object.values(bones), body]);
  for (const node of root.listNodes()) if (!kept.has(node)) node.dispose();

  // What he wears on his fists: one pair of three, the game shows the one he fights with.
  const arms = armsOf(mesh, all);
  const leather = doc.createMaterial('M_Fists').setRoughnessFactor(0.8).setMetallicFactor(0);
  for (const set of FISTS) {
    const { position, normal, uv, follow, index } = fistsOf(set, arms);
    const data = (type, array) => doc.createAccessor().setType(type).setArray(array).setBuffer(buffer);
    // The stronger of both bones comes first, or a later step takes the empty place for the bone.
    const held = follow.map((w, i) => {
      const side = position[i * 3] > 0 ? 'L' : 'R';
      return [[`hand_${side}`, w], [`lower_arm_${side}`, 1 - w]].sort((a, b) => b[1] - a[1]);
    });
    const pair = doc.createMesh(`vophu_${set}`).addPrimitive(
      doc.createPrimitive().setMaterial(leather)
        .setAttribute('POSITION', data('VEC3', Float32Array.from(position)))
        .setAttribute('NORMAL', data('VEC3', Float32Array.from(normal)))
        .setAttribute('TEXCOORD_0', data('VEC2', Float32Array.from(uv)))
        .setAttribute('JOINTS_0', data('VEC4', Uint16Array.from(held.flatMap(([a, b]) => [all.indexOf(a[0]), b[1] ? all.indexOf(b[0]) : 0, 0, 0]))))
        .setAttribute('WEIGHTS_0', data('VEC4', Float32Array.from(held.flatMap(([a, b]) => [a[1], b[1], 0, 0]))))
        .setIndices(data('SCALAR', Uint16Array.from(index))),
    );
    scene.addChild(doc.createNode(`vophu_${set}`).setMesh(pair).setSkin(own).setExtras({ loose: true }));
  }

  const round = (v) => v.toArray().map((x) => Math.round(x * 1e4) / 1e4);
  const near = (point, bone) => round(new Vector3(...point).sub(at[bone]));
  const chain = (list, feel) => {
    const [a, b] = list.slice(-2).map((name) => at[name]);
    return { bones: list, tip: round(b.clone().sub(a)), ...feel };
  };
  bones.root.setExtras({
    sway: {
      chains: [
        chain(['tail_1', 'tail_2', 'tail_3'], FEEL.tail),
        ...Array.from({ length: 14 }, (_, i) => chain([1, 2, 3].map((k) => `hem_${String(i + 1).padStart(2, '0')}_${k}`), FEEL.hem)),
        chain(['sash_1', 'sash_2', 'sash_3'], FEEL.sash),
      ],
      colliders: OBSTACLES.map(({ bone, at: from, to, radius }) => ({ bone, at: near(from, bone), ...(to && { to: near(to, bone) }), radius })),
    },
  });

  doc.createExtension(EXTTextureWebP).setRequired(true);
  const picture = doc.createTexture('vophu').setImage(new Uint8Array(readFileSync(here('figure.webp')))).setMimeType('image/webp');
  const sheet = doc.createTexture('fists').setImage(new Uint8Array(readFileSync(here('fists.webp')))).setMimeType('image/webp');
  for (const material of root.listMaterials()) material.setBaseColorTexture(material === leather ? sheet : picture);

  const clips = { ...allClips(SHARED), ...fistClips() };
  for (const [name, clip] of Object.entries(clips)) animate(doc, buffer, bones, name, clip);
  return doc;
}
