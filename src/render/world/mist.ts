/** Low mist that drifts in over the rim of the stage, so the pond ends in weather instead of at a cut edge. */
import { BufferGeometry, Float32BufferAttribute, Mesh, ShaderMaterial } from 'three';
import type { RenderContext, SceneSystem } from '../contracts';

const INNER = 16;
const OUTER = 36;
const SEGMENTS = 72;
const RINGS = 4;
/** Sheets stacked above the banks; their noise slides at different speeds, which gives the mist depth. */
const SHEETS = [0.35, 0.95, 1.7];

const VERTEX = /* glsl */ `
attribute float sheet;
varying vec3 vWorld;
varying float vSheet;
void main() {
  vec4 world = modelMatrix * vec4(position, 1.0);
  vWorld = world.xyz;
  vSheet = sheet;
  gl_Position = projectionMatrix * viewMatrix * world;
}
`;

const FRAGMENT = /* glsl */ `
varying vec3 vWorld;
varying float vSheet;
uniform sampler2D uNoise;
uniform float uTime;
uniform vec3 uFog;
uniform vec3 uHorizon;
void main() {
  vec2 p = vWorld.xz;
  float r = length(p);
  vec2 wind = vec2(uTime * 0.006, uTime * 0.0042) * (1.0 + vSheet * 0.5);
  float n = texture2D(uNoise, p * 0.024 + wind + vSheet * 0.37).r * 0.62 + texture2D(uNoise, p * 0.071 - wind * 1.7 + vSheet * 0.71).r * 0.38;
  // Banks of mist reach inwards by a few metres where the noise is thick.
  float edge = smoothstep(17.0 + vSheet * 0.9, 21.6, r + (n - 0.5) * 8.0);
  float a = edge * (1.0 - smoothstep(27.0, 35.0, r)) * (0.42 + 0.58 * smoothstep(0.3, 0.7, n));
  // Never a wall in front of the lens, nor a hard line where a sheet is seen edge on.
  vec3 view = cameraPosition - vWorld;
  float away = length(view);
  a *= smoothstep(2.0, 7.0, away) * smoothstep(0.012, 0.085, abs(view.y) / away);
  gl_FragColor = vec4(mix(uFog, uHorizon, 0.22 + 0.2 * n) * 0.92, a * 0.74);
}
`;

export function createMist(ctx: RenderContext): SceneSystem {
  const { env, scene } = ctx;
  const position: number[] = [];
  const sheet: number[] = [];
  const index: number[] = [];
  SHEETS.forEach((y, s) => {
    const first = position.length / 3;
    for (let ring = 0; ring <= RINGS; ring++) {
      const radius = INNER + ((OUTER - INNER) * ring) / RINGS;
      for (let i = 0; i <= SEGMENTS; i++) {
        const angle = (i / SEGMENTS) * Math.PI * 2;
        position.push(Math.sin(angle) * radius, y, Math.cos(angle) * radius);
        sheet.push(s);
      }
    }
    for (let ring = 0; ring < RINGS; ring++) {
      for (let i = 0; i < SEGMENTS; i++) {
        const a = first + ring * (SEGMENTS + 1) + i;
        const b = a + SEGMENTS + 1;
        index.push(a, b, a + 1, a + 1, b, b + 1);
      }
    }
  });
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(position, 3));
  geometry.setAttribute('sheet', new Float32BufferAttribute(sheet, 1));
  geometry.setIndex(index);
  const material = new ShaderMaterial({
    vertexShader: VERTEX,
    fragmentShader: FRAGMENT,
    uniforms: {
      uNoise: env.uniforms.uNoise,
      uTime: env.uniforms.uTime,
      uFog: { value: env.palette.fog },
      uHorizon: { value: env.palette.skyHorizon },
    },
    transparent: true,
    depthWrite: false,
  });
  const mist = new Mesh(geometry, material);
  mist.name = 'mist';
  mist.frustumCulled = false;
  // Under every combat effect.
  mist.renderOrder = -5;
  scene.add(mist);

  return {
    name: 'mist',
    update() {},
    dispose() {
      mist.removeFromParent();
      geometry.dispose();
      material.dispose();
    },
  };
}
