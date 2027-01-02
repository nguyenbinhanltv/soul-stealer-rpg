/**
 * More light on whoever is played than on the ground he stands on. The seasons light both alike, which took a fifth of the
 * brightness from white cloth, gold and skin, and the backlight lay over dark cloth all around him, so that it looked pink.
 * As in other games that are seen from above, no cloth falls below a share of its own colour, and the backlight comes from
 * above only. It belongs to single bodies: enemies, lords and the swordsman's own image in ink stay as they are.
 */
import type { IUniform, MeshStandardMaterial, WebGLProgramParametersWithUniforms } from 'three';
import { flags } from '../../flags';
import { addAfter, rewrite } from './patch';

/** How much stronger the light of the season is on him, and the share of his own colour that he keeps in any shade. */
const LIGHT = { gain: 1.32, least: 0.32 };
/** The backlight: how close to the edge it stays, and its strength, which makes up for the sides that it leaves out. */
const BACK = { narrow: 4, strength: 1.3 };

/** Where weld.ts adds the backlight. */
const RIM = 'stLit += uRimColor * (stRim * uStRim';
const LIMELIGHT = /* glsl */ `if (uLimelight > 0.0) {
    stLit = stLit * ${LIGHT.gain.toFixed(2)} + diffuseColor.rgb * ${LIGHT.least.toFixed(2)};
    stRim = pow(1.0 - stFacing, ${BACK.narrow.toFixed(1)}) * saturate(stNormal.y) * ${BACK.strength.toFixed(2)};
  }
  $&`;

const shareOf = ({ userData }: MeshStandardMaterial): IUniform<number> => (userData.limelight ??= { value: 0 });

/** Puts somebody who is played into that light. Everything that hangs on him has a material of its own and needs it too. */
export function limelit<M extends MeshStandardMaterial>(material: M): M {
  shareOf(material).value = Number(flags.limelight);
  return material;
}

/** Adds it to the shader of a welded material, which weld.ts has just made. */
export function limelight(shader: WebGLProgramParametersWithUniforms, material: MeshStandardMaterial): void {
  shader.uniforms.uLimelight = shareOf(material);
  addAfter(shader, 'fragmentShader', '#include <common>', 'uniform float uLimelight;');
  rewrite(shader, 'fragmentShader', RIM, LIMELIGHT);
}
