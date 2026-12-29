/**
 * Puts the array master together: her figure from the workshop, brought to the ronin's joints so that both share
 * their clips, her three brushes, the places the game looks for, and what sways on her.
 */
import { fileURLToPath } from 'node:url';
import { Vector3 } from 'three';
import { animate } from '../ronin/build.mjs';
import { allClips } from '../ronin/clips.mjs';
import { fit, picture, sway, wear } from '../ronin/fit.mjs';
import { JOINTS } from '../ronin/skeleton.mjs';
import { AHEAD, BRUSH_NAMES, brushOf, HELD, TIP } from './brushes.mjs';
import { sealClips } from './clips.mjs';

const here = (file) => new URL(file, import.meta.url);

/** Of what the open world plays, the clips she shares with the ronin. Those of her brush are in clips.mjs. */
const SHARED = ['title', 'prowl', 'dash', 'cast', 'guard', 'parry_1', 'parry_2', 'hurt', 'death'];

const along = (far) => HELD.clone().addScaledVector(AHEAD, far).sub(JOINTS.rightHand).toArray();
/** Places the game looks for, seen from the bone that carries them. Those of the hat and the scabbard stay empty. */
const SOCKETS = [
  ['socket_scarf_L', 'chest', [0.092, 0.132, -0.1]],
  ['socket_scarf_R', 'chest', [0.03, 0.128, -0.104]],
  ['socket_back', 'chest', [0, 0.06, -0.22]],
  ['socket_chest', 'chest', [0, 0.03, 0.036]],
  ['socket_hat', 'head', [0, 0.073, 0.004]],
  ['socket_sheath', 'hips', [0.15, 0.152, 0.102]],
  ['socket_hand_L', 'hand_L', [0.1, -0.02, 0]],
  ['socket_hand_R', 'hand_R', along(0)],
  // The hair of the brush: what she strikes with.
  ['socket_blade_base', 'hand_R', along(0.36)],
  ['socket_blade_tip', 'hand_R', along(TIP)],
];

/** How far the flesh around a joint moves. The joint itself always moves all the way. */
function shiftOf(name, from, to) {
  const way = to.clone().sub(from);
  // Her shoulders stay as narrow as they are.
  if (/^(upper_arm|collar)_/.test(name)) way.x = 0;
  // Soles stay on the ground.
  if (/^(foot|toes)_/.test(name)) way.y = 0;
  return way;
}

const OBSTACLES = [
  { bone: 'hips', at: [0, 0.95, -0.004], radius: 0.1 },
  { bone: 'thigh_L', at: [0.09, 0.86, 0], to: [0.095, 0.5, -0.002], radius: 0.1 },
  { bone: 'thigh_R', at: [-0.09, 0.86, 0], to: [-0.095, 0.5, -0.002], radius: 0.1 },
  { bone: 'head', at: [0, 1.56, -0.01], radius: 0.1 },
  { bone: 'neck', at: [0, 1.43, -0.03], radius: 0.06 },
  { bone: 'chest', at: [0, 1.3, -0.045], radius: 0.11 },
];
/** The front of her robe lies on her legs and goes with them. Only its back, half of the seals and her hair sway. */
const FEEL = {
  hem: { stiffness: 1, gravity: 0.3, drag: 0.5, radius: 0.016, clear: [0, 1, 2] },
  tail: { stiffness: 0.9, gravity: 0.3, drag: 0.4, radius: 0.02, clear: [3, 4, 5] },
};

export async function buildTransu(io) {
  const figure = await fit(io, { name: 'transu', file: fileURLToPath(here('figure.glb')), sockets: SOCKETS, shift: shiftOf });
  const { doc, buffer, bones, all } = figure;
  const skin = picture(figure, 'transu', here('figure.webp'));
  for (const material of doc.getRoot().listMaterials()) material.setBaseColorTexture(skin);

  // One brush of three: the game shows the one she writes with. All of it hangs from her right hand.
  const wood = doc.createMaterial('M_Brush').setRoughnessFactor(0.7).setMetallicFactor(0);
  const hand = all.indexOf('hand_R');
  for (const name of BRUSH_NAMES) {
    const { position, normal, color, index } = brushOf(name);
    const count = position.length / 3;
    wear(figure, `transu_${name}`, wood, {
      POSITION: ['VEC3', Float32Array.from(position)],
      NORMAL: ['VEC3', Float32Array.from(normal)],
      COLOR_0: ['VEC3', Float32Array.from(color)],
      JOINTS_0: ['VEC4', Uint16Array.from({ length: count * 4 }, (_, i) => (i % 4 ? 0 : hand))],
      WEIGHTS_0: ['VEC4', Float32Array.from({ length: count * 4 }, (_, i) => (i % 4 ? 0 : 1))],
    }, index);
  }

  const chains = Object.entries(FEEL).flatMap(([kind, feel]) => {
    const found = [...new Set(all.map((name) => new RegExp(`^(${kind}(?:_\\d\\d)?)_\\d$`).exec(name)?.[1]).filter(Boolean))];
    return found.map((chain) => [[1, 2, 3].map((k) => `${chain}_${k}`), feel]);
  });
  sway(figure, chains, OBSTACLES);

  const clips = { ...allClips(SHARED), ...sealClips() };
  for (const [name, clip] of Object.entries(clips)) animate(doc, buffer, bones, name, clip);
  return doc;
}
