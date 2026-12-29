/**
 * Thu Phong as it is seen: leaves that run over the stone, in a front that comes in from where the wind does and tells of it, and
 * pale threads in the air once it blows. Tells the environment, which bends trees, scarf and falling leaves with it.
 */
import { Color, DoubleSide, InstancedMesh, MathUtils, Matrix4, PlaneGeometry, ShaderMaterial, UniformsLib, UniformsUtils, Vector2 } from 'three';
import { WIND } from '../../game/config';
import type { RenderContext, SceneSystem } from '../contracts';
import { leafOf } from '../plants';
import { instanced, leafLight, lightLeaves, ROTATE, seeds, SHADE } from './weather';

const LEAVES = 1500;
const THREADS = 64;
/** Metres along the wind and across it that they cover, about the middle of the pond. */
const LONG = 38;
const WIDE = 32;
/** Metres a second at which leaves run ahead of the wind, and with all its might behind them. */
const RUNS = { ahead: 7, with: 13.5 };
/** Seconds the last of them need to be gone. */
const CLEARS = 0.9;

const LEAF_VERTEX = /* glsl */ `
attribute vec4 aSeed;
attribute vec4 aSpin;
uniform vec2 uWay;    // where it blows to
uniform vec2 uReach;  // how far the first of them have come, and the last
uniform float uRun;   // metres they have been carried
uniform float uForce;
uniform float uAmount;
varying vec3 vColor;
varying vec3 vNormalW;
varying vec3 vWorld;
varying float vFade;
#include <common>
#include <fog_pars_vertex>
${ROTATE}
void main() {
  float quick = 0.72 + 0.56 * aSeed.w;
  float u = mod(aSeed.x * ${LONG.toFixed(1)} + uRun * quick, ${LONG.toFixed(1)}) - ${(LONG / 2).toFixed(1)};
  float v = (aSeed.y - 0.5) * ${WIDE.toFixed(1)} + sin(u * 0.33 + aSeed.z * 20.0) * 0.6;
  // Most of them skip over the ground; some are up in the air.
  float skips = abs(sin(u * (0.7 + aSeed.z) + aSeed.w * 40.0)) * (0.12 + 0.34 * uForce);
  float flies = 0.4 + aSpin.y * 2.3 + sin(u * 0.45 + aSeed.w * 30.0) * 0.35;
  float up = step(0.7, aSeed.z);
  vec3 p = vec3(uWay.x * u - uWay.y * v, 0.05 + mix(skips, flies, up), uWay.y * u + uWay.x * v);
  float tongue = sin(v * 0.6 + 1.0) * 1.3 + (aSeed.z - 0.5) * 5.0;
  float here = smoothstep(0.0, 1.5, uReach.x - u + tongue) * smoothstep(0.0, 1.5, u - uReach.y + tongue);
  float near = smoothstep(3.0, 6.0, distance(p, cameraPosition));
  float shown = step(aSpin.w, uAmount * mix(0.6 + 0.4 * uForce, uForce, up)) * here * near * (1.0 - smoothstep(15.0, 18.5, length(p.xz)));
  vec3 axis = normalize(aSpin.xyz - 0.5 + vec3(-uWay.y, 0.0, uWay.x) * 1.2);
  float angle = u * (1.6 + 1.4 * aSeed.z) + aSeed.y * 30.0;
  vec3 world = p + turn(position * (1.7 + 1.1 * aSeed.w) * shown, axis, angle);
  // Some of them are paler, so that they stand out from the stone they run over.
  vColor = mix(color.rgb, vec3(1.0, 0.66, 0.34), 0.75 * step(0.45, aSpin.x) * aSpin.z);
  vNormalW = turn(normal, axis, angle);
  vWorld = world;
  vFade = shown;
  vec4 mvPosition = viewMatrix * vec4(world, 1.0);
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}
`;

const THREAD_VERTEX = /* glsl */ `
attribute vec4 aSeed;
uniform vec2 uWay;
uniform float uRun;
uniform float uForce;
varying float vAlpha;
varying float vSide;
/** The way of the wind, along its length s from 0 to 1. Every third thread turns over once. */
vec3 path(float s) {
  float u = mod(aSeed.x * ${LONG.toFixed(1)} + uRun * (1.25 + 0.4 * aSeed.w), ${LONG.toFixed(1)}) - ${(LONG / 2).toFixed(1)} + (s - 0.5) * (4.0 + 5.0 * aSeed.z);
  float v = (aSeed.y - 0.5) * 28.0 + sin(u * 0.21 + aSeed.w * 30.0) * 1.1;
  float h = 0.4 + 2.7 * fract(aSeed.w * 7.3) + sin(u * 0.37 + aSeed.x * 20.0) * 0.25;
  float loop = smoothstep(0.3, 0.74, s) * 6.2832 * step(0.7, fract(aSeed.z * 5.7));
  u -= sin(loop) * 0.95;
  h += (1.0 - cos(loop)) * 0.55;
  return vec3(uWay.x * u - uWay.y * v, h, uWay.y * u + uWay.x * v);
}
void main() {
  float s = position.x + 0.5;
  vec3 p = path(s);
  vec3 along = path(s + 0.006) - path(s - 0.006);
  vec3 side = normalize(cross(along, cameraPosition - p) + 1e-5);
  float taper = sin(3.14159 * s);
  p += side * position.y * (0.014 + 0.06 * taper);
  float near = smoothstep(3.0, 7.0, distance(p, cameraPosition));
  vAlpha = pow(taper, 1.4) * uForce * near * (1.0 - smoothstep(14.0, 20.0, length(p.xz)));
  vSide = position.y * 2.0;
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}
`;
const THREAD_FRAGMENT = /* glsl */ `
uniform vec3 uTint;
varying float vAlpha;
varying float vSide;
void main() {
  gl_FragColor = vec4(uTint, vAlpha * (1.0 - vSide * vSide) * 0.55);
}
`;

const PALE = new Color('#f4ece0');

export function createGale(ctx: RenderContext): SceneSystem {
  const { env, scene } = ctx;
  const own = { uWay: { value: new Vector2(1, 0) }, uReach: { value: new Vector2(-LONG, -LONG) }, uRun: { value: 0 }, uForce: { value: 0 }, uAmount: { value: 1 } };
  const lit = leafLight(env);
  const leafMaterial = new ShaderMaterial({
    vertexShader: LEAF_VERTEX,
    fragmentShader: SHADE,
    uniforms: Object.assign(UniformsUtils.merge([UniformsLib.fog, {}]), lit, own),
    fog: true,
    vertexColors: true,
    side: DoubleSide,
  });
  const leaves = new InstancedMesh(instanced(leafOf(ctx, 'leaf_autumn'), { aSeed: seeds(LEAVES, 61), aSpin: seeds(LEAVES, 67) }), leafMaterial, LEAVES);
  const tint = new Color();
  const threadMaterial = new ShaderMaterial({
    vertexShader: THREAD_VERTEX,
    fragmentShader: THREAD_FRAGMENT,
    uniforms: { ...own, uTint: { value: tint } },
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
  });
  const threads = new InstancedMesh(instanced(new PlaneGeometry(1, 1, 80, 1), { aSeed: seeds(THREADS, 71) }), threadMaterial, THREADS);
  const identity = new Matrix4();
  for (const [mesh, name] of [[leaves, 'gale.leaves'], [threads, 'gale.threads']] as const) {
    for (let i = 0; i < mesh.count; i++) mesh.setMatrixAt(i, identity);
    mesh.name = name;
    mesh.frustumCulled = false;
    scene.add(mesh);
  }
  threads.renderOrder = 5;

  /** The force as it is seen, without the steps of the simulation. */
  let force = 0;
  /** Seconds since the last gust was over. */
  let over = CLEARS;
  let rehearsed = false;
  const half = LONG / 2;

  return {
    name: 'gale',
    update({ simDt }, { wind }) {
      force = MathUtils.damp(force, wind.force, 9, simDt);
      if (force < 1e-3) force = 0;
      if (wind.phase !== 'calm') {
        over = 0;
        own.uWay.value.set(Math.sin(wind.heading), Math.cos(wind.heading));
      } else over = Math.min(CLEARS, over + simDt);
      env.gale.copy(own.uWay.value).multiplyScalar(force);
      const comes = wind.phase === 'rising' ? wind.age / WIND.rises : 1;
      own.uReach.value.set(MathUtils.lerp(-half - 3, half + 3, comes), wind.phase === 'calm' ? MathUtils.lerp(-half - 3, half + 3, over / CLEARS) : -half - 5);
      own.uRun.value += MathUtils.lerp(RUNS.ahead, RUNS.with, force) * simDt;
      own.uForce.value = force;
      own.uAmount.value = ctx.quality.particles;
      lightLeaves(lit, env);
      tint.copy(env.palette.hemiSky).lerp(PALE, 0.7);
      // Drawn once behind the loading screen, where nobody sees that there is nothing to see.
      leaves.visible = !rehearsed || over < CLEARS;
      threads.visible = !rehearsed || force > 0.02;
      rehearsed = true;
    },
    dispose() {
      for (const mesh of [leaves, threads]) {
        mesh.removeFromParent();
        mesh.geometry.dispose();
        mesh.material.dispose();
        mesh.dispose();
      }
    },
  };
}
