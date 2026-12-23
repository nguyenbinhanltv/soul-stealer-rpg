/** The light that burns along the outline of a flying blade: a breath at rest, a flame past the point in flight. */
import { Color, DoubleSide, Mesh, ShaderMaterial, type BufferGeometry } from 'three';
import { LAYER_REFLECT } from '../contracts';
import type { Environment } from '../environment';
import { PLACED, type Places } from './living';

const VERTEX = /* glsl */ `
${PLACED}
varying vec2 vEdge; // from grip to point, and from the steel outwards
varying vec3 vAt;
void main() {
  vEdge = uv;
  vAt = position;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(placed(position), 1.0);
}
`;

// Premultiplied, like all effects: a little cover keeps it visible on snow.
const FRAGMENT = /* glsl */ `
uniform sampler2D uNoise;
uniform vec3 uTint;
uniform vec3 uHot;
uniform float uPower;
uniform float uFlame;
uniform float uClock;
varying vec2 vEdge;
varying vec3 vAt;
void main() {
  float far = clamp(vEdge.y, 0.0, 1.0);
  // Tongues that run up the blade, longer the harder it flies.
  float run = uClock * (0.35 + 1.5 * uFlame);
  float n = clamp((texture2D(uNoise, vec2(vAt.x * 1.7 + vAt.y * 0.4, vAt.y * 0.75 - run)).r - 0.27) * 2.2, 0.0, 1.0);
  float reach = (0.34 + 0.5 * uFlame) * (0.55 + 0.9 * n) + 0.12 * uFlame * smoothstep(0.7, 1.1, vEdge.x);
  float fade = pow(max(0.0, 1.0 - far / reach), 1.8);
  float line = exp(-far * far * 90.0);
  vec3 light = uTint * fade * (0.55 + 0.75 * n) + uHot * line * (0.35 + 0.65 * uFlame);
  gl_FragColor = vec4(min(light * uPower, vec3(5.0)), min(1.0, (fade * 0.30 + line * 0.25) * min(1.0, uPower)));
}
`;

/** Transparent, so it is drawn after everything solid; among effects it lies below their strokes. */
const ORDER = 6;

export class SwordLight {
  readonly mesh: Mesh<BufferGeometry, ShaderMaterial>;

  constructor(env: Environment, places: Places) {
    const material = new ShaderMaterial({
      name: 'sword light',
      uniforms: { uNoise: env.uniforms.uNoise, uPlaces: places, uTint: { value: new Color() }, uHot: { value: new Color() }, uPower: { value: 0 }, uFlame: { value: 0 }, uClock: { value: 0 } },
      vertexShader: VERTEX,
      fragmentShader: FRAGMENT,
      transparent: true,
      premultipliedAlpha: true,
      depthWrite: false,
      side: DoubleSide,
      toneMapped: false,
    });
    this.mesh = new Mesh(undefined, material);
    this.mesh.renderOrder = ORDER;
    this.mesh.layers.enable(LAYER_REFLECT);
  }

  /** `flame` is 0 for a breath and 1 for full flight. */
  burn(tint: Color, power: number, flame: number, clock: number): void {
    const { uClock, uFlame, uHot, uPower, uTint } = this.mesh.material.uniforms;
    (uTint.value as Color).copy(tint);
    // The hottest part is nearly white, or gold where the fire is red.
    const warm = Math.min(1, Math.max(0, (tint.r - tint.b - 0.1) / 0.5));
    (uHot.value as Color).copy(tint).lerp(WHITE, 0.7).lerp(GOLD, warm);
    uPower.value = power;
    uFlame.value = flame;
    uClock.value = clock;
    this.mesh.visible = power > 0.01;
  }

  dispose(): void {
    this.mesh.material.dispose();
  }
}

const WHITE = new Color(1, 1, 1);
const GOLD = new Color(1, 0.52, 0.17);
