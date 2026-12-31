/**
 * Lightning: a thread of light that has found its way down, with a few that did not find theirs. It is there at once, all of it, goes out,
 * comes back along the same way, and then only the air it has burnt still glows. Its way is drawn on the graphics card out of one number.
 */
import { PlaneGeometry, type Color, type IUniform } from 'three';
import type { RenderContext } from '../contracts';
import { RingBatch } from './batch';
import { effectMaterial, ORDER } from './shading';

const VERTEX = /* glsl */ `
attribute vec4 aFrom;  // upper end, birth
attribute vec4 aTo;    // lower end, life
attribute vec4 aTint;  // rgb, power
attribute vec4 aHow;   // width, seed, how wild its way is, whether it only leads away from another
uniform float uNow;
varying vec4 vTint;
varying float vAge;
varying float vSide;
varying float vDown;
varying float vOff;
varying float vSeed;
float hash(float n) { return fract(sin(n * 91.345 + aHow.y * 17.13) * 43758.5453); }
// Straight between its knees, and every piece of it broken again.
float bent(float t, float parts, float k) {
  float at = t * parts, i = floor(at);
  return mix(hash(i + k), hash(i + 1.0 + k), at - i) - 0.5;
}
vec3 way(float t) {
  vec3 d = aTo.xyz - aFrom.xyz;
  float far = length(d);
  vec3 a = normalize(cross(d, vec3(0.31, 0.12, 0.94))), b = normalize(cross(d, a));
  float ends = min(1.0, min(t, mix(1.0 - t, 1.0, aHow.w)) * 7.0);
  float x = bent(t, 5.0, 3.0) * 0.34 + bent(t, 13.0, 40.0) * 0.14 + bent(t, 31.0, 90.0) * 0.05;
  float y = bent(t, 5.0, 130.0) * 0.34 + bent(t, 13.0, 170.0) * 0.14;
  return aFrom.xyz + d * t + (a * x + b * y) * far * aHow.z * ends;
}
void main() {
  float age = uNow - aFrom.w, t = age / max(aTo.w, 1e-3);
  if (t < 0.0 || t >= 1.0) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    return;
  }
  float down = 1.0 - uv.y;
  vec3 p = way(down), along = normalize(way(min(1.0, down + 0.012)) - way(max(0.0, down - 0.012)));
  vec3 eye = normalize(cameraPosition - p);
  vec3 side = normalize(cross(along, eye));
  float thin = mix(1.0, 1.0 - 0.8 * down, aHow.w);
  p += side * (uv.x - 0.5) * aHow.x * 2.0 * thin;
  vTint = aTint;
  vAge = t;
  vSide = uv.x * 2.0 - 1.0;
  vDown = down;
  vOff = aHow.w;
  vSeed = aHow.y;
  // Two pictures of it, one without, one more, and what is left.
  float f = age * 60.0;
  vTint.a *= f < 2.0 ? 1.0 : f < 3.0 ? 0.22 : f < 5.0 ? 0.8 : 0.34 * exp(-(f - 5.0) * 0.22);
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}
`;
const FRAGMENT = /* glsl */ `
varying vec4 vTint;
varying float vAge;
varying float vSide;
varying float vDown;
varying float vOff;
varying float vSeed;
void main() {
  float d = abs(vSide);
  float beads = 0.55 + 0.9 * spread(texture2D(uNoise, vec2(vDown * 2.3, vSeed)).r);
  float heart = (1.0 - smoothstep(0.05, 0.15, d)) * mix(beads, 1.0, smoothstep(0.3, 0.8, vTint.a));
  float around = pow(max(0.0, 1.0 - d), 3.2);
  float fades = mix(1.0, 1.0 - vDown, vOff) * smoothstep(0.0, 0.1, vDown + vOff);
  vec3 light = (mix(vTint.rgb, vec3(1.0), 0.72) * heart * 1.25 + vTint.rgb * vTint.rgb * around * 0.55) * vTint.a * fades;
  // The air beside it looks dark, or it would be lost before pale stone.
  float cover = (0.55 * heart + 0.26 * around) * min(1.0, vTint.a * 1.6) * fades;
  if (cover < 0.004) discard;
  paint(min(light, vec3(1.6)), cover);
}
`;

export class Thunder {
  private readonly batch: RingBatch;
  private now = 0;

  constructor(ctx: Pick<RenderContext, 'scene'>, { uNoise, uNow }: Record<string, IUniform>, capacity = 48) {
    this.batch = new RingBatch(ctx.scene, {
      name: 'thunder',
      shape: new PlaneGeometry(1, 1, 1, 48),
      material: effectMaterial('thunder', { uNoise, uNow }, VERTEX, FRAGMENT),
      layout: { aFrom: 4, aTo: 4, aTint: 4, aHow: 4 },
      capacity,
      order: ORDER.stroke,
    });
  }
  setTime(now: number) {
    this.now = now;
  }
  private thread(from: readonly number[], to: readonly number[], tint: Color, power: number, width: number, life: number, delay: number, wild: number, off: boolean) {
    let i = this.batch.next(this.now + delay + life);
    for (const value of [...from, this.now + delay, ...to, life, tint.r, tint.g, tint.b, power, width, Math.random() * 100, wild, off ? 1 : 0]) this.batch.data[i++] = value;
  }
  /** Down from `high` metres over this place, a little from one side, and so many branches that end in the air. */
  strike(x: number, z: number, tint: Color, { power = 1, high = 4.6, width = 0.15, life = 0.34, delay = 0, branches = 2 } = {}) {
    const a = Math.random() * Math.PI * 2,
      top = [x + Math.sin(a) * 0.7, high, z + Math.cos(a) * 0.7];
    this.thread(top, [x, 0.02, z], tint, power, width, life, delay, 0.42, false);
    for (let i = 0; i < branches; i++) {
      const t = 0.3 + 0.4 * Math.random(),
        b = Math.random() * Math.PI * 2,
        far = 0.5 + 0.7 * Math.random();
      const at = [top[0] + (x - top[0]) * t, high * (1 - t), top[2] + (z - top[2]) * t];
      this.thread(at, [at[0] + Math.sin(b) * far, Math.max(0.1, at[1] - 0.5 - 0.9 * Math.random()), at[2] + Math.cos(b) * far], tint, power * 0.6, width * 0.6, life * 0.7, delay, 0.6, true);
    }
  }
  /** From one place to another, close above the ground. */
  leap(from: { x: number; z: number }, to: { x: number; z: number }, y: number, tint: Color, power: number, life = 0.2, delay = 0) {
    this.thread([from.x, y, from.z], [to.x, y * 0.6, to.z], tint, power, 0.075, life, delay, 0.5, false);
  }
  flush() {
    this.batch.flush(this.now);
  }
  dispose() {
    this.batch.dispose();
  }
}
