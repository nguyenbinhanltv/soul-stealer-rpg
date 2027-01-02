/**
 * What some foes wear instead of plain cloth and skin: wet hair, hide with warts, scales, eyes with an iris, a pearl, and
 * ink with embers in its folds. All of it is worked out in the shader of weld.ts, so nobody needs a picture or a draw of his own.
 */
import { Vector4, type BufferAttribute, type InterleavedBufferAttribute, type IUniform, type MeshStandardMaterial, type WebGLProgramParametersWithUniforms } from 'three';
import { flags } from '../../flags';
import { ELITE } from '../../game/config';
import type { EnemyState } from '../../game/types';
import { TRAIT_COLORS } from '../palette';
import type { CrowdKind } from './enemyView';
import { addAfter, rewrite } from './patch';
import type { Rims } from './weld';

/** Hair, which shares its material with cloth but is darker than any: `rims.hair` is its rim light. */
const HAIRY = 0.2;
const HAIR_OF = 'M_Cloth';
const HAIR_TONE = 0.06;
/** Skin with warts: `rims.hide` is its rim light. Flesh and whatever else it holds lies so far off that no pixel between the two is taken for hair. */
const HIDE = 0.35;
const FLESH = 0.45;
/** Skin with scales wherever it is more blue than red: `rims.scales` is its rim light. */
const SCALES = 0.65;
const SKIN = 'M_Skin';
/** An eye that glows, where there is a `rims.eyes`. The model is painted with the place on the iris there, which takes the room of roughness and metal. And a pearl with fire in it. */
const EYE = 0.9;
const PEARL = 0.8;

/** Where the heart of somebody lies, for his height. */
const HEART = 0.6;

/** Who of the crowd wears what. */
const WORN: Partial<Record<CrowdKind, Partial<Rims>>> = { mada: { hair: 0.14 }, toad: { hide: 0.85, eyes: 1 }, kasa: { eyes: 1 } };
export const dressed = (kind: CrowdKind, rims: Rims): Rims => (flags.savage ? { ...rims, ...WORN[kind] } : rims);

/** Marks one vertex in `surface`, the attribute that tells materials apart. `full` is the rim light that counts as all of it. */
export function mark(surface: Uint8Array, color: Float32Array, to: number, name: string, rims: Rims, full: number, light?: BufferAttribute | InterleavedBufferAttribute, i = 0): void {
  const set = (rim: number, sort: number) => {
    surface[to * 4 + 2] = Math.round((rim / full) * 255);
    surface[to * 4 + 3] = Math.round(sort * 255);
  };
  const [r, g, b] = [color[to * 3], color[to * 3 + 1], color[to * 3 + 2]];
  if (rims.hair !== undefined && name === HAIR_OF && r + g + b < 3 * HAIR_TONE) set(rims.hair, HAIRY);
  // Flesh, the red cord and the black of the eyes have no warts.
  if (rims.hide !== undefined && name === SKIN) set(rims.hide, r < 3 * g && r > 0.003 ? HIDE : FLESH);
  if (rims.scales !== undefined && name === SKIN) set(rims.scales, SCALES);
  if (rims.eyes !== undefined && light && light.getZ(i) < 0.5) {
    surface[to * 4] = Math.round(light.getX(i) * 255);
    surface[to * 4 + 1] = Math.round(light.getY(i) * 255);
    set(0, light.getZ(i) > 0.1 ? PEARL : EYE);
  }
}

/**
 * Wet hair, which a model has as flat ribbons only. Its strands run down from the crown and out over the water, so
 * they are told apart by the way one looks from the axis of the body, and the ends fray into them.
 */
const HAIR = /* glsl */ `if (abs(vSurface.w - ${HAIRY.toFixed(1)}) < 0.05) {
  float hairTurn = atan(vRest.x, vRest.z) * 0.1591549;
  // The turn jumps behind her back; counted from there it jumps in front.
  float hairBack = fract(hairTurn);
  hairTurn = fwidth(hairTurn) < fwidth(hairBack) ? hairTurn : hairBack;
  float hairOut = length(vRest.xz);
  vec2 hairAt = vec2(hairTurn * 7.0, (vRest.y - hairOut) * 0.45);
  float hairStrand = texture2D(uNoise, hairAt).r * 0.6 + texture2D(uNoise, hairAt * vec2(3.0, 1.3) + 0.4).r * 0.4;
  if (hairStrand < 0.6 * smoothstep(0.35, 1.3, hairOut)) discard;
  hairStrand = smoothstep(0.36, 0.64, hairStrand);
  diffuseColor.rgb = diffuseColor.rgb * (0.3 + 1.2 * hairStrand) + vec3(0.016, 0.03, 0.04) * (hairStrand * hairStrand);
  roughnessFactor = mix(0.62, 0.3, hairStrand);
}`;

/**
 * Skin of bronze with warts close together, each round and wet with ink in the furrow around it, and on the back spots
 * with a pale border as toads have them. It is a picture laid on from three sides, so the model needs none.
 */
const WARTS = /* glsl */ `float hideHeight = 0.0;
if (abs(vSurface.w - ${EYE.toFixed(1)}) < 0.05) {
  roughnessFactor = 0.22;
  metalnessFactor = 0.0;
}
if (abs(vSurface.w - ${HIDE.toFixed(2)}) < 0.05) {
  vec3 hideWay = pow(abs(normalize(vRestNormal)), vec3(4.0));
  hideWay /= hideWay.x + hideWay.y + hideWay.z;
  vec3 hideAt = vRest * 2.0;
  vec2 hideCell = texture2D(uNoise, hideAt.zy).rg * hideWay.x + texture2D(uNoise, hideAt.xz + 0.37).rg * hideWay.y + texture2D(uNoise, hideAt.xy + 0.71).rg * hideWay.z;
  float hideFine = texture2D(uNoise, hideAt.zy * 2.7).g * hideWay.x + texture2D(uNoise, hideAt.xz * 2.7).g * hideWay.y + texture2D(uNoise, hideAt.xy * 2.7).g * hideWay.z;
  hideHeight = (1.0 - smoothstep(0.12, 0.62, hideCell.g)) + 0.35 * (1.0 - smoothstep(0.1, 0.6, hideFine));
  float hideTop = smoothstep(-0.25, 0.35, normalize(vRestNormal).y);
  float hidePatch = texture2D(uNoise, vRest.xz * 0.85 + vRest.y * 0.5 + 0.13).r;
  float hideSpot = smoothstep(0.55, 0.585, hidePatch) * hideTop;
  float hideRing = smoothstep(0.485, 0.53, hidePatch) * hideTop - hideSpot;
  diffuseColor.rgb *= (0.4 + 0.75 * min(1.0, hideHeight)) * (1.0 - 0.62 * hideSpot + 0.55 * hideRing);
  roughnessFactor = mix(0.8, 0.36, min(1.0, hideHeight));
}
if (abs(vSurface.w - ${SCALES.toFixed(2)}) < 0.05) {
  // Rows from the nose to the tail, each half a scale aside from the last, and every scale lies over the one behind it.
  vec2 scaleAt = vec2(-vRest.z * 11.0, atan(vRest.x, vRest.y - 0.05) * 3.8197);
  float scaleRow = floor(scaleAt.x);
  float scaleAhead = length(vec2(scaleAt.x - scaleRow, fract(scaleAt.y + 0.5 * mod(scaleRow, 2.0)) - 0.5));
  float scaleNext = length(vec2(scaleAt.x - scaleRow - 1.0, fract(scaleAt.y + 0.5 * mod(scaleRow + 1.0, 2.0)) - 0.5));
  bool scaleTop = scaleAhead < 0.7;
  float scaleOut = (scaleTop ? scaleAhead : scaleNext) / 0.7;
  // The one in front throws its shadow on the next, and its own rim is worn bright.
  float scaleShade = scaleTop ? 1.0 : smoothstep(0.7, 0.86, scaleAhead);
  float scaleThere = smoothstep(1.02, 1.3, diffuseColor.b / max(diffuseColor.r, 0.001)) * (1.0 - smoothstep(0.3, 0.8, fwidth(vRest.z) * 11.0)) * (1.0 - smoothstep(1.38, 1.52, vRest.z));
  hideHeight = 0.02 + 0.6 * scaleThere * scaleShade * (1.0 - 0.75 * scaleOut * scaleOut);
  diffuseColor.rgb *= mix(1.0, (0.3 + 0.7 * scaleShade) * (0.7 + 0.5 * scaleOut + 0.9 * smoothstep(0.72, 0.9, scaleOut) * (1.0 - smoothstep(0.93, 1.0, scaleOut))), scaleThere);
  roughnessFactor = mix(roughnessFactor, 0.34, scaleThere * scaleShade);
}`;
const PEBBLES = /* glsl */ `if (hideHeight > 0.0) {
  vec3 hideX = dFdx(vViewPosition), hideY = dFdy(vViewPosition);
  vec3 hideA = cross(hideY, normal), hideB = cross(normal, hideX);
  float hideArea = dot(hideX, hideA);
  normal = normalize(abs(hideArea) * normal + sign(hideArea) * 0.0055 * (dFdx(hideHeight) * hideA + dFdy(hideHeight) * hideB));
}`;

/** Goes into the block of the embers in weld.ts, which has worked out `fire` and `heart`. */
const EYES = /* glsl */ `if (abs(vSurface.w - ${EYE.toFixed(1)}) < 0.05) {
    // Veins run from the slit to a dark rim, and what glows is brightest around the slit.
    vec2 eyeAt = vSurface.xy * 2.0 - 1.0;
    float eyeOut = length(eyeAt);
    float eyeTurn = atan(eyeAt.y, eyeAt.x) * 0.1591549;
    float eyeVein = smoothstep(0.34, 0.66, textureLod(uNoise, vec2(eyeTurn * 5.0, eyeOut * 0.22), 0.0).r);
    float eyeNear = 1.0 - smoothstep(0.9, 2.3, length(eyeAt / vec2(0.6, 0.19)));
    totalEmissiveRadiance = mix(fire * (0.16 + 0.95 * eyeVein), fire.r * vec3(1.0, 0.62, 0.16) * (0.75 + 0.5 * eyeVein), eyeNear) * (1.0 - smoothstep(0.74, 0.95, eyeOut));
  } else if (abs(vSurface.w - ${PEARL.toFixed(1)}) < 0.04) {
    vec2 pearlAt = vec2(vRest.x + 0.6 * vRest.z, vRest.y) * 1.5;
    float pearlBend = textureLod(uNoise, pearlAt * 0.6 - uTime * vec2(0.03, 0.05), 0.0).r;
    float pearlFire = textureLod(uNoise, pearlAt + pearlBend * 0.55 + uTime * vec2(0.02, -0.07), 0.0).r;
    float pearlVein = 1.0 - smoothstep(0.0, 0.07, abs(pearlFire - 0.52));
    totalEmissiveRadiance = fire * (0.12 + 0.9 * smoothstep(0.42, 0.68, pearlFire)) * (0.35 + 0.65 * heart) + fire.r * vec3(1.0, 0.6, 0.2) * (0.7 * pearlVein * heart);
  }`;

/**
 * What an elite is made of. `uSeams.w` is the height of the heart of one that will burst: cracks run out from there, with fire
 * in them, and what lies round them is burnt to coal. Below 0 it is a body that broke once and was joined again with gold.
 */
const SEAMS = /* glsl */ `vec3 seamLight = vec3(0.0);
if (uSeams.w != 0.0 && vSurface.w < 0.7) {
  bool seamGold = uSeams.w < 0.0;
  vec3 seamWay = pow(abs(normalize(vRestNormal)), vec3(4.0));
  seamWay /= seamWay.x + seamWay.y + seamWay.z;
  vec3 seamAt = vRest * (seamGold ? 0.21 : 0.3);
  float seamPlate = texture2D(uNoise, seamAt.zy + 0.19).r * seamWay.x + texture2D(uNoise, seamAt.xz + 0.37).r * seamWay.y + texture2D(uNoise, seamAt.xy + 0.71).r * seamWay.z;
  float seamFine = texture2D(uNoise, vec2(vRest.x + vRest.z * 0.7, vRest.y) * 1.1).r;
  float seamGap = abs(seamPlate - 0.5) + (seamFine - 0.5) * 0.05;
  if (seamGold) {
    float seamLine = 1.0 - smoothstep(0.008, 0.016, seamGap);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.9, 0.56, 0.16), seamLine);
    roughnessFactor = mix(roughnessFactor, 0.28, seamLine);
    metalnessFactor = mix(metalnessFactor, 0.85, seamLine);
    seamLight = uSeams.rgb * seamLine * 0.5;
  } else {
    vec3 seamFrom = (vRest - vec3(0.0, uSeams.w, 0.0)) / uSeams.w;
    float seamNear = exp(-1.5 * dot(seamFrom, seamFrom));
    float seamWide = 0.008 + 0.055 * seamNear;
    float seamLine = 1.0 - smoothstep(seamWide * 0.45, seamWide, seamGap);
    float seamCore = 1.0 - smoothstep(0.0, seamWide * 0.5, seamGap);
    diffuseColor.rgb *= 1.0 - 0.75 * seamNear;
    seamLight = uSeams.rgb * (seamLine * (0.45 + 1.7 * seamNear) + 0.4 * seamNear * exp(-seamGap * 22.0)) + uSeams.r * vec3(1.0, 0.62, 0.18) * seamCore * seamNear * 1.3;
  }
}`;

/**
 * The hat of the one who is made of ink is bone, and ink has been poured over its crown and runs out towards the brim. Seen
 * from above it is most of him, and the one he mirrors wears plain straw. `uBone`: the height of its brim at rest, one over
 * its radius, and its middle.
 */
const BONES = /* glsl */ `if (uBone.y > 0.0 && vRest.y > uBone.x) {
  vec2 boneAt = (vRest.xz - uBone.zw) * uBone.y;
  float boneOut = length(boneAt);
  vec2 boneWay = boneAt / max(boneOut, 1e-4);
  // How far it has run in this direction: a few long tongues, and short ones between them.
  float boneRuns = smoothstep(0.36, 0.72, texture2D(uNoise, boneWay * 0.43 + 0.23).r);
  float boneGrain = texture2D(uNoise, boneWay * 1.7 + boneOut * 0.05).r;
  float boneInk = 1.0 - smoothstep(-0.03, 0.03, boneOut - 0.3 - 0.5 * boneRuns - 0.12 * (boneGrain - 0.5));
  boneInk = max(boneInk, max(smoothstep(0.9, 0.95, boneOut), 0.3 * smoothstep(0.58, 0.7, boneGrain)));
  diffuseColor.rgb = mix(vec3(0.72, 0.65, 0.5), vec3(0.018, 0.016, 0.02), boneInk);
}`;

/**
 * A shade is black through and through but for what is bone on it, and has no legs: below its knees it is torn into tongues,
 * and what comes out there is smoke, see vfx/traits.ts. So it is told from the one it looks like by its outline alone.
 */
const SHADE = /* glsl */ `if (uShade > 0.0) {
  float shadeUp = vRest.y * uShade;
  float shadeTongue = texture2D(uNoise, vec2(atan(vRest.z, vRest.x) * 0.48, 0.37)).r;
  if (shadeUp < 0.14 + 0.5 * (shadeTongue - 0.3)) discard;
  float shadeBone = smoothstep(0.26, 0.42, dot(diffuseColor.rgb, vec3(0.3, 0.5, 0.2))) * step(0.05, abs(vSurface.w - ${HAIRY.toFixed(1)}));
  diffuseColor.rgb = mix(vec3(0.010, 0.014, 0.022) + 0.10 * diffuseColor.rgb, vec3(0.86, 0.80, 0.66), shadeBone);
}`;

/**
 * Light that follows the angle alone lies on a wide skirt like the shine on plastic. Who is made of ink burns as paper
 * does instead: in a thin line where he ends, torn by the grain, and in threads that climb his folds from the hem.
 */
const INK_EDGE = /* glsl */ `float stEdge = pow(1.0 - stFacing, 2.5);
if (abs(vSurface.w - ${HAIRY.toFixed(1)}) < 0.05) stEdge *= smoothstep(0.015, 0.06, fwidth(stFacing));
if (uInk > 0.0) {
  // Cloth whose inside is seen looks away from the eye all over: that is no edge, and no light gets there.
  float inkOut = smoothstep(-0.05, 0.05, dot(normal, normalize(vViewPosition)));
  stLit *= 1.0 - 0.85 * uInk * (1.0 - inkOut);
  float inkHair = texture2D(uNoise, vec2(vRest.x * 2.6 + vRest.z * 2.1, vRest.y * 0.34 - uTime * 0.03)).r;
  float inkPatch = texture2D(uNoise, vec2(vRest.x * 0.37 - vRest.z * 0.43, vRest.y * 0.31 - uTime * 0.05) + 0.3).r;
  float inkLine = pow(1.0 - stFacing, 6.0) * (0.35 + 1.1 * smoothstep(0.42, 0.62, inkHair)) * inkOut
    // At an edge the angle turns within a few pixels; a wide piece of cloth seen from the side only looks like one.
    * smoothstep(0.015, 0.06, fwidth(stFacing));
  // Where the grain passes through its middle lies a thread, and only some patches are hot.
  float inkThread = (1.0 - smoothstep(0.008, 0.03, abs(inkHair - 0.5))) * smoothstep(0.46, 0.62, inkPatch);
  // On a shade, which is black, the same threads would be scratches.
  inkThread *= uShade > 0.0 ? 0.25 : 1.0;
  stEdge = mix(stEdge, inkLine + inkThread * (0.35 + 0.9 * (1.0 - stFacing)), uInk);
}`;

/**
 * Who is about to strike grows pale with heat from the head down and out along the arms. In a crowd a red rim is a pixel
 * wide, and the ground under all of them is red already: what tells one from the others is that it alone is bright. By day that
 * takes more than light on dark cloth: `uBleach` turns the cloth itself to bone.
 */
const KINDLED = /* glsl */ `if (uKindle.w > 0.0) {
  float kindled = max(smoothstep(0.42, 0.8, vRest.y * uKindle.w), smoothstep(0.16, 0.34, abs(vRest.x) * uKindle.w));
  // As under ash: palest along the folds, ember between them, and dark where the grain is thick, or he would look dusted with flour.
  float ash = texture2D(uNoise, vec2(vRest.x * 1.9 + vRest.z * 1.6, vRest.y * 0.5) * uKindle.w + 0.17).r;
  float hot = smoothstep(0.4, 0.66, ash);
  vec3 coal = mix(uKindle.rgb * vec3(1.0, 0.62, 0.36), uKindle.rgb, hot);
  stLit += coal * (kindled * mix(0.45, 1.25, hot) * (0.25 + 0.75 * stFacing) * mix(0.13 + 1.1 * diffuseColor.rgb, 0.34 + 0.6 * diffuseColor.rgb, uBleach));
}`;

/** One over its height, if it is a shade. */
const shadeOf = ({ userData }: MeshStandardMaterial): IUniform<number> => (userData.shade ??= { value: 0 });
const inkOf = ({ userData }: MeshStandardMaterial): IUniform<number> => (userData.ink ??= { value: 0 });

/** Turns a welded body to ink, see INK_EDGE: 0 is cloth and skin, 1 is ink through and through. */
export function inked(material: MeshStandardMaterial, share = 1): MeshStandardMaterial {
  inkOf(material).value = share;
  return material;
}

const boneOf = ({ userData }: MeshStandardMaterial): IUniform<Vector4> => (userData.bone ??= { value: new Vector4() });

/** Turns the hat to painted bone, see BONES. */
export function boned(material: MeshStandardMaterial, hat: Vector4): MeshStandardMaterial {
  boneOf(material).value = hat;
  return material;
}

const seamsOf = ({ userData }: MeshStandardMaterial): IUniform<Vector4> => (userData.seams ??= { value: new Vector4() });
const kindleOf = ({ userData }: MeshStandardMaterial): IUniform<Vector4> => (userData.kindle ??= { value: new Vector4() });
const bleachOf = ({ userData }: MeshStandardMaterial): IUniform<number> => (userData.bleach ??= { value: 0 });
const PALE = { r: 1, g: 0.66, b: 0.36 };
/** The same by day. */
const BLEACHED = { r: 1, g: 0.82, b: 0.58 };

/** Lights up a body by `share` of what it has just before a blow, see KINDLED. `day`: how much light there is beside it, 0 to 1. */
export function kindle(material: MeshStandardMaterial, share: number, height: number, day: number): void {
  const most = 1.5 * share;
  const of = (key: 'r' | 'g' | 'b') => most * (PALE[key] + (BLEACHED[key] - PALE[key]) * day);
  kindleOf(material).value.set(of('r'), of('g'), of('b'), share > 0.004 ? 1 / height : 0);
  bleachOf(material).value = day;
}

/** How much of a shade is ink. */
const SHADY = 0.7;

/** Shows on a body what its trait makes of it, see SEAMS. To be called in every frame; whoever has no trait is as he was. */
export function bears(material: MeshStandardMaterial, { anim, animTime, height, id, radius, trait }: Readonly<EnemyState>, time: number): void {
  const seams = seamsOf(material).value.set(0, 0, 0, 0);
  inkOf(material).value = trait === 'shade' ? SHADY : 0;
  shadeOf(material).value = trait === 'shade' ? ELITE.size / Math.max(height, radius) : 0;
  if (trait !== 'aegis' && trait !== 'volatile') return;
  const { r, g, b } = TRAIT_COLORS[trait];
  // The fire goes out with the life, and the heart beats as the light around it does.
  const left = anim === 'death' ? Math.max(0, 1 - 2.5 * animTime) : 1;
  const beat = trait === 'aegis' ? 1 : 0.75 + 0.5 * Math.sin(time * 7 + id) ** 3;
  seams.set(r * left * beat, g * left * beat, b * left * beat, trait === 'aegis' ? -1 : (HEART * Math.max(height, radius)) / ELITE.size);
}

/** Adds all of it to the shader of a welded material, which weld.ts has just made. */
export function hides(shader: WebGLProgramParametersWithUniforms, material: MeshStandardMaterial): void {
  shader.uniforms.uInk = inkOf(material);
  shader.uniforms.uShade = shadeOf(material);
  shader.uniforms.uSeams = seamsOf(material);
  shader.uniforms.uKindle = kindleOf(material);
  shader.uniforms.uBleach = bleachOf(material);
  shader.uniforms.uBone = boneOf(material);
  addAfter(shader, 'vertexShader', '#include <common>', 'varying vec3 vRest;\nvarying vec3 vRestNormal;');
  addAfter(shader, 'vertexShader', 'vSurface = surface;', 'vRest = position;\nvRestNormal = normal;');
  addAfter(shader, 'fragmentShader', '#include <common>', '// The place on the model at rest, which does not swim when he moves.\nvarying vec3 vRest;\nvarying vec3 vRestNormal;\nuniform float uInk;\nuniform float uShade;\nuniform float uTime;\nuniform vec4 uSeams;\nuniform vec4 uKindle;\nuniform float uBleach;\nuniform vec4 uBone;');
  addAfter(shader, 'fragmentShader', 'metalnessFactor *= vSurface.y;', `${HAIR}\n${WARTS}\n${SEAMS}\n${BONES}\n${SHADE}`);
  addAfter(shader, 'fragmentShader', '#include <normal_fragment_maps>', PEBBLES);
  addAfter(shader, 'fragmentShader', 'totalEmissiveRadiance = fire * (0.3 + 0.85 * heart);', `${EYES}\n  totalEmissiveRadiance += seamLight;`);
  // Soot has no gloss at flat angles; the steel in his hand keeps it.
  addAfter(shader, 'fragmentShader', '#include <lights_physical_fragment>', '{ float inkSoot = 1.0 - 0.9 * uInk * step(metalnessFactor, 0.5); material.specularF90 *= inkSoot; material.specularColor *= inkSoot; }');
  // Where stylize() begins to add light at all, and where it lights the silhouette and veils what lies under that light.
  addAfter(shader, 'fragmentShader', 'float stFacing = saturate(dot(normal, normalize(vViewPosition)));', `${INK_EDGE}\n${KINDLED}`);
  rewrite(shader, 'fragmentShader', 'uStAura * pow(1.0 - stFacing, 2.5)', 'uStAura * stEdge');
  rewrite(shader, 'fragmentShader', 'uStAura.b)) * pow(1.0 - stFacing, 2.5)', 'uStAura.b)) * stEdge');
  rewrite(shader, 'fragmentShader', 'stRim * uStRim * vSurface.z', 'stRim * uStRim * vSurface.z * (1.0 - 0.8 * uInk)');
}
