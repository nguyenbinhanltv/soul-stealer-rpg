/**
 * What stands far away takes a simpler shape, and nobody sees it change: on the way there every corner moves from the one
 * shape to the other. The corners that the simpler one still needs come first in the index, so once all that is drawn has
 * got there, the rest is left out and the picture stays the same. Shadows and the mirror always have the simpler one.
 */
import { Box3, BufferAttribute, BufferGeometry, MeshDepthMaterial, Vector3, type Material, type Mesh } from 'three';
import type { QualityLevel } from './contracts';
import { addAfter, extendShader } from './actors/patch';

/** Metres from the eye at which a thing begins to lose its details, and at which it has lost them. */
export const SIMPLER: Record<QualityLevel, readonly [number, number]> = { high: [30, 40], medium: [24, 31], low: [16, 22] };

/** Share of the leaves that a crown keeps. They grow until they cover as much as all of them did. */
const KEPT = 0.5;

const corner = new Vector3();

/** One number for all corners that lie in the same cell of `size` metres. There is room for 2^17 cells along each side. */
function cellsOf(at: BufferGeometry['attributes'][string], size: number): (i: number) => number {
  const from = new Box3().setFromBufferAttribute(at as BufferAttribute).min.divideScalar(size).round();
  const SIDE = 2 ** 17;
  const cell = (value: number, least: number) => Math.round(value / size) - least;
  return (i) => (cell(at.getX(i), from.x) * SIDE + cell(at.getY(i), from.y)) * SIDE + cell(at.getZ(i), from.z);
}

/** The parts of a shape that hang together, one number for each corner, and how many there are. */
function partsOf(shape: BufferGeometry): { of: Uint32Array; count: number } {
  const at = shape.getAttribute('position');
  const index = shape.index!;
  const up = Uint32Array.from({ length: at.count }, (_, i) => i);
  const root = (i: number) => {
    while (up[i] !== i) i = up[i] = up[up[i]];
    return i;
  };
  // Where the edge of a face is hard, two corners lie in one place.
  const places = new Map<number, number>();
  const placeOf = cellsOf(at, 1e-4);
  for (let i = 0; i < at.count; i++) {
    const place = placeOf(i);
    const other = places.get(place);
    if (other === undefined) places.set(place, i);
    else up[root(i)] = root(other);
  }
  for (let i = 0; i < index.count; i += 3)
    for (const k of [1, 2]) up[root(index.getX(i + k))] = root(index.getX(i));
  const names = new Map<number, number>();
  const of = up.map((_, i) => {
    const r = root(i);
    if (!names.has(r)) names.set(r, names.size);
    return names.get(r)!;
  });
  return { of, count: names.size };
}

/** Where every corner of a crown goes: half of its leaves shrink to nothing, and the others grow into their places. */
export function fewerLeaves(shape: BufferGeometry): Float32Array {
  const at = shape.getAttribute('position');
  const { of, count } = partsOf(shape);
  const middles = new Float32Array(count * 4);
  for (let i = 0; i < at.count; i++) {
    const m = of[i] * 4;
    middles[m] += at.getX(i);
    middles[m + 1] += at.getY(i);
    middles[m + 2] += at.getZ(i);
    middles[m + 3]++;
  }
  const far = new Float32Array(at.count * 3);
  for (let i = 0; i < at.count; i++) {
    const m = of[i] * 4;
    // Spread evenly over the crown, as leaves that grow side by side follow each other.
    const grows = (of[i] * 0.618034) % 1 < KEPT ? 1 / Math.sqrt(KEPT) : 0;
    for (let k = 0; k < 3; k++) {
      const middle = middles[m + k] / middles[m + 3];
      far[i * 3 + k] = middle + (at.getComponent(i, k) - middle) * grows;
    }
  }
  return far;
}

/** Where every corner of a solid body goes: all those within one cell of `size` metres meet in one place, but for what lies in `keeps`. */
export function coarser(shape: BufferGeometry, size: number, keeps?: Box3): Float32Array {
  const at = shape.getAttribute('position');
  const cells = new Map<number, number>();
  const cellOf = cellsOf(at, size);
  const far = new Float32Array(at.count * 3);
  for (let i = 0; i < at.count; i++) {
    corner.fromBufferAttribute(at, i);
    if (keeps?.containsPoint(corner)) {
      corner.toArray(far, i * 3);
      continue;
    }
    const cell = cellOf(i);
    if (!cells.has(cell)) cells.set(cell, i);
    corner.fromBufferAttribute(at, cells.get(cell)!).toArray(far, i * 3);
  }
  return far;
}

/** A shape that knows its simpler one. It shares all else with the one it was made from. `simple` is how much of its index that needs. */
export interface Receding {
  shape: BufferGeometry;
  simple: number;
}

export function receding(from: BufferGeometry, far: Float32Array): Receding {
  const index = from.index!;
  const first: number[] = [];
  const rest: number[] = [];
  const same = (a: number, b: number) => far[a * 3] === far[b * 3] && far[a * 3 + 1] === far[b * 3 + 1] && far[a * 3 + 2] === far[b * 3 + 2];
  for (let i = 0; i < index.count; i += 3) {
    const [a, b, c] = [index.getX(i), index.getX(i + 1), index.getX(i + 2)];
    (same(a, b) || same(b, c) || same(c, a) ? rest : first).push(a, b, c);
  }
  const shape = new BufferGeometry();
  for (const [name, attribute] of Object.entries(from.attributes)) shape.setAttribute(name, attribute);
  shape.setAttribute('aFar', new BufferAttribute(far, 3));
  const Numbers = index.array.constructor as Uint32ArrayConstructor;
  shape.setIndex(new BufferAttribute(new Numbers([...first, ...rest]), 1));
  for (const bounds of ['boundingBox', 'boundingSphere'] as const) if (!from[bounds]) from[bounds === 'boundingBox' ? 'computeBoundingBox' : 'computeBoundingSphere']();
  shape.boundingBox = from.boundingBox!.clone();
  shape.boundingSphere = from.boundingSphere!.clone();
  return { shape, simple: first.length };
}

const VERTEX_PARS = /* glsl */ `
attribute vec3 aFar;
uniform vec2 uFar; // metres from the eye at which the simpler shape begins, and at which it is there
`;
const VERTEX = /* glsl */ `
{
  vec4 stFoot = vec4(0.0, 0.0, 0.0, 1.0);
  #ifdef USE_INSTANCING
  stFoot = instanceMatrix * stFoot;
  #endif
  // The mirror looks from below.
  float stPlain = cameraPosition.y < 0.0 ? 1.0 : smoothstep(uFar.x, uFar.y, distance((modelMatrix * stFoot).xyz, cameraPosition));
  transformed = mix(transformed, aFar, stPlain);
}
`;

/** Makes a material that stylize() has patched follow the change. Its environment has to have the scenery. */
export const recedes = <M extends Material>(material: M): M =>
  extendShader(material, 'far', (shader) => {
    addAfter(shader, 'vertexShader', '#include <common>', VERTEX_PARS);
    addAfter(shader, 'vertexShader', '#include <begin_vertex>', VERTEX);
  });

/** Throws the shadow of the simpler shape. */
export const farShadow = (): MeshDepthMaterial =>
  extendShader(new MeshDepthMaterial(), 'farShadow', (shader) => {
    addAfter(shader, 'vertexShader', '#include <common>', 'attribute vec3 aFar;');
    addAfter(shader, 'vertexShader', '#include <begin_vertex>', 'transformed = aFar;');
  });

/**
 * Has a mesh draw no more of its index than needed. `plain` says whether everything that it draws for this camera has the
 * simpler shape by now. What else the mesh does before and after it is drawn stays.
 */
export function drawPlainly(mesh: Mesh, simple: number, plain: (eye: Vector3) => boolean): void {
  const { onBeforeRender, onAfterRender, onBeforeShadow, onAfterShadow } = mesh;
  const whole = mesh.geometry.index!.count;
  const eye = new Vector3();
  const range = (count: number) => mesh.geometry.setDrawRange(0, count);
  mesh.onBeforeRender = function (...all) {
    onBeforeRender.apply(this, all);
    eye.setFromMatrixPosition(all[2].matrixWorld);
    range(eye.y < 0 || plain(eye) ? simple : whole);
  };
  mesh.onAfterRender = function (...all) {
    onAfterRender.apply(this, all);
    range(whole);
  };
  mesh.onBeforeShadow = function (...all) {
    onBeforeShadow.apply(this, all);
    range(simple);
  };
  mesh.onAfterShadow = function (...all) {
    onAfterShadow.apply(this, all);
    range(whole);
  };
}
