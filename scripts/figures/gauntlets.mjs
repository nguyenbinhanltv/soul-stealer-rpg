/** What a Brawler wears on the fists: one pair of three. With the first it is the bandages that belong to the body. */
import { Vector3 } from 'three';
import { FISTS, fistsOf } from '../vophu/fists.mjs';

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

export function gauntlets(figure) {
  const { doc, parts, all, data } = figure;
  const arms = armsOf(parts.body.getMesh(), figure.names);
  const leather = doc.createMaterial('M_Fists').setRoughnessFactor(0.8).setMetallicFactor(0);
  figure.leather = leather;
  figure.worn = FISTS.map((set) => {
    const none = set === FISTS[0];
    const { position, normal, uv, follow, index } = none ? { position: [0.62, 1.33, -0.04, 0.6201, 1.33, -0.04, 0.62, 1.3301, -0.04], normal: [0, 1, 0, 0, 1, 0, 0, 1, 0], uv: [0, 0, 0, 0, 0, 0], follow: [1, 1, 1], index: [0, 1, 2] } : fistsOf(set, arms);
    // The stronger of both bones comes first, or a later step takes the empty place for the bone.
    const held = follow.map((w, i) => {
      const side = position[i * 3] > 0 ? 'L' : 'R';
      return [[`hand_${side}`, w], [`lower_arm_${side}`, 1 - w]].sort((a, b) => b[1] - a[1]);
    });
    const primitive = doc.createPrimitive().setMaterial(leather)
      .setAttribute('POSITION', data('VEC3', Float32Array.from(position)))
      .setAttribute('NORMAL', data('VEC3', Float32Array.from(normal)))
      .setAttribute('TEXCOORD_0', data('VEC2', Float32Array.from(uv)))
      .setAttribute('JOINTS_0', data('VEC4', Uint16Array.from(held.flatMap(([a, b]) => [all.indexOf(a[0]), b[1] ? all.indexOf(b[0]) : 0, 0, 0]))))
      .setAttribute('WEIGHTS_0', data('VEC4', Float32Array.from(held.flatMap(([a, b]) => [a[1], b[1], 0, 0]))))
      .setIndices(data('SCALAR', Uint16Array.from(index)));
    const name = `vophu_${set}`;
    return { name, mesh: doc.createMesh(name).addPrimitive(primitive), extras: { loose: true } };
  });
}
