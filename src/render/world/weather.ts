/** Petals, maple leaves and snow in the air and on the water, plus glowing motes. All animated on the GPU. */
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
import { WATER_LEVEL } from '../environment';
import { LOCAL_LIGHT_GLSL } from '../stylized';

interface Kind {
  biome: BiomeId;
  node: string;
  falling: number;
  floating: number;
  /** Metres per second. */
  fall: number;
  drift: number;
  spin: number;
  size: number;
}

const KINDS: readonly Kind[] = [
  { biome: 'spring', node: 'petal_spring', falling: 620, floating: 420, fall: 0.62, drift: 1.1, spin: 1.5, size: 1.25 },
  { biome: 'autumn', node: 'leaf_autumn', falling: 420, floating: 300, fall: 0.95, drift: 1.4, spin: 1.8, size: 1.5 },
  { biome: 'winter', node: 'flake_winter', falling: 1500, floating: 0, fall: 0.8, drift: 0.7, spin: 0.8, size: 0.9 },
];

const ROTATE = /* glsl */ `
vec3 turn(vec3 v, vec3 axis, float a) {
  float c = cos(a);
  return v * c + cross(axis, v) * sin(a) + axis * dot(axis, v) * (1.0 - c);
}
`;

const SHADE = /* glsl */ `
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
uniform vec3 uWind;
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
${ROTATE}
void main() {
  vec3 p = aSeed.xyz * uBox;
  float t = uTime;
  p.y -= t * uMotion.x * (0.7 + 0.6 * aSeed.w);
  p.xz += vec2(0.86, 0.51) * t * uMotion.y * (0.6 + 0.5 * aSeed.w);
  p.x += sin(t * 0.9 + aSeed.w * 40.0) * 0.55;
  p.z += cos(t * 0.7 + aSeed.x * 40.0) * 0.55;
  // Wrap around the area in view, so it never empties however far the ronin runs.
  p.xz = mod(p.xz - uCenter.xz + uBox.xz * 0.5, uBox.xz) - uBox.xz * 0.5 + uCenter.xz;
  p.y = mod(p.y, uBox.y);
  float ends = smoothstep(0.0, 0.5, p.y) * (1.0 - smoothstep(uBox.y - 1.6, uBox.y, p.y));
  float near = smoothstep(3.5, 7.0, distance(p, cameraPosition));
  float shown = step(aSpin.w, uAmount) * ends * near;
  vec3 axis = normalize(aSpin.xyz - 0.5);
  float angle = t * uMotion.z * (0.6 + aSeed.w) + aSeed.y * 30.0;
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
${ROTATE}
void main() {
  // Rafts gather and drift slowly around the pond.
  float r = mix(5.4, 15.6, sqrt(aSeed.x));
  float a = aSeed.y * 6.2832 + uTime * 0.006 * (0.4 + aSeed.w) + sin(aSeed.z * 50.0) * 0.12;
  vec3 p = vec3(sin(a) * r, ${(WATER_LEVEL + 0.012).toFixed(3)}, cos(a) * r);
  p.xz += vec2(sin(uTime * 0.21 + aSeed.z * 40.0), cos(uTime * 0.17 + aSeed.w * 40.0)) * 0.22;
  p.y += sin(uTime * 1.3 + aSeed.z * 30.0) * 0.004 + aSeed.w * 0.004;
  float shown = step(aSeed.w, uAmount);
  vec3 lying = turn(position * uMotion.w * (0.8 + 0.5 * aSeed.z) * shown, vec3(1.0, 0.0, 0.0), -1.5708 + (aSeed.x - 0.5) * 0.25);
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

const MOTE_VERTEX = /* glsl */ `
attribute vec4 aSeed;
uniform float uTime;
uniform float uAmount;
varying vec2 vUv;
varying float vGlow;
void main() {
  float a = aSeed.x * 6.2832 + sin(uTime * 0.05 + aSeed.y * 9.0) * 0.5;
  float r = 4.0 + aSeed.y * 12.0;
  float rise = fract(aSeed.z + uTime * 0.018 * (0.5 + aSeed.w));
  vec3 p = vec3(sin(a) * r, 0.15 + rise * 3.4, cos(a) * r);
  p.x += sin(uTime * 0.7 + aSeed.w * 30.0) * 0.4;
  p.z += cos(uTime * 0.6 + aSeed.z * 30.0) * 0.4;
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

function seeds(count: number, salt: number): InstancedBufferAttribute {
  const data = new Float32Array(count * 4);
  for (let i = 0; i < data.length; i++) {
    const v = Math.sin((i + 1) * 12.9898 + salt * 78.233) * 43758.5453;
    data[i] = v - Math.floor(v);
  }
  return new InstancedBufferAttribute(data, 4);
}

/** Shares the vertex data of an asset but carries its own per-instance attributes. */
function instanced(source: BufferGeometry, attributes: Record<string, InstancedBufferAttribute>): BufferGeometry {
  const geometry = source.clone();
  for (const [name, attribute] of Object.entries(attributes)) geometry.setAttribute(name, attribute);
  return geometry;
}

export function createWeather(ctx: RenderContext): SceneSystem {
  const { env, scene, assets, anchors } = ctx;
  const { palette } = env;
  const identity = new Matrix4();
  const shared: Record<string, IUniform> = {
    ...env.uniforms,
    uKey: { value: palette.key },
    uKeyDir: { value: palette.keyDirection },
    uHemi: { value: palette.hemiSky },
    uKeyPower: { value: 1 },
    uHemiPower: { value: 1 },
    uCenter: { value: new Vector3() },
    uBox: { value: new Vector3(38, 11, 36) },
  };
  const layers: { biome: BiomeId; mesh: InstancedMesh; amount: IUniform<number>; full: number }[] = [];

  const addLayer = (kind: Kind, count: number, floating: boolean, salt: number) => {
    const source = assets.parts('trees', kind.node)[0].geometry;
    const geometry = instanced(source, { aSeed: seeds(count, salt), ...(floating ? {} : { aSpin: seeds(count, salt + 5) }) });
    const amount: IUniform<number> = { value: 0 };
    const uniforms = UniformsUtils.merge([UniformsLib.fog, {}]);
    Object.assign(uniforms, shared, { uAmount: amount, uMotion: { value: [kind.fall, kind.drift, kind.spin, kind.size] } });
    const material = new ShaderMaterial({
      vertexShader: floating ? FLOATING : FALLING,
      fragmentShader: SHADE,
      uniforms,
      fog: true,
      vertexColors: true,
      side: DoubleSide,
    });
    const mesh = new InstancedMesh(geometry, material, count);
    for (let i = 0; i < count; i++) mesh.setMatrixAt(i, identity);
    mesh.name = `${kind.node}.${floating ? 'floating' : 'falling'}`;
    mesh.frustumCulled = false;
    scene.add(mesh);
    layers.push({ biome: kind.biome, mesh, amount, full: count });
  };
  KINDS.forEach((kind, i) => {
    addLayer(kind, kind.falling, false, i * 3 + 1);
    if (kind.floating) addLayer(kind, kind.floating, true, i * 3 + 2);
  });

  const moteGeometry = instanced(new PlaneGeometry(1, 1), { aSeed: seeds(70, 40) });
  const moteMaterial = new ShaderMaterial({
    vertexShader: MOTE_VERTEX,
    fragmentShader: MOTE_FRAGMENT,
    uniforms: { uTime: env.uniforms.uTime, uAmount: { value: 1 }, uColor: { value: new Color() } },
    blending: AdditiveBlending,
    transparent: true,
    depthWrite: false,
  });
  const motes = new InstancedMesh(moteGeometry, moteMaterial, 70);
  for (let i = 0; i < 70; i++) motes.setMatrixAt(i, identity);
  motes.name = 'motes';
  motes.frustumCulled = false;
  motes.renderOrder = 6;
  scene.add(motes);

  return {
    name: 'weather',
    update() {
      shared.uKeyPower.value = palette.keyIntensity;
      shared.uHemiPower.value = palette.hemiIntensity;
      (shared.uCenter.value as Vector3).set(anchors.root.x, 0, anchors.root.z + 1);
      for (const { biome, mesh, amount, full } of layers) {
        const t = env.blend;
        const share = biome === env.biome ? (env.previous === env.biome ? 1 : t) : biome === env.previous ? 1 - t : 0;
        amount.value = share;
        mesh.visible = share > 0;
        mesh.count = Math.round(full * ctx.quality.particles);
      }
      // Fireflies and embers: warm everywhere, scarcer in the snow.
      (moteMaterial.uniforms.uColor.value as Color).copy(palette.lantern);
      moteMaterial.uniforms.uAmount.value = 1 - palette.snow * 0.7;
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
