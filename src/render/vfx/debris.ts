/** Light things that a blow throws up, and that sail and turn until they lie on the ground: petals, leaves of willow or maple, or flakes, whatever the season has, and scraps of burnt paper. */
import { DoubleSide, ShaderMaterial, type BufferGeometry, type Color, type IUniform } from 'three';
import type { BiomeId } from '../../game/types';
import type { RenderContext } from '../contracts';
import { SOUL_COLOR } from '../palette';
import { leafOf } from '../plants';
import { LOCAL_LIGHT_GLSL } from '../stylized';
import { RingBatch } from './batch';
import { rand } from './math';
import { FLIGHT_GLSL, scaledCount, scatterDirection } from './sparks';

const NODES: Record<BiomeId, { node: string; size: number; gravity: number }> = {
  spring: { node: 'petal_spring', size: 1.7, gravity: 2.2 },
  summer: { node: 'leaf_summer', size: 1.5, gravity: 2.4 },
  autumn: { node: 'leaf_autumn', size: 1.5, gravity: 2.8 },
  winter: { node: 'flake_winter', size: 2.1, gravity: 2.0 },
};
const SEASONS = Object.keys(NODES) as BiomeId[];

const VERTEX = /* glsl */ `
attribute float aSlot;
attribute vec4 aOrigin;   // position, birth
attribute vec4 aVelocity; // metres per second, life
attribute vec2 aBody;     // size, gravity
#ifdef BURNT
attribute vec3 aTint;
varying float vEmber;
#endif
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
  float seed = fract(aSlot * 0.61803 + aOrigin.w * 2.3);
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
  #ifdef BURNT
  // The model holds how light the paper is and how far its edge glows, see scripts/blender/models/props.py.
  vColor = aTint * color.r;
  vEmber = color.g * color.g * (1.0 - smoothstep(0.1, 0.8, t));
  #else
  vColor = color.rgb;
  #endif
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
#ifdef BURNT
uniform vec3 uEmber;
varying float vEmber;
#endif
void main() {
  vec3 n = normalize(vNormalW) * (gl_FrontFacing ? 1.0 : -1.0);
  float wrap = dot(n, uKeyDir) * 0.5 + 0.5;
  vec3 light = uKey * (0.85 * wrap * wrap) + uHemi * (0.26 + 0.10 * n.y) + localLight(vWorld, n);
  gl_FragColor = vec4(min(vColor * light, vec3(0.96)), 1.0);
  #ifdef BURNT
  gl_FragColor.rgb += uEmber * vEmber * 2.4;
  #endif
}
`;

const LAYOUT = { aOrigin: 4, aVelocity: 4, aBody: 2 };
const CAPACITY = 180;

/** One model, many times over. */
const flurry = ({ scene }: RenderContext, name: string, shape: BufferGeometry, uniforms: Record<string, IUniform>, burnt: boolean, capacity: number) =>
  new RingBatch(scene, {
    name: `debris.${name}`,
    shape,
    material: new ShaderMaterial({ name: 'vfx.debris', defines: burnt ? { BURNT: 1 } : {}, uniforms, vertexShader: VERTEX, fragmentShader: FRAGMENT, side: DoubleSide, vertexColors: true }),
    layout: burnt ? { ...LAYOUT, aTint: 3, aSlot: 1 } : { ...LAYOUT, aSlot: 1 },
    capacity,
    order: 0,
  });

export class Debris {
  private readonly batches: Record<BiomeId, RingBatch>;
  private now = 0;

  constructor(
    private readonly ctx: RenderContext,
    uniforms: Record<string, IUniform>,
  ) {
    const make = (season: BiomeId) => flurry(ctx, season, leafOf(ctx, NODES[season].node).clone(), uniforms, false, CAPACITY);
    this.batches = { spring: make('spring'), summer: make('summer'), autumn: make('autumn'), winter: make('winter') };
  }

  setTime(now: number): void {
    this.now = now;
  }

  /** Throws leaves up from a disc of `radius` on the ground, outwards and up. */
  burst(count: number, x: number, z: number, radius: number, speed: number, delay = 0, large = 1): void {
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
      data[i++] = size * large;
      data[i++] = gravity;
    }
  }

  /** Leaves of bamboo that come loose somewhere between `y` and `tall` metres above it, up to `wide` metres from there, and sail down, carried along by (`dx`, `dz`) metres a second. */
  shed(count: number, x: number, y: number, z: number, wide: number, tall: number, dx: number, dz: number, up = 0.4): void {
    const batch = this.batches.summer;
    const { data } = batch;
    for (let n = scaledCount(count, this.ctx.quality.particles); n > 0; n--) {
      const angle = rand(0, Math.PI * 2);
      const out = wide * Math.sqrt(Math.random());
      const from = y + rand(0, tall);
      const life = rand(1.5, 2.4) + from * 0.22;
      let i = batch.next(this.now + life);
      data[i++] = x + Math.sin(angle) * out;
      data[i++] = from;
      data[i++] = z + Math.cos(angle) * out;
      data[i++] = this.now;
      data[i++] = dx * rand(0.6, 1.4) + Math.sin(angle) * rand(0.2, 1.4);
      data[i++] = up * rand(0.4, 1.4);
      data[i++] = dz * rand(0.6, 1.4) + Math.cos(angle) * rand(0.2, 1.4);
      data[i++] = life;
      data[i++] = NODES.summer.size * rand(0.9, 1.3);
      data[i++] = NODES.summer.gravity * 1.3;
    }
  }

  flush(): void {
    for (const season of SEASONS) this.batches[season].flush(this.now);
  }

  dispose(): void {
    for (const season of SEASONS) this.batches[season].dispose();
  }
}

/** What thunder tears out of paper. The fire that ate its edges is cold. */
export class Scraps {
  private readonly batch: RingBatch;
  private now = 0;

  constructor(
    private readonly ctx: RenderContext,
    uniforms: Record<string, IUniform>,
  ) {
    const shape = ctx.assets.parts('props', 'paper_scrap')[0].geometry.clone();
    this.batch = flurry(ctx, 'scraps', shape, { ...uniforms, uEmber: { value: SOUL_COLOR } }, true, 96);
  }

  setTime(now: number): void {
    this.now = now;
  }

  /** `size` is about how wide a scrap is, in metres. */
  burst(count: number, x: number, y: number, z: number, dx: number, dy: number, dz: number, speed: number, size: number, tint: Color): void {
    const { data } = this.batch;
    for (let n = scaledCount(count, this.ctx.quality.particles); n > 0; n--) {
      const life = rand(1.2, 2.2);
      const to = scatterDirection(dx, dy, dz, 0.5);
      const push = speed * rand(0.3, 1.1);
      const shade = rand(0.75, 1.15);
      let i = this.batch.next(this.now + life);
      data[i++] = x + rand(-size, size);
      data[i++] = Math.max(0.05, y + rand(-size, size));
      data[i++] = z + rand(-size, size);
      data[i++] = this.now;
      data[i++] = to.x * push;
      data[i++] = to.y * push;
      data[i++] = to.z * push;
      data[i++] = life;
      data[i++] = size * rand(0.55, 1.1);
      data[i++] = rand(2.6, 4);
      data[i++] = tint.r * shade;
      data[i++] = tint.g * shade;
      data[i++] = tint.b * shade;
    }
  }

  flush(): void {
    this.batch.flush(this.now);
  }

  dispose(): void {
    this.batch.dispose();
  }
}
