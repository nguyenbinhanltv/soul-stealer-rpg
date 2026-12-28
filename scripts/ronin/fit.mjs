/**
 * Brings a figure from the workshop to the ronin's joints, so that it shares his clips and has the places the game looks
 * for. How each of them differs from him is told by whoever builds it.
 */
import { readFileSync } from 'node:fs';
import { EXTTextureWebP } from '@gltf-transform/extensions';
import { Matrix4, Vector3 } from 'three';
import { BONE, boneOf } from './names.mjs';
import { JOINTS, NAMES } from './skeleton.mjs';

/** Joints no clip moves stay where the figure has them, and go along with the part of the body they hang on. */
const SOFT = /^(hem|sash|tail)_/;
/** Where the next joint of a limb or finger is. The way between two joints is bent evenly. */
const NEXT = { spine: 'ribs', ribs: 'chest', chest: 'neck', neck: 'head' };
for (const s of ['L', 'R']) {
  Object.assign(NEXT, { [`collar_${s}`]: `upper_arm_${s}`, [`upper_arm_${s}`]: `lower_arm_${s}`, [`lower_arm_${s}`]: `hand_${s}`, [`thigh_${s}`]: `shin_${s}`, [`shin_${s}`]: `foot_${s}`, [`foot_${s}`]: `toes_${s}` });
  for (const f of ['thumb', 'index', 'middle', 'ring', 'little']) for (const i of [1, 2]) NEXT[`${f}_${i}_${s}`] = `${f}_${i + 1}_${s}`;
}

/**
 * `sockets` are places seen from the bone that carries them. `shift(name, from, to)` says how far the flesh around a
 * joint moves; the joint itself always moves all the way. What sways hangs on the head if `onHead` knows it, else on
 * the hips.
 */
export async function fit(io, { name: figure, file, sockets, shift: shiftOf, onHead = /^tail_/ }) {
  const doc = await io.read(file);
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
    shift[name] = shift[onHead.test(name) ? 'head' : 'hips'];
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
  for (const [name, bone, offset] of sockets) {
    bones[name] = doc.createNode(name).setTranslation(offset);
    bones[bone].addChild(bones[name]);
    at[name] = at[bone].clone().add(new Vector3(...offset));
  }
  const all = Object.keys(bones);
  const inverse = new Float32Array(all.length * 16);
  all.forEach((name, i) => new Matrix4().setPosition(at[name].clone().negate()).toArray(inverse, i * 16));
  if (names.some((name, i) => all[i] !== name)) throw new Error('The joints of the figure changed their order');
  skin.dispose();
  const own = doc.createSkin(figure).setSkeleton(bones.root).setInverseBindMatrices(doc.createAccessor().setType('MAT4').setArray(inverse).setBuffer(buffer));
  for (const name of all) own.addJoint(bones[name]);
  scene.addChild(body);
  body.setName(figure + '_body').setSkin(own).setMatrix(new Matrix4().toArray());
  mesh.setName(figure + '_body');
  const kept = new Set([...Object.values(bones), body]);
  for (const node of root.listNodes()) if (!kept.has(node)) node.dispose();

  const data = (type, array) => doc.createAccessor().setType(type).setArray(array).setBuffer(buffer);
  return { doc, scene, buffer, bones, all, at, mesh, skin: own, data };
}

/** A loose piece on the same skin: the game shows one of several. */
export function wear({ doc, scene, skin, data }, name, material, attributes, index) {
  const primitive = doc.createPrimitive().setMaterial(material);
  for (const [key, [type, array]] of Object.entries(attributes)) primitive.setAttribute(key, data(type, array));
  const mesh = doc.createMesh(name).addPrimitive(primitive.setIndices(data('SCALAR', Uint16Array.from(index))));
  scene.addChild(doc.createNode(name).setMesh(mesh).setSkin(skin).setExtras({ loose: true }));
}

/** What sways and what it must not enter, for sway.ts. `chains` are lists of bones with the way they feel. */
export function sway({ bones, at }, chains, obstacles) {
  const round = (v) => v.toArray().map((x) => Math.round(x * 1e4) / 1e4);
  const near = (point, bone) => round(new Vector3(...point).sub(at[bone]));
  bones.root.setExtras({
    sway: {
      chains: chains.map(([list, feel]) => {
        const [a, b] = list.slice(-2).map((name) => at[name]);
        return { bones: list, tip: round(b.clone().sub(a)), ...feel };
      }),
      colliders: obstacles.map(({ bone, at: from, to, radius }) => ({ bone, at: near(from, bone), ...(to && { to: near(to, bone) }), radius })),
    },
  });
}

/** A picture for what is painted with one. */
export function picture({ doc }, name, file) {
  doc.createExtension(EXTTextureWebP).setRequired(true);
  return doc.createTexture(name).setImage(new Uint8Array(readFileSync(file))).setMimeType('image/webp');
}
