/**
 * Welds all parts of a model into one mesh, so that it takes a single draw call
 * per pass however many materials it came with. What tells the materials apart
 * fits into one more vertex attribute, and a model has at most one picture.
 */
import { BufferAttribute, BufferGeometry, DoubleSide, FrontSide, Matrix3, Matrix4, MeshStandardMaterial, SkinnedMesh, Vector3, type IUniform, type Mesh, type Object3D, type Skeleton, type Texture } from 'three';
import type { Environment } from '../environment';
import { stylize } from '../stylized';
import { addAfter, extendShader, rewrite } from './patch';

/** The one material that shines by itself, in a colour the game decides. */
const GLOW = 'M_Glow';
/** Where lightning runs, see storm.ts. It is told apart by the same number as what glows. */
const STORM = 'M_Storm';
const STORMY = 0.5;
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

export type Part = Mesh<BufferGeometry, MeshStandardMaterial>;

/** Strength of the rim light by material name. */
export type Rims = Partial<Record<string, number>> & { default: number };
/** The strongest of them; the vertices hold a share of it. */
export const RIM = 1.25;

/** Other shares of roughness and metal than the model came with, by material name. */
export type Metals = Partial<Record<string, { roughness: number; metalness: number }>>;

/** Weights and joints of a vertex. */
const JOINTS = 4;

/** What the materials of all parts have in common. */
export interface Look {
  /** The picture the parts are painted with, or null if vertex colours are all there is. */
  picture: Texture | null;
  /** Some of it is as thin as a sheet and shows from behind. */
  thin: boolean;
}

export interface Weld extends Look {
  geometry: BufferGeometry;
  /** First vertex of every part, by the geometry it came from. */
  starts: Map<BufferGeometry, number>;
}

/** With a skeleton, parts that merely hang from a bone become skin of that bone. */
export function weld(parts: readonly Part[], rims: Rims, skeleton?: Skeleton, metals: Metals = {}): Weld {
  const count = parts.reduce((sum, { geometry }) => sum + geometry.attributes.position.count, 0);
  const position = new Float32Array(count * 3);
  const normal = new Float32Array(count * 3);
  const color = new Float32Array(count * 3);
  const picture = parts.find(({ material }) => material.map)?.material.map ?? null;
  const uv = new Float32Array(picture ? count * 2 : 0);
  const surface = new Uint8Array(count * 4);
  const floating = parts.some(({ geometry }) => geometry.attributes._piece);
  const piece = new Float32Array(floating ? count : 0);
  const skinIndex = new Uint16Array(skeleton ? count * JOINTS : 0);
  const skinWeight = new Float32Array(skeleton ? count * JOINTS : 0);
  const index: number[] = [];
  const starts = new Map<BufferGeometry, number>();
  const v = new Vector3();
  const place = new Matrix4();
  const turn = new Matrix3();
  let start = 0;
  for (const part of parts) {
    const { geometry, material } = part;
    const { position: from, normal: facing, color: paint, uv: spots, _piece: pieces, skinIndex: joints, skinWeight: weights } = geometry.attributes;
    if (material.map && material.map !== picture) throw new Error(`"${part.name}" is painted with a picture of its own`);
    const skinned = part instanceof SkinnedMesh;
    const carrier = skeleton && !skinned ? carrierOf(part, skeleton, place) : 0;
    if (!skeleton || skinned) place.identity();
    turn.getNormalMatrix(place);
    const { r, g, b } = material.color;
    const glows = material.name === GLOW;
    const { metalness, roughness } = metals[material.name] ?? material;
    const kind = [roughness, metalness, (rims[material.name] ?? rims.default) / RIM, glows ? 1 : material.name === STORM ? STORMY : 0].map((share) => Math.round(share * 255));
    for (let i = 0; i < from.count; i++) {
      const to = start + i;
      v.fromBufferAttribute(from, i).applyMatrix4(place).toArray(position, to * 3);
      v.fromBufferAttribute(facing, i).applyMatrix3(turn).normalize().toArray(normal, to * 3);
      // Whatever shines takes no colour from the light that falls on it.
      if (!glows) color.set(paint ? [paint.getX(i) * r, paint.getY(i) * g, paint.getZ(i) * b] : [r, g, b], to * 3);
      if (picture && spots) uv.set([spots.getX(i), spots.getY(i)], to * 2);
      surface.set(kind, to * 4);
      if (rims.hair !== undefined && material.name === HAIR_OF && color[to * 3] + color[to * 3 + 1] + color[to * 3 + 2] < 3 * HAIR_TONE) surface.set([Math.round((rims.hair / RIM) * 255), Math.round(HAIRY * 255)], to * 4 + 2);
      // Flesh, the red cord and the black of the eyes have none.
      if (rims.hide !== undefined && material.name === SKIN) surface.set([Math.round((rims.hide / RIM) * 255), Math.round((color[to * 3] < 3 * color[to * 3 + 1] && color[to * 3] > 0.003 ? HIDE : FLESH) * 255)], to * 4 + 2);
      if (rims.scales !== undefined && material.name === SKIN) surface.set([Math.round((rims.scales / RIM) * 255), Math.round(SCALES * 255)], to * 4 + 2);
      if (rims.eyes !== undefined && glows && paint && paint.getZ(i) < 0.5) surface.set([Math.round(paint.getX(i) * 255), Math.round(paint.getY(i) * 255), 0, Math.round((paint.getZ(i) > 0.1 ? PEARL : EYE) * 255)], to * 4);
      if (pieces) piece[to] = pieces.getX(i);
      for (let k = 0; skeleton && k < JOINTS; k++) {
        skinIndex[to * JOINTS + k] = skinned ? joints.getComponent(i, k) : k === 0 ? carrier : 0;
        skinWeight[to * JOINTS + k] = skinned ? weights.getComponent(i, k) : k === 0 ? 1 : 0;
      }
    }
    const order = geometry.index!;
    for (let i = 0; i < order.count; i++) index.push(start + order.getX(i));
    starts.set(geometry, start);
    start += from.count;
  }
  const welded = new BufferGeometry();
  welded.setAttribute('position', new BufferAttribute(position, 3));
  welded.setAttribute('normal', new BufferAttribute(normal, 3));
  welded.setAttribute('color', new BufferAttribute(color, 3));
  if (picture) welded.setAttribute('uv', new BufferAttribute(uv, 2));
  welded.setAttribute('surface', new BufferAttribute(surface, 4, true));
  // Which floating part of the model a vertex belongs to, see living.ts.
  if (floating) welded.setAttribute('piece', new BufferAttribute(piece, 1));
  if (skeleton) {
    welded.setAttribute('skinIndex', new BufferAttribute(skinIndex, JOINTS));
    welded.setAttribute('skinWeight', new BufferAttribute(skinWeight, JOINTS));
  }
  welded.setIndex(index);
  return { geometry: welded, starts, picture, thin: parts.some(({ material }) => material.side === DoubleSide) };
}

/** Flames and lit paper are hottest where they face the eye, or they would look flat. A red fire turns to orange there. */
const EMBERS = /* glsl */ `{
  float heart = pow2(dot(normal, normalize(vViewPosition)));
  vec3 fire = totalEmissiveRadiance * step(0.75, vSurface.w);
  if (fire.r > max(fire.g, fire.b)) fire.g = mix(fire.g, max(fire.g, min(fire.r * 0.36, fire.g * 2.8)), heart * heart);
  totalEmissiveRadiance = fire * (0.3 + 0.85 * heart);
  if (abs(vSurface.w - ${EYE.toFixed(1)}) < 0.05) {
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
  }
}`;

/** Where stylize() adds the rim light. */
const RIM_LINE = 'stLit += uRimColor * (stRim * uStRim);';
/** The aura also veils the surface it lies on, or its colour would drown in pale stone and snow light. */
const RIM_AND_VEIL = /* glsl */ `stLit += uRimColor * (stRim * uStRim * vSurface.z * (1.0 - 0.8 * uInk));
  stLit *= 1.0 - 0.9 * saturate(1.6 * max(uStAura.r, max(uStAura.g, uStAura.b)) * stEdge);`;

/** Where stylize() lights the silhouette, and where it begins to add light at all. */
const AURA = 'uStAura * pow(1.0 - stFacing, 2.5)';
const FACING = 'float stFacing = saturate(dot(normal, normalize(vViewPosition)));';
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
  stEdge = mix(stEdge, inkLine + inkThread * (0.35 + 0.9 * (1.0 - stFacing)), uInk);
}`;

/** The house material for welded parts. `emissive` lights only those that glow. */
export function weldedMaterial(env: Environment, { picture, thin }: Look = { picture: null, thin: false }): MeshStandardMaterial {
  const plain = new MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 1, map: picture, side: thin ? DoubleSide : FrontSide });
  const material = stylize(plain, env, { rim: RIM, fx: true });
  const ink: IUniform<number> = { value: 0 };
  material.userData.ink = ink;
  return extendShader(material, 'welded', (shader) => {
    shader.uniforms.uInk = ink;
    addAfter(shader, 'vertexShader', '#include <common>', 'attribute vec4 surface;\nvarying vec4 vSurface;\nvarying vec3 vRest;\nvarying vec3 vRestNormal;');
    addAfter(shader, 'vertexShader', '#include <begin_vertex>', 'vSurface = surface;\nvRest = position;\nvRestNormal = normal;');
    addAfter(shader, 'fragmentShader', '#include <common>', '// Roughness, metalness, share of the rim light, and 1 for what glows or half of it where lightning runs.\nvarying vec4 vSurface;\n// The place on the model at rest, which does not swim when he moves.\nvarying vec3 vRest;\nvarying vec3 vRestNormal;\nuniform float uInk;\nuniform float uTime;');
    addAfter(shader, 'fragmentShader', '#include <roughnessmap_fragment>', 'roughnessFactor *= vSurface.x;');
    addAfter(shader, 'fragmentShader', '#include <metalnessmap_fragment>', `metalnessFactor *= vSurface.y;\n${HAIR}\n${WARTS}`);
    addAfter(shader, 'fragmentShader', '#include <normal_fragment_maps>', PEBBLES);
    addAfter(shader, 'fragmentShader', '#include <emissivemap_fragment>', EMBERS);
    // Soot has no gloss at flat angles; the steel in his hand keeps it.
    addAfter(shader, 'fragmentShader', '#include <lights_physical_fragment>', '{ float inkSoot = 1.0 - 0.9 * uInk * step(metalnessFactor, 0.5); material.specularF90 *= inkSoot; material.specularColor *= inkSoot; }');
    rewrite(shader, 'fragmentShader', RIM_LINE, RIM_AND_VEIL);
    addAfter(shader, 'fragmentShader', FACING, INK_EDGE);
    rewrite(shader, 'fragmentShader', AURA, 'uStAura * stEdge');
  });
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

/** Turns a welded body to ink, see INK_EDGE: 0 is cloth and skin, 1 is ink through and through. */
export function inked(material: MeshStandardMaterial, share = 1): MeshStandardMaterial {
  (material.userData.ink as IUniform<number>).value = share;
  return material;
}

/** The bone a rigid part hangs from. `toRest` receives the way from the part's space to the model's at rest. */
function carrierOf(part: Object3D, { bones, boneInverses }: Skeleton, toRest: Matrix4): number {
  toRest.identity();
  for (let o: Object3D | null = part; o; o = o.parent) {
    const found = bones.indexOf(o as Skeleton['bones'][number]);
    if (found >= 0) {
      toRest.premultiply(new Matrix4().copy(boneInverses[found]).invert());
      return found;
    }
    o.updateMatrix();
    toRest.premultiply(o.matrix);
  }
  throw new Error(`"${part.name}" hangs from no bone`);
}
