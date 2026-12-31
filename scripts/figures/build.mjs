/**
 * Puts the six fighters of the game together, a man and a woman of each calling: the figure from the workshop (see
 * reduce.py), brought to the joints the clips are made for, what it holds and wears, the places the game looks for,
 * what sways on it, and its clips.
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { EXTTextureWebP } from '@gltf-transform/extensions';
import { Matrix4, Quaternion, Vector3 } from 'three';
import { BONE, boneOf } from '../ronin/names.mjs';
import { GRIP, HAT, JOINTS, MOUTH, NAMES, SCABBARD_END } from '../ronin/skeleton.mjs';
import { animate } from './animate.mjs';
import { eased } from './eased.mjs';
import { clipsOf } from './clips.mjs';
import { gauntlets } from './gauntlets.mjs';
import { brushes } from './brushes.mjs';
import { grounded } from './ground.mjs';
import { heldBy, relieved } from './relief.mjs';
import { shapeOf } from './shape.mjs';
import { swayOf } from './sway.mjs';

const here = (file) => new URL(file, import.meta.url);

/** The names their parts have in the game, by calling. */
const CALLED = { sword: 'ronin', fist: 'vophu', seal: 'transu' };
export const FIGURES = Object.keys(CALLED).flatMap((calling) => [`${calling}-m`, `${calling}-f`]);

const EVERYBODY = [
  ['socket_scarf_L', 'chest', [0.092, 0.132, -0.1]],
  ['socket_scarf_R', 'chest', [0.03, 0.128, -0.104]],
  ['socket_back', 'chest', [0, 0.06, -0.24]],
  ['socket_chest', 'chest', [0, 0.03, 0.05]],
];
/** Places the game looks for, seen from the bone that carries them. */
const SOCKETS = {
  sword: [...EVERYBODY, ['socket_hand_L', 'hand_L', [0.15, -0.02, 0]]],
  fist: [
    ...EVERYBODY,
    ['socket_hat', 'head', [0, 0.073, 0.004]],
    ['socket_sheath', 'hips', [0.15, 0.152, 0.102]],
    ['socket_hand_L', 'hand_L', [0.1, -0.02, 0]],
    ['socket_hand_R', 'hand_R', [-0.1, -0.02, 0]],
    // The knuckles: what a Brawler strikes with.
    ['socket_blade_base', 'hand_R', [-0.06, -0.02, 0]],
    ['socket_blade_tip', 'hand_R', [-0.16, -0.02, 0]],
  ],
  seal: [
    ...EVERYBODY,
    ['socket_hat', 'head', [0, 0.073, 0.004]],
    ['socket_sheath', 'hips', [0.15, 0.152, 0.102]],
    ['socket_hand_L', 'hand_L', [0.1, -0.02, 0]],
    ['socket_hand_R', 'hand_R', GRIP.toArray()],
    // What the brushes hang on. It lies in the hand until the hand lets go of it.
    ['brush', 'hand_R', [0, 0, 0]],
  ],
};

/** Where the next joint of a limb or finger is. The flesh between two joints is moved evenly. */
const NEXT = { spine: 'ribs', ribs: 'chest', chest: 'neck' };
for (const s of ['L', 'R']) {
  Object.assign(NEXT, { [`collar_${s}`]: `upper_arm_${s}`, [`upper_arm_${s}`]: `lower_arm_${s}`, [`lower_arm_${s}`]: `hand_${s}`, [`thigh_${s}`]: `shin_${s}`, [`shin_${s}`]: `foot_${s}`, [`foot_${s}`]: `toes_${s}` });
  for (const f of ['thumb', 'index', 'middle', 'ring', 'little']) for (const i of [1, 2]) NEXT[`${f}_${i}_${s}`] = `${f}_${i + 1}_${s}`;
}
const SOFT = /^(hem|knee|sleeve|hair|lock|fringe|scarf|sash)_/;

/**
 * How far the flesh around each joint goes. The joints themselves always go all the way, but the workshop put those of
 * the trunk and the shoulders at slightly different places in the same body: there the flesh is stretched evenly from
 * the hips to the neck, or somebody would get a hump or a long neck out of it.
 */
function shifts(old) {
  const way = Object.fromEntries(NAMES.map((joint) => [BONE[joint], JOINTS[joint].clone().sub(old[BONE[joint]])]));
  const middle = (...names) => names.reduce((sum, name) => sum.add(way[name]), new Vector3()).divideScalar(names.length);
  const low = middle('hips', 'hips', 'thigh_L', 'thigh_R');
  const top = middle('neck', 'neck', 'upper_arm_L', 'upper_arm_R');
  const out = { ...way };
  for (const name of ['hips', 'spine', 'ribs', 'chest', 'neck', 'head']) {
    const t = Math.min(1, Math.max(0, (old[name].y - old.hips.y) / (old.neck.y - old.hips.y)));
    out[name] = low.clone().lerp(top, t).setX(way[name].x);
  }
  for (const s of ['L', 'R']) {
    for (const name of [`collar_${s}`, `upper_arm_${s}`]) out[name] = way[name].clone().lerp(top, 0.5).setX(0);
    out[`thigh_${s}`] = low.clone().setX(way[`thigh_${s}`].x);
    // Soles stay on the ground.
    for (const name of [`foot_${s}`, `toes_${s}`]) out[name] = way[name].clone().setY(0);
  }
  return out;
}

/** The figure on the joints of the game: its body and all that is bent with it on one skin. */
async function fitted(io, name) {
  const doc = await io.read(fileURLToPath(here(`${name}/figure.glb`)));
  const root = doc.getRoot();
  const [scene] = root.listScenes();
  root.setDefaultScene(scene);
  const buffer = root.listBuffers()[0];
  const [skin, ...others] = root.listSkins();
  const joints = skin.listJoints();
  if (others.some((other) => other.listJoints().some((joint, i) => joint !== joints[i]))) throw new Error(`The parts of ${name} have different bones`);
  const old = {};
  const bones = {};
  const above = {};
  const names = joints.map((joint) => boneOf(joint.getName()));
  joints.forEach((joint, i) => {
    old[names[i]] = new Vector3().setFromMatrixPosition(new Matrix4().fromArray(joint.getWorldMatrix()));
    bones[names[i]] = joint;
    above[names[i]] = boneOf(joint.getParentNode()?.getName() ?? '');
  });

  const shift = { root: new Vector3(), ...shifts(old) };
  const spot = new Vector3();
  const bent = (bone) => {
    const next = NEXT[bone];
    if (!next) return shift[bone];
    const along = old[next].clone().sub(old[bone]);
    const t = Math.min(1, Math.max(0, spot.clone().sub(old[bone]).dot(along) / along.lengthSq()));
    return shift[bone].clone().lerp(shift[next], t);
  };
  // Hat, sword, scabbard and brush are held by a single bone and are put where they belong as a whole.
  const gear = { socket_hat: 'head', socket_hand_R: 'hand_R', socket_sheath: 'hips', Brush: 'hand_R' };
  for (const bone of names) {
    if (shift[bone]) continue;
    if (gear[bone]) shift[bone] = shift[gear[bone]];
    else if (SOFT.test(bone)) {
      spot.copy(old[bone]);
      // A chain goes along as a whole.
      shift[bone] = SOFT.test(above[bone]) ? shift[above[bone]] : bent(above[bone]).clone();
    } else throw new Error(`${name} has a bone nobody knows: ${bone}`);
  }
  const at = { root: new Vector3() };
  for (const joint of NAMES) at[BONE[joint]] = JOINTS[joint].clone();
  for (const bone of names) at[bone] ??= old[bone].clone().add(shift[bone]);

  const parts = Object.fromEntries(root.listNodes().filter((node) => node.getMesh()).map((node) => [node.getName(), node]));
  const done = new Set();
  for (const node of Object.values(parts)) {
    for (const primitive of node.getMesh().listPrimitives()) {
      const position = primitive.getAttribute('POSITION');
      if (done.has(position)) continue;
      done.add(position);
      const index = primitive.getAttribute('JOINTS_0');
      const weight = primitive.getAttribute('WEIGHTS_0');
      const way = new Vector3();
      for (let i = 0; i < position.getCount(); i++) {
        spot.fromArray(position.getElement(i, []));
        const by = index.getElement(i, []);
        way.set(0, 0, 0);
        weight.getElement(i, []).forEach((w, k) => w && way.addScaledVector(bent(names[by[k]]), w));
        position.setElement(i, spot.add(way).toArray());
      }
    }
  }

  // At rest no bone is turned: what a clip says is then simply the turn of the bone.
  for (const bone of names) {
    const over = above[bone];
    const node = bones[bone];
    node.setName(bone).setTranslation(at[bone].clone().sub(at[over] ?? new Vector3()).toArray()).setRotation([0, 0, 0, 1]).setScale([1, 1, 1]);
    if (!at[over]) scene.addChild(node);
  }
  return { doc, root, scene, buffer, name, names, bones, at, old, parts };
}

/** The places of a mesh, each once, moved by `to`. */
function moved(mesh, to) {
  const point = new Vector3();
  const turned = new Vector3();
  const seen = new Set();
  for (const primitive of mesh.listPrimitives()) {
    const [position, normal] = ['POSITION', 'NORMAL'].map((key) => primitive.getAttribute(key));
    if (seen.has(position)) continue;
    seen.add(position);
    for (let i = 0; i < position.getCount(); i++) {
      point.fromArray(position.getElement(i, []));
      turned.fromArray(normal.getElement(i, []));
      to(point, turned);
      position.setElement(i, point.toArray());
      normal.setElement(i, turned.toArray());
    }
  }
}
const pointsOf = (mesh, material) => mesh.listPrimitives().filter((p) => !material || p.getMaterial().getName() === material).flatMap((p) => {
  const position = p.getAttribute('POSITION');
  return Array.from(new Set(p.getIndices().getArray()), (i) => new Vector3(...position.getElement(i, [])));
});
const furthest = (points, from = new Vector3()) => points.reduce((far, p) => (p.distanceToSquared(from) > far.distanceToSquared(from) ? p : far));

/** What hangs from a single bone, seen from that bone: hat, katana and scabbard. */
function hang(figure, part, title, socket, fit) {
  const { parts, bones, at } = figure;
  const node = parts[part];
  const mesh = node.getMesh();
  const from = at[socket].clone();
  moved(mesh, (p) => p.sub(from));
  for (const primitive of mesh.listPrimitives()) primitive.setAttribute('JOINTS_0', null).setAttribute('WEIGHTS_0', null);
  node.setSkin(null).setName(title).setMatrix(new Matrix4().toArray());
  mesh.setName(title);
  fit?.(mesh);
  bones[socket].addChild(node);
}
/** Puts a bone at another place. What hangs on it stays the same as seen from it. */
function place(figure, bone, over, to) {
  figure.at[bone] = to.clone();
  figure.bones[bone].setTranslation(to.clone().sub(figure.at[over]).toArray());
}

/** The point of the old katana, seen from the fist: how far a stroke is seen to reach stays the same. */
const POINT = new Vector3(-0.3424, -0.0002, 0.782);
/** Metres past the guard at which the cutting part of the blade begins, for the light it trails. */
const BLADE_FROM = 0.143;

function armSwordsman(figure) {
  const { at, bones, doc } = figure;
  hang(figure, 'hat', 'ronin_hat', 'socket_hat');
  hang(figure, 'katana', 'ronin_katana', 'socket_hand_R', (mesh) => {
    const tip = furthest(pointsOf(mesh, 'M_Steel'));
    const turn = new Quaternion().setFromUnitVectors(tip.clone().normalize(), POINT.clone().normalize());
    const size = POINT.length() / tip.length();
    moved(mesh, (p, n) => { p.applyQuaternion(turn).multiplyScalar(size); n.applyQuaternion(turn); });
  });
  hang(figure, 'sheath', 'ronin_sheath', 'socket_sheath', (mesh) => {
    const end = furthest(pointsOf(mesh, 'M_Lacquer'));
    const turn = new Quaternion().setFromUnitVectors(end.clone().normalize(), SCABBARD_END.clone().normalize());
    const size = SCABBARD_END.length() / end.length();
    moved(mesh, (p, n) => { p.applyQuaternion(turn).multiplyScalar(size); n.applyQuaternion(turn); });
  });
  place(figure, 'socket_hand_R', 'hand_R', JOINTS.rightHand.clone().add(GRIP));
  place(figure, 'socket_sheath', 'hips', MOUTH);
  const steel = pointsOf(figure.parts.katana.getMesh(), 'M_Steel');
  const tip = furthest(steel);
  const along = tip.clone().normalize();
  const near = steel.filter((p) => Math.abs(p.dot(along) - BLADE_FROM) < 0.04);
  const base = near.reduce((sum, p) => sum.add(p), new Vector3()).divideScalar(near.length);
  for (const [socket, spot] of [['socket_blade_base', base], ['socket_blade_tip', tip]]) {
    bones[socket] = doc.createNode(socket).setTranslation(spot.toArray());
    bones.socket_hand_R.addChild(bones[socket]);
    at[socket] = at.socket_hand_R.clone().add(spot);
  }
}

/** The figure without a clip. */
export async function figureOf(io, name) {
  const [calling] = name.split('-');
  const figure = await fitted(io, name);
  const { doc, root, scene, buffer, bones, at, parts, names } = figure;
  const title = CALLED[calling];
  const data = (type, array) => doc.createAccessor().setType(type).setArray(array).setBuffer(buffer);

  if (calling === 'sword') armSwordsman(figure);
  for (const [socket, bone, offset] of SOCKETS[calling]) {
    bones[socket] = doc.createNode(socket).setTranslation(offset);
    bones[bone].addChild(bones[socket]);
    at[socket] = at[bone].clone().add(new Vector3(...offset));
  }

  // One skin for all that bends, with every bone and socket in it. The order of the first ones is what the points refer to.
  const all = [...names, ...Object.keys(bones).filter((bone) => !names.includes(bone))];
  Object.assign(figure, { all, data, title, calling });
  if (calling === 'seal') brushes(figure);
  if (calling === 'fist') gauntlets(figure);
  const inverse = new Float32Array(all.length * 16);
  all.forEach((bone, i) => new Matrix4().setPosition(at[bone].clone().negate()).toArray(inverse, i * 16));
  for (const old of root.listSkins()) old.dispose();
  const skin = doc.createSkin(title).setSkeleton(bones.root).setInverseBindMatrices(data('MAT4', inverse));
  for (const bone of all) skin.addJoint(bones[bone]);
  figure.skin = skin;
  const bends = { body: `${title}_body`, veil: `${title}_veil` };
  for (const [part, called] of Object.entries(bends)) {
    const node = parts[part];
    if (!node) continue;
    node.setSkin(skin).setName(called).setMatrix(new Matrix4().toArray());
    node.getMesh().setName(called);
    // Thin gauze over the robe, for whoever can afford to see through it.
    if (part === 'veil') node.setExtras({ loose: true, veil: true });
    scene.addChild(node);
  }
  for (const { name: called, mesh, extras } of figure.worn ?? []) scene.addChild(doc.createNode(called).setMesh(mesh).setSkin(skin).setExtras(extras));

  const kept = new Set([...Object.values(bones), ...root.listNodes().filter((node) => node.getMesh() && node.getMesh().listPrimitives().length)]);
  for (const node of root.listNodes()) if (!kept.has(node)) node.dispose();
  const chains = JSON.parse(readFileSync(here(`${name}/chains.json`), 'utf8'));
  for (const chain of Object.values(chains)) chain.last = figure.old[chain.bones.at(-1)].toArray();
  swayOf(figure, chains);

  doc.createExtension(EXTTextureWebP).setRequired(true);
  const picture = doc.createTexture(name).setImage(new Uint8Array(readFileSync(here(`${name}/picture.webp`)))).setMimeType('image/webp');
  for (const material of root.listMaterials()) {
    if (material.getName() === 'M_Glow') material.setBaseColorFactor([0.1, 0.5, 0.62, 1]).setEmissiveFactor([0.2, 0.85, 1]);
    else if (material !== figure.leather) material.setBaseColorTexture(picture);
    if (material.getName() === 'M_Gauze') material.setAlphaMode('BLEND').setDoubleSided(true);
  }
  if (figure.leather) figure.leather.setBaseColorTexture(doc.createTexture('fists').setImage(new Uint8Array(readFileSync(here('../vophu/fists.webp')))).setMimeType('image/webp'));
  // The hat falls and lies by itself: where on the head it sits differs from one to the other.
  figure.hat = parts.hat && { ...HAT, joint: at.socket_hat.clone().sub(at.head) };
  return figure;
}

/** `report` is told which arms have been eased. */
export async function buildFigure(io, name, only, report) {
  const figure = await figureOf(io, name);
  const shape = await shapeOf(name);
  for (const [clip, content] of Object.entries(clipsOf(name))) {
    if (!only || only.includes(clip)) animate(figure, clip, relieved(shape, grounded(shape, eased(content, (note) => report?.(`${clip}: ${note}`))), heldBy(shape)));
  }
  return figure.doc;
}
