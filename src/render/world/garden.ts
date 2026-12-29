/**
 * All that grows by the pond and in it: lotus, reeds and the grass on the banks, each season its own. One season is one body,
 * so it is one draw however much of it there is. As a new season passes, the old one shrinks into its roots and the new one
 * comes up out of them, which the shader does; nothing is written anew from frame to frame.
 */
import { BufferAttribute, DoubleSide, Matrix4, Mesh, MeshDepthMaterial, MeshStandardMaterial, Quaternion, Vector3, type BufferGeometry, type IUniform, type Material } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { BIOME_ORDER } from '../../game/config';
import type { BiomeId } from '../../game/types';
import { addAfter, extendShader } from '../actors/patch';
import { LAYER_REFLECT, type QualityLevel, type RenderContext, type SceneSystem } from '../contracts';
import { DENSITY, lotusOf, padsOf, plantOf, PLANT_WIND, tuftsOf } from '../plants';
import { stylize } from '../stylized';

const UP = new Vector3(0, 1, 0);
/** Between the ronin and the eye, which looks from the south, reeds stay lower than anything that he fights. */
const LOWERS = { reeds: 0.55, from: 4 };
/** Metres of the front behind which a plant is up, and how far it ducks under the gust. */
const GROWS = 5;
const DUCKS = 0.35;
/** What floats: metres above the water, how far it bobs, and how far it turns (radians). */
const FLOATS = { lift: 0.012, bob: 0.006, turn: 0.12 };

/**
 * What a pass needs: the light sees all that stands up, the mirror the grass on the banks as well, and only the eye the leaves
 * that lie on the water.
 */
const ROWS = ['stands', 'covers', 'lies'] as const;
type Row = (typeof ROWS)[number];

const PARS = /* glsl */ `
attribute vec4 aRoot; // where it grows, and for what floats a number of its own, from 1 on
uniform vec4 uFront;
uniform float uWaterLevel;
uniform float uGrows; // 1 comes with the front, -1 goes, 0 is there
uniform float uDrift; // seconds that the wind has moved the water
`;
const GROW = /* glsl */ `
{
  float stPast = uFront.z - length(aRoot.xz - uFront.xy);
  float stUp = smoothstep(0.0, ${GROWS.toFixed(1)}, stPast);
  float stSize = (uGrows == 0.0 ? 1.0 : uGrows > 0.0 ? stUp : 1.0 - stUp) * (1.0 - ${DUCKS} * uFront.w * exp(-0.06 * min(stPast * stPast, 1e3)));
  vec3 stRoot = aRoot.xyz;
  vec3 stStem = (transformed - stRoot) * stSize;
  if (aRoot.w > 0.0) {
    float stTurn = ${FLOATS.turn} * sin(uDrift * 0.23 + aRoot.w * 1.7);
    stStem.xz = mat2(cos(stTurn), sin(stTurn), -sin(stTurn), cos(stTurn)) * stStem.xz;
    stRoot.y += uWaterLevel + ${FLOATS.bob} * sin(uDrift * 0.9 + aRoot.w * 2.1);
  }
  transformed = stRoot + stStem;
}
`;

/** One plant in a body: which row it belongs to, and the corners that are its own. */
interface Plant {
  row: Row;
  /** A level shows those with the lowest. The leaves of a lotus have that of its head, so neither is there without the other. */
  rank: number;
  first: number;
  count: number;
}
interface Bed {
  shape: BufferGeometry;
  plants: Plant[];
  /** The index with every plant in it. */
  whole: ArrayLike<number>;
  /** How much of the index each pass draws. */
  upTo: Record<Row, number>;
}

/** Any first part of a list is spread evenly by it. */
const rankOf = (i: number) => (i * 0.618034) % 1;

/** All plants of one season, in their places. */
export function bedOf(assets: RenderContext['assets'], season: BiomeId): Bed {
  const parts: { shape: BufferGeometry; row: Row; rank: number }[] = [];
  const matrix = new Matrix4();
  const turn = new Quaternion();
  const size = new Vector3();
  const plant = (from: BufferGeometry, row: Row, nth: number, at: Vector3, yaw: number, scale: number, floats = 0) => {
    const shape = from.clone().applyMatrix4(matrix.compose(at, turn.setFromAxisAngle(UP, yaw), size.setScalar(scale)));
    const { count } = shape.getAttribute('position');
    const root = new Float32Array(count * 4);
    for (let i = 0; i < count; i++) root.set([at.x, at.y, at.z, floats], i * 4);
    parts.push({ shape: shape.setAttribute('aRoot', new BufferAttribute(root, 4)), row, rank: rankOf(nth) });
  };
  const low = plantOf(assets, season, 'low');
  const tall = plantOf(assets, season, 'tall');
  assets.anchors('diorama', 'anchor_reed_').forEach(({ position, yaw, scale }, i) => plant(tall, 'stands', i, position, yaw, scale * (position.z > LOWERS.from ? LOWERS.reeds : 1)));
  const pads = padsOf(assets, season);
  const kinds = [0, 1, 2].map((kind) => lotusOf(assets, season, kind));
  assets.anchors('diorama', 'anchor_lotus_').forEach(({ position: { x, z }, yaw, scale }, i) => {
    // The height of the water comes on top of that.
    const at = new Vector3(x, FLOATS.lift, z);
    plant(kinds[i % 3], 'stands', i, at, yaw, scale, i + 1);
    if (pads) plant(pads, 'lies', i, at, yaw, scale, i + 1);
  });
  const grass = (assets.node('diorama', 'grass') as Mesh<BufferGeometry>).geometry;
  tuftsOf(grass).forEach(({ at, size }, i) => plant(low, 'covers', i, at, i * 2.4, size));

  const shape = mergeGeometries(parts.map((part) => part.shape));
  const plants: Plant[] = [];
  let first = 0;
  for (const part of parts) {
    const { count } = part.shape.index!;
    plants.push({ row: part.row, rank: part.rank, first, count });
    first += count;
    part.shape.dispose();
  }
  for (const part of [low, tall, pads, ...kinds]) part?.dispose();
  return { shape, plants, whole: shape.index!.array.slice(), upTo: { stands: first, covers: first, lies: first } };
}

/** Leaves in the index what a level shows, row by row, always the same plants first. */
export function thin({ shape, plants, whole, upTo }: Bed, level: QualityLevel): void {
  const index = shape.index!;
  let end = 0;
  for (const row of ROWS) {
    for (const plant of plants) {
      if (plant.row !== row || plant.rank >= DENSITY[level]) continue;
      for (let k = 0; k < plant.count; k++) index.setX(end++, whole[plant.first + k]);
    }
    upTo[row] = end;
  }
  index.needsUpdate = true;
  shape.setDrawRange(0, end);
}

export function createGarden(ctx: RenderContext): SceneSystem {
  const { env, scene, assets } = ctx;
  let level = ctx.quality.level;
  const beds = BIOME_ORDER.map((season) => {
    const bed = bedOf(assets, season);
    thin(bed, level);
    const grows: IUniform<number> = { value: 0 };
    const planted = <M extends Material>(material: M) =>
      extendShader(material, 'garden', (shader) => {
        Object.assign(shader.uniforms, { uFront: env.uniforms.uFront, uWaterLevel: env.uniforms.uWaterLevel, uGrows: grows, uDrift: env.air!.uniforms.uAirTime });
        addAfter(shader, 'vertexShader', '#include <common>', PARS);
        addAfter(shader, 'vertexShader', '#include <begin_vertex>', GROW);
      });
    const material = planted(stylize(new MeshStandardMaterial({ vertexColors: true, roughness: 0.72, side: DoubleSide }), env, { rim: 0.35, wind: PLANT_WIND, softNormals: true }));
    const mesh = new Mesh(bed.shape, material);
    mesh.name = `garden_${season}`;
    mesh.customDepthMaterial = planted(new MeshDepthMaterial({ side: DoubleSide }));
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.layers.enable(LAYER_REFLECT);
    const { shape, upTo } = bed;
    mesh.onBeforeShadow = () => shape.setDrawRange(0, upTo.stands);
    mesh.onBeforeRender = (_, __, camera) => shape.setDrawRange(0, camera.matrixWorld.elements[13] < 0 ? upTo.covers : upTo.lies);
    mesh.onAfterShadow = mesh.onAfterRender = () => shape.setDrawRange(0, upTo.lies);
    scene.add(mesh);
    env.kept?.hold(mesh);
    return { season, bed, mesh, material, grows };
  });

  return {
    name: 'flora',
    update() {
      const changing = env.turning;
      for (const { season, mesh, grows } of beds) {
        const comes = season === env.biome;
        mesh.visible = comes || (changing && season === env.previous);
        grows.value = changing ? (comes ? 1 : -1) : 0;
      }
    },
    setQuality(quality) {
      if (quality.level === level) return;
      level = quality.level;
      for (const { bed } of beds) thin(bed, level);
    },
    dispose() {
      for (const { mesh, material } of beds) {
        mesh.removeFromParent();
        mesh.geometry.dispose();
        mesh.customDepthMaterial!.dispose();
        material.dispose();
      }
    },
  };
}
