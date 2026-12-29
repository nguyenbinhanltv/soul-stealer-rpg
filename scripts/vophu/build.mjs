/**
 * Puts Võ phu together, who fights with bare hands: his figure from the workshop, brought to the
 * ronin's joints so that both share their clips, the places the game looks for, and what sways on him.
 */
import { fileURLToPath } from 'node:url';
import { Vector3 } from 'three';
import { animate } from '../ronin/build.mjs';
import { allClips } from '../ronin/clips.mjs';
import { fit, picture, sway, wear } from '../ronin/fit.mjs';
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
  const figure = await fit(io, { name: 'vophu', file: fileURLToPath(here('figure.glb')), sockets: SOCKETS, shift: shiftOf });
  const { doc, buffer, bones, all, mesh } = figure;

  // What he wears on his fists: one pair of three, the game shows the one he fights with.
  const arms = armsOf(mesh, all);
  const leather = doc.createMaterial('M_Fists').setRoughnessFactor(0.8).setMetallicFactor(0);
  for (const set of FISTS) {
    const { position, normal, uv, follow, index } = fistsOf(set, arms);
    // The stronger of both bones comes first, or a later step takes the empty place for the bone.
    const held = follow.map((w, i) => {
      const side = position[i * 3] > 0 ? 'L' : 'R';
      return [[`hand_${side}`, w], [`lower_arm_${side}`, 1 - w]].sort((a, b) => b[1] - a[1]);
    });
    wear(figure, `vophu_${set}`, leather, {
      POSITION: ['VEC3', Float32Array.from(position)],
      NORMAL: ['VEC3', Float32Array.from(normal)],
      TEXCOORD_0: ['VEC2', Float32Array.from(uv)],
      JOINTS_0: ['VEC4', Uint16Array.from(held.flatMap(([a, b]) => [all.indexOf(a[0]), b[1] ? all.indexOf(b[0]) : 0, 0, 0]))],
      WEIGHTS_0: ['VEC4', Float32Array.from(held.flatMap(([a, b]) => [a[1], b[1], 0, 0]))],
    }, index);
  }

  sway(figure, [
    [['tail_1', 'tail_2', 'tail_3'], FEEL.tail],
    ...Array.from({ length: 14 }, (_, i) => [[1, 2, 3].map((k) => `hem_${String(i + 1).padStart(2, '0')}_${k}`), FEEL.hem]),
    [['sash_1', 'sash_2', 'sash_3'], FEEL.sash],
  ], OBSTACLES);

  const skin = picture(figure, 'vophu', here('figure.webp'));
  const sheet = picture(figure, 'fists', here('fists.webp'));
  for (const material of doc.getRoot().listMaterials()) material.setBaseColorTexture(material === leather ? sheet : skin);

  const clips = { ...allClips(SHARED), ...fistClips() };
  for (const [name, clip] of Object.entries(clips)) animate(doc, buffer, bones, name, clip);
  return doc;
}
