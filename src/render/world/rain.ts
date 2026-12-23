/** Rain: streaks in the air round the ronin, and drops that burst where they land. All animated on the GPU. */
import { Color, DoubleSide, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, PlaneGeometry, ShaderMaterial, Vector3, type IUniform } from 'three';
import type { RenderContext, SceneSystem } from '../contracts';
import { SEASON_GLSL } from '../environment';
import { ORDER } from '../vfx/shading';

const STREAKS = 1800;
const DROPS = 700;

const SHARED = /* glsl */ `
#include <common>
uniform sampler2D uNoise;
uniform float uTime;
uniform vec3 uCenter;
uniform vec3 uBox;
uniform float uPixel; // size of one pixel at a distance of one metre
attribute vec4 aSeed;
varying vec2 vAt;
varying float vPower;
${SEASON_GLSL}
`;

/** Each is a strip along its own path. The slant comes from the season's wind. */
const STREAK_VERTEX = /* glsl */ `
${SHARED}
uniform vec2 uSlant; // sideways metres for every metre of fall
void main() {
  float speed = 15.0 + 6.0 * aSeed.w;
  float reach = 0.8 + 0.7 * aSeed.w;
  float fallen = uTime * speed;
  vec3 p = aSeed.xyz * uBox;
  p.y = mod(p.y - fallen, uBox.y);
  p.xz += uSlant * (uBox.y - p.y);
  p.xz = mod(p.xz - uCenter.xz + uBox.xz * 0.5, uBox.xz) - uBox.xz * 0.5 + uCenter.xz;
  vec3 along = normalize(vec3(uSlant.x, -1.0, uSlant.y));
  vec4 a = viewMatrix * vec4(p, 1.0);
  vec4 b = viewMatrix * vec4(p - along * reach, 1.0);
  vec2 d = normalize(b.xy - a.xy + 1e-5);
  float s = position.y + 0.5;
  vec4 c = mix(a, b, s);
  // Never thinner than a pixel; what is thinner grows fainter instead.
  float least = uPixel * -c.z;
  float wide = max(0.013, least);
  c.xy += vec2(-d.y, d.x) * position.x * 2.0 * wide;
  // Those close to the eye would draw bars across the screen.
  float near = smoothstep(6.0, 14.0, -a.z);
  vAt = vec2(position.x * 2.0, s);
  vPower = step(aSeed.z * 0.98 + 0.01, rainAt(p.xz)) * near * (0.013 / wide) * (0.45 + 0.55 * aSeed.w) * smoothstep(0.0, 0.6, p.y);
  gl_Position = projectionMatrix * c;
}
`;
const STREAK_FRAGMENT = /* glsl */ `
uniform vec3 uTint;
varying vec2 vAt;
varying float vPower;
void main() {
  float a = (1.0 - abs(vAt.x)) * smoothstep(0.0, 0.12, vAt.y) * (1.0 - vAt.y) * vPower;
  gl_FragColor = vec4(uTint * a, a * 0.3);
}
`;

/** A drop that bursts: a ring on the ground which is over before the eye can follow it. */
const DROP_VERTEX = /* glsl */ `
${SHARED}
void main() {
  float beat = uTime * (2.2 + 1.2 * aSeed.w) + aSeed.z * 9.0;
  float t = fract(beat);
  vec2 at = fract(aSeed.xy + floor(beat) * vec2(0.618, 0.414)) * uBox.xz;
  at = mod(at - uCenter.xz + uBox.xz * 0.5, uBox.xz) - uBox.xz * 0.5 + uCenter.xz;
  float size = 0.025 + 0.075 * t;
  // It stands up like a crown: seen from above it is a ring, from the side a spray.
  vec4 c = viewMatrix * vec4(at.x, 0.03 + 0.05 * sin(t * 3.14159), at.y, 1.0);
  c.xy += position.xy * 2.0 * size * vec2(1.0, 0.55);
  vAt = position.xy * 2.0;
  vPower = step(aSeed.z * 0.98 + 0.01, rainAt(at)) * (1.0 - t) * smoothstep(0.0, 0.08, t) * (0.6 + 0.4 * aSeed.w);
  gl_Position = projectionMatrix * c;
}
`;
const DROP_FRAGMENT = /* glsl */ `
uniform vec3 uTint;
varying vec2 vAt;
varying float vPower;
void main() {
  float l = length(vAt);
  float a = smoothstep(0.35, 0.75, l) * (1.0 - smoothstep(0.75, 1.0, l)) * vPower;
  gl_FragColor = vec4(uTint * a * 1.3, a * 0.3);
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

export function createRain(ctx: RenderContext): SceneSystem {
  const { env, scene, anchors } = ctx;
  const { palette } = env;
  const center = new Vector3();
  const tint = new Color();
  const slant = { value: [0, 0] };
  const pixel = { value: 0.001 };
  const shared: Record<string, IUniform> = {
    uNoise: env.uniforms.uNoise,
    uTime: env.uniforms.uTime,
    uFront: env.uniforms.uFront,
    uSnow: env.uniforms.uSnow,
    uRain: env.uniforms.uRain,
    uCenter: { value: center },
    uBox: { value: new Vector3(34, 11, 32) },
    uTint: { value: tint },
    uSlant: slant,
    uPixel: pixel,
  };
  const quad = new PlaneGeometry(1, 1);
  const layer = (name: string, count: number, salt: number, vertexShader: string, fragmentShader: string) => {
    const geometry = new InstancedBufferGeometry();
    geometry.setIndex(quad.index);
    geometry.setAttribute('position', quad.attributes.position);
    geometry.setAttribute('aSeed', seeds(count, salt));
    const material = new ShaderMaterial({ name, vertexShader, fragmentShader, uniforms: shared, transparent: true, depthWrite: false, premultipliedAlpha: true, side: DoubleSide });
    const mesh = new Mesh(geometry, material);
    mesh.name = name;
    mesh.frustumCulled = false;
    mesh.matrixAutoUpdate = false;
    mesh.renderOrder = ORDER.ribbon;
    scene.add(mesh);
    return { mesh, geometry, material, full: count };
  };
  const layers = [layer('rain.streaks', STREAKS, 51, STREAK_VERTEX, STREAK_FRAGMENT), layer('rain.drops', DROPS, 57, DROP_VERTEX, DROP_FRAGMENT)];
  /** Drawn once with the very first frame, so the driver has built everything before the first shower. */
  let rehearsed = false;

  return {
    name: 'rain',
    update() {
      const { uRain, uWind, uGlare } = env.uniforms;
      const falls = uRain.value.x + uRain.value.y > 0 && (env.blend < 1 || uRain.value.y > 0);
      for (const { mesh, geometry, full } of layers) {
        mesh.visible = falls || !rehearsed;
        geometry.instanceCount = Math.round(full * ctx.quality.particles);
      }
      rehearsed = true;
      if (!falls) return;
      center.set(anchors.root.x, 0, anchors.root.z);
      slant.value[0] = 0.16 + uWind.value.x * 0.04;
      slant.value[1] = 0.08 + uWind.value.z * 0.04;
      pixel.value = (2 * Math.tan((ctx.camera.fov * Math.PI) / 360)) / Math.max(1, ctx.renderer.domElement.height);
      tint.copy(palette.hemiSky).multiplyScalar(0.35).add(palette.rim).multiplyScalar(0.8 * (1 + 1.2 * uGlare.value));
    },
    dispose() {
      for (const { mesh, geometry, material } of layers) {
        mesh.removeFromParent();
        geometry.dispose();
        material.dispose();
      }
      quad.dispose();
    },
  };
}
