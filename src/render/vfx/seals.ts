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
import { easeOut, smooth } from './math';
import { Pool, progress, whose, type Timed } from './pool';
import { effectMaterial, ORDER } from './shading';

const VERTEX = /* glsl */ `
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
void main() {
  float way = piece < 0.5 ? 1.0 : piece < 1.5 ? -1.5 : piece < 2.5 ? 0.6 : -0.35;
  float a = aFacing.z * way;
  float open = smoothstep(piece * 0.16, piece * 0.16 + 0.5, aFacing.w);
  vec2 p = mat2(cos(a), sin(a), -sin(a), cos(a)) * position.xy * aPlace.w * mix(0.72, 1.0, open);
  vec2 yaw = vec2(sin(aFacing.x), cos(aFacing.x));
  vec3 facing = vec3(yaw.x * cos(aFacing.y), sin(aFacing.y), yaw.y * cos(aFacing.y));
  vec3 right = vec3(yaw.y, 0.0, -yaw.x);
  vUv = uv;
  vAt = position.xy;
  vTint = aTint;
  vFrom = aFrom;
  vHere = vec2(open, max(0.0, aFacing.w - 1.0));
  vBehind = smoothstep(0.05, 0.55, -dot(facing, normalize(cameraPosition - aPlace.xyz)));
  gl_Position = projectionMatrix * viewMatrix * vec4(aPlace.xyz + right * p.x + cross(facing, right) * p.y, 1.0);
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
void main() {
  float mark = texture2D(uPicture, vUv).r;
  if (vFrom > 0.0) mark *= smoothstep(vFrom - 0.02, vFrom + 0.005, length(vAt));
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
  /** Only what lies beyond this share of its radius is drawn: 0 is the whole face, 0.6 the birds and the sawteeth. */
  from: number;
  own: boolean;
  readonly tint: Color;
}

/** Seconds that are left to one when another comes down on it. */
const YIELD = 0.22;

export class Seals {
  private readonly batch: LiveBatch;
  private readonly pool = new Pool<Stamp>(8, () => ({ born: 0, life: 1, x: 0, y: 0, z: 0, radius: 1, yaw: 0, tilt: 0, turn: 0, power: 1, cover: 0.4, from: 0, own: true, tint: new Color() }));

  constructor(ctx: Pick<RenderContext, 'scene' | 'assets'>, uniforms: Record<string, IUniform>) {
    const drum = ctx.assets.parts('blades', 'seal')[0] as Mesh<Mesh['geometry'], MeshStandardMaterial>;
    this.batch = new LiveBatch(ctx.scene, {
      name: 'seals',
      shape: flatParts(drum.geometry),
      material: effectMaterial('seals', { uNoise: uniforms.uNoise, uNow: uniforms.uNow, uPicture: { value: drum.material.map } }, VERTEX, FRAGMENT),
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

  /** For this frame only. `from`: the share of its radius from which outwards it is drawn. */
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
  }
}
