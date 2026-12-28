/** Swords made of light: flat shapes of the three families that glow along their outline and are nearly hollow within. */
import { Color, type IUniform, type Vector3 } from 'three';
import type { BladeArchetype } from '../../game/types';
import { flatParts } from '../actors/living';
import type { AssetName, RenderContext } from '../contracts';
import { LiveBatch } from './batch';
import { Pool, progress, type Timed } from './pool';
import { effectMaterial, ORDER } from './shading';

const FAMILY: Record<BladeArchetype, number> = { slash: 0, pierce: 1, crush: 2 };

const VERTEX = /* glsl */ `
attribute float piece;   // the family this vertex belongs to
attribute vec4 aGrip;    // where the grip is, size
attribute vec4 aAlong;   // where the point looks, family
attribute vec4 aSide;    // where the edge looks, cover
attribute vec4 aTint;    // rgb times power, share of it that has come apart
varying vec3 vAt;
varying float vCover;
varying vec4 vTint;
void main() {
  float mine = step(abs(piece - aAlong.w), 0.5);
  vAt = vec3(position.x, uv);
  vCover = aSide.w;
  vTint = aTint;
  vec3 at = aGrip.xyz + (aSide.xyz * position.x + aAlong.xyz * position.y) * aGrip.w * mine;
  gl_Position = projectionMatrix * viewMatrix * vec4(at, 1.0);
}
`;

const FRAGMENT = /* glsl */ `
uniform float uNow;
varying vec3 vAt;   // across, along, and how deep: 0 on the outline, 1 within, -1 where its light ends
varying float vCover;
varying vec4 vTint;
void main() {
  // At the border of a triangle this can lie just outside what its corners say.
  float depth = clamp(vAt.z, -1.0, 1.0);
  float rim = depth > 0.0 ? pow(1.0 - depth, 1.5) : 0.0;
  float air = depth > 0.0 ? 0.0 : pow(1.0 + depth, 2.6) * 0.42;
  // Light runs up the body towards the point.
  float n = spread(texture2D(uNoise, vec2(vAt.x * 0.9, vAt.y * 0.35 - uNow * 1.1)).r);
  float gone = smoothstep(vTint.a * 1.25 - 0.25, vTint.a * 1.25, 1.0 - n * 0.6 - vAt.y * 0.25);
  float peak = max(max(vTint.r, max(vTint.g, vTint.b)), 1e-4);
  float body = depth > 0.0 ? 0.12 + 0.34 * n * n : 0.0;
  vec3 light = vTint.rgb * (rim * 0.9 + body + air) + kindle(vTint.rgb / peak) * peak * pow(rim, 3.0) * 0.55;
  paint(light * gone, vCover * (rim * 0.8 + body + air * 0.5) * gone);
}
`;

/** One that stays where it was left and fades. */
export interface Phantom extends Timed {
  archetype: BladeArchetype;
  size: number;
  x: number;
  y: number;
  z: number;
  /** Where its point looks, and across it where its edge does. */
  ax: number;
  ay: number;
  az: number;
  sx: number;
  sy: number;
  sz: number;
  power: number;
  cover: number;
  readonly tint: Color;
}

/** Whose shapes they have, how many are left behind at most, and how many are shown at a time besides. */
export interface Host {
  name: string;
  model: AssetName;
  left: number;
  shown: number;
}

const USUAL: Host = { name: 'phantoms', model: 'blades', left: 40, shown: 48 };

export class Phantoms {
  private readonly batch: LiveBatch;
  private readonly pool: Pool<Phantom>;

  constructor(ctx: Pick<RenderContext, 'scene' | 'assets'>, uniforms: Record<string, IUniform>, { left, model, name, shown }: Host = USUAL) {
    this.pool = new Pool<Phantom>(left, () => ({ born: 0, life: 1, archetype: 'pierce', size: 1, x: 0, y: 0, z: 0, ax: 0, ay: 1, az: 0, sx: 1, sy: 0, sz: 0, power: 1, cover: 0.3, tint: new Color() }));
    this.batch = new LiveBatch(ctx.scene, {
      name,
      shape: flatParts(ctx.assets.parts(model, 'ghosts')[0].geometry),
      material: effectMaterial('phantoms', { uNoise: uniforms.uNoise, uNow: uniforms.uNow }, VERTEX, FRAGMENT),
      layout: { aGrip: 4, aAlong: 4, aSide: 4, aTint: 4 },
      capacity: left + shown,
      order: ORDER.ribbon,
      reflect: true,
    });
  }

  /** Leaves one behind that fades within `life` seconds. */
  leave(now: number, life: number, archetype: BladeArchetype, grip: Vector3, along: Vector3, side: Vector3, size: number): Phantom {
    const p = this.pool.take(now, life);
    p.archetype = archetype;
    p.size = size;
    p.x = grip.x;
    p.y = grip.y;
    p.z = grip.z;
    p.ax = along.x;
    p.ay = along.y;
    p.az = along.z;
    p.sx = side.x;
    p.sy = side.y;
    p.sz = side.z;
    p.power = 1;
    p.cover = 0.3;
    return p;
  }

  /** For this frame only. `gone` is the share of it that has come apart. */
  show(archetype: BladeArchetype, grip: Vector3, along: Vector3, side: Vector3, size: number, tint: Color, power: number, cover: number, gone: number): void {
    this.write(archetype, size, grip.x, grip.y, grip.z, along.x, along.y, along.z, side.x, side.y, side.z, tint, power, cover, gone);
  }

  flush(now: number): void {
    for (const p of this.pool.items) {
      const t = progress(p, now);
      if (t < 0) continue;
      const left = 1 - t;
      this.write(p.archetype, p.size, p.x, p.y, p.z, p.ax, p.ay, p.az, p.sx, p.sy, p.sz, p.tint, p.power * left, p.cover * left, t);
    }
    this.batch.flush();
  }

  dispose(): void {
    this.batch.dispose();
  }

  private write(
    archetype: BladeArchetype, size: number, x: number, y: number, z: number, ax: number, ay: number, az: number, sx: number, sy: number, sz: number,
    { r, g, b }: Color, power: number, cover: number, gone: number,
  ): void {
    const { data } = this.batch;
    let i = this.batch.next();
    data[i++] = x;
    data[i++] = y;
    data[i++] = z;
    data[i++] = size;
    data[i++] = ax;
    data[i++] = ay;
    data[i++] = az;
    data[i++] = FAMILY[archetype];
    data[i++] = sx;
    data[i++] = sy;
    data[i++] = sz;
    data[i++] = cover;
    data[i++] = r * power;
    data[i++] = g * power;
    data[i++] = b * power;
    data[i] = gone;
  }
}
