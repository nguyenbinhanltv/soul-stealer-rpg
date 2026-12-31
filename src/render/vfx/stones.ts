/**
 * Hewn stones that an array master has stand up out of the ground and sends back into it. They come from below: what is still under the
 * floor is not seen, and nothing about them fades. On the front of a tall one there is the same carving as in the floor, and the light that
 * wells up at its foot shines on it from below.
 *
 * They are told anew for every frame, and drawn beneath every warning, whatever lies behind them.
 */
import { FrontSide, PlaneGeometry, Vector3, type Color, type IUniform, type Texture } from 'three';
import type { RenderContext } from '../contracts';
import { LOCAL_LIGHT_GLSL } from '../stylized';
import { LiveBatch } from './batch';
import { shapes, type Shape } from './rocks';
import { effectMaterial, ORDER } from './shading';

/** Low ones for a rim, two that are tall, and pieces that broke out of the ground. Each is 1 m long, high and deep, and stands on its foot. */
const HEWN: readonly Shape[] = [
  ...[5, 19, 33].map((seed) => ({ cuts: 9, half: [0.5, 0.5, 0.5], seed, far: [0.84, 0.97] }) as const),
  ...[61, 74].map((seed) => ({ cuts: 7, half: [0.5, 0.5, 0.5], seed, far: [0.88, 0.98] }) as const),
  ...[7, 23, 52, 88].map((seed) => ({ cuts: 9, half: [0.5, 0.5, 0.5], seed, level: true, far: [0.58, 0.9] }) as const),
];
/** The first of every kind, and how many there are. */
const KINDS = { low: [0, 3], tall: [3, 2], broken: [5, 4] } as const;

const VERTEX = /* glsl */ `
attribute vec4 aAt;    // place of its foot, yaw
attribute vec4 aSize;  // length, height, depth, which of the shapes
attribute vec4 aTint;  // rgb of the light at its foot, and how strong
attribute vec4 aMore;  // how light the stone is, how far it leans outwards, light in its carving, seed
attribute vec3 aFace;
varying vec3 vNormalW;
varying vec3 vWorld;
varying vec4 vTint;
varying vec4 vMore;
varying vec4 vStone;
varying vec3 vFront;
void main() {
  if (aFace.x != aSize.w) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    return;
  }
  float s = sin(aAt.w), c = cos(aAt.w), ls = sin(aMore.y), lc = cos(aMore.y);
  vec3 p = (position + vec3(0.0, 0.5, 0.0)) * aSize.xyz;
  vec3 n = normalize(normal / aSize.xyz);
  vFront = vec3(position.x + 0.5, position.y + 0.5, abs(normal.z));
  vStone = vec4(p + aMore.w * 7.0, aFace.z * min(aSize.x, min(aSize.y, aSize.z)));
  // Its z looks outwards.
  p = vec3(p.x, p.y * lc - p.z * ls, p.y * ls + p.z * lc);
  n = vec3(n.x, n.y * lc - n.z * ls, n.y * ls + n.z * lc);
  vNormalW = vec3(n.x * c + n.z * s, n.y, n.z * c - n.x * s);
  vWorld = aAt.xyz + vec3(p.x * c + p.z * s, p.y, p.z * c - p.x * s);
  vTint = aTint;
  vMore = vec4(aMore.x * mix(1.0, aFace.y, 0.35), aMore.yzw);
  gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
}
`;
const FRAGMENT = /* glsl */ `
${LOCAL_LIGHT_GLSL}
uniform vec3 uKey;
uniform vec3 uKeyDir;
uniform vec3 uHemi;
uniform sampler2D uCarved;
uniform float uNow;
varying vec3 vNormalW;
varying vec3 vWorld;
varying vec4 vTint;
varying vec4 vMore;
varying vec4 vStone;
varying vec3 vFront;
void main() {
  if (vWorld.y < 0.0) discard;
  vec3 n = normalize(vNormalW);
  vec3 side = abs(cross(dFdx(vStone.xyz), dFdy(vStone.xyz)));
  vec2 on = side.x > max(side.y, side.z) ? vStone.yz : side.y > side.z ? vStone.xz : vStone.xy;
  float coarse = texture2D(uNoise, on * 0.55).r, fine = texture2D(uNoise, on * 2.9).r, moss = texture2D(uNoise, vWorld.xz * 0.7 + vMore.w).g;
  float worn = 1.0 - smoothstep(0.0, 0.028, vStone.w - 0.045 * (fine - 0.5));
  vec3 stone = vec3(0.30, 0.285, 0.262) * vMore.x * (0.52 + 0.5 * coarse + 0.5 * fine) * (1.0 + 0.32 * worn);
  // What has stood in the ground is damp and darker, and so is what is turned away from the sky.
  stone *= mix(0.62, 1.0, smoothstep(0.02, 0.34, vWorld.y + 0.2 * (coarse - 0.5)));
  stone = mix(stone, stone * vec3(0.72, 0.95, 0.66), 0.55 * smoothstep(0.52, 0.72, moss) * saturate(n.y));
  vec4 cut = vec4(0.5, 0.5, 1.0, 0.0);
  if (vMore.z > 0.0 && vFront.z > 0.9) cut = texture2D(uCarved, vec2(clamp(vFront.x, 0.01, 0.99), (3.0 + clamp(vFront.y, 0.01, 0.99)) * 0.25));
  n = normalize(n + 0.42 * (vec3(coarse, fine, texture2D(uNoise, on * 1.7 + 0.4).r) - 0.5) + vec3(cut.r * 2.0 - 1.0, cut.g * 2.0 - 1.0, 0.0) * 0.9);
  float open = mix(0.55, 1.0, smoothstep(0.0, 0.2, vWorld.y)) * cut.b;
  vec3 light = uKey * (0.8 * saturate(dot(n, uKeyDir))) * mix(0.4, 1.0, open) + uHemi * (0.3 + 0.16 * n.y) * open + localLight(vWorld, n);
  // The light it stands in comes from below, and reaches its edges and what looks down.
  float below = exp(-vWorld.y * 7.0) * (0.5 - 0.5 * n.y + 0.12 * worn) + 0.08 * exp(-vWorld.y * 1.1) * (1.0 - 0.6 * n.y);
  vec3 seen = stone * (light + pow(vTint.rgb, vec3(1.4)) * vTint.a * below * 2.4);
  float runs = 0.55 + 0.9 * spread(texture2D(uNoise, vec2(vStone.x * 0.3, vWorld.y * 0.6 - uNow * 0.35)).g);
  seen = mix(seen, seen * 0.35, cut.a) + (pow(vTint.rgb, vec3(1.4)) * 0.8 + mix(vTint.rgb, vec3(1.0), 0.4) * cut.a * cut.a * 0.6) * cut.a * runs * max(0.0, vMore.z - 0.001);
  paint(min(seen, vec3(1.3)), 1.0);
}
`;
const SHADOW_VERTEX = /* glsl */ `
attribute vec4 aAt;
attribute vec4 aSize;
uniform vec3 uKeyDir;
varying vec2 vAt;
varying vec2 vHalf;
varying vec2 vGoes;
void main() {
  float high = max(0.0, aAt.y + aSize.y);
  float s = sin(aAt.w), c = cos(aAt.w);
  vec2 goes = -uKeyDir.xz / max(uKeyDir.y, 0.4) * high;
  // In its own directions.
  vGoes = vec2(goes.x * c - goes.y * s, goes.x * s + goes.y * c);
  vHalf = aSize.xz * 0.46;
  vec2 low = min(-vHalf, vGoes - vHalf) - 0.16, top = max(vHalf, vGoes + vHalf) + 0.16;
  vec2 q = mix(low, top, uv);
  vAt = q;
  vec3 at = vec3(aAt.x + q.x * c + q.y * s, 0.03, aAt.z + q.y * c - q.x * s);
  gl_Position = high < 0.01 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * viewMatrix * vec4(at, 1.0);
  vec4 nearer = projectionMatrix * viewMatrix * vec4(at + normalize(cameraPosition - at) * 0.1, 1.0);
  gl_Position.z = nearer.z / nearer.w * gl_Position.w;
}
`;
const SHADOW = /* glsl */ `
varying vec2 vAt;
varying vec2 vHalf;
varying vec2 vGoes;
void main() {
  float t = saturate(dot(vAt, vGoes) / max(dot(vGoes, vGoes), 1e-4));
  vec2 d = abs(vAt - vGoes * t) - vHalf;
  float far = length(max(d, 0.0)) + min(max(d.x, d.y), 0.0);
  paint(vec3(0.0), 0.6 * (1.0 - 0.35 * t) * (1.0 - smoothstep(-0.02, 0.04 + 0.12 * t, far)));
}
`;

export interface Stone {
  x: number;
  z: number;
  /** Which way its front looks. */
  yaw: number;
  /** Metres: how long, high and deep it is, and how much of it stands out of the ground. */
  long: number;
  high: number;
  deep: number;
  out: number;
  kind: keyof typeof KINDS;
  seed: number;
  leans: number;
  /** The light at its foot and that in its carving. */
  tint: Color;
  below: number;
  lit: number;
}

const LAYOUT = { aAt: 4, aSize: 4, aTint: 4, aMore: 4 };

export class Stones {
  private readonly body: LiveBatch;
  private readonly shadow: LiveBatch;
  private readonly map: IUniform<Texture | null> = { value: null };
  private readonly told: Stone[] = [];
  private readonly eye = new Vector3();
  /** How light stone is here. */
  pale = 1;

  constructor(private readonly ctx: Pick<RenderContext, 'scene' | 'camera'>, { uNoise, uNow, uKey, uKeyDir, uHemi, uLightPosition, uLightColor }: Record<string, IUniform>, capacity = 96) {
    const uniforms = { uNoise, uNow, uKey, uKeyDir, uHemi, uLightPosition, uLightColor, uCarved: this.map };
    const material = effectMaterial('stones', uniforms, VERTEX, FRAGMENT);
    material.side = FrontSide;
    this.shadow = new LiveBatch(ctx.scene, { name: 'stones.shadow', shape: new PlaneGeometry(1, 1), material: effectMaterial('stones.shadow', { uNoise, uKeyDir }, SHADOW_VERTEX, SHADOW), layout: LAYOUT, capacity, order: ORDER.scar + 0.01 });
    this.body = new LiveBatch(ctx.scene, { name: 'stones', shape: shapes(HEWN), material, layout: LAYOUT, capacity, order: ORDER.scar + 0.02 });
  }
  wear(map: Texture) {
    this.map.value = map;
  }
  /** For this frame only. */
  draw(stone: Stone) {
    if (stone.out > 0.004) this.told.push(stone);
  }
  flush() {
    if (this.told.length) {
      // They hide one another, and nothing else sees to that.
      const { x, y, z } = this.ctx.camera.getWorldPosition(this.eye);
      const far = (s: Stone) => (s.x - x) ** 2 + y ** 2 + (s.z - z) ** 2;
      this.told.sort((a, b) => far(b) - far(a));
      for (const { data, at } of [this.shadow, this.body].map((batch) => ({ data: batch.data, at: () => batch.next() })))
        for (const s of this.told) {
          let i = at();
          const [first, many] = KINDS[s.kind];
          // What was under the ground is darker than what lay in the sun, and no two pieces are alike.
          const pale = this.pale * (s.kind === 'broken' ? 0.5 + 0.06 * (s.seed % 6) : 1);
          for (const value of [s.x, s.out - s.high, s.z, s.yaw, s.long, s.high, s.deep, first + (s.seed % many), s.tint.r, s.tint.g, s.tint.b, s.below, pale, s.leans, s.lit > 0 ? s.lit + 0.001 : 0, s.seed % 17]) data[i++] = value;
        }
      this.told.length = 0;
    }
    this.shadow.flush();
    this.body.flush();
  }
  dispose() {
    this.body.dispose();
    this.shadow.dispose();
  }
}
