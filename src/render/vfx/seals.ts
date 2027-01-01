/**
 * The face of a bronze drum drawn in light: a star, rings, birds in flight and
 * sawteeth. It stands behind the fan as a formation, lies under the blade wheel,
 * and is stamped into the ground where a heavy blade lands. Its rings turn
 * against each other, and it opens from the star outwards.
 */
import { Color, type IUniform, type Mesh, type MeshStandardMaterial } from 'three';
import { flatParts } from '../actors/living';
import type { RenderContext } from '../contracts';
import { LiveBatch } from './batch';
import { Depth, DEPTH_GLSL } from './depth';
import { easeOut, smooth } from './math';
import { SealPrint } from './sealPrint';
import { Pool, progress, whose, type Timed } from './pool';
import { effectMaterial, INK, ORDER } from './shading';

const INK_GLSL = `vec3(${INK.toArray().map((v) => v.toFixed(4)).join()})`;

const VERTEX = /* glsl */ `
uniform vec4 uPrintWindow;
attribute float piece;  // the ring, from the star outwards
attribute vec4 aPlace;  // centre, radius
attribute vec4 aFacing; // heading, how far it looks up, turn, how far it has opened; beyond 1 it falls to dust
attribute vec4 aTint;   // rgb times power, cover
attribute float aFrom;  // it is drawn from this share of its radius outwards
varying vec2 vUv;
varying vec2 vAt;
varying vec4 vTint;
varying float vFrom;
varying vec2 vHere;     // how far this ring has opened, how much of it is dust
varying float vBehind;  // seen from behind it leaves its middle free, for that is where he stands
#ifdef DEEP
varying vec2 vGround;
#endif
void main() {
  float way = piece < 0.5 ? 1.0 : piece < 1.5 ? -1.5 : piece < 2.5 ? 0.6 : -0.35;
  float a = aFacing.z * way;
  float open = smoothstep(piece * 0.16, piece * 0.16 + 0.5, aFacing.w);
  vec2 p = mat2(cos(a), sin(a), -sin(a), cos(a)) * position.xy * aPlace.w * mix(0.72, 1.0, open);
  vec2 yaw = vec2(sin(aFacing.x), cos(aFacing.x));
  vec3 facing = vec3(yaw.x * cos(aFacing.y), sin(aFacing.y), yaw.y * cos(aFacing.y));
  vec3 right = vec3(yaw.y, 0.0, -yaw.x);
  vUv = (uv - uPrintWindow.xy) * uPrintWindow.zw;
  vAt = position.xy;
  vTint = aTint;
  vFrom = aFrom;
  vHere = vec2(open, max(0.0, aFacing.w - 1.0));
  vBehind = smoothstep(0.05, 0.55, -dot(facing, normalize(cameraPosition - aPlace.xyz)));
  gl_Position = projectionMatrix * viewMatrix * vec4(aPlace.xyz + right * p.x + cross(facing, right) * p.y, 1.0);
#ifdef DEEP
  // The star alone, without a ring round it.
  if (aFrom > 1.5) {
    if (piece > 0.5) gl_Position = vec4(0.0, 0.0, -2.0, 1.0);
  }
  // Only a face that lies flat gives way to feet.
  vGround = aFacing.y > 1.5 ? (aPlace.xyz + right * p.x + cross(facing, right) * p.y).xz : vec2(1e4);
#endif
}
`;

const FRAGMENT = /* glsl */ `
uniform sampler2D uPicture;
uniform float uNow;
varying vec2 vUv;
varying vec2 vAt;
varying vec4 vTint;
varying float vFrom;
varying vec2 vHere;
varying float vBehind;
#ifdef DEEP
varying vec2 vGround;
${DEPTH_GLSL}
/** The face as cast bronze: dark, with light along the edges of what stands out of it, and most of that near its star. */
void cast_(float mark, float left_) {
  float line = smoothstep(0.35, 0.85, mark);
  float edge = edgeOf(line, texture2D(uPicture, vUv, 3.6).r);
  float far = length(vAt);
  float n = spread(texture2D(uNoise, vAt * 0.9 + vec2(uNow * 0.04, -uNow * 0.02)).r);
  float peak = max(max(vTint.r, max(vTint.g, vTint.b)), 1e-4);
  float focus = mix(1.0, 0.24, smoothstep(0.12, 0.8, far));
  vec3 rim = mix(vTint.rgb, uCoreColor * peak, 0.55 * (1.0 - smoothstep(0.0, 0.32, far)));
  left_ *= groundLeft(vGround) * inkLeft(vHere.y, n);
  // Worn where the hand of the caster has been, so that no two arcs of a ring are quite alike.
  vec3 light = rim * edge * focus * (0.5 + 0.75 * n) * uRimIntensity;
  float cover = line * vTint.a;
  paint((${INK_GLSL} * cover + vTint.rgb * line * 0.045 * vTint.a + light) * left_, cover * left_);
}
/** Fourteen blades with their points outwards, as many as the star in the middle of the drum has: a dark body, bright edges, and a ridge. */
void blades() {
  float l = length(vAt) * 2.9;
  float a = atan(vAt.y, vAt.x) / 6.28318 * 14.0;
  float off = abs(fract(a) - 0.5) * 6.28318 / 14.0 * l;
  float reach = mod(floor(a), 2.0) < 0.5 ? 1.0 : 0.7;
  float x = l / reach;
  if (x >= 1.0) discard;
  float body = 0.062 * smoothstep(0.02, 0.30, x) * pow(1.0 - x, 0.65) - off;
  float px = max(fwidth(l), 1e-4);
  float inside = smoothstep(0.0, px, body);
  float edge = inside * (1.0 - smoothstep(px, px * 2.2 + 0.004, body));
  float ridge = inside * (1.0 - smoothstep(px * 0.4, px * 1.4, off));
  float n = spread(texture2D(uNoise, vAt * 1.7 + vec2(uNow * 0.05, 0.0)).r);
  float left_ = vHere.x * groundLeft(vGround) * inkLeft(vHere.y, n);
  float cover = inside * vTint.a;
  vec3 light = mix(vTint.rgb, uCoreColor * max(vTint.g, vTint.b), 0.45 * x) * (edge * (0.55 + 0.6 * n) + ridge * 0.45);
  paint((${INK_GLSL} * cover + light) * left_, cover * left_);
}
#endif
void main() {
  float mark = texture2D(uPicture, vUv).r;
  if (vFrom > 0.0) mark *= smoothstep(vFrom - 0.02, vFrom + 0.005, length(vAt));
#ifdef DEEP
  if (vFrom > 1.5) {
    blades();
    return;
  }
  if (vFrom > -0.5) {
    cast_(mark, vHere.x * mix(1.0, 0.12 + 0.88 * smoothstep(0.60, 0.74, length(vAt)), vBehind));
    return;
  }
#endif
  float line = smoothstep(0.35, 0.85, mark);
  // Light that breathes, so it is never a printed picture.
  float n = spread(texture2D(uNoise, vAt * 0.38 + vec2(uNow * 0.05, -uNow * 0.03)).r);
  float peak = max(max(vTint.r, max(vTint.g, vTint.b)), 1e-4);
  vec3 light = vTint.rgb * (mark * 0.35 + line * (0.35 + 0.75 * n)) + kindle(vTint.rgb / peak) * peak * line * n * 0.35;
  float here = vHere.x * smoothstep(vHere.y * 1.3 - 0.3, vHere.y * 1.3, 1.0 - n * 0.75);
  here *= mix(1.0, 0.12 + 0.88 * smoothstep(0.60, 0.74, length(vAt)), vBehind);
  paint(light * here, vTint.a * (line * 0.7 + mark * 0.2) * here);
}
`;

/** In place of `from`: the whole face, and in plain light even where others are of bronze. That of a rival is a warning. */
export const WARNS = -1;
/** In place of `from`, and only with depth: the star in the middle as fourteen blades, and nothing round it. A drum with its rings belongs to arrays. */
export const STAR = 2;

export interface Stamp extends Timed {
  x: number;
  y: number;
  z: number;
  radius: number;
  yaw: number;
  /** 0 stands upright, a quarter turn lies flat. */
  tilt: number;
  /** Radians it turns in its life. */
  turn: number;
  power: number;
  cover: number;
  /** Only what lies beyond this share of its radius is drawn: 0 is the whole face, 0.6 the birds and the sawteeth. Or `WARNS` or `STAR`. */
  from: number;
  own: boolean;
  readonly tint: Color;
}

/** Seconds that are left to one when another comes down on it. */
const YIELD = 0.22;

export class Seals {
  private readonly batch: LiveBatch;
  private readonly print: SealPrint;
  private readonly pool = new Pool<Stamp>(8, () => ({ born: 0, life: 1, x: 0, y: 0, z: 0, radius: 1, yaw: 0, tilt: 0, turn: 0, power: 1, cover: 0.4, from: 0, own: true, tint: new Color() }));

  /** `depth`: the switch and the values that it shares with others. Without it a face stays as it was. */
  constructor(ctx: Pick<RenderContext, 'scene' | 'assets'>, uniforms: Record<string, IUniform>, depth = new Depth()) {
    const drum = ctx.assets.parts('blades', 'seal')[0] as Mesh<Mesh['geometry'], MeshStandardMaterial>;
    this.print = SealPrint.take(drum.material.map, drum.geometry.getAttribute('uv'));
    this.batch = new LiveBatch(ctx.scene, {
      name: 'seals',
      shape: flatParts(drum.geometry),
      material: depth.wears(effectMaterial('seals', { uNoise: uniforms.uNoise, uNow: uniforms.uNow, uPicture: this.print.picture, uPrintWindow: this.print.trim, ...depth.uniforms }, VERTEX, FRAGMENT)),
      layout: { aPlace: 4, aFacing: 4, aTint: 4, aFrom: 1 },
      capacity: this.pool.items.length + 4,
      kept: this.pool.items.length + 1,
      order: ORDER.seal,
      reflect: true,
    });
  }

  /** One that lies on the ground, opens at once and burns out. Where it comes down on another, that one gives way, but his own never does to somebody else's. */
  stamp(now: number, life: number, x: number, z: number, radius: number): Stamp {
    for (const s of this.pool.items) {
      if (s.own && !whose.own) continue;
      if (progress(s, now) >= 0 && Math.hypot(s.x - x, s.z - z) < Math.max(s.radius, radius)) s.life = Math.min(s.life, now - s.born + YIELD);
    }
    const stamp = this.pool.take(now, life);
    Object.assign(stamp, { x, y: 0.05, z, radius, yaw: Math.random() * 6.28, tilt: Math.PI / 2, turn: 0.5, power: 1, cover: 0.4, from: 0, own: whose.own });
    return stamp;
  }

  /** For this frame only. `from`: the share of its radius from which outwards it is drawn, or `WARNS`. */
  show(x: number, y: number, z: number, radius: number, yaw: number, tilt: number, turn: number, open: number, { r, g, b }: Color, power: number, cover: number, from = 0): void {
    const { data } = this.batch;
    let i = this.batch.next();
    data[i++] = x;
    data[i++] = y;
    data[i++] = z;
    data[i++] = radius;
    data[i++] = yaw;
    data[i++] = tilt;
    data[i++] = turn;
    data[i++] = open;
    data[i++] = r * power;
    data[i++] = g * power;
    data[i++] = b * power;
    data[i++] = cover;
    data[i] = from;
  }

  flush(now: number): void {
    for (const s of this.pool.items) {
      const t = progress(s, now);
      if (t < 0) continue;
      const left = 1 - t;
      const open = Math.min(1, t * 7 + 0.35) + smooth(0.35, 1, t);
      this.show(s.x, s.y, s.z, s.radius * (0.55 + 0.45 * easeOut(t * 4)), s.yaw, s.tilt, s.turn * easeOut(t, 2), open, s.tint, s.power * left, s.cover * left, s.from);
    }
    this.batch.flush();
  }

  dispose(): void {
    this.batch.dispose();
    this.print.release();
  }
}
