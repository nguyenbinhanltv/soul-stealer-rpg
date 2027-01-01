/**
 * Stone that has given under a blow: the floor stays what it is, and a map of broken pieces, see scripts/blender/heavy, says which way each
 * of them now faces. So it is the light of the place that draws the cracks, a pale edge on the one side and a shadow on the other.
 */
import { PlaneGeometry, type Color, type IUniform, type Texture } from 'three';
import type { RenderContext } from '../contracts';
import { RingBatch } from './batch';
import { effectMaterial, ORDER } from './shading';

/** Which quarter of the map, how many metres it shows, and where in it the blow is. */
export type Break = { readonly cell: readonly [number, number]; readonly size: readonly [number, number]; readonly at: readonly [number, number] };

const VERTEX = /* glsl */ `
attribute float aSlot;
attribute vec4 aFrom;  // position, birth
attribute vec4 aLies;  // sine and cosine of its way, life, how much of it is seen
attribute vec4 aSize;  // metres, where the blow is
attribute vec4 aCell;  // quarter of the map, mirrored, seconds until all of it has given
attribute vec3 aTint;
uniform float uNow;
varying vec2 vUv;
varying vec4 vLies;
varying vec4 vCell;
varying vec2 vFar;
varying vec2 vWorld;
varying vec3 vTint;
varying float vAge;
varying float vLeft;
void main() {
  float age = uNow - aFrom.w;
  if (age < 0.0 || age >= aLies.z) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    return;
  }
  vec2 q = (uv - aSize.zw) * aSize.xy;
  q.y *= aCell.z;
  vec3 at = aFrom.xyz + vec3(aLies.x, 0.0, aLies.y) * q.x + vec3(aLies.y, 0.0, -aLies.x) * q.y;
  vUv = uv;
  vLies = aLies;
  vCell = aCell;
  vFar = (uv - aSize.zw) * aSize.xy / max(aSize.x, aSize.y);
  vWorld = at.xz;
  vTint = aTint;
  vAge = age;
  vLeft = 1.0 - smoothstep(0.55, 1.0, age / aLies.z);
  gl_Position = projectionMatrix * viewMatrix * vec4(at, 1.0);
  vec4 nearer = projectionMatrix * viewMatrix * vec4(at + normalize(cameraPosition - at) * 0.12, 1.0);
  gl_Position.z = nearer.z / nearer.w * gl_Position.w;
}
`;

const FRAGMENT = /* glsl */ `
uniform sampler2D uBroken;
uniform sampler2D uPress;
uniform bool uCut;
uniform vec3 uKey;
uniform vec3 uKeyDir;
uniform vec3 uHemi;
varying vec2 vUv;
varying vec4 vLies;
varying vec4 vCell;
varying vec2 vFar;
varying vec2 vWorld;
varying vec3 vTint;
varying float vAge;
varying float vLeft;
void main() {
  vec2 at = clamp(vUv, 0.004, 0.996);
  vec2 cell = vec2(at.x, 1.0 - at.y);
  vec2 sheet = (vCell.xy + cell) * 0.5;
  vec4 map;
  if (uCut && vCell.y > 0.5) map = texture2D(uPress, cell);
  else map = texture2D(uBroken, vec2(sheet.x, uCut ? cell.y : sheet.y));
  float worn = texture2D(uNoise, vWorld * 0.31).r;
  // It runs outwards faster than one can see, and in the end it closes piece by piece instead of fading.
  float here = 1.0 - smoothstep(-0.05, 0.0, length(vFar) - 0.8 * (0.25 + vAge / vCell.w));
  here *= smoothstep(0.0, 0.18, vLeft * 1.18 - spread(worn)) * vLies.w;
  vec2 edge = smoothstep(vec2(0.0), vec2(0.05), at) * smoothstep(vec2(0.0), vec2(0.05), 1.0 - at);
  here *= edge.x * edge.y;
  if (here < 0.01) discard;
  vec2 slope = map.rg * 2.0 - 1.0;
  slope.y *= vCell.z;
  vec3 n = vec3(vLies.x * slope.x + vLies.y * slope.y, 0.0, vLies.y * slope.x - vLies.x * slope.y);
  n.y = sqrt(max(0.02, 1.0 - dot(n, n)));
  float open = map.a;
  float flat_ = max(0.12, uKeyDir.y);
  // Stone against the whole floor beside it, both in the same light.
  vec3 whole = uKey * 0.8 * flat_ + uHemi * 0.46;
  vec3 lit = uKey * 0.8 * saturate(dot(n, uKeyDir)) * mix(0.25, 1.0, open) + uHemi * (0.32 + 0.14 * n.y) * open;
  vec3 share = mix(vec3(1.0), lit / max(whole, vec3(1e-3)) * (map.b * 2.0), here);
  float darker = 1.0 - min(1.0, dot(share, vec3(0.3333)));
  paint(max(share - 1.0, vec3(0.0)) * vTint * whole, darker * 0.94);
}
`;

const LAYOUT = { aFrom: 4, aLies: 4, aSize: 4, aCell: 4, aTint: 3, aSlot: 1 };

export type Gives = { way: number; size: number; life: number; delay?: number; share?: number; flip?: boolean; within?: number; tint: Color };

export class Broken<K extends string = string> {
  private readonly batch: RingBatch;
  private readonly map: IUniform<Texture | null> = { value: null };
  private readonly press: IUniform<Texture | null> = { value: null };
  private readonly cut = { value: false };
  private now = 0;

  constructor(ctx: Pick<RenderContext, 'scene'>, { uNoise, uNow, uKey, uKeyDir, uHemi }: Record<string, IUniform>, private readonly breaks: Readonly<Record<K, Break>>, capacity = 24) {
    this.batch = new RingBatch(ctx.scene, {
      name: 'broken',
      shape: new PlaneGeometry(1, 1),
      material: effectMaterial('broken', { uNoise, uNow, uKey, uKeyDir, uHemi, uBroken: this.map, uPress: this.press, uCut: this.cut }, VERTEX, FRAGMENT),
      layout: LAYOUT,
      capacity,
      order: ORDER.scar,
    });
  }

  wear(map: Texture, press?: Texture) {
    this.map.value = map;
    this.press.value = press ?? map;
    this.cut.value = !!press;
  }
  setTime(now: number) {
    this.now = now;
  }
  /** `way`: where the force went. `within`: seconds until all of it has given. */
  add(kind: K, x: number, z: number, { way, size, life, delay = 0, share = 1, flip = false, within = 0.05, tint }: Gives) {
    const { cell, size: [long, wide], at } = this.breaks[kind];
    const { data } = this.batch;
    let i = this.batch.next(this.now + delay + life);
    for (const value of [x, 0.02, z, this.now + delay, Math.sin(way), Math.cos(way), life, share, long * size, wide * size, ...at, ...cell, flip ? -1 : 1, within, tint.r, tint.g, tint.b]) data[i++] = value;
  }
  flush() {
    this.batch.flush(this.now);
  }
  dispose() {
    this.batch.dispose();
  }
}
