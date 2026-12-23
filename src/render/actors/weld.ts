/**
 * Welds all parts of a model into one mesh, so that it takes a single draw call
 * per pass however many materials it came with. The models carry no textures:
 * what tells their materials apart fits into one more vertex attribute.
 */
import { BufferAttribute, BufferGeometry, Matrix3, Matrix4, MeshStandardMaterial, SkinnedMesh, Vector3, type Mesh, type Object3D, type Skeleton } from 'three';
import type { Environment } from '../environment';
import { stylize } from '../stylized';
import { addAfter, extendShader, rewrite } from './patch';

/** The one material that shines by itself, in a colour the game decides. */
const GLOW = 'M_Glow';

export type Part = Mesh<BufferGeometry, MeshStandardMaterial>;

/** Strength of the rim light by material name. */
export type Rims = Partial<Record<string, number>> & { default: number };
/** The strongest of them; the vertices hold a share of it. */
const RIM = 1.25;

/** Weights and joints of a vertex. */
const JOINTS = 4;

export interface Weld {
  geometry: BufferGeometry;
  /** First vertex of every part, by the geometry it came from. */
  starts: Map<BufferGeometry, number>;
}

/** With a skeleton, parts that merely hang from a bone become skin of that bone. */
export function weld(parts: readonly Part[], rims: Rims, skeleton?: Skeleton): Weld {
  const count = parts.reduce((sum, { geometry }) => sum + geometry.attributes.position.count, 0);
  const position = new Float32Array(count * 3);
  const normal = new Float32Array(count * 3);
  const color = new Float32Array(count * 3);
  const surface = new Uint8Array(count * 4);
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
    const { position: from, normal: facing, color: paint, skinIndex: joints, skinWeight: weights } = geometry.attributes;
    const skinned = part instanceof SkinnedMesh;
    const carrier = skeleton && !skinned ? carrierOf(part, skeleton, place) : 0;
    if (!skeleton || skinned) place.identity();
    turn.getNormalMatrix(place);
    const { r, g, b } = material.color;
    const glows = material.name === GLOW;
    const kind = [material.roughness, material.metalness, (rims[material.name] ?? rims.default) / RIM, glows ? 1 : 0].map((share) => Math.round(share * 255));
    for (let i = 0; i < from.count; i++) {
      const to = start + i;
      v.fromBufferAttribute(from, i).applyMatrix4(place).toArray(position, to * 3);
      v.fromBufferAttribute(facing, i).applyMatrix3(turn).normalize().toArray(normal, to * 3);
      // Whatever shines takes no colour from the light that falls on it.
      if (!glows) color.set(paint ? [paint.getX(i) * r, paint.getY(i) * g, paint.getZ(i) * b] : [r, g, b], to * 3);
      surface.set(kind, to * 4);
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
  welded.setAttribute('surface', new BufferAttribute(surface, 4, true));
  if (skeleton) {
    welded.setAttribute('skinIndex', new BufferAttribute(skinIndex, JOINTS));
    welded.setAttribute('skinWeight', new BufferAttribute(skinWeight, JOINTS));
  }
  welded.setIndex(index);
  return { geometry: welded, starts };
}

/** Flames and lit paper are hottest where they face the eye, or they would look flat. A red fire turns to orange there. */
const EMBERS = /* glsl */ `{
  float heart = pow2(dot(normal, normalize(vViewPosition)));
  vec3 fire = totalEmissiveRadiance * vSurface.w;
  if (fire.r > max(fire.g, fire.b)) fire.g = mix(fire.g, max(fire.g, min(fire.r * 0.36, fire.g * 2.8)), heart * heart);
  totalEmissiveRadiance = fire * (0.3 + 0.85 * heart);
}`;

/** Where stylize() adds the rim light. */
const RIM_LINE = 'stLit += uRimColor * (stRim * uStRim);';
/** The aura also veils the surface it lies on, or its colour would drown in pale stone and snow light. */
const RIM_AND_VEIL = /* glsl */ `stLit += uRimColor * (stRim * uStRim * vSurface.z);
  stLit *= 1.0 - 0.9 * saturate(1.6 * max(uStAura.r, max(uStAura.g, uStAura.b)) * pow(1.0 - stFacing, 2.5));`;

/** The house material for welded parts. `emissive` lights only those that glow. */
export function weldedMaterial(env: Environment): MeshStandardMaterial {
  const material = stylize(new MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 1 }), env, { rim: RIM, fx: true });
  return extendShader(material, 'welded', (shader) => {
    addAfter(shader, 'vertexShader', '#include <common>', 'attribute vec4 surface;\nvarying vec4 vSurface;');
    addAfter(shader, 'vertexShader', '#include <begin_vertex>', 'vSurface = surface;');
    addAfter(shader, 'fragmentShader', '#include <common>', '// Roughness, metalness, share of the rim light, glow.\nvarying vec4 vSurface;');
    addAfter(shader, 'fragmentShader', '#include <roughnessmap_fragment>', 'roughnessFactor *= vSurface.x;');
    addAfter(shader, 'fragmentShader', '#include <metalnessmap_fragment>', 'metalnessFactor *= vSurface.y;');
    addAfter(shader, 'fragmentShader', '#include <emissivemap_fragment>', EMBERS);
    rewrite(shader, 'fragmentShader', RIM_LINE, RIM_AND_VEIL);
  });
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
