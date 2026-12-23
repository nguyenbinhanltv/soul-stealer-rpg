/** Bones as the workshop, the clips and the game call them. */
import { FINGERS, PHALANGES, SIDES, THUMB } from './skeleton.mjs';

const TRUNK = { hips: 'hips', spine: 'spine', chest: 'ribs', upperChest: 'chest', neck: 'neck', head: 'head' };
const LIMBS = { Shoulder: 'collar', UpperArm: 'upper_arm', LowerArm: 'lower_arm', Hand: 'hand', UpperLeg: 'thigh', LowerLeg: 'shin', Foot: 'foot', Toes: 'toes' };

/** From a joint of the clips to a bone of the game. */
export const BONE = { ...TRUNK };
for (const [side] of SIDES) {
  const end = side === 'left' ? 'L' : 'R';
  for (const [part, bone] of Object.entries(LIMBS)) BONE[side + part] = `${bone}_${end}`;
  THUMB.forEach((part, i) => (BONE[`${side}Thumb${part}`] = `thumb_${i + 1}_${end}`));
  for (const finger of FINGERS) PHALANGES.forEach((part, i) => (BONE[side + finger + part] = `${finger.toLowerCase()}_${i + 1}_${end}`));
}

const PARTS = { shoulder: 'collar', upper_arm: 'upper_arm', lower_arm: 'lower_arm', hand: 'hand', upper_leg: 'thigh', lower_leg: 'shin', foot: 'foot', toes: 'toes' };
const PHASES = ['proximal', 'intermediate', 'distal'];
const GEAR = { Hat: 'socket_hat', Sword: 'socket_hand_R', Scabbard: 'socket_sheath', chest: 'ribs', upperChest: 'chest' };
const SOFT = [
  [/^Hair_ponytail_(\d)$/, 'tail_$1'],
  [/^Hair_front_([LR])_(\d)$/, 'lock_$1_$2'],
  [/^Cloth_skirt_(\d\d)_(\d)$/, 'hem_$1_$2'],
  [/^Sash_end_(\d)$/, 'sash_$1'],
  [/^Tassel_(\d)$/, 'tassel_$1'],
];

/** From a bone of the workshop's figure to a bone of the game. */
export function boneOf(name) {
  if (GEAR[name]) return GEAR[name];
  const [, part, side] = /^(.*)\.([LR])$/.exec(name) ?? [];
  if (part) {
    if (PARTS[part]) return `${PARTS[part]}_${side}`;
    const [, finger, phase] = /^(.*)_(.*)$/.exec(part);
    return `${finger}_${PHASES.indexOf(phase) + 1}_${side}`;
  }
  const soft = SOFT.find(([pattern]) => pattern.test(name));
  return soft ? name.replace(...soft) : name;
}
