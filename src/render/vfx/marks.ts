/** Things that lie flat on the ground: rings of light, cracks, glows and the wake of a dash. */
import { Color, PlaneGeometry, type IUniform } from 'three';
import type { RenderContext } from '../contracts';
import { LiveBatch } from './batch';
import { easeOut, lerp } from './math';
import { Pool, progress, type Timed } from './pool';
import { BRUSH_GLSL, effectMaterial, ORDER, WET_GLSL } from './shading';

/**
 * ring   a circle painted with one brush stroke while it runs outwards
 * crack  broken ground, glowing at first
 * glow   a soft pool of light
 * wake   a long streak that runs after someone
 *
 * and for one frame at a time, a whole ring of sawteeth. Each tooth used to be a mark of its own.
 *
 * links  the same ring in thin lines, for what has depth: circles with a point in them, each joined to the next, as on the drums
 * dabs   and one of single short strokes that point to the middle, with nothing to join them
 *
 * sealed  a square seal, with the flag `shine`: a frame within a frame, and between them the teeth of a drum. It is no letter
 */
const KIND = { ring: 0, crack: 1, glow: 2, wake: 3, teeth: 4, links: 5, dabs: 6, sealed: 7 } as const;
export type Band = 'teeth' | 'links' | 'dabs';
export type MarkKind = Exclude<keyof typeof KIND, Band>;

/** The share of its life after which a crack has run all the way out. A third of its heat is left by then. */
const OPEN = 0.07;

/** Height above the walkable surface. Telegraphs lie just below. */
const LIFT = 0.045;

/** Broken ground, for whatever leaves some. `p` is in metres around the middle. */
export const CRACKS_GLSL = /* glsl */ `
float dice(float a, float b) { return fract(sin(a * 91.7 + b * 47.3) * 4375.5); }

/** Fissures that run outwards in straight pieces, wide in the middle and pointed at their ends. The seed comes from the corners and is a hair off on every
 * line of the picture, which the dice would make into other fissures on every line: so it is rounded first. */
float cracks(vec2 p, float radius, float wide, float count, float start, float seed) {
  float l = length(p);
  float cell = (atan(p.y, p.x) / 6.28318 + 0.5) * count;
  float px = fwidth(p.x) + fwidth(p.y);
  float found = 0.0;
  float own = floor(seed * 89.0 + 0.5);
  for (int i = -1; i <= 1; i++) {
    float place = floor(cell) + float(i);
    float id = mod(place, count) + own;
    float reach = radius * (0.55 + 0.45 * dice(id, 1.0));
    float s = l / radius * 7.0 + dice(id, 2.0);
    float piece = floor(s);
    float zig = mix(dice(id, piece + 5.0), dice(id, piece + 6.0), fract(s)) - 0.5;
    float off = abs(cell - place - 0.5 - (dice(id, 3.0) - 0.5) * 0.45 - zig * 0.5) / count * 6.28318 * l;
    float w = wide * (0.45 + 1.1 * dice(id, piece + 20.0)) * max(0.0, 1.0 - l / reach) * step(start * radius, l);
    found = max(found, (1.0 - smoothstep(w - px * 0.7, w + px * 0.7, off)) * step(1e-3, w));
  }
  return found;
}
`;

const VERTEX = /* glsl */ `
attribute vec4 aPlace;  // x, z, yaw, kind
attribute vec4 aSize;   // half width, half length, line width or how long teeth are, seed or how many teeth there are
attribute vec4 aTint;   // rgb, cover
attribute vec3 aPhase;  // progress or the share of teeth that is left, power, ring radius or how far a wake has run
varying vec2 vAt;
varying vec4 vSize;
varying vec4 vTint;
varying vec3 vPhase;
varying float vKind;
void main() {
  vec2 p = position.xy * 2.0 * aSize.xy;
  float s = sin(aPlace.z);
  float c = cos(aPlace.z);
  vAt = p;
  vSize = aSize;
  vTint = aTint;
  vPhase = aPhase;
  vKind = aPlace.w;
  vec3 world = vec3(aPlace.x + p.x * c + p.y * s, ${LIFT.toFixed(3)}, aPlace.y - p.x * s + p.y * c);
  gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.0);
}
`;

const FRAGMENT = /* glsl */ `
varying vec2 vAt;
varying vec4 vSize;
varying vec4 vTint;
varying vec3 vPhase;
varying float vKind;

${BRUSH_GLSL}
${CRACKS_GLSL}
void main() {
  vec3 tint = vTint.rgb;
  // Ink has nothing in it that could burn.
  vec3 hot = mix(tint, kindle(tint), smoothstep(0.02, 0.12, max(tint.r, max(tint.g, tint.b))));
  float t = vPhase.x;
  float power = vPhase.y;
  if (vKind < 0.5) {
    vec3 stroke = brushRing(vAt, vPhase.z, vSize.z, min(1.0, t * 5.0), t, vSize.w);
    vec3 light = tint * stroke.x * 0.6 + mix(tint, hot, 0.45) * stroke.y * 0.9 + hot * stroke.z;
    paint(light * power, vTint.a * stroke.x * (1.0 - t));
  } else if (vKind < 1.5) {
    float l = length(vAt) / vSize.x;
    if (l > 1.0) discard;
    float reach = 0.25 + 0.75 * smoothstep(0.0, 0.07, t);
    float line = max(cracks(vAt, vSize.x, vSize.z, 9.0, 0.0, vSize.w), cracks(vAt, vSize.x * 0.94, vSize.z * 0.5, 17.0, 0.30, vSize.w + 0.37));
    float pit = (1.0 - smoothstep(0.08, 0.12, l + (texture2D(uNoise, vAt * 0.5 + vSize.w).r - 0.5) * 0.12));
    line = max(line, pit) * step(l, reach);
    float dust = pow(max(0.0, 1.0 - l), 1.6) * spread(texture2D(uNoise, vAt * 0.21 + vSize.w).r);
    float heat = exp(-t * 15.0);
    float left_ = 1.0 - smoothstep(0.5, 1.0, t);
    vec3 light = mix(vec3(0.008, 0.011, 0.018), mix(tint, hot, heat * 0.4) * power, heat) * line + tint * dust * heat * 0.4 * power;
    paint(light * left_, (line * 0.9 + dust * 0.36) * left_ * vTint.a);
  } else if (vKind < 2.5) {
    float l = length(vAt / vSize.xy);
    float soft = pow(max(0.0, 1.0 - l), 2.2);
    paint(tint * soft * power, vTint.a * soft);
  } else if (vKind > 6.5) {
    vec2 p = vAt / vSize.x;
    vec2 q = abs(p);
    float far = max(q.x, q.y);
    float near = min(q.x, q.y);
    float px = max(fwidth(p.x) + fwidth(p.y), 1e-4) * 0.7;
    float line = 1.0 - smoothstep(0.035, 0.035 + px, abs(far - 0.93));
    line = max(line, 1.0 - smoothstep(0.018, 0.018 + px, abs(far - 0.68)));
    // Teeth from the outer frame to the inner one, and a stone in each corner.
    float along = far == q.x ? p.y : p.x;
    float k = abs(fract(along * 5.0 + 0.5) - 0.5) * 2.0;
    float tooth = smoothstep(-px * 5.0, px * 5.0, (far - 0.70) / 0.2 - 0.15 - k * 0.95) * step(0.70, far) * step(far, 0.90) * step(near, 0.68);
    line = max(line, tooth * 0.85);
    line = max(line, 1.0 - smoothstep(0.045, 0.045 + px, max(abs(q.x - 0.80), abs(q.y - 0.80))));
    // The star of the drum in its middle, eight rays of it, and a ring that holds them.
    float l = length(p);
    float ray = abs(fract(atan(p.y, p.x) / 6.28318 * 8.0 + 0.5) - 0.5) * 2.0;
    line = max(line, smoothstep(-0.05, 0.05, 1.0 - l / 0.40 - ray * 1.15) * step(l, 0.45));
    line = max(line, 1.0 - smoothstep(0.016, 0.016 + px, abs(l - 0.52)));
    float grain = spread(texture2D(uNoise, vAt * 0.35 + vSize.w).r);
    float left_ = smoothstep(t * 1.2 - 0.25, t * 1.2 + 0.05, grain + 0.1);
    float opens = smoothstep(0.0, 0.06, t);
    float heat = exp(-t * 6.0);
    float bed = (1.0 - smoothstep(0.9, 1.0, far)) * 0.5;
    paint((mix(tint, hot, heat) * line * (0.35 + 1.5 * heat) + tint * bed * heat * 0.3) * power * left_ * opens, max(line, bed) * vTint.a * left_ * opens);
  } else if (vKind > 4.5) {
    float l = length(vAt);
    float px = max(fwidth(l), 1e-4);
    float half_ = vSize.z * 0.5;
    float turn = fract(atan(vAt.x, vAt.y) / 6.28318 + 1.0) * vSize.w;
    float wide = 6.28318 * l / vSize.w;                    // metres that one of them is long
    vec2 p = vec2((fract(turn) - 0.5) * wide, l - vPhase.z + half_);
    float thin = max(0.013, px * 0.6);                     // never thinner than a pixel
    // Two lines hold what is between them. The outer one is where it ends, so it is the stronger.
    float outer = 1.0 - smoothstep(thin * 1.5, thin * 1.5 + px, abs(p.y - half_));
    float inner = 1.0 - smoothstep(thin * 0.6, thin * 0.6 + px, abs(p.y + half_));
    float inside;
    if (vKind < 5.5) {
      float r = min(half_ * 0.62, wide * 0.3);
      float o = length(p);
      inside = max(1.0 - smoothstep(thin * 0.7, thin * 0.7 + px, abs(o - r)), 1.0 - smoothstep(r * 0.3, r * 0.3 + px, o));
      // From over one to under the next.
      vec2 q = vec2((fract(turn + 0.5) - 0.5) * wide, p.y);
      float slope = 2.0 * r / wide;
      float join = 1.0 - smoothstep(thin * 0.6, thin * 0.6 + px, abs(q.y + q.x * slope) / sqrt(1.0 + slope * slope));
      inside = max(inside, join * smoothstep(r - px, r + px, o));
    } else {
      // Pressed down outside and drawn inwards until nothing is left on the brush.
      float u = p.y / half_;
      float broad = 0.075 * smoothstep(-1.0, 0.3, u) * (1.0 - smoothstep(0.7, 1.0, u));
      float dab = (1.0 - smoothstep(broad, broad + px, abs(p.x))) * step(0.004, broad);
      float burnt = (1.0 - smoothstep(broad * 0.4, broad * 0.4 + px, abs(p.x))) * step(0.004, broad) * saturate(t * vSize.w - floor(turn));
      paint(mix(tint, hot, 0.4 * burnt) * burnt * power + ${WET_GLSL} * dab * vTint.a * 0.5, dab * vTint.a);
      return;
    }
    // They go out one after the other, and what is left is ink.
    float burns = saturate(t * vSize.w - floor(turn));
    float lit = max(max(outer, inner * 0.5) * mix(0.3, 1.0, burns), inside * mix(0.1, 0.8, burns));
    float cover = vTint.a * max(max(outer, inner), inside);
    // A shadow under it carries it on snow and on pale stone.
    float bed = vTint.a * 0.34 * (1.0 - smoothstep(half_ * 0.7, half_ + 0.1, abs(p.y)));
    paint(mix(tint, hot, 0.35 * outer) * lit * power + ${WET_GLSL} * cover * 0.4, max(cover, bed));
  } else if (vKind > 3.5) {
    float l = length(vAt);
    float long_ = vSize.z;
    float foot = vPhase.z - long_;
    float a = fract(atan(vAt.x, vAt.y) / 6.28318 + 1.0) * vSize.w;
    float half_ = 3.14159 / vSize.w * l;
    // Metres inside a tooth, which points outwards.
    float d = ((vPhase.z - l) / long_ - abs(fract(a) - 0.5) * 2.0) * half_ * long_ / length(vec2(half_, long_));
    d = min(d, l - foot);
    float px = fwidth(l);
    float line = 0.02 + long_ * 0.06;
    float rim = max(1.0 - smoothstep(line - px, line + px, abs(d - line)), 1.0 - smoothstep(line * 0.6 - px, line * 0.6 + px, abs(l - foot)));
    float inside = smoothstep(-px, px, d);
    // They go out one after the other, and what is left is ink.
    float burns = mix(0.14, 1.0, saturate(t * vSize.w - floor(a)));
    float edge = smoothstep(-line * 2.2, -line, d) * step(foot - line, l);
    vec3 light = (tint * (rim * 0.9 + inside * 0.28) + hot * rim * 0.25) * burns * power;
    float cover = vTint.a * max(max(rim, edge * 0.9), inside * 0.6);
    paint(${WET_GLSL} * cover + light, cover);
  } else {
    float u = vAt.y / vSize.y * 0.5 + 0.5;
    float v = abs(vAt.x) / vSize.x;
    float grain = spread(texture2D(uNoise, vec2(vAt.x * 0.9 + vSize.w, vAt.y * 0.07 - t * 0.2)).r);
    float taper = smoothstep(0.0, 0.5, u) * (1.0 - smoothstep(0.88, 1.0, u));
    float whole = smoothstep(t * 1.15 - 0.2, t * 1.15 + 0.15, grain + 0.2 * (u - 0.5)) * smoothstep(0.0, 0.04, vPhase.z - u);
    float core = exp(-pow(v / (0.10 + 0.12 * taper), 2.0));
    float wash = max(0.0, 1.0 - v) * grain;
    paint((hot * core * 1.1 + tint * wash * 0.5) * taper * whole * power, vTint.a * (core + wash) * taper * whole);
  }
}
`;

const LAYOUT = { aPlace: 4, aSize: 4, aTint: 4, aPhase: 3 };

export interface Mark extends Timed {
  kind: number;
  x: number;
  z: number;
  yaw: number;
  /** Half extents. A ring runs from `from` to `width`. */
  width: number;
  length: number;
  from: number;
  /** Thickness of a ring or a crack, in metres. */
  line: number;
  /** Share of its life in which a wake runs its length. */
  stroke: number;
  power: number;
  cover: number;
  readonly tint: Color;
  seed: number;
}

export class Marks {
  private readonly batch: LiveBatch;
  private readonly pool = new Pool<Mark>(36, () => ({
    born: 0, life: 1, kind: 0, x: 0, z: 0, yaw: 0, width: 1, length: 1, from: 0, line: 0.1, stroke: 0.4, power: 1, cover: 0.5, tint: new Color(), seed: 0,
  }));

  /** `order`: where warnings lie above everything of his, his marks lie beneath them. */
  constructor(ctx: Pick<RenderContext, 'scene'>, uniforms: Record<string, IUniform>, order: number = ORDER.mark) {
    this.batch = new LiveBatch(ctx.scene, {
      name: 'marks',
      shape: new PlaneGeometry(1, 1),
      material: effectMaterial('marks', { uNoise: uniforms.uNoise }, VERTEX, FRAGMENT),
      layout: LAYOUT,
      capacity: this.pool.items.length + 72,
      kept: this.pool.items.length + 30,
      order,
    });
  }

  /** Told wherever the ground breaks: when, where, and how far the cracks run. */
  breaks?: (now: number, x: number, z: number, radius: number) => void;

  add(kind: MarkKind, now: number, life: number, x: number, z: number, radius: number): Mark {
    if (kind === 'crack') this.breaks?.(now, x, z, radius);
    const mark = this.pool.take(now, life);
    mark.kind = KIND[kind];
    mark.x = x;
    mark.z = z;
    mark.yaw = 0;
    mark.width = mark.length = radius;
    mark.from = 0;
    mark.line = 0.1;
    mark.stroke = 0.4;
    mark.power = 1;
    mark.cover = 0.4;
    mark.seed = Math.random();
    return mark;
  }

  /** A pool of light for this frame only. */
  glow(x: number, z: number, radius: number, tint: Color, power: number, cover: number): void {
    this.write(KIND.glow, x, z, 0, radius, radius, 0, 0, tint, cover, 0, power, 0);
  }

  /** A painted ring for this frame only, or as much of it as `drawn` says. */
  circle(x: number, z: number, radius: number, line: number, seed: number, tint: Color, power: number, cover: number, drawn = 1): void {
    const bounds = radius * 1.02 + line * 1.8;
    this.write(KIND.ring, x, z, 0, bounds, bounds, line, seed, tint, cover, 0.2 * drawn, power, radius);
  }

  /** Broken ground for this frame only, open all the way and as bright as `power` says. It is always the same one, turned by `yaw`:
   * a seed does not reach every pixel quite alike, and what stands still for seconds would be dotted by it. */
  cracks(x: number, z: number, yaw: number, radius: number, line: number, tint: Color, power: number, cover: number): void {
    this.write(KIND.crack, x, z, yaw, radius, radius, line, 0, tint, cover, OPEN, power, 0);
  }

  /** A ring of teeth for this frame only, their points at `radius`, or of what stands for them. The share `left` of them still burns,
   * clockwise from `yaw`. */
  teeth(x: number, z: number, yaw: number, radius: number, long: number, count: number, tint: Color, power: number, cover: number, left = 1, band: Band = 'teeth'): void {
    this.write(KIND[band], x, z, yaw, radius + 0.1, radius + 0.1, long, count, tint, cover, left, power, radius);
  }

  /** A wake that stays where it is, for this frame only. */
  streak(x: number, z: number, yaw: number, width: number, length: number, seed: number, tint: Color, power: number, cover: number): void {
    this.write(KIND.wake, x, z, yaw, width, length, 0, Math.floor(seed * 9) * 0.37, tint, cover, 0.08, power, 1.2);
  }

  flush(now: number): void {
    for (const m of this.pool.items) {
      const t = progress(m, now);
      if (t < 0) continue;
      if (m.kind === KIND.ring) {
        const radius = lerp(m.from, m.width, easeOut(t, 2.6));
        const bounds = radius * 1.02 + m.line * 1.8;
        this.write(m.kind, m.x, m.z, 0, bounds, bounds, m.line, m.seed, m.tint, m.cover, t, m.power * (1 - t) ** 1.4, radius);
      } else {
        const power = m.kind === KIND.crack ? m.power : m.power * (1 - t) ** 2;
        this.write(m.kind, m.x, m.z, m.yaw, m.width, m.length, m.line, m.seed, m.tint, m.kind === KIND.crack ? m.cover : m.cover * (1 - t), t, power, (t / m.stroke) * 1.05);
      }
    }
    this.batch.flush();
  }

  private write(
    kind: number, x: number, z: number, yaw: number, width: number, length: number, line: number, seed: number,
    tint: Color, cover: number, t: number, power: number, radius: number,
  ): void {
    const { data } = this.batch;
    let i = this.batch.next();
    data[i++] = x;
    data[i++] = z;
    data[i++] = yaw;
    data[i++] = kind;
    data[i++] = width;
    data[i++] = length;
    data[i++] = line;
    data[i++] = seed;
    data[i++] = tint.r;
    data[i++] = tint.g;
    data[i++] = tint.b;
    data[i++] = cover;
    data[i++] = t;
    data[i++] = power;
    data[i++] = radius;
  }

  dispose(): void {
    this.batch.dispose();
  }
}
