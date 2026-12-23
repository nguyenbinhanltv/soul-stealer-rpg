/** Sky dome: season gradient, drifting cloud, moon or sun, far ridges, and a sea of mist below the diorama. */
import { BackSide, Mesh, ShaderMaterial, SphereGeometry, Vector2, Vector3 } from 'three';
import type { SimState } from '../../game/types';
import { LAYER_REFLECT, type FrameInfo, type RenderContext, type SceneSystem } from '../contracts';

const VERTEX = /* glsl */ `
varying vec3 vDir;
void main() {
  vec4 world = modelMatrix * vec4(position, 1.0);
  // From whichever camera is drawing, so the mirrored view sees the same sky.
  vDir = world.xyz - cameraPosition;
  gl_Position = projectionMatrix * viewMatrix * world;
  gl_Position.z = 0.0;
}
`;

const FRAGMENT = /* glsl */ `
varying vec3 vDir;
uniform vec3 uTop;
uniform vec3 uMid;
uniform vec3 uHorizon;
uniform vec3 uDisc;
uniform vec3 uFog;
uniform vec3 uDiscDir;
uniform vec2 uDiscShape; // cosine of its angular radius, brightness
uniform float uStars;
uniform float uTime;
uniform sampler2D uNoise;

float hash(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }

float ridge(float azimuth, float scale, float seed) {
  float a = texture2D(uNoise, vec2(azimuth * scale + seed, seed * 0.37)).r;
  float b = texture2D(uNoise, vec2(azimuth * scale * 3.3 + seed, seed * 0.71)).r;
  return a * 0.75 + b * 0.25;
}

void main() {
  vec3 d = normalize(vDir);
  float h = d.y;
  vec3 c = mix(uHorizon, uMid, smoothstep(0.0, 0.26, h));
  c = mix(c, uTop, smoothstep(0.16, 0.85, h));

  if (uStars > 0.0 && h > 0.08) {
    vec3 cell = floor(d * 90.0);
    float twinkle = 0.6 + 0.4 * sin(uTime * 2.0 + hash(cell) * 40.0);
    vec3 q = fract(d * 90.0) - 0.5;
    c += vec3(0.8, 0.9, 1.0) * step(0.992, hash(cell + 7.0)) * (1.0 - smoothstep(0.0, 0.25, length(q))) * twinkle * uStars * smoothstep(0.08, 0.4, h);
  }

  float cloud = 0.0;
  if (h > 0.0) {
    vec2 p = d.xz / (h + 0.22);
    float n = texture2D(uNoise, p * 0.085 + uTime * 0.0011).r * 0.62 + texture2D(uNoise, p * 0.23 - uTime * 0.0016).r * 0.38;
    cloud = smoothstep(0.48, 0.74, n) * smoothstep(0.01, 0.2, h);
    c = mix(c, mix(uMid, uHorizon, 0.5) * 1.1, cloud * 0.5);
  }

  float towards = dot(d, uDiscDir);
  float glow = max(towards, 0.0);
  c += uDisc * (pow(glow, 260.0) * 0.5 + pow(glow, 40.0) * 0.16 + pow(glow, 8.0) * 0.08) * (1.0 - cloud * 0.4);
  float disc = smoothstep(uDiscShape.x, uDiscShape.x + 0.00013, towards);
  float seas = texture2D(uNoise, (d.xy - uDiscDir.xy) * 7.0 + 0.3).r;
  c = mix(c, uDisc * (2.2 + 1.2 * seas) * uDiscShape.y, disc * (1.0 - cloud * 0.55));

  // Three ridges, paler with distance.
  float azimuth = atan(d.x, -d.z) * 0.3183;
  float soft = fwidth(h) * 1.5 + 1e-4;
  for (int i = 0; i < 3; i++) {
    float f = float(i);
    float top = 0.145 - f * 0.038 + (ridge(azimuth, 0.42 + f * 0.22, 3.1 + f * 1.7) - 0.5) * (0.24 - f * 0.05);
    vec3 tone = mix(mix(uHorizon, uFog, 0.35 + f * 0.24), uTop, 0.12 + f * 0.14);
    // Mist pools at their feet. It depends on height alone, or the skyline would streak downwards.
    tone = mix(tone, mix(uHorizon, uFog, 0.5), (1.0 - smoothstep(-0.02, 0.09, h)) * 0.6);
    c = mix(tone, c, smoothstep(top - soft, top + soft, h));
  }

  if (h < 0.02) {
    vec2 p = d.xz / max(0.06, -h);
    float mist = texture2D(uNoise, p * 0.05 + uTime * 0.0012).r * 0.6 + texture2D(uNoise, p * 0.14 - uTime * 0.0019).r * 0.4;
    // Detail evens out with distance; at the horizon it would smear into streaks.
    mist = mix(0.52, mist, smoothstep(0.04, 0.14, -h));
    vec3 deep = mix(uFog * 0.55, uTop, smoothstep(0.1, 0.9, -h));
    vec3 below = mix(deep, mix(uFog, uHorizon, 0.22) * 0.95, smoothstep(0.4, 0.72, mist) * 0.7);
    c = mix(c, below, 1.0 - smoothstep(-0.1, 0.02, h));
  }
  gl_FragColor = vec4(c, 1.0);
}
`;

/** During play the disc hangs where the pond mirrors it into view; on the title it rests on the skyline. */
const PLAY_DIRECTION = new Vector3(-0.2, 0.66, -0.75).normalize();
const TITLE_DIRECTION = new Vector3(-0.38, 0.165, -0.92).normalize();
/** Smaller and dimmer in play, where it is only ever seen in the water and must not outshine the fight. */
const PLAY_DISC = new Vector2(0.99955, 0.42);
const TITLE_DISC = new Vector2(0.99905, 1);

export interface Sky extends SceneSystem {
  readonly dome: Mesh;
}

export function createSky(ctx: RenderContext): Sky {
  const { palette, uniforms } = ctx.env;
  const material = new ShaderMaterial({
    vertexShader: VERTEX,
    fragmentShader: FRAGMENT,
    side: BackSide,
    depthTest: false,
    depthWrite: false,
    uniforms: {
      uTop: { value: palette.skyTop },
      uMid: { value: palette.skyMid },
      uHorizon: { value: palette.skyHorizon },
      uDisc: { value: palette.disc },
      uFog: { value: palette.fog },
      uDiscDir: { value: TITLE_DIRECTION.clone() },
      uDiscShape: { value: TITLE_DISC.clone() },
      uStars: { value: 0 },
      uTime: uniforms.uTime,
      uNoise: uniforms.uNoise,
    },
  });
  const dome = new Mesh(new SphereGeometry(100, 32, 16), material);
  dome.name = 'sky';
  dome.renderOrder = -10;
  dome.frustumCulled = false;
  dome.layers.enable(LAYER_REFLECT);
  ctx.scene.add(dome);

  return {
    name: 'sky',
    dome,
    update(frame: FrameInfo, sim: Readonly<SimState>) {
      dome.position.set(ctx.anchors.root.x, 0, ctx.anchors.root.z);
      const direction = material.uniforms.uDiscDir.value as Vector3;
      const title = sim.phase === 'title';
      const ease = 1 - Math.exp(-1.6 * frame.dt);
      direction.lerp(title ? TITLE_DIRECTION : PLAY_DIRECTION, ease).normalize();
      (material.uniforms.uDiscShape.value as Vector2).lerp(title ? TITLE_DISC : PLAY_DISC, ease);
      // Stars only where the zenith is dark enough to show them.
      const { r, g, b } = palette.skyTop;
      material.uniforms.uStars.value = Math.max(0, 1 - (r + g + b) * 14);
    },
    dispose() {
      dome.removeFromParent();
      dome.geometry.dispose();
      material.dispose();
    },
  };
}
