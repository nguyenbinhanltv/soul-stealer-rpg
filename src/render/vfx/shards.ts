/** Solid splinters with real facets: ink-dark slivers, stone chips and the red shards of a wound. Blocks out of a body of stone, too. */
import { FrontSide, OctahedronGeometry, ShaderMaterial, type BufferGeometry, type Color, type IUniform } from 'three';
import type { RenderContext } from '../contracts';
import { SOUL_COLOR } from '../palette';
import { LOCAL_LIGHT_GLSL } from '../stylized';
import { RingBatch } from './batch';
import { hash, pick, rand, type Range } from './math';
import { scaledCount, scatterDirection } from './sparks';

export interface ShardRecipe {
  readonly life: Range;
  /** Half thickness in metres, and length as a multiple of it. */
  readonly size: Range;
  readonly stretch: Range;
  readonly speed: Range;
  readonly spread: number;
  readonly lift?: Range;
  readonly scatter?: number;
  readonly gravity: number;
  /** Slivers point where they fly; chips tumble. */
  readonly tumble: boolean;
  /** Light of its own, on top of what falls on it. */
  readonly glow: number;
}

/** Follows a thrown body through one bounce, then lets it lie. */
const VERTEX = /* glsl */ `
attribute vec4 aOrigin;   // position, birth
attribute vec4 aVelocity; // metres per second, life
attribute vec4 aBody;     // half thickness, stretch, gravity, tumble
attribute vec4 aLook;     // rgb, glow
uniform float uNow;
varying vec3 vNormalW;
varying vec3 vWorld;
varying vec4 vLook;
#ifdef BROKEN
varying float vHeat;
#endif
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
  float seed = fract(float(gl_InstanceID) * 0.61803 + aOrigin.w * 1.9);
  float g = max(aBody.z, 0.01);
  vec3 v = aVelocity.xyz;
  float height = max(aOrigin.y, 0.0);
  float land = (v.y + sqrt(v.y * v.y + 2.0 * g * height)) / g;
  vec3 p = aOrigin.xyz;
  vec3 heading = v;
  float spin = age;
  if (age < land) {
    p += v * age;
    p.y -= 0.5 * g * age * age;
    heading.y -= g * age;
  } else {
    float after = age - land;
    float up = (g * land - v.y) * 0.32;
    float rest = 2.0 * up / g;
    float slide = min(after, rest) * 0.45;
    p.xz += v.xz * (land + slide);
    p.y = after < rest ? up * after - 0.5 * g * after * after : 0.0;
    spin = land + min(after, rest) * 0.6;
  }
  vec3 body = position * vec3(1.0, 1.0, aBody.y) * aBody.x * (1.0 - smoothstep(0.72, 1.0, t));
  vec3 n = normalize(normal * vec3(1.0, 1.0, 1.0 / aBody.y));
  if (aBody.w > 0.5) {
    vec3 axis = normalize(vec3(sin(seed * 90.0), cos(seed * 51.0), sin(seed * 37.0 + 1.0)) + 0.001);
    float a = seed * 6.28 + spin * (9.0 + 14.0 * seed);
    body = turnBy(body, axis, a);
    n = turnBy(n, axis, a);
  } else {
    vec3 w = normalize(heading + vec3(0.0, 0.0, 1e-3));
    vec3 u = normalize(cross(abs(w.y) > 0.98 ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 1.0, 0.0), w));
    mat3 frame = mat3(u, cross(w, u), w);
    body = frame * turnBy(body, vec3(0.0, 0.0, 1.0), spin * 15.0 + seed * 6.28);
    n = frame * turnBy(n, vec3(0.0, 0.0, 1.0), spin * 15.0 + seed * 6.28);
  }
  vNormalW = n;
  vWorld = p + body;
  vLook = aLook;
  #ifdef BROKEN
  // The model holds how light the stone is and where the light that broke it still sits, see scripts/blender/models/props.py.
  vLook.rgb *= color.r;
  vHeat = color.g * color.g * (1.0 - smoothstep(0.1, 0.75, t));
  #endif
  gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
}
`;

const FRAGMENT = /* glsl */ `
#include <common>
${LOCAL_LIGHT_GLSL}
uniform vec3 uKey;
uniform vec3 uKeyDir;
uniform vec3 uHemi;
uniform vec3 uRimColor;
varying vec3 vNormalW;
varying vec3 vWorld;
varying vec4 vLook;
#ifdef BROKEN
uniform vec3 uHeat;
varying float vHeat;
#endif
void main() {
  vec3 n = normalize(vNormalW);
  vec3 view = normalize(cameraPosition - vWorld);
  vec3 light = uKey * (0.8 * saturate(dot(n, uKeyDir))) + uHemi * (0.32 + 0.14 * n.y) + localLight(vWorld, n);
  float rim = pow(1.0 - saturate(dot(n, view)), 2.5);
  vec3 lit = min(vLook.rgb * light + uRimColor * rim * 0.22, vec3(0.96));
  // Glowing shards keep their facets: brightest on the side towards the light.
  float facet = 0.5 + 0.5 * dot(n, uKeyDir);
  gl_FragColor = vec4(lit + vLook.rgb * vLook.a * (0.12 + 0.75 * facet * facet + 0.7 * rim), 1.0);
  #ifdef BROKEN
  gl_FragColor.rgb += uHeat * vHeat * 1.15;
  #endif
}
`;

const LAYOUT = { aOrigin: 4, aVelocity: 4, aBody: 4, aLook: 4 };
const CAPACITY = 220;
const BLOCKS = 56;

/** An octahedron knocked out of shape. Corners shared between faces move together. */
function shardShape(): BufferGeometry {
  const shape = new OctahedronGeometry(1, 0);
  const at = shape.getAttribute('position');
  for (let i = 0; i < at.count; i++) {
    const key = at.getX(i) * 3 + at.getY(i) * 7 + at.getZ(i) * 13;
    at.setXYZ(i, at.getX(i) + (hash(key) - 0.5) * 0.5, at.getY(i) + (hash(key + 1) - 0.5) * 0.5, at.getZ(i) * (0.8 + 0.4 * hash(key + 2)));
  }
  shape.computeVertexNormals();
  shape.deleteAttribute('uv');
  return shape;
}

export class Shards {
  private readonly batch: RingBatch;
  private now = 0;

  /** Splinters, or blocks of the shape given, whose broken side glows for a while. */
  constructor(
    private readonly ctx: Pick<RenderContext, 'scene' | 'quality'>,
    uniforms: Record<string, IUniform>,
    block?: BufferGeometry,
  ) {
    const material = new ShaderMaterial({ name: 'vfx.shards', uniforms, vertexShader: VERTEX, fragmentShader: FRAGMENT, side: FrontSide });
    if (block) {
      material.defines = { BROKEN: 1 };
      material.uniforms = { ...uniforms, uHeat: { value: SOUL_COLOR } };
      material.vertexColors = true;
    }
    this.batch = new RingBatch(ctx.scene, { name: block ? 'rubble' : 'shards', shape: block ?? shardShape(), material, layout: LAYOUT, capacity: block ? BLOCKS : CAPACITY, order: 0 });
  }

  setTime(now: number): void {
    this.now = now;
  }

  burst(recipe: ShardRecipe, count: number, x: number, y: number, z: number, dx: number, dy: number, dz: number, tint: Color, scale = 1, delay = 0): void {
    const { data } = this.batch;
    const scatter = (recipe.scatter ?? 0) * scale;
    for (let n = scaledCount(count, this.ctx.quality.particles); n > 0; n--) {
      const life = pick(recipe.life);
      const speed = pick(recipe.speed) * scale;
      const to = scatterDirection(dx, dy, dz, recipe.spread);
      const lift = recipe.lift ? pick(recipe.lift) * scale : 0;
      let i = this.batch.next(this.now + delay + life);
      data[i++] = x + rand(-scatter, scatter);
      data[i++] = Math.max(0.02, y + rand(-scatter, scatter) * 0.5);
      data[i++] = z + rand(-scatter, scatter);
      data[i++] = this.now + delay;
      data[i++] = to.x * speed;
      data[i++] = to.y * speed + lift;
      data[i++] = to.z * speed;
      data[i++] = life;
      data[i++] = pick(recipe.size) * scale;
      data[i++] = pick(recipe.stretch);
      data[i++] = recipe.gravity;
      data[i++] = recipe.tumble ? 1 : 0;
      data[i++] = tint.r;
      data[i++] = tint.g;
      data[i++] = tint.b;
      data[i++] = recipe.glow;
    }
  }

  flush(): void {
    this.batch.flush(this.now);
  }

  dispose(): void {
    this.batch.dispose();
  }
}
