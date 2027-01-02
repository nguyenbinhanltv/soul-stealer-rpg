/**
 * Crowns as a painter in ink lays them down: whole masses in three tones, dark below and light where the sky falls on them, in place of
 * a colour of its own for every leaf. So a tree is a shape, and stays behind whoever fights before it.
 */
import { Color, type Material } from 'three';
import { addAfter, extendShader } from './actors/patch';
import type { Environment } from './environment';

/** Underneath, the mass itself, and the strokes of light on top. */
export const TONES = {
  blossom: [0x141827, 0x5d566c, 0xf0dedc],
  green: [0x08161b, 0x1f4a3e, 0xa9c078],
  // Red means danger, and the light of autumn is red enough: cold ink below, and old gold on top.
  ochre: [0x0d1519, 0x46492f, 0xcfae62],
};
const tones = (of: keyof typeof TONES) =>
  `mat3(${TONES[of].map((hex) => new Color(hex).toArray().map((n) => n.toFixed(4)).join(', ')).join(', ')})`;
/** Metres up at which a crown is neither above nor below. */
const MIDDLE = '3.3';

const PARS = /* glsl */ `
uniform sampler2D uInkGrain;
uniform vec3 uInkKey;
`;
const LEAVES = /* glsl */ `
// One material has the leaves of every season, and their own colour tells which. Snow is left alone.
if (diffuseColor.r > diffuseColor.b * 0.98) {
  mat3 inkTones = ${tones('blossom')};
  if (diffuseColor.g > diffuseColor.r) inkTones = ${tones('green')};
  else if (diffuseColor.g > diffuseColor.b) inkTones = ${tones('ochre')};
  vec3 inkN = inverseTransformDirection(normal, viewMatrix);
  // Masses are as broad as a bough, and each has a ragged edge.
  float inkMass = texture2D(uInkGrain, vStWorld.xz * 0.085 + vStWorld.y * 0.06).r - 0.5;
  float inkRag = texture2D(uInkGrain, vStWorld.xy * 0.55 + vStWorld.z * 0.4).r - 0.5;
  float inkHigh = clamp((vStWorld.y - ${MIDDLE}) * 0.4, -0.8, 0.8);
  float inkTone = 0.62 + 0.42 * inkHigh + 0.12 * inkN.y + 0.16 * dot(inkN, uInkKey) + 1.5 * inkMass + 0.5 * inkRag;
  float inkLeaf = dot(diffuseColor.rgb, vec3(0.3, 0.5, 0.2));
  vec3 inkC = mix(inkTones[0], inkTones[1], smoothstep(0.50, 0.68, inkTone));
  inkC = mix(inkC, inkTones[2], smoothstep(0.94, 1.08, inkTone + 0.4 * (inkLeaf - 0.35)));
  diffuseColor.rgb = inkC * (0.9 + 0.28 * inkLeaf);
}
`;

/** For the material of crowns, after stylize(). */
export function massed<M extends Material>(material: M, env: Environment): M {
  return extendShader(material, 'massed', (shader) => {
    Object.assign(shader.uniforms, { uInkGrain: env.uniforms.uNoise, uInkKey: { value: env.palette.keyDirection } });
    addAfter(shader, 'fragmentShader', '#include <common>', PARS);
    addAfter(shader, 'fragmentShader', '#include <normal_fragment_maps>', LEAVES);
  });
}
