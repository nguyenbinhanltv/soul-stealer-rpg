/** Lốc Lá, whirls of leaves: maple leaves that climb round a funnel of dust. Left to itself one is pale; as soon as he has set it off, the light of souls is in it. */
import { Color, CylinderGeometry, DoubleSide, InstancedBufferAttribute, InstancedMesh, MathUtils, Matrix4, ShaderMaterial, UniformsLib, UniformsUtils, Vector4 } from 'three';
import { WIND } from '../../game/config';
import type { WhirlState } from '../../game/types';
import type { RenderContext, SceneSystem } from '../contracts';
import { SOUL_COLOR } from '../palette';
import { leafOf } from '../plants';
import { instanced, leafLight, lightLeaves, ROTATE, seeds, SHADE } from '../world/weather';

const { damp, lerp } = MathUtils;

/** Those on the pond, and as many again that are just falling apart. */
const SLOTS = WIND.whirl.most * 2;
const EACH = 150;
const HEIGHT = 2.7;
/** Radians a second at which it turns, and once it runs. */
const SPIN = { idle: 5.5, runs: 13 };
/** Seconds in which it falls apart. */
const FADES = 0.7;

const SLOT_GLSL = /* glsl */ `
attribute float aSlot;
uniform vec4 uPlace[${SLOTS}]; // x, z, how much of it there is, radians it has turned
uniform vec4 uLean[${SLOTS}];  // how far its top trails behind, x and z; his 0..1; fallen apart 0..1
/** How wide it is, from the ground (0) to the top (1). */
float widthAt(float h) { return 0.2 + 0.95 * pow(h, 1.35); }
`;

const LEAF_VERTEX = /* glsl */ `
attribute vec4 aSeed;
attribute vec4 aSpin;
uniform float uAmount;
varying vec3 vColor;
varying vec3 vNormalW;
varying vec3 vWorld;
varying float vFade;
#include <common>
#include <fog_pars_vertex>
${SLOT_GLSL}
${ROTATE}
void main() {
  int slot = int(aSlot + 0.5);
  vec4 place = uPlace[slot];
  vec4 lean = uLean[slot];
  float climbs = fract(aSeed.y + place.w * 0.035 * (0.6 + 0.8 * aSeed.w));
  float a = aSeed.x * 6.2832 + place.w * (0.75 + 0.5 * aSeed.w);
  float r = widthAt(climbs) * (0.72 + 0.6 * aSeed.z) * (0.4 + 0.6 * place.z) + lean.w * (1.0 + 2.2 * aSeed.z);
  vec3 p = vec3(place.x + sin(a) * r, 0.05 + climbs * ${HEIGHT.toFixed(1)} * (0.35 + 0.65 * place.z) * (1.0 - lean.w * lean.w * 0.75), place.y + cos(a) * r);
  p.xz += lean.xy * climbs * climbs;
  float ends = smoothstep(0.0, 0.06, climbs) * (1.0 - smoothstep(0.86, 1.0, climbs));
  float shown = step(aSpin.w, uAmount) * ends * min(1.0, place.z * 1.6) * (1.0 - smoothstep(0.55, 1.0, lean.w));
  vec3 axis = normalize(aSpin.xyz - 0.5);
  float angle = place.w * (1.2 + aSeed.z) + aSeed.w * 30.0;
  vec3 world = p + turn(position * (1.3 + 0.9 * aSeed.w) * shown, axis, angle);
  vColor = color.rgb;
  vNormalW = turn(normal, axis, angle);
  vWorld = world;
  vFade = shown;
  vec4 mvPosition = viewMatrix * vec4(world, 1.0);
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}
`;

const FUNNEL_VERTEX = /* glsl */ `
varying vec2 vUv;
varying float vEdge;
varying vec4 vHow; // how much of it there is, his, fallen apart, turned
${SLOT_GLSL}
void main() {
  int slot = int(aSlot + 0.5);
  vec4 place = uPlace[slot];
  vec4 lean = uLean[slot];
  float h = position.y + 0.5;
  float r = widthAt(h) * (0.5 + 0.5 * place.z) * (1.0 + lean.w * 0.8);
  vec3 p = vec3(place.x + position.x * r, 0.02 + h * ${(HEIGHT * 0.94).toFixed(2)} * (0.35 + 0.65 * place.z), place.y + position.z * r);
  p.xz += lean.xy * h * h;
  vUv = vec2(uv.x, h);
  vHow = vec4(place.z, lean.z, lean.w, place.w);
  vec3 n = normalize(vec3(position.x, -0.35, position.z));
  vEdge = abs(dot(n, normalize(cameraPosition - p)));
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}
`;
const FUNNEL_FRAGMENT = /* glsl */ `
uniform sampler2D uNoise;
uniform vec3 uDust;
uniform vec3 uSoul;
varying vec2 vUv;
varying float vEdge;
varying vec4 vHow;
void main() {
  // Bands that wind up round it. They go round a whole number of times, so that they close.
  float turned = vHow.w * 0.159;
  float band = texture2D(uNoise, vec2(vUv.x * 2.0 - turned * 0.9 + vUv.y * 0.9, vUv.y * 0.55 - turned * 0.12)).r;
  float fine = texture2D(uNoise, vec2(vUv.x * 5.0 - turned * 1.6 + vUv.y * 2.2, vUv.y * 1.6)).r;
  float veil = smoothstep(0.42, 0.72, band * 0.65 + fine * 0.42);
  float ends = smoothstep(0.0, 0.08, vUv.y) * (1.0 - smoothstep(0.55, 1.0, vUv.y));
  float a = veil * ends * (0.35 + 0.65 * vEdge) * vHow.x * (1.0 - vHow.z);
  vec3 c = mix(uDust, uSoul * (1.1 + 1.3 * veil), vHow.y * (0.85 - 0.35 * vUv.y));
  gl_FragColor = vec4(c, a * mix(0.4, 0.75, vHow.y));
}
`;

interface View {
  /** 0 while the slot is free. */
  id: number;
  x: number;
  z: number;
  here: number;
  his: number;
  turned: number;
  leanX: number;
  leanZ: number;
  /** Seconds since it has spent itself; negative while it lives. */
  gone: number;
}

const DUST = new Color('#e2c7a2');

export function createWhirls(ctx: RenderContext): SceneSystem {
  const { env, scene } = ctx;
  const views: View[] = Array.from({ length: SLOTS }, () => ({ id: 0, x: 0, z: 0, here: 0, his: 0, turned: 0, leanX: 0, leanZ: 0, gone: -1 }));
  const own = { uPlace: { value: views.map(() => new Vector4()) }, uLean: { value: views.map(() => new Vector4()) }, uAmount: { value: 1 } };
  const lit = leafLight(env);
  const dust = new Color();
  const slotsOf = (count: number) => new InstancedBufferAttribute(Float32Array.from({ length: count }, (_, i) => i % SLOTS), 1);

  const count = SLOTS * EACH;
  const leaves = new InstancedMesh(
    instanced(leafOf(ctx, 'leaf_autumn'), { aSeed: seeds(count, 81), aSpin: seeds(count, 83), aSlot: slotsOf(count) }),
    new ShaderMaterial({ vertexShader: LEAF_VERTEX, fragmentShader: SHADE, uniforms: Object.assign(UniformsUtils.merge([UniformsLib.fog, {}]), lit, own), fog: true, vertexColors: true, side: DoubleSide }),
    count,
  );
  const funnels = new InstancedMesh(
    instanced(new CylinderGeometry(1, 1, 1, 28, 10, true), { aSlot: slotsOf(SLOTS) }),
    new ShaderMaterial({ vertexShader: FUNNEL_VERTEX, fragmentShader: FUNNEL_FRAGMENT, uniforms: { ...own, uNoise: env.uniforms.uNoise, uDust: { value: dust }, uSoul: { value: SOUL_COLOR } }, transparent: true, depthWrite: false, side: DoubleSide }),
    SLOTS,
  );
  const all = [leaves, funnels];
  const identity = new Matrix4();
  for (const mesh of all) {
    for (let i = 0; i < mesh.count; i++) mesh.setMatrixAt(i, identity);
    mesh.frustumCulled = false;
    scene.add(mesh);
  }
  leaves.name = 'whirl.leaves';
  funnels.name = 'whirl.funnel';
  funnels.renderOrder = 4;

  /** The slot it has had so far, or one that is free, or else the one that has been gone longest. */
  const viewOf = ({ id, x, z }: WhirlState): View => {
    const known = views.find((view) => view.id === id);
    if (known) return known;
    const view = views.find((other) => other.id === 0) ?? views.reduce((a, b) => (b.gone > a.gone ? b : a));
    return Object.assign(view, { id, x, z, here: 0, his: 0, turned: 0, leanX: 0, leanZ: 0, gone: -1 });
  };

  const follow = (whirl: WhirlState, alpha: number, dt: number) => {
    const view = viewOf(whirl);
    const runs = whirl.runs >= 0;
    view.x = lerp(whirl.px, whirl.x, alpha);
    view.z = lerp(whirl.pz, whirl.z, alpha);
    view.here = Math.min(1, view.here + dt / WIND.whirl.winds);
    view.his = damp(view.his, runs ? 1 : 0, 16, dt);
    const trails = runs ? 1.15 : 0.22;
    view.leanX = damp(view.leanX, -Math.sin(whirl.heading) * trails, 7, dt);
    view.leanZ = damp(view.leanZ, -Math.cos(whirl.heading) * trails, 7, dt);
  };

  let rehearsed = false;
  return {
    name: 'whirls',
    onEvent(event) {
      if (event.type === 'runStart') for (const view of views) view.id = 0;
    },
    update({ alpha, simDt }, { whirls }) {
      for (const whirl of whirls) follow(whirl, alpha, simDt);
      let some = false;
      views.forEach((view, i) => {
        if (view.id !== 0 && !whirls.some(({ id }) => id === view.id)) {
          view.gone = Math.max(0, view.gone) + simDt;
          if (view.gone >= FADES) view.id = 0;
        }
        const there = view.id !== 0;
        some ||= there;
        view.turned += lerp(SPIN.idle, SPIN.runs, view.his) * simDt;
        own.uPlace.value[i].set(view.x, view.z, there ? view.here : 0, view.turned);
        own.uLean.value[i].set(view.leanX, view.leanZ, view.his, Math.max(0, view.gone) / FADES);
      });
      lightLeaves(lit, env);
      own.uAmount.value = ctx.quality.particles;
      dust.copy(env.palette.hemiSky).multiplyScalar(0.55).lerp(DUST, 0.55);
      for (const mesh of all) mesh.visible = some || !rehearsed;
      rehearsed = true;
    },
    dispose() {
      for (const mesh of all) {
        mesh.removeFromParent();
        mesh.geometry.dispose();
        mesh.material.dispose();
        mesh.dispose();
      }
    },
  };
}
