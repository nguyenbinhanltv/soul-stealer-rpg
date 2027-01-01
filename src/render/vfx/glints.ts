/** Short light that faces the camera: crossed flashes, halos, thin rings, streaks and cuts. */
import { Color, PlaneGeometry, Vector3, type IUniform } from 'three';
import type { RenderContext } from '../contracts';
import { LiveBatch } from './batch';
import type { Depth } from './depth';
import { BUNDLES, BUNDLES_GLSL } from './hands';
import { clamp01, easeOut, lerp, smooth } from './math';
import { Pool, progress, type Timed } from './pool';
import { BRUSH_GLSL, effectMaterial, ORDER, WET_GLSL } from './shading';

/**
 * star   a long ray crossed by a short one
 * halo   a soft glow
 * ring   a circle painted with one brush stroke, opening or closing
 * comet  a streak that runs from one point to another, thick at its head
 * cut    a stroke that is widest in the middle, like a blade passing through
 *
 * and, for those who ask for ink:
 * brushed  a cut whose edges are ink, so it reads on snow as well as at night
 * drum     the star of a bronze drum with sawteeth around it, in ink and light
 * loop     a ring whose edges are ink
 *
 * and what has depth, see hands.ts: sheaf, dry, burst and bloom, and with the flag `shine` flower, pillar, dart and forked
 */
const KIND = { loop: -2, drum: -1, star: 0, halo: 1, ring: 2, comet: 3, cut: 4, brushed: 5, ...BUNDLES } as const;
export type GlintKind = keyof typeof KIND;

const VERTEX = /* glsl */ `
attribute vec4 aFrom;   // start or centre, half width or size
attribute vec4 aTo;     // end (or how much of a ring is painted, or how hot the heart of a star is), kind
attribute vec4 aTint;   // rgb, cover
attribute vec4 aPhase;  // progress, power, turn, seed
attribute vec3 aLine;   // head, tail (or ring radius, thickness), pull towards the eye
varying vec2 vAt;
varying vec4 vTint;
varying vec4 vPhase;
varying vec3 vLine;
varying float vKind;
varying float vExtra;   // share of a ring painted so far; heat of a star
void main() {
  vec4 a = viewMatrix * vec4(aFrom.xyz, 1.0);
  vec4 c = a;
  if (aTo.w > 2.5) {
    vec4 b = viewMatrix * vec4(aTo.xyz, 1.0);
    vec2 d = b.xy / min(b.z, -0.1) - a.xy / min(a.z, -0.1);
    float l = length(d);
    // Dividing by the negative depth flips the direction back.
    d = l > 1e-5 ? -d / l : vec2(1.0, 0.0);
    c = mix(a, b, position.x + 0.5);
    c.xy += vec2(-d.y, d.x) * (position.y * 2.0 * aFrom.w);
    vAt = vec2(position.x + 0.5, position.y * 2.0);
  } else {
    float s = sin(aPhase.z);
    float k = cos(aPhase.z);
    vAt = position.xy * 2.0;
    c.xy += vec2(vAt.x * k - vAt.y * s, vAt.x * s + vAt.y * k) * aFrom.w;
  }
  // Slides along the line of sight, so a flash inside a body is not buried by it.
  c.xyz *= 1.0 - aLine.z / max(length(c.xyz), 1.0);
  vTint = aTint;
  vPhase = aPhase;
  vLine = aLine;
  vKind = aTo.w;
  vExtra = aTo.x;
  gl_Position = projectionMatrix * c;
}
`;

const FRAGMENT = /* glsl */ `
varying vec2 vAt;
varying vec4 vTint;
varying vec4 vPhase;
varying vec3 vLine;
varying float vKind;
varying float vExtra;
${BRUSH_GLSL}
float ray(vec2 p, float reach, float width) {
  float x = max(0.0, 1.0 - abs(p.x) / reach);
  float w = width * x + 0.004;
  float off = p.y / w;
  return x * exp(-off * off);
}

void main() {
  vec3 tint = vTint.rgb;
  vec3 hot = kindle(tint);
  float power = vPhase.y;
  if (vKind < 0.5) {
    float l = length(vAt);
    float rays = ray(vAt, 1.0, 0.038) + ray(vAt.yx, 0.5, 0.042) * 0.8;
    float core = exp(-l * l * 70.0);
    float body = pow(max(0.0, 1.0 - l), 3.0);
    vec3 c = mix(tint, hot, exp(-l * l * 9.0) * vExtra);
    paint((c * (rays * 1.7 + core * 1.5) + tint * body * 0.35) * power, vTint.a * saturate(rays + body * 0.6) * saturate(power * power));
  } else if (vKind < 1.5) {
    float soft = pow(max(0.0, 1.0 - length(vAt)), 2.4);
    paint(tint * soft * power, vTint.a * soft * saturate(power));
  } else if (vKind < 2.5) {
    vec3 stroke = brushRing(vAt, vLine.x, vLine.y, vExtra, vPhase.x, vPhase.w);
    vec3 light = tint * stroke.x * 0.55 + mix(tint, hot, 0.6) * stroke.y * 0.95 + hot * stroke.z * 1.8;
    paint(light * power, vTint.a * stroke.x * saturate(power));
  } else {
    float span = max(vLine.x - vLine.y, 1e-3);
    float q = (vAt.x - vLine.y) / span;
    if (q <= 0.0 || q >= 1.0) discard;
    float swell = vKind < 3.5 ? pow(q, 0.8) * (1.0 - smoothstep(0.93, 1.0, q)) : pow(sin(3.14159 * q), 0.8);
    float grain = spread(texture2D(uNoise, vec2(vAt.x * 0.35 + vPhase.w, vAt.y * 0.22 + vPhase.w * 5.0)).r);
    float w = max(swell, 0.02);
    float off = vAt.y / w;
    off *= off;
    float core = exp(-off / 0.0576);
    float sheath = exp(-off / 0.3844) * (0.25 + 0.75 * grain);
    paint((hot * core * 1.9 + tint * sheath * 0.6) * swell * power, vTint.a * (core * 0.6 + sheath * 0.5) * swell * saturate(power));
  }
}
`;

/** Ink takes no light from its power: it covers as much as it is told to, and is still there when the light is spent. */
const INKED = /* glsl */ `
${FRAGMENT.replace('void main()', 'void lightOnly()')}
const vec3 WET = ${WET_GLSL};
/** Metres inside the casting, for a sign one metre across its half: twelve rays round a boss, a ring, teeth, and a ring again. */
float drum(vec2 p) {
  float l = length(p);
  float a = atan(p.y, p.x) / 6.28318;
  float ray = abs(fract(a * 12.0) - 0.5) * 2.0;
  float star = min((1.0 - (l - 0.15) / 0.40 - ray) * 0.2618 * max(l, 0.12), 0.56 - l);
  float tooth = abs(fract(a * 20.0 + 0.5) - 0.5) * 2.0;
  float saw = min((1.0 - (l - 0.70) / 0.18 - tooth) * 0.1571 * l, l - 0.70);
  return max(max(star, saw), 0.015 - min(abs(l - 0.63), abs(l - 0.95)));
}
#ifdef DEEP
${BUNDLES_GLSL}
#endif
void main() {
#ifdef DEEP
  if (vKind > 5.5) {
    if (vKind > 9.5) dart();
    else if (vKind > 8.5) forked();
    else if (vKind > 7.5) pillar();
    else if (vKind > 6.5) dragged();
    else sheaf();
    return;
  }
  if (vKind < -2.5) {
    if (vKind < -4.5) flower();
    else if (vKind < -3.5) bloom();
    else burst();
    return;
  }
#endif
  if (vKind > -0.5 && vKind < 4.5) {
    lightOnly();
    return;
  }
  vec3 tint = vTint.rgb;
  vec3 hot = kindle(tint);
  float t = vPhase.x;
  float power = vPhase.y;
  float dry = 1.0 - smoothstep(0.55, 1.0, t);
  if (vKind < -1.5) {
    vec3 stroke = brushRing(vAt, vLine.x, vLine.y, vExtra, 0.0, vPhase.w);
    float cover = vTint.a * min(1.0, stroke.x * 1.6) * dry;
    paint(WET * cover + (mix(tint, hot, 0.6) * stroke.y * stroke.y * 1.1 + hot * stroke.z) * power, max(cover, stroke.y * saturate(power) * 0.6));
    return;
  }
  if (vKind < 0.0) {
    float d = drum(vAt);
    float px = fwidth(d);
    float opens = smoothstep(0.0, 0.1, t * 1.4 + 0.1 - length(vAt) * 0.12);
    float body = smoothstep(-0.055, -0.02, d) * opens;
    float cast_ = smoothstep(-px, px, d) * opens;
    float wash = (1.0 - smoothstep(0.55, 1.0, length(vAt))) * opens;
    vec3 light = mix(tint, hot, 0.35 * smoothstep(0.0, 0.05, d)) * cast_ * power;
    float cover = vTint.a * max(body, wash * 0.45) * dry;
    paint(WET * cover + light, max(cover, cast_ * saturate(power) * 0.5));
    return;
  }
  float span = max(vLine.x - vLine.y, 1e-3);
  float q = (vAt.x - vLine.y) / span;
  if (q <= 0.0 || q >= 1.0) discard;
  float swell = pow(sin(3.14159 * q), 0.8);
  float grain = spread(texture2D(uNoise, vec2(vAt.x * 0.35 + vPhase.w, vAt.y * 0.22 + vPhase.w * 5.0)).r);
  float off = vAt.y / max(swell, 0.02);
  off *= off;
  float body = smoothstep(1.0, 0.45, off + 0.35 * (1.0 - grain)) * smoothstep(0.0, 0.12, swell);
  float core = exp(-off / 0.012);
  float sheath = exp(-off / 0.075) * (0.35 + 0.65 * grain);
  float cover = vTint.a * body * dry;
  paint(WET * cover + (hot * core * 1.9 + tint * sheath * 0.8) * swell * power, max(cover, core * saturate(power) * 0.6));
}
`;

const LAYOUT = { aFrom: 4, aTo: 4, aTint: 4, aPhase: 4, aLine: 3 };

export interface Glint extends Timed {
  kind: number;
  /** World positions, or offsets from `follow` when that is set. */
  readonly from: Vector3;
  readonly to: Vector3;
  follow: Vector3 | null;
  /** Half size of a star, halo or the final radius of a ring; half width of a streak. */
  size: number;
  /** Radius a ring starts from. */
  start: number;
  /** Thickness of a ring in metres, and the share of its life in which it is painted. */
  line: number;
  stroke: number;
  /** How far the heart of a star burns away from its tint: 1 for a flash, less where the colour itself is the message. */
  heat: number;
  turn: number;
  power: number;
  cover: number;
  pull: number;
  readonly tint: Color;
  seed: number;
}

export class Glints {
  private readonly batch: LiveBatch;
  private readonly pool = new Pool<Glint>(144, () => ({
    born: 0, life: 1, kind: 0, from: new Vector3(), to: new Vector3(), follow: null, size: 1, start: 0, line: 0.03, stroke: 0.4, heat: 1, turn: 0, power: 1, cover: 0.3, pull: 0.5, tint: new Color(), seed: 0,
  }));

  /** `inked`: the kinds that are drawn in ink are wanted as well. `depth`: and those that need it. */
  constructor(ctx: Pick<RenderContext, 'scene'>, uniforms: Record<string, IUniform>, inked = false, depth?: Depth) {
    const material = effectMaterial('glints', { uNoise: uniforms.uNoise }, VERTEX, inked ? INKED : FRAGMENT);
    this.batch = new LiveBatch(ctx.scene, {
      name: 'glints',
      shape: new PlaneGeometry(1, 1),
      material: depth?.wears(material) ?? material,
      layout: LAYOUT,
      capacity: this.pool.items.length + 12,
      kept: this.pool.items.length + 4,
      order: ORDER.glint,
    });
  }

  add(kind: GlintKind, now: number, life: number, x: number, y: number, z: number, size: number): Glint {
    const glint = this.pool.take(now, life);
    glint.kind = KIND[kind];
    glint.from.set(x, y, z);
    glint.to.set(x, y, z);
    glint.follow = null;
    glint.size = size;
    glint.start = 0;
    glint.line = 0.03;
    glint.stroke = 0.4;
    glint.heat = 1;
    glint.turn = 0;
    glint.power = 1;
    glint.cover = 0.25;
    glint.pull = 0.5;
    glint.seed = Math.random();
    return glint;
  }

  /** A halo or star for this frame only. */
  draw(kind: 'halo' | 'star', at: Vector3, size: number, turn: number, tint: Color, power: number, cover: number, pull: number): void {
    this.write(KIND[kind], at.x, at.y, at.z, 1, at.y, at.z, size, tint, cover, 0, power, turn, 0, 0, 0, pull);
  }

  /** A cut that stays where it is, for this frame only. */
  line(from: Vector3, to: Vector3, width: number, tint: Color, power: number, cover: number, pull: number): void {
    this.write(KIND.cut, from.x, from.y, from.z, to.x, to.y, to.z, width, tint, cover, 0, power, 0, 0, 1, 0, pull);
  }

  flush(now: number): void {
    for (const g of this.pool.items) {
      const t = progress(g, now);
      if (t < 0) continue;
      const ox = g.follow ? g.follow.x : 0;
      const oy = g.follow ? g.follow.y : 0;
      const oz = g.follow ? g.follow.z : 0;
      let size = g.size;
      let power = g.power * (1 - t) ** 1.6;
      let head = 0;
      let tail = 0;
      let extra = g.heat;
      if (g.kind === KIND.star) size *= 0.5 + 0.5 * easeOut(t * 3.5);
      else if (g.kind === KIND.halo) size *= 0.85 + 0.3 * t;
      else if (g.kind === KIND.drum) size *= 0.8 + 0.2 * easeOut(t * 5);
      // Both of these come and go by themselves.
      else if (g.kind === KIND.burst || g.kind === KIND.bloom) power = g.power;
      else if (g.kind === KIND.flower) {
        power = g.power;
        head = g.line;
      }
      else if (g.kind === KIND.ring || g.kind === KIND.loop) {
        const closing = g.start > g.size;
        const radius = lerp(g.start, g.size, closing ? t * t : easeOut(t, 2.8));
        size = radius * 1.02 + g.line * 1.6;
        head = radius / size;
        tail = g.line / size;
        extra = closing ? 1 : easeOut(t / g.stroke, 1.6);
        // A closing ring gathers strength; an opening one spends it.
        power = closing ? g.power * smooth(0, 0.5, t) * (1 - smooth(0.88, 1, t)) : g.power * (1 - t) ** 1.3;
      } else {
        head = easeOut(t / 0.42, 2.2);
        tail = clamp01((t - 0.16) / 0.84) ** 1.5;
        power = g.kind === KIND.pillar || g.kind === KIND.forked ? g.power : g.power * (1 - smooth(0.55, 1, t));
      }
      const streak = g.kind >= KIND.comet;
      this.write(
        g.kind, ox + g.from.x, oy + g.from.y, oz + g.from.z, streak ? ox + g.to.x : extra, oy + g.to.y, oz + g.to.z,
        size, g.tint, g.cover, t, power, g.turn, g.seed, head, tail, g.pull,
      );
    }
    this.batch.flush();
  }

  private write(
    kind: number, ax: number, ay: number, az: number, bx: number, by: number, bz: number, size: number,
    tint: Color, cover: number, t: number, power: number, turn: number, seed: number, head: number, tail: number, pull: number,
  ): void {
    const { data } = this.batch;
    let i = this.batch.next();
    data[i++] = ax;
    data[i++] = ay;
    data[i++] = az;
    data[i++] = size;
    data[i++] = bx;
    data[i++] = by;
    data[i++] = bz;
    data[i++] = kind;
    data[i++] = tint.r;
    data[i++] = tint.g;
    data[i++] = tint.b;
    data[i++] = cover;
    data[i++] = t;
    data[i++] = power;
    data[i++] = turn;
    data[i++] = seed;
    data[i++] = head;
    data[i++] = tail;
    data[i++] = pull;
  }

  dispose(): void {
    this.batch.dispose();
  }
}
