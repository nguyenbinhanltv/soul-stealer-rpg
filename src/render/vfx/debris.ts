/** Petals, maple leaves or flakes kicked up by a blow, using the season's own models. */
import { DoubleSide, ShaderMaterial, type IUniform } from 'three';
import type { BiomeId } from '../../game/types';
import type { RenderContext } from '../contracts';
import { LOCAL_LIGHT_GLSL } from '../stylized';
import { RingBatch } from './batch';
import { rand } from './math';
import { FLIGHT_GLSL, scaledCount, scatterDirection } from './sparks';

const NODES: Record<BiomeId, { node: string; size: number; gravity: number }> = {
  spring: { node: 'petal_spring', size: 1.7, gravity: 2.2 },
  autumn: { node: 'leaf_autumn', size: 1.5, gravity: 2.8 },
  winter: { node: 'flake_winter', size: 2.1, gravity: 2.0 },
};
const SEASONS = Object.keys(NODES) as BiomeId[];

const VERTEX = /* glsl */ `
attribute vec4 aOrigin;   // position, birth
attribute vec4 aVelocity; // metres per second, life
attribute vec2 aBody;     // size, gravity
uniform float uNow;
varying vec3 vColor;
varying vec3 vNormalW;
varying vec3 vWorld;
${FLIGHT_GLSL}
vec3 turnBy(vec3 v, vec3 axis, float a) {
  float c = cos(a);
  return v * c + cross(axis, v) * sin(a) + axis * dot(axis, v) * (1.0 - c);
}
void main() {
  float age = uNow - aOrigin.w;
  float t = age / max(aVelocity.w, 1e-3);
  if (t < 0.0 || t >= 1.0) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    return;
  }
  float seed = fract(float(gl_InstanceID) * 0.61803 + aOrigin.w * 2.3);
  vec3 velocity;
  vec3 p = flightAt(aOrigin.xyz, aVelocity.xyz, 2.6, aBody.y, age, velocity);
  float sway = smoothstep(0.1, 0.5, t);
  p.xz += vec2(sin(age * 3.1 + seed * 50.0), cos(age * 2.7 + seed * 80.0)) * 0.22 * sway;
  float lying = 1.0 - smoothstep(0.0, 0.10, p.y);
  p.y = max(p.y, 0.012 + seed * 0.01);
  vec3 axis = normalize(vec3(sin(seed * 90.0), 0.4, cos(seed * 51.0)));
  float a = seed * 6.28 + age * (5.0 + 5.0 * seed) * (1.0 - 0.9 * lying);
  float size = aBody.x * (0.8 + 0.5 * seed) * smoothstep(0.0, 0.06, t) * (1.0 - smoothstep(0.8, 1.0, t));
  vec3 body = turnBy(position * size, axis, a);
  body.y *= 1.0 - 0.85 * lying;
  vColor = color.rgb;
  vNormalW = normalize(mix(turnBy(normal, axis, a), vec3(0.0, 1.0, 0.0), lying));
  vWorld = p + body;
  gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
}
`;

const FRAGMENT = /* glsl */ `
#include <common>
${LOCAL_LIGHT_GLSL}
uniform vec3 uKey;
uniform vec3 uKeyDir;
uniform vec3 uHemi;
varying vec3 vColor;
varying vec3 vNormalW;
varying vec3 vWorld;
void main() {
  vec3 n = normalize(vNormalW) * (gl_FrontFacing ? 1.0 : -1.0);
  float wrap = dot(n, uKeyDir) * 0.5 + 0.5;
  vec3 light = uKey * (0.85 * wrap * wrap) + uHemi * (0.26 + 0.10 * n.y) + localLight(vWorld, n);
  gl_FragColor = vec4(min(vColor * light, vec3(0.96)), 1.0);
}
`;

const LAYOUT = { aOrigin: 4, aVelocity: 4, aBody: 2 };
const CAPACITY = 180;

export class Debris {
  private readonly batches: Record<BiomeId, RingBatch>;
  private now = 0;

  constructor(
    private readonly ctx: RenderContext,
    uniforms: Record<string, IUniform>,
  ) {
    const make = (season: BiomeId) =>
      new RingBatch(ctx.scene, {
        name: `debris.${season}`,
        shape: ctx.assets.parts('trees', NODES[season].node)[0].geometry.clone(),
        material: new ShaderMaterial({ name: 'vfx.debris', uniforms, vertexShader: VERTEX, fragmentShader: FRAGMENT, side: DoubleSide, vertexColors: true }),
        layout: LAYOUT,
        capacity: CAPACITY,
        order: 0,
      });
    this.batches = { spring: make('spring'), autumn: make('autumn'), winter: make('winter') };
  }

  setTime(now: number): void {
    this.now = now;
  }

  /** Throws leaves up from a disc of `radius` on the ground, outwards and up. */
  burst(count: number, x: number, z: number, radius: number, speed: number, delay = 0): void {
    const season = this.ctx.env.biome;
    const { size, gravity } = NODES[season];
    const batch = this.batches[season];
    const { data } = batch;
    for (let n = scaledCount(count, this.ctx.quality.particles); n > 0; n--) {
      const life = rand(1.3, 2.3);
      const to = scatterDirection(0, 0.8, 0, 0.62);
      const push = speed * rand(0.5, 1.2);
      const out = radius * Math.sqrt(Math.random());
      const angle = Math.atan2(to.x, to.z);
      let i = batch.next(this.now + delay + life);
      data[i++] = x + Math.sin(angle) * out;
      data[i++] = 0.05;
      data[i++] = z + Math.cos(angle) * out;
      data[i++] = this.now + delay;
      data[i++] = to.x * push;
      data[i++] = Math.abs(to.y) * push;
      data[i++] = to.z * push;
      data[i++] = life;
      data[i++] = size;
      data[i++] = gravity;
    }
  }

  flush(): void {
    for (const season of SEASONS) this.batches[season].flush(this.now);
  }

  dispose(): void {
    for (const season of SEASONS) this.batches[season].dispose();
  }
}
