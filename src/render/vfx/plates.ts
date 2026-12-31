/**
 * What an array master cuts into the ground: bands of a bronze drum, star in the middle, which can turn against one another. The floor stays
 * what it is. A map of the carving, see scripts/blender/array, says which way every place in it faces and how open it lies, so it is the
 * light of the place that shows the grooves. Ink runs into them first and light wells up in it after, and what is beside a groove catches
 * some of that light, since it stands in the ground and not on it.
 */
import { PlaneGeometry, Vector4, type Color, type IUniform, type Texture } from 'three';
import type { RenderContext } from '../contracts';
import { LiveBatch } from './batch';
import { effectMaterial, ORDER } from './shading';

/** Metres from the middle: how far the first row of the map goes, where the second and the third begin, and how much farther a row of these
 * two ends than it begins, as a power of e. The third ends where a great array does. */
export const ROWS = { middle: 1.86, small: 1.86, great: 3.06, grows: Math.PI / 6 } as const;
/** Between which grooves a band can turn. What is not in one stands still. */
export const BANDS = [1.75, 2.42, 2.74] as const;
export const OUTER = [3.255, 3.745, 4.425, 4.75] as const;

const VERTEX = /* glsl */ `
attribute vec4 aAt;     // place, size, yaw
attribute vec4 aSpan;   // how far from the middle there is light in it, how far it is seen, how deep it is cut, how much of all of it
attribute vec4 aRuns;   // shares of the way round: ink, light, and what is left of the light in the channel. Then how much of the grooves is awake
attribute vec4 aTurns;  // the bands, in twelfths of the way round
attribute vec4 aTint;   // rgb of the light, power
attribute vec4 aWave;   // how far a wave of light has come and how strong it is, how high stones stand on the rim, how light the ground is
varying vec2 vAt;
varying vec2 vEye;
varying vec4 vSpan;
varying vec4 vRuns;
varying vec4 vTurns;
varying vec4 vLight;
varying vec4 vWave;
varying vec2 vWorld;
varying vec2 vYaw;
void main() {
  vec2 q = position.xy * 2.0 * (aSpan.y + 0.55);
  vYaw = vec2(sin(aAt.w), cos(aAt.w));
  vec3 at = vec3(aAt.x + q.x * aAt.z, 0.022, aAt.y + q.y * aAt.z);
  vAt = q;
  vWorld = at.xz;
  vSpan = aSpan;
  vRuns = aRuns;
  vTurns = aTurns;
  vLight = aTint;
  vWave = aWave;
  vec3 eye = cameraPosition - at;
  vEye = eye.xz / max(eye.y, 0.5);
  gl_Position = projectionMatrix * viewMatrix * vec4(at, 1.0);
  vec4 nearer = projectionMatrix * viewMatrix * vec4(at + normalize(eye) * 0.12, 1.0);
  gl_Position.z = nearer.z / nearer.w * gl_Position.w;
}
`;

const f = (n: number) => n.toFixed(4);
const FRAGMENT = /* glsl */ `
uniform sampler2D uCarved;
uniform vec3 uKey;
uniform vec3 uKeyDir;
uniform vec3 uHemi;
uniform float uNow;
varying vec2 vAt;
varying vec2 vEye;
varying vec4 vSpan;
varying vec4 vRuns;
varying vec4 vTurns;
varying vec4 vLight;
varying vec4 vWave;
varying vec2 vWorld;
varying vec2 vYaw;
const float TAU = 6.2831853;
float within(float x, float a, float b) { return step(a, x) * step(x, b); }
// Which row, where in it, and how that changes from one pixel to the next: round the circle there is a seam that must not be seen.
void place(vec2 p, vec2 dx, vec2 dy, out vec2 at, out vec4 slope, out float row) {
  float r = max(length(p), 0.02);
  float round_ = atan(p.x, p.y) / TAU;
  float turned = within(r, ${f(BANDS[0])}, ${f(BANDS[1])}) * vTurns.x + within(r, ${f(BANDS[1])}, ${f(BANDS[2])}) * vTurns.y
    + within(r, ${f(OUTER[0])}, ${f(OUTER[1])}) * vTurns.z + within(r, ${f(OUTER[1])}, ${f(OUTER[2])}) * vTurns.w + within(r, ${f(OUTER[2])}, ${f(OUTER[3])}) * vTurns.z;
  row = r < ${f(ROWS.middle)} ? 0.0 : r < ${f(ROWS.great)} ? 1.0 : 2.0;
  float up = row < 0.5 ? r / ${f(ROWS.middle)} : log(r / (row < 1.5 ? ${f(ROWS.small)} : ${f(ROWS.great)})) / ${f(ROWS.grows)};
  float grows = row < 0.5 ? r / ${f(ROWS.middle)} : 1.0 / ${f(ROWS.grows)};
  at = vec2(round_ * 12.0 + turned, clamp(up, 0.004, 0.996));
  vec2 across = vec2(p.y, -p.x) / (r * r) * (12.0 / TAU), along = p / (r * r) * grows;
  slope = vec4(dot(across, dx), dot(along, dx), dot(across, dy), dot(along, dy));
}
vec4 carved(vec2 at, vec4 slope, float row, float blur) {
  vec4 s = slope * blur * vec2(1.0, 0.25).xyxy;
  return textureGrad(uCarved, vec2(at.x, (row + at.y) * 0.25), s.xy, s.zw);
}
void main() {
  vec2 q = vec2(vAt.x * vYaw.y - vAt.y * vYaw.x, vAt.x * vYaw.x + vAt.y * vYaw.y);
  vec2 dx = dFdx(q), dy = dFdy(q);
  float r = length(q);
  float round_ = fract(atan(q.x, q.y) / TAU + 1.0);
  vec2 at;
  vec4 slope;
  float row;
  place(q, dx, dy, at, slope, row);
  vec4 map = carved(at, slope, row, 1.0);
  // Whoever looks into a groove from the side sees less of its near wall and more of the far one.
  vec2 eye = vec2(vEye.x * vYaw.y - vEye.y * vYaw.x, vEye.x * vYaw.x + vEye.y * vYaw.y);
  place(q - eye * 0.055 * (1.0 - map.b) * vSpan.z, dx, dy, at, slope, row);
  map = carved(at, slope, row, 1.0);
  float seen = 1.0 - smoothstep(vSpan.y, vSpan.y + 0.05, r);
  // Whether it has light at all, and where that stops: there it stands highest.
  float kept = 1.0 - smoothstep(vSpan.x - 0.12, vSpan.x, r + (texture2D(uNoise, vWorld * 0.9).g - 0.5) * 0.25);
  float worn = spread(texture2D(uNoise, vWorld * 0.43).r);
  float grain = spread(texture2D(uNoise, vWorld * 1.9 + 0.3).r);
  // The way round, not quite even, so that no edge of it is a ruler.
  float behind = round_ + (worn - 0.5) * 0.02;
  float inked = smoothstep(-0.012, 0.0, vRuns.x * 1.03 - behind);
  float lit = smoothstep(-0.05, 0.0, vRuns.y * 1.06 - behind);
  float deep = seen * inked * vSpan.z;
  // How it lies in the light of the place, against whole ground beside it.
  vec2 leans = (map.rg * 2.0 - 1.0) * deep;
  vec2 out_ = q / max(r, 0.02), round2 = vec2(out_.y, -out_.x);
  vec2 n2 = round2 * leans.x + out_ * leans.y;
  n2 = vec2(n2.x * vYaw.y + n2.y * vYaw.x, -n2.x * vYaw.x + n2.y * vYaw.y);
  vec3 n = vec3(n2.x, sqrt(max(0.05, 1.0 - dot(n2, n2))), n2.y);
  float open = mix(1.0, map.b, deep);
  float level = max(0.12, uKeyDir.y);
  vec3 whole = uKey * 0.8 * level + uHemi * 0.46;
  vec3 falls = uKey * 0.8 * saturate(dot(n, uKeyDir)) * mix(0.3, 1.0, open) + uHemi * (0.32 + 0.14 * n.y) * open;
  vec3 share = falls / max(whole, vec3(1e-3));
  // Ink lies where the light will be, and is wet as long as that has not come.
  float line = map.a * deep;
  float wet = line * (1.0 - 0.35 * lit);
  float dark = 1.0 - min(1.0, dot(share, vec3(0.3333)));
  float cover = 1.0 - (1.0 - dark * 0.96) * (1.0 - 0.86 * wet);
  // Stones on the rim keep the light of the place from what lies behind them.
  float rim = vSpan.y > ${f(ROWS.great)} + 1.0 ? 5.1 : 3.09;
  vec2 shade = q + vec2(uKeyDir.x * vYaw.y - uKeyDir.z * vYaw.x, uKeyDir.x * vYaw.x + uKeyDir.z * vYaw.y) / level * vWave.z * 0.5;
  float under = vWave.z * 4.0 * (1.0 - smoothstep(0.03, 0.2, abs(length(shade) - rim)));
  cover = 1.0 - (1.0 - cover) * (1.0 - 0.5 * saturate(under) * inked);
  // While it burns the ground inside of it lies a little darker, as if it had drawn the light of the place down into its grooves.
  float hush = 0.2 * seen * inked * smoothstep(0.0, 0.2, vRuns.y) * smoothstep(0.1, 0.8, vLight.a) * smoothstep(0.2, 1.4, r);
  cover = 1.0 - (1.0 - cover) * (1.0 - hush);
  // Light, which is not still. It runs along the grooves and stands in them here and there: how much of the way is told by the plate, and
  // where it is awake it is broad, and at its ends no more than a hair.
  float runs = spread(texture2D(uNoise, vec2(round_ * 5.0 - uNow * 0.07, r * 0.35 + uNow * 0.03)).g);
  float eddy = texture2D(uNoise, vWorld * 0.8 + vec2(uNow * 0.06, -uNow * 0.04)).b;
  float channel = smoothstep(2.76, 2.80, r) * (1.0 - step(3.02, r)) + smoothstep(4.77, 4.80, r);
  float star = 1.0 - smoothstep(0.96, 1.0, r);
  float lasts = mix(1.0, smoothstep(0.0, 0.012, vRuns.z - round_), channel);
  float front = exp(-26.0 * max(0.0, vRuns.y - round_)) * smoothstep(0.0, 0.014, vRuns.y - round_) * step(vRuns.y, 0.999) + step(vSpan.x, vSpan.y) * exp(-5.0 * max(0.0, vSpan.x - r));
  lit *= kept;
  float wave = vWave.y * exp(-pow((r - vWave.x) * 2.2, 2.0));
  float awake = saturate(runs * 0.75 + eddy * 0.25 - 1.0 + vRuns.w * 1.25 + 0.8 * front + 0.35 * wave);
  float full_ = awake * lasts * lit;
  // It lies at the bottom like water, and how high it stands is how broad it is. The narrow lines hold hardly any of it: when a wave
  // goes over them it is the stone round them that is light.
  float pool = smoothstep(0.92 - 0.8 * full_, 1.34 - 0.8 * full_, map.a) * deep * smoothstep(0.0, 0.25, full_);
  float held = mix(0.10, 1.0, channel);
  float bright = (0.25 + 0.9 * awake * (0.35 + 0.8 * eddy) + 1.5 * front + 0.5 * wave) * full_ * held * mix(0.5, 1.2, runs);
  vec3 tint = vLight.rgb;
  vec3 full = pow(tint, vec3(1.4));
  vec3 light = mix(full, mix(tint, vec3(1.0), 0.4), smoothstep(0.7, 2.1, bright) * pool) * pool * bright;
  // The stone beside it, and the walls that face it.
  float near = carved(at, slope, row, 10.0).a, far = carved(at, slope, row, 40.0).a;
  float faces = 1.0 + 2.6 * (1.0 - n.y);
  light += full * (0.75 * near + 0.5 * far) * (1.0 - pool) * (0.25 + 0.55 * grain) * vWave.w * faces * open * seen * 0.85 * full_ * mix(0.35, 1.0, max(channel, star)) * (0.45 + 0.5 * eddy + 1.5 * wave + 0.8 * front);
  // Beyond its edge the light of the channel still lies on the ground.
  float beyond = smoothstep(vSpan.y, vSpan.y + 0.02, r) * exp(-5.0 * max(0.0, r - vSpan.y)) * step(1.5, vSpan.y);
  light += full * beyond * 0.24 * vWave.w * full_ * (0.3 + 0.9 * grain) * (0.6 + wave + front);
  vec3 edge = max(share - 1.0, vec3(0.0)) * whole * 0.42 * vWave.w * (1.0 - wet);
  cover *= vSpan.w;
  vec3 all = (edge + light * vLight.a) * vSpan.w;
  if (cover < 0.004 && dot(all, vec3(1.0)) < 0.004) discard;
  paint(min(all, vec3(1.6)), cover);
}
`;

const LAYOUT = { aAt: 4, aSpan: 4, aRuns: 4, aTurns: 4, aTint: 4, aWave: 4 };

/** One of them, for one frame. */
export interface Plate {
  x: number;
  z: number;
  size: number;
  yaw: number;
  /** Metres from the middle, before `size`. */
  to: number;
  /** Beyond this there is no light in it. */
  core: number;
  /** How deep it is cut and how much is seen of it, 0 to 1. */
  deep: number;
  share: number;
  /** How far round the ink and the light have come, and how much of the light in the channel is left. */
  ink: number;
  lit: number;
  left: number;
  /** How much of the grooves has light in it, 0 to 1. The rest of them is only dark. */
  wakes: number;
  turns: Vector4;
  tint: Color;
  power: number;
  /** A wave of light: how far from the middle, and how strong. */
  wave: number;
  strong: number;
  /** Metres that the stones on its rim stand out of the ground. */
  rim: number;
}
export const newPlate = (tint: Color): Plate => ({ x: 0, z: 0, size: 1, yaw: 0, to: 3.03, core: 9, deep: 1, share: 1, ink: 1, lit: 1, left: 1, wakes: 1, turns: new Vector4(), tint, power: 1, wave: 0, strong: 0, rim: 0 });

export class Plates {
  private readonly batch: LiveBatch;
  private readonly map: IUniform<Texture | null> = { value: null };
  /** How light the ground is here. */
  pale = 1;

  constructor(ctx: Pick<RenderContext, 'scene'>, { uNoise, uNow, uKey, uKeyDir, uHemi }: Record<string, IUniform>, capacity = 12) {
    this.batch = new LiveBatch(ctx.scene, {
      name: 'plates',
      shape: new PlaneGeometry(1, 1),
      material: effectMaterial('plates', { uNoise, uNow, uKey, uKeyDir, uHemi, uCarved: this.map }, VERTEX, FRAGMENT),
      layout: LAYOUT,
      capacity,
      order: ORDER.scar,
    });
  }
  wear(map: Texture) {
    this.map.value = map;
  }
  /** For this frame only. */
  draw({ x, z, size, yaw, to, core, deep, share, ink, lit, left, wakes, turns, tint, power, wave, strong, rim }: Plate) {
    if (share <= 0 || size <= 0.01) return;
    const { data } = this.batch;
    let i = this.batch.next();
    for (const value of [x, z, size, yaw, core, to, deep, share, ink, lit, left, wakes, turns.x, turns.y, turns.z, turns.w, tint.r, tint.g, tint.b, power, wave, strong, rim, this.pale]) data[i++] = value;
  }
  flush() {
    this.batch.flush();
  }
  dispose() {
    this.batch.dispose();
  }
}
