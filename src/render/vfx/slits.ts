/** Nhất Thiểm: the slit of light over whoever stands open, and the thread on the ground that shows the way through him. */
import { PlaneGeometry, type IUniform } from 'three';
import type { RenderContext } from '../contracts';
import { LiveBatch } from './batch';
import type { Depth } from './depth';
import { COLORS, effectMaterial, ORDER } from './shading';

type Spot = Readonly<{ x: number; z: number }>;

/** How far the slit leans. */
const TILT = -0.62;
/** Half width of the thread on the ground. */
const THREAD = 0.11;

const VERTEX = /* glsl */ `
attribute vec4 aFrom;  // centre of the sign and its size, or start of the thread and its half width
attribute vec4 aTo;    // end of the thread; 0 for a sign, 1 for a thread
attribute vec4 aState; // power, share of the time left, seconds, seed
varying vec3 vAt;
varying vec4 vState;
void main() {
  vState = aState;
  if (aTo.w > 0.5) {
    vec3 along = aTo.xyz - aFrom.xyz;
    float l = max(length(along), 1e-3);
    vec3 side = vec3(along.z, 0.0, -along.x) / l;
    float t = position.x + 0.5;
    vAt = vec3(t * l, position.y * 2.0, l);
    gl_Position = projectionMatrix * viewMatrix * vec4(aFrom.xyz + along * t + side * position.y * 2.0 * aFrom.w, 1.0);
  } else {
    vAt = vec3(position.xy * 2.0, -1.0);
    vec4 c = viewMatrix * vec4(aFrom.xyz, 1.0);
    c.xy += vAt.xy * aFrom.w;
    // Towards the eye, so that no body buries it.
    c.xyz *= 1.0 - 1.3 / max(length(c.xyz), 2.0);
    gl_Position = projectionMatrix * c;
  }
}
`;

const FRAGMENT = /* glsl */ `
varying vec3 vAt;
varying vec4 vState;
uniform vec3 uTint;
void main() {
  float power = vState.x;
  float left = vState.y;
  vec3 hot = kindle(uTint);
  if (vAt.z > 0.0) {
    // Dashes that run ahead of him, and fade at both ends.
    float run = fract(vAt.x * 1.15 - vState.z * 2.6);
    float dash = smoothstep(0.0, 0.08, run) * (1.0 - smoothstep(0.42, 0.62, run));
    float ends = smoothstep(0.3, 1.1, vAt.x) * smoothstep(0.0, 0.9, vAt.z - vAt.x);
    float line = exp(-vAt.y * vAt.y * 9.0) * dash * ends;
    paint((uTint * 0.9 + hot * line * 0.8) * line * power, line * 0.4 * power);
    return;
  }
#ifdef DEEP
  // Three strokes of the brush: a small sword that hangs point down over the head, off the body. The light in it runs out from the guard to the point.
  float fine = fwidth(vAt.y) * 1.2;
  // For one out of reach it is dimmer, but never dark.
  float shown = power * (1.0 + 0.7 * (1.0 - smoothstep(0.45, 1.0, power)));
  float down = (0.36 - vAt.y) / 1.32;
  float hair = spread(texture2D(uNoise, vec2(vAt.x * 1.9 + vState.w, vAt.y * 0.13 + vState.w * 3.0)).r) - 0.5;
  float blade = 0.15 * smoothstep(-0.04, 0.05, down) * pow(max(1.0 - down, 0.0), 0.5) - abs(vAt.x - 0.03 * sin(down * 3.4)) + hair * 0.04;
  if (down < -0.04 || down > 1.0) blade = -1.0;
  float along = (vAt.x + 0.03) / 0.46;
  float guard = 0.085 * sqrt(max(1.0 - along * along, 0.0)) * (1.0 - 0.35 * along) - abs(vAt.y - 0.44 - 0.14 * vAt.x - 0.3 * vAt.x * vAt.x) + hair * 0.03;
  float up = (vAt.y - 0.46) / 0.48;
  float hilt = 0.062 * sqrt(saturate(1.0 - up)) - abs(vAt.x + 0.02) + hair * 0.03;
  if (abs(along) > 1.0) guard = -1.0;
  if (up < 0.0 || up > 1.0) hilt = -1.0;
  float ink = smoothstep(-0.045 - fine, -0.045 + fine, max(blade, max(guard, hilt)));
  float full = 1.0 - smoothstep(left - 0.03, left + 0.03, 1.0 - down);
  float lively = 0.88 + 0.12 * sin(vState.z * 21.0 + vState.w * 6.0);
  float core = smoothstep(0.02, 0.02 + fine * 2.0, blade) * (0.5 + 0.5 * smoothstep(-0.25, 0.15, hair + down - 0.2));
  float line = smoothstep(0.03, 0.03 + fine * 2.0, guard);
  paint((mix(uTint * 1.3, hot * 2.0, smoothstep(0.1, 0.7, down)) * core * full * lively + uTint * (line * 0.8 + core * 0.06)) * shown, ink * 0.94 * saturate(power * 2.2));
#else
  float s = sin(${TILT.toFixed(3)});
  float k = cos(${TILT.toFixed(3)});
  vec2 p = vec2(vAt.x * k - vAt.y * s, vAt.x * s + vAt.y * k);
  float l = length(vAt.xy);
  float px = fwidth(l);
  // The slit: an eye that narrows as the chance runs out.
  float reach = 0.98;
  float x = max(0.0, 1.0 - abs(p.x) / reach);
  float w = (0.03 + 0.075 * left) * x + 0.002;
  float slit = x * exp(-p.y * p.y / (w * w));
  float sheath = x * exp(-p.y * p.y / (w * w * 7.0));
  // The ring round it burns down like a fuse, from both ends of the slit at once.
  float a = abs(atan(p.y, p.x)) / 3.14159;
  float quarter = 1.0 - abs(a * 2.0 - 1.0);
  float lit = smoothstep(1.0 - left - 0.04, 1.0 - left + 0.02, quarter);
  float ring = (1.0 - smoothstep(0.018, 0.018 + px * 1.5, abs(l - 0.66))) * lit;
  float beat = 0.88 + 0.12 * sin(vState.z * 21.0 + vState.w * 6.0);
  vec3 light = hot * (slit * 2.6 * beat + ring * 0.8) + uTint * (sheath * 0.8 + ring * 0.9);
  paint(light * power, saturate(slit * 0.8 + sheath * 0.35 + ring * 0.6) * saturate(power));
#endif
}
`;

export class Slits {
  private readonly batch: LiveBatch;

  /** `most`: how many slits and threads there may be at a time. */
  constructor(ctx: Pick<RenderContext, 'scene'>, uniforms: Record<string, IUniform>, most: number, depth?: Depth) {
    const material = effectMaterial('issen', { uNoise: uniforms.uNoise, uTint: { value: COLORS.soul } }, VERTEX, FRAGMENT);
    this.batch = new LiveBatch(ctx.scene, {
      name: 'issen',
      shape: new PlaneGeometry(1, 1),
      material: depth?.wears(material) ?? material,
      layout: { aFrom: 4, aTo: 4, aState: 4 },
      capacity: most,
      order: ORDER.glint,
    });
  }

  /** The slit for this frame. The share `left` of the time he stands open is still to come. */
  sign(x: number, y: number, z: number, size: number, power: number, left: number, now: number, seed: number): void {
    this.write(x, y, z, size, 0, 0, 0, 0, power, left, now, seed);
  }

  /** The thread for this frame, from one place through another and so many metres beyond. */
  thread(from: Spot, to: Spot, beyond: number, power: number, now: number, seed = 0): void {
    const dx = to.x - from.x;
    const dz = to.z - from.z;
    const long = Math.max(0.01, Math.hypot(dx, dz));
    const reach = (long + beyond) / long;
    this.write(from.x, 0.06, from.z, THREAD, from.x + dx * reach, 0.06, from.z + dz * reach, 1, power, 1, now, seed);
  }

  flush(): void {
    this.batch.flush();
  }

  dispose(): void {
    this.batch.dispose();
  }

  private write(ax: number, ay: number, az: number, size: number, bx: number, by: number, bz: number, kind: number, power: number, left: number, now: number, seed: number): void {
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
    data[i++] = power;
    data[i++] = left;
    data[i++] = now % 100;
    data[i] = seed;
  }
}
