/** Particles by the hundred, flown entirely by the vertex shader: sparks, embers, drops, dust, spirit smoke and ink. */
import { PlaneGeometry, Vector3, type Color, type IUniform } from 'three';
import type { RenderContext } from '../contracts';
import { RingBatch } from './batch';
import { pick, rand, type Range } from './math';
import { effectMaterial, ORDER } from './shading';

/**
 * spark  a hot line stretched along its flight
 * mote   a small round light that wanders
 * drop   water: a dark body with a bright rim
 * puff   dust, mist or smoke; the only kind lit by the season, its tint is the colour of the dust
 * wisp   a curl of spirit smoke
 * blot   a flying drop of ink
 */
const KIND = { spark: 0, mote: 1, drop: 2, puff: 3, wisp: 4, blot: 5 } as const;

export interface SparkRecipe {
  readonly kind: keyof typeof KIND;
  readonly life: Range;
  /** Half size in metres. */
  readonly size: Range;
  readonly speed: Range;
  /** 0 flies exactly along the given direction, 1 anywhere. */
  readonly spread: number;
  /** Extra upward speed. */
  readonly lift?: Range;
  /** Start up to this far from the origin. */
  readonly scatter?: number;
  /** Share of speed lost per second, and pull downwards (negative rises). */
  readonly drag: number;
  readonly gravity: number;
  readonly glow: number;
  readonly cover: number;
}

/** Where a particle that left `aOrigin` with `aVelocity` is after `age` seconds of drag and gravity. */
export const FLIGHT_GLSL = /* glsl */ `
vec3 flightAt(vec3 from, vec3 velocity, float drag, float gravity, float age, out vec3 now) {
  float k = max(drag, 0.02);
  float decay = exp(-k * age);
  float travel = (1.0 - decay) / k;
  vec3 pull = vec3(0.0, -gravity, 0.0);
  now = velocity * decay + pull * travel;
  return from + velocity * travel + pull * (age - travel) / k;
}
`;

const VERTEX = /* glsl */ `
attribute float aSlot;
attribute vec4 aOrigin;   // position, birth
attribute vec4 aVelocity; // metres per second, life
attribute vec4 aLook;     // rgb, cover
attribute vec4 aShape;    // kind, half size, drag, gravity
uniform float uNow;
uniform float uPixel;
varying vec2 vAt;
varying vec4 vLook;
varying vec4 vState;      // progress, kind, seed, height above the ground
${FLIGHT_GLSL}
void main() {
  float age = uNow - aOrigin.w;
  float t = age / max(aVelocity.w, 1e-3);
  if (t < 0.0 || t >= 1.0) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    return;
  }
  float kind = aShape.x;
  float seed = fract(aSlot * 0.61803 + aOrigin.w * 3.7);
  vec3 velocity;
  vec3 p = flightAt(aOrigin.xyz, aVelocity.xyz, aShape.z, aShape.w, age, velocity);
  if (abs(kind - 1.0) < 0.5 || abs(kind - 4.0) < 0.5) {
    float w = 3.0 + seed * 3.0;
    p.xz += vec2(sin(age * w + seed * 40.0), cos(age * w * 0.83 + seed * 70.0)) * (0.05 + 0.22 * t) * smoothstep(0.0, 0.25, t);
  }
  vec4 c = viewMatrix * vec4(p, 1.0);
  // Light thrown off a body starts on the side the eye sees, not buried inside.
  if (kind < 1.5) c.xyz *= 1.0 - 0.45 / max(length(c.xyz), 1.0);
  float depth = max(-c.z, 0.5);
  // Direction of flight as the eye sees it.
  vec3 v = (viewMatrix * vec4(velocity, 0.0)).xyz;
  vec2 axis = v.xy + c.xy * (v.z / depth);
  float speed = length(axis);
  axis = speed > 1e-3 ? axis / speed : vec2(0.0, 1.0);
  float size = aShape.y;
  vec2 half_ = vec2(size);
  if (kind < 0.5) half_ = vec2(size * 0.8 + speed * 0.018, size * 0.20) * (1.0 - 0.6 * t);
  else if (kind < 1.5) half_ = vec2(size * smoothstep(0.0, 0.1, t) * (1.0 - t * t));
  else if (kind < 2.5) half_ = vec2(size + min(speed * 0.010, size * 2.2), size * 0.72) * (1.0 - 0.5 * t);
  else if (kind < 3.5) { half_ = vec2(size * (0.45 + 0.75 * sqrt(t))); axis = vec2(cos(seed * 6.28), sin(seed * 6.28)); }
  else if (kind < 4.5) half_ = vec2(size * (1.3 + 1.2 * t), size * (0.55 + 0.25 * t));
  else half_ = vec2(size * 0.8 + speed * 0.012, size * 0.42) * (1.0 - 0.35 * t);
  // Never thinner than a pixel, or fine lines crawl.
  half_ = max(half_, vec2(uPixel * depth * 0.7));
  vAt = position.xy * 2.0;
  c.xy += axis * (vAt.x * half_.x) + vec2(-axis.y, axis.x) * (vAt.y * half_.y);
  vLook = aLook;
  // Measured in view space, where the billboard is built.
  vState = vec4(t, kind, seed, dot(c.xyz, (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz) + cameraPosition.y);
  gl_Position = projectionMatrix * c;
}
`;

const FRAGMENT = /* glsl */ `
varying vec2 vAt;
varying vec4 vLook;
varying vec4 vState;
uniform vec3 uKey;
uniform vec3 uHemi;
void main() {
  float t = vState.x;
  float kind = vState.y;
  float seed = vState.z;
  vec3 tint = vLook.rgb;
  float cover = vLook.a;
  float l = length(vAt);
  // Clouds thin out towards the ground instead of being cut by it.
  float above = smoothstep(0.0, 0.3, vState.w);
  if (kind < 0.5) {
    float along = 1.0 - abs(vAt.x);
    float core = exp(-vAt.y * vAt.y * 4.5) * smoothstep(0.0, 0.7, along) * (0.4 + 0.6 * smoothstep(-1.0, 0.8, vAt.x));
    float peak = max(max(tint.r, max(tint.g, tint.b)), 1e-3);
    vec3 c = mix(tint, kindle(tint / peak) * peak, exp(-t * 5.0));
    float fade = 1.0 - t * t;
    paint(c * core * fade, cover * core * fade);
  } else if (kind < 1.5) {
    float soft = max(0.0, 1.0 - l);
    float flicker = 0.72 + 0.28 * sin(t * 40.0 + seed * 60.0);
    paint(tint * (soft * soft * 0.55 + exp(-l * l * 14.0)) * flicker, cover * soft * soft);
  } else if (kind < 2.5) {
    // Clear water: bright where its skin turns away, with one spot of light inside.
    float body = 1.0 - smoothstep(0.78, 1.0, l);
    float skin = smoothstep(0.25, 0.85, l);
    float spot = exp(-dot(vAt - vec2(0.25, 0.25), vAt - vec2(0.25, 0.25)) * 11.0);
    float fade = 1.0 - smoothstep(0.7, 1.0, t);
    paint((tint * (0.08 + 0.42 * skin) + vec3(spot * 0.7)) * body * fade, cover * body * fade * (0.5 + 0.5 * skin));
  } else if (kind < 3.5) {
    float n = spread(texture2D(uNoise, vAt * 0.16 + seed * 9.0 + vec2(0.0, t * 0.07)).r);
    float soft = pow(max(0.0, 1.0 - l), 0.9);
    float mask = smoothstep(t * 0.9, t * 0.9 + 0.45, n * 0.75 + soft * 0.6) * smoothstep(0.0, 0.5, soft);
    float fade = smoothstep(0.0, 0.06, t) * (1.0 - t) * above;
    // Billows catch the light on top. The billboard was turned at random, so up has to be turned back.
    float up = sin(seed * 6.28) * vAt.x + cos(seed * 6.28) * vAt.y;
    vec3 lit = uKey * (0.58 + 0.40 * up) * (0.55 + 0.6 * n) + uHemi * 0.38;
    paint(tint * lit * mask * fade * cover, cover * mask * fade);
  } else if (kind < 4.5) {
    // A slow curve, like smoke from a joss stick; the noise only frays it.
    float bend = sin(vAt.x * (1.8 + seed * 1.6) + seed * 37.0 + t * 2.6) * 0.34 * (0.35 + t);
    float y = vAt.y + bend + (texture2D(uNoise, vec2(vAt.x * 0.055 + seed * 5.0 - t * 0.10, seed)).r - 0.5) * 0.9;
    float n = spread(texture2D(uNoise, vec2(vAt.x * 0.11 - t * 0.22 + seed, y * 0.20 + seed * 3.0)).r);
    float taper = smoothstep(-1.0, 0.1, vAt.x) * (1.0 - smoothstep(0.35, 1.0, vAt.x)) * (1.0 - smoothstep(0.7, 1.0, abs(vAt.y)));
    float veil = exp(-y * y * mix(15.0, 5.0, t)) * taper * smoothstep(t * 0.9 - 0.25, t * 0.9 + 0.35, n);
    float fade = smoothstep(0.0, 0.12, t) * (1.0 - t) * above;
    paint(tint * (veil * 0.75 + pow(veil, 5.0) * 0.6) * fade, cover * veil * fade);
  } else {
    float edge = 0.62 + 0.38 * spread(texture2D(uNoise, vAt * 0.19 + seed * 7.0).r);
    float body = 1.0 - smoothstep(edge - 0.12, edge, l);
    float fade = 1.0 - smoothstep(0.65, 1.0, t);
    paint(tint * body * fade, cover * body * fade);
  }
}
`;

const LAYOUT = { aOrigin: 4, aVelocity: 4, aLook: 4, aShape: 4 };
const CAPACITY = 1500;

const direction = new Vector3();

/** A random direction within `spread` of the given one. The result is shared and overwritten by the next call. */
export function scatterDirection(dx: number, dy: number, dz: number, spread: number): Vector3 {
  const up = rand(-1, 1);
  const angle = rand(0, Math.PI * 2);
  const flat = Math.sqrt(1 - up * up);
  const keep = 1 - spread;
  direction.set(dx * keep + Math.cos(angle) * flat * spread, dy * keep + up * spread, dz * keep + Math.sin(angle) * flat * spread);
  const length = direction.length();
  return length > 1e-4 ? direction.divideScalar(length) : direction.set(0, 1, 0);
}

/** Turns a wished-for count into a whole one for this quality level, keeping the average right. */
export function scaledCount(count: number, scale: number): number {
  const n = count * scale;
  const whole = Math.floor(n);
  return whole + (Math.random() < n - whole ? 1 : 0);
}

export class Sparks {
  private readonly batch: RingBatch;
  private now = 0;

  constructor(
    private readonly ctx: Pick<RenderContext, 'scene' | 'quality'>,
    uniforms: Record<string, IUniform>,
  ) {
    this.batch = new RingBatch(ctx.scene, {
      name: 'sparks',
      shape: new PlaneGeometry(1, 1),
      material: effectMaterial('sparks', uniforms, VERTEX, FRAGMENT),
      layout: { ...LAYOUT, aSlot: 1 },
      capacity: CAPACITY,
      order: ORDER.spark,
    });
  }

  setTime(now: number): void {
    this.now = now;
  }

  /** `dx, dy, dz` is a unit vector, or zero to fly in all directions. With `during`, births are spread over that many seconds. */
  burst(recipe: SparkRecipe, count: number, x: number, y: number, z: number, dx: number, dy: number, dz: number, tint: Color, scale = 1, delay = 0, during = 0): void {
    const { data } = this.batch;
    const kind = KIND[recipe.kind];
    const scatter = (recipe.scatter ?? 0) * scale;
    for (let n = scaledCount(count, this.ctx.quality.particles); n > 0; n--) {
      const life = pick(recipe.life);
      const speed = pick(recipe.speed) * scale;
      const to = scatterDirection(dx, dy, dz, recipe.spread);
      const lift = recipe.lift ? pick(recipe.lift) * scale : 0;
      const birth = this.now + delay + rand(0, during);
      let i = this.batch.next(birth + life);
      data[i++] = x + rand(-scatter, scatter);
      data[i++] = y + rand(-scatter, scatter) * 0.6;
      data[i++] = z + rand(-scatter, scatter);
      data[i++] = birth;
      data[i++] = to.x * speed;
      data[i++] = to.y * speed + lift;
      data[i++] = to.z * speed;
      data[i++] = life;
      data[i++] = tint.r * recipe.glow;
      data[i++] = tint.g * recipe.glow;
      data[i++] = tint.b * recipe.glow;
      data[i++] = recipe.cover;
      data[i++] = kind;
      data[i++] = pick(recipe.size) * scale;
      data[i++] = recipe.drag;
      data[i++] = recipe.gravity;
    }
  }

  flush(): void {
    this.batch.flush(this.now);
  }

  dispose(): void {
    this.batch.dispose();
  }
}
