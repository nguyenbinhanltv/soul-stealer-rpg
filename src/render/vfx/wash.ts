/**
 * Dark ink behind the blades that are at home: one broad stroke from the first to the last, wet in the middle and torn into bristles
 * at its hem. Steel stands out against it on stone, on water and on snow. A breath of light lies on the hem.
 */
import { Color, PlaneGeometry, type IUniform } from 'three';
import type { RenderContext } from '../contracts';
import { LiveBatch } from './batch';
import { effectMaterial, ORDER } from './shading';

/** Soot and water. The ink of the other effects is bluer, which shows on so wide a stroke. */
const INK = new Color(0.011, 0.014, 0.02);

const VERTEX = /* glsl */ `
attribute vec4 aPlace;  // centre, radius
attribute vec4 aFacing; // heading, how far it leans back, half the angle it covers, how far it has been drawn
attribute vec4 aTint;   // rgb times power, cover
varying vec2 vAt;
varying vec2 vWide;
varying vec4 vTint;
void main() {
  vec2 yaw = vec2(sin(aFacing.x), cos(aFacing.x));
  vec3 facing = vec3(yaw.x * cos(aFacing.y), sin(aFacing.y), yaw.y * cos(aFacing.y));
  vec3 right = vec3(yaw.y, 0.0, -yaw.x);
  vAt = position.xy * 2.0;
  vWide = aFacing.zw;
  vTint = aTint;
  gl_Position = projectionMatrix * viewMatrix * vec4(aPlace.xyz + (right * vAt.x + cross(facing, right) * vAt.y) * aPlace.w, 1.0);
}
`;

const FRAGMENT = /* glsl */ `
uniform vec3 uInk;
uniform float uNow;
varying vec2 vAt;
varying vec2 vWide;
varying vec4 vTint;
void main() {
  float l = length(vAt);
  if (l > 1.0) discard;
  float angle = atan(vAt.x, vAt.y);
  // Along the stroke, from his left to his right: 0 where the brush sets down, 1 where it lifts off.
  float along = angle / (2.0 * vWide.x) + 0.5;
  float wet = spread(texture2D(uNoise, vec2(along * 0.55 + 0.13, l * 0.5 + uNow * 0.006)).r);
  float at = l + 0.05 * sin(angle * 3.0 + 0.7) + 0.07 * (wet - 0.5);
  // Bristles run along the stroke, though never quite in parallel: long in the angle and fine in the radius.
  float hair = at + 0.06 * sin(angle * 1.7 + 1.1);
  float bristle = spread(texture2D(uNoise, vec2(along * 0.31, hair * 2.3)).r) * 0.6 + spread(texture2D(uNoise, vec2(along * 0.8 + 0.4, hair * 6.7)).r) * 0.4;
  // Dense where the blades are widest, gone at the hilts, torn towards the points.
  float body = smoothstep(0.17, 0.44, at) * (1.0 - smoothstep(0.60, 1.0, at));
  // The brush sets down wet, and has run dry where it lifts off.
  float ends = smoothstep(-0.01, 0.07, along) * (1.0 - smoothstep(0.62, 1.02, along));
  float dry = 1.0 - body * (0.42 + 0.50 * ends);
  float ink = smoothstep(dry - 0.10, dry + 0.18, bristle * 0.85 + wet * 0.15) * smoothstep(0.0, 0.12, ends) * smoothstep(0.0, 0.12, vWide.y * 1.12 - along);
  float hem = exp(-pow((at - 0.86) / 0.03, 2.0)) * smoothstep(0.45, 0.85, bristle) * ends;
  // Ink dries darkest where it stood longest.
  float cover = vTint.a * ink * (0.70 + 0.30 * smoothstep(0.35, 0.75, wet * 0.6 + bristle * 0.4));
  paint(uInk * cover + vTint.rgb * hem, cover);
}
`;

export class Wash {
  private readonly batch: LiveBatch;

  constructor(ctx: RenderContext, uniforms: Record<string, IUniform>) {
    this.batch = new LiveBatch(ctx.scene, {
      name: 'wash',
      shape: new PlaneGeometry(1, 1),
      material: effectMaterial('wash', { uNoise: uniforms.uNoise, uNow: uniforms.uNow, uInk: { value: INK } }, VERTEX, FRAGMENT),
      layout: { aPlace: 4, aFacing: 4, aTint: 4 },
      capacity: 2,
      order: ORDER.seal,
      reflect: true,
    });
  }

  /** For this frame only. `tilt` is 0 upright and a quarter turn lying flat, `half` half the angle it covers, `drawn` how much of it there is. */
  show(x: number, y: number, z: number, radius: number, yaw: number, tilt: number, half: number, drawn: number, { r, g, b }: Color, power: number, cover: number): void {
    const { data } = this.batch;
    let i = this.batch.next();
    data[i++] = x;
    data[i++] = y;
    data[i++] = z;
    data[i++] = radius;
    data[i++] = yaw;
    data[i++] = tilt;
    data[i++] = half;
    data[i++] = drawn;
    data[i++] = r * power;
    data[i++] = g * power;
    data[i++] = b * power;
    data[i] = cover;
  }

  flush(): void {
    this.batch.flush();
  }

  dispose(): void {
    this.batch.dispose();
  }
}
