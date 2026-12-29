/**
 * Petals, maple leaves and snow in the air and on the water, plus glowing motes.
 * A new season rolls over the pond in a breaker of its own. All animated on the GPU.
 */
import {
  AdditiveBlending,
  Color,
  DoubleSide,
  InstancedBufferAttribute,
  InstancedMesh,
  Matrix4,
  PlaneGeometry,
  ShaderMaterial,
  UniformsLib,
  UniformsUtils,
  Vector3,
  type BufferGeometry,
  type IUniform,
} from 'three';
import type { BiomeId } from '../../game/types';
import type { RenderContext, SceneSystem } from '../contracts';
import { SEASON_GLSL, WATER_LEVEL, type Environment } from '../environment';
import { leafOf } from '../plants';
import { LOCAL_LIGHT_GLSL } from '../stylized';

interface Kind {
  biome: BiomeId;
  node: string;
  falling: number;
  floating: number;
  /** Carried by the front of the season. */
  rolling: number;
  /** Metres per second. */
  fall: number;
  drift: number;
  spin: number;
  size: number;
  /** The same in the breaker, where they have to be seen from further away. */
  rolled: number;
}

const KINDS: readonly Kind[] = [
  { biome: 'spring', node: 'petal_spring', falling: 620, floating: 420, rolling: 2200, fall: 0.62, drift: 1.1, spin: 1.5, size: 1.25, rolled: 1.3 },
  { biome: 'summer', node: 'leaf_summer', falling: 240, floating: 260, rolling: 2000, fall: 0.7, drift: 1.2, spin: 2.2, size: 1.3, rolled: 1.5 },
  { biome: 'autumn', node: 'leaf_autumn', falling: 420, floating: 300, rolling: 1900, fall: 0.95, drift: 1.4, spin: 1.8, size: 1.5, rolled: 1.5 },
  { biome: 'winter', node: 'flake_winter', falling: 1500, floating: 0, rolling: 3000, fall: 0.8, drift: 0.7, spin: 0.8, size: 0.9, rolled: 2.2 },
];

/** Motes in the air on an ordinary evening, and the most there can be. */
const EMBERS = 70;
const MOTES = 190;

export const ROTATE = /* glsl */ `
vec3 turn(vec3 v, vec3 axis, float a) {
  float c = cos(a);
  return v * c + cross(axis, v) * sin(a) + axis * dot(axis, v) * (1.0 - c);
}
`;

/** What the front of a season does to everything light: it tears it up, turns it and carries it along. */
const SWEEP = /* glsl */ `
uniform sampler2D uNoise;
uniform float uTurn; // 1 comes with the new season, -1 goes with the old one, 0 stays
${SEASON_GLSL}
/** Moves p; returns how hard it is swept (x) and how much of it is there (y). */
vec2 sweep(inout vec3 p, float seed) {
  if (uTurn == 0.0) return vec2(0.0, 1.0);
  vec2 away = normalize(p.xz - uFront.xy + 1e-3);
  float past = passed(p.xz) + (seed - 0.5) * 3.0;
  float swept = exp(-past * past * 0.07) * uFront.w;
  p.xz += (away * (1.0 + seed) + vec2(-away.y, away.x) * (seed - 0.3) * 2.0) * swept;
  p.y += swept * (0.5 + 2.4 * seed);
  return vec2(swept, uTurn > 0.0 ? smoothstep(-1.0, 3.5, past) : 1.0 - smoothstep(0.0, 4.5, past));
}
`;

/** The light on a leaf. */
export const SHADE = /* glsl */ `
uniform vec3 uKey;
uniform vec3 uKeyDir;
uniform vec3 uHemi;
uniform float uKeyPower;
uniform float uHemiPower;
varying vec3 vColor;
varying vec3 vNormalW;
varying vec3 vWorld;
varying float vFade;
#include <common>
#include <fog_pars_fragment>
${LOCAL_LIGHT_GLSL}
void main() {
  if (vFade <= 0.01) discard;
  vec3 n = normalize(vNormalW) * (gl_FrontFacing ? 1.0 : -1.0);
  float wrap = dot(n, uKeyDir) * 0.5 + 0.5;
  vec3 light = uKey * (uKeyPower * wrap * wrap * 0.30) + uHemi * (uHemiPower * (0.24 + 0.10 * n.y));
  vec3 c = vColor * (light + localLight(vWorld, n));
  gl_FragColor = vec4(min(c, vec3(0.96)), 1.0);
  #include <fog_fragment>
}
`;

const FALLING = /* glsl */ `
attribute vec4 aSeed;
attribute vec4 aSpin;
uniform float uTime;
uniform vec2 uBlown;
uniform vec3 uCenter;
uniform vec3 uBox;
uniform vec4 uMotion; // fall, drift, spin, size
uniform float uAmount;
varying vec3 vColor;
varying vec3 vNormalW;
varying vec3 vWorld;
varying float vFade;
#include <common>
#include <fog_pars_vertex>
${SWEEP}
${ROTATE}
void main() {
  vec3 p = aSeed.xyz * uBox;
  float t = uTime;
  p.y -= t * uMotion.x * (0.7 + 0.6 * aSeed.w);
  p.xz += vec2(0.86, 0.51) * t * uMotion.y * (0.6 + 0.5 * aSeed.w);
  p.xz += uBlown * (0.7 + 0.6 * aSeed.w);
  p.x += sin(t * 0.9 + aSeed.w * 40.0) * 0.55;
  p.z += cos(t * 0.7 + aSeed.x * 40.0) * 0.55;
  // Wrap around the area in view, so it never empties however far the ronin runs.
  p.xz = mod(p.xz - uCenter.xz + uBox.xz * 0.5, uBox.xz) - uBox.xz * 0.5 + uCenter.xz;
  p.y = mod(p.y, uBox.y);
  float ends = smoothstep(0.0, 0.5, p.y) * (1.0 - smoothstep(uBox.y - 1.6, uBox.y, p.y));
  vec2 swept = sweep(p, aSeed.w);
  float near = smoothstep(3.5, 7.0, distance(p, cameraPosition));
  float shown = step(aSpin.w, uAmount) * ends * near * swept.y;
  vec3 axis = normalize(aSpin.xyz - 0.5);
  float angle = t * uMotion.z * (0.6 + aSeed.w) + aSeed.y * 30.0 + swept.x * 5.0;
  vec3 local = turn(position * uMotion.w * (0.75 + 0.5 * aSeed.z) * shown, axis, angle);
  vec3 world = p + local + vec3(0.0, ${WATER_LEVEL.toFixed(3)}, 0.0);
  vColor = color.rgb;
  vNormalW = turn(normal, axis, angle);
  vWorld = world;
  vFade = shown;
  vec4 mvPosition = viewMatrix * vec4(world, 1.0);
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}
`;

const FLOATING = /* glsl */ `
attribute vec4 aSeed;
uniform float uTime;
uniform vec4 uMotion;
uniform float uAmount;
varying vec3 vColor;
varying vec3 vNormalW;
varying vec3 vWorld;
varying float vFade;
#include <common>
#include <fog_pars_vertex>
${SWEEP}
${ROTATE}
void main() {
  // Rafts gather and drift slowly around the pond.
  float r = mix(5.4, 15.6, sqrt(aSeed.x));
  float a = aSeed.y * 6.2832 + uTime * 0.006 * (0.4 + aSeed.w) + sin(aSeed.z * 50.0) * 0.12;
  vec3 p = vec3(sin(a) * r, ${(WATER_LEVEL + 0.012).toFixed(3)}, cos(a) * r);
  p.xz += vec2(sin(uTime * 0.21 + aSeed.z * 40.0), cos(uTime * 0.17 + aSeed.w * 40.0)) * 0.22;
  p.y += sin(uTime * 1.3 + aSeed.z * 30.0) * 0.004 + aSeed.w * 0.004;
  vec2 swept = sweep(p, aSeed.w);
  float shown = step(aSeed.w, uAmount) * swept.y;
  vec3 lying = turn(position * uMotion.w * (0.8 + 0.5 * aSeed.z) * shown, vec3(1.0, 0.0, 0.0), -1.5708 + (aSeed.x - 0.5) * 0.25 + swept.x * (3.0 + 5.0 * aSeed.z));
  float yaw = aSeed.z * 40.0 + sin(uTime * 0.3 + aSeed.x * 20.0) * 0.4;
  vec3 world = p + turn(lying, vec3(0.0, 1.0, 0.0), yaw);
  vColor = color.rgb * 0.92;
  vNormalW = vec3(0.0, 1.0, 0.0);
  vWorld = world;
  vFade = shown;
  vec4 mvPosition = viewMatrix * vec4(world, 1.0);
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}
`;

/** A breaker of leaves: each one circles in the plane that runs outwards with the front, and some are left behind. */
const ROLLING = /* glsl */ `
attribute vec4 aSeed;
attribute vec4 aSpin;
uniform float uTime;
uniform vec4 uMotion;
uniform float uAmount;
uniform vec4 uFront;
varying vec3 vColor;
varying vec3 vNormalW;
varying vec3 vWorld;
varying float vFade;
#include <common>
#include <fog_pars_vertex>
${ROTATE}
void main() {
  float a = aSeed.x * 6.2832 + uTime * 0.3 * (aSeed.z - 0.3);
  vec2 dir = vec2(sin(a), cos(a));
  // Tongues of the wind run ahead of the rest.
  float tongue = sin(a * 5.0 + 1.0) * 0.8 + sin(a * 11.0) * 0.4;
  float roll = uTime * (2.6 + 2.6 * aSeed.w) + aSeed.y * 6.2832;
  float wide = 0.4 + 1.9 * aSeed.z * aSeed.z;
  float trail = aSpin.x * aSpin.x * aSpin.x * 7.0;
  float r = uFront.z + tongue - 0.6 - cos(roll) * wide * 1.25 - trail;
  vec3 p = vec3(uFront.x + dir.x * r, 0.08 + (1.0 + sin(roll)) * wide * 0.8 + aSpin.y * 0.5 + trail * aSpin.z * 0.35, uFront.y + dir.y * r);
  float near = smoothstep(3.5, 7.0, distance(p, cameraPosition));
  // Fewer of them while the ring is still small.
  float shown = step(aSpin.w, uAmount * clamp(uFront.z / 11.0, 0.0, 1.0)) * step(0.3, r) * near * smoothstep(0.0, 0.25, uFront.w);
  vec3 axis = normalize(aSpin.xyz - 0.5);
  float angle = roll * 1.7 + aSeed.y * 30.0;
  vec3 world = p + turn(position * uMotion.w * (1.1 + 0.9 * aSeed.w) * shown, axis, angle);
  vColor = color.rgb;
  vNormalW = turn(normal, axis, angle);
  vWorld = world;
  vFade = shown;
  vec4 mvPosition = viewMatrix * vec4(world, 1.0);
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}
`;

const MOTE_VERTEX = /* glsl */ `
attribute vec4 aSeed;
uniform float uTime;
uniform float uAmount;
varying vec2 vUv;
varying float vGlow;
#ifdef OPEN_WORLD
uniform vec3 uCenter;
#endif
void main() {
  float a = aSeed.x * 6.2832 + sin(uTime * 0.05 + aSeed.y * 9.0) * 0.5;
  float r = 4.0 + aSeed.y * 12.0;
  float rise = fract(aSeed.z + uTime * 0.018 * (0.5 + aSeed.w));
  vec3 p = vec3(sin(a) * r, 0.15 + rise * 3.4, cos(a) * r);
  p.x += sin(uTime * 0.7 + aSeed.w * 30.0) * 0.4;
  p.z += cos(uTime * 0.6 + aSeed.z * 30.0) * 0.4;
#ifdef OPEN_WORLD
  p.xz = mod(p.xz - uCenter.xz + 18.0, 36.0) - 18.0 + uCenter.xz;
#endif
  vGlow = smoothstep(0.0, 0.15, rise) * (1.0 - smoothstep(0.6, 1.0, rise)) * (0.45 + 0.55 * sin(uTime * 2.0 + aSeed.x * 40.0)) * uAmount;
  vUv = uv - 0.5;
  vec4 view = viewMatrix * vec4(p, 1.0);
  view.xy += position.xy * (0.05 + 0.05 * aSeed.w);
  gl_Position = projectionMatrix * view;
}
`;
const MOTE_FRAGMENT = /* glsl */ `
uniform vec3 uColor;
varying vec2 vUv;
varying float vGlow;
void main() {
  float d = max(0.0, 1.0 - length(vUv) * 2.0);
  gl_FragColor = vec4(uColor * (d * d * 3.2) * max(0.0, vGlow), 1.0);
}
`;

export function seeds(count: number, salt: number): InstancedBufferAttribute {
  const data = new Float32Array(count * 4);
  for (let i = 0; i < data.length; i++) {
    const v = Math.sin((i + 1) * 12.9898 + salt * 78.233) * 43758.5453;
    data[i] = v - Math.floor(v);
  }
  return new InstancedBufferAttribute(data, 4);
}

/** Shares the vertex data of an asset but carries its own per-instance attributes. */
export function instanced(source: BufferGeometry, attributes: Record<string, InstancedBufferAttribute>): BufferGeometry {
  const geometry = source.clone();
  for (const [name, attribute] of Object.entries(attributes)) geometry.setAttribute(name, attribute);
  return geometry;
}

/** What `SHADE` needs, beside the fog. The two powers are to be set every frame, see `lightLeaves`. */
export const leafLight = ({ palette, uniforms }: Environment): Record<string, IUniform> => ({
  ...uniforms,
  uKey: { value: palette.key },
  uKeyDir: { value: palette.keyDirection },
  uHemi: { value: palette.hemiSky },
  uKeyPower: { value: 1 },
  uHemiPower: { value: 1 },
});

export function lightLeaves(uniforms: Record<string, IUniform>, { palette }: Environment): void {
  uniforms.uKeyPower.value = palette.keyIntensity;
  uniforms.uHemiPower.value = palette.hemiIntensity;
}

export function createWeather(ctx: RenderContext): SceneSystem {
  return createWeatherLayer(ctx, ctx.anchors.root);
}

/** A moving view shares the same seasonal meshes and lighting. The pond's rings stay in the arena. */
export function createWeatherLayer(ctx: Pick<RenderContext, 'env' | 'scene' | 'assets' | 'quality'>, center: Pick<Vector3,'x'|'z'>, field=false) {
  const { env, scene } = ctx;
  const { palette } = env;
  const identity = new Matrix4();
  const shared: Record<string, IUniform> = {
    ...leafLight(env),
    uCenter: { value: new Vector3() },
    uBox: { value: new Vector3(38, 11, 36) },
  };
  type Way = 'falling' | 'floating' | 'rolling';
  const SHADERS: Record<Way, string> = { falling: FALLING, floating: FLOATING, rolling: ROLLING };
  const layers: { biome: BiomeId; way: Way; mesh: InstancedMesh; turn: IUniform<number>; full: number }[] = [];

  const addLayer = (kind: Kind, way: Way, salt: number) => {
    const count = kind[way];
    if (count === 0) return;
    const source = leafOf(ctx, kind.node);
    const geometry = instanced(source, { aSeed: seeds(count, salt), ...(way === 'floating' ? {} : { aSpin: seeds(count, salt + 5) }) });
    const turn: IUniform<number> = { value: 0 };
    const uniforms = UniformsUtils.merge([UniformsLib.fog, {}]);
    Object.assign(uniforms, shared, { uAmount: { value: 1 }, uTurn: turn, uMotion: { value: [kind.fall, kind.drift, kind.spin, way === 'rolling' ? kind.rolled : kind.size] } });
    const material = new ShaderMaterial({
      vertexShader: SHADERS[way],
      fragmentShader: SHADE,
      uniforms,
      fog: true,
      vertexColors: true,
      side: DoubleSide,
    });
    const mesh = new InstancedMesh(geometry, material, count);
    for (let i = 0; i < count; i++) mesh.setMatrixAt(i, identity);
    mesh.name = `${kind.node}.${way}`;
    mesh.frustumCulled = false;
    scene.add(mesh);
    layers.push({ biome: kind.biome, way, mesh, turn, full: count });
  };
  KINDS.forEach((kind, i) => {
    addLayer(kind, 'falling', i * 3 + 1);
    if (field) return;
    addLayer(kind, 'floating', i * 3 + 2);
    addLayer(kind, 'rolling', i * 3 + 3);
  });

  const moteGeometry = instanced(new PlaneGeometry(1, 1), { aSeed: seeds(MOTES, 40) });
  const moteMaterial = new ShaderMaterial({
    defines: field ? { OPEN_WORLD: 1 } : {},
    vertexShader: MOTE_VERTEX,
    fragmentShader: MOTE_FRAGMENT,
    uniforms: { uTime: env.uniforms.uTime, uAmount: { value: 1 }, uColor: { value: new Color() }, uCenter: shared.uCenter },
    blending: AdditiveBlending,
    transparent: true,
    depthWrite: false,
  });
  const motes = new InstancedMesh(moteGeometry, moteMaterial, MOTES);
  for (let i = 0; i < MOTES; i++) motes.setMatrixAt(i, identity);
  motes.name = 'motes';
  motes.frustumCulled = false;
  motes.renderOrder = 6;
  scene.add(motes);

  return {
    name: 'weather',
    update() {
      lightLeaves(shared, env);
      (shared.uCenter.value as Vector3).set(center.x, 0, center.z + 1);
      const changing = env.turning;
      for (const { biome, way, mesh, turn, full } of layers) {
        const comes = biome === env.biome;
        turn.value = changing ? (comes ? 1 : -1) : 0;
        mesh.visible = way === 'rolling' ? changing && comes : comes || (changing && biome === env.previous);
        mesh.count = Math.round(full * ctx.quality.particles);
      }
      // Scarcer and fainter in the snow, a cloud of them in summer.
      (moteMaterial.uniforms.uColor.value as Color).copy(palette.mote);
      moteMaterial.uniforms.uAmount.value = Math.min(palette.motes, 1.5);
      motes.count = Math.min(MOTES, Math.round(EMBERS * Math.max(1, palette.motes)));
    },
    dispose() {
      for (const mesh of [...layers.map((l) => l.mesh), motes]) {
        mesh.removeFromParent();
        mesh.geometry.dispose();
        (mesh.material as ShaderMaterial).dispose();
        mesh.dispose();
      }
    },
  };
}
