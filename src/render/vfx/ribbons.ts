/**
 * Ribbons drawn from the path something really took. Every trail of light in the game
 * (katana, dash, souls) goes into one strip, so they cost one draw call.
 * Those written in ink have a strip of their own, see strokes.ts.
 */
import { BufferGeometry, DynamicDrawUsage, InterleavedBuffer, InterleavedBufferAttribute, Mesh, type Color, type IUniform, type ShaderMaterial } from 'three';
import { LAYER_REFLECT, type RenderContext } from '../contracts';
import { effectMaterial, ORDER } from './shading';

/**
 * steel  what the edge of a blade leaves: bright at its tip, streaked behind
 * soul   the soft tail of a spirit flame
 * rush   the lines a body in a hurry leaves behind
 */
export const RIBBON = { steel: 0, soul: 1, rush: 2 } as const;
export type RibbonStyle = (typeof RIBBON)[keyof typeof RIBBON];

/** Layout of one rung: any value in front, the two edge points, age 0 to 1, metres along the path, and how much ink there is, for strokes of the brush. */
export const RUNG = { age: 7, along: 8, ink: 9, floats: 10 } as const;

export interface RungLook {
  style: number;
  tint: Color;
  /** What the tint turns into with age, if it does. */
  fades?: Color;
  strength: number;
  /** Keeps the grain of one ribbon different from the next. */
  seed: number;
}

const VERTEX = /* glsl */ `
attribute vec4 aEdge;   // age 0 (now) .. 1 (gone), across 0 .. 1, style, seed
attribute vec4 aTint;   // rgb times strength, metres along
varying vec4 vEdge;
varying vec4 vTint;
void main() {
  vEdge = aEdge;
  vTint = aTint;
  gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0);
}
`;

const FRAGMENT = /* glsl */ `
varying vec4 vEdge;
varying vec4 vTint;
void main() {
  // Multisampling can push a varying slightly past its range, and pow() of a negative is not a number.
  float age = saturate(vEdge.x);
  float v = saturate(vEdge.y);
  float style = vEdge.z;
  float seed = vEdge.w;
  vec3 tint = vTint.rgb;
  float peak = max(max(tint.r, max(tint.g, tint.b)), 1e-3);
  vec3 hot = kindle(tint / peak) * peak;
  float along = vTint.w;
  float left_ = 1.0 - age;
  float broad = spread(texture2D(uNoise, vec2(along * 0.05 + seed, v * 0.55 + seed * 5.0)).r);
  float fine = spread(texture2D(uNoise, vec2(along * 0.12 + seed, v * 1.7 + seed * 2.0)).r);
  float bristle = broad * 0.5 + fine * 0.5;
  // Ribbons fade in at both long edges, so no hard geometry shows.
  float rim = smoothstep(0.0, 0.04, v) * (1.0 - smoothstep(0.965, 1.0, v));
  if (style < 0.5) {
    float whole = smoothstep(age * 1.25 - 0.3, age * 1.25 + 0.05, bristle + v * 0.18);
    float edge = exp(-pow((1.0 - v) / 0.06, 2.0));
    float body = pow(v, 1.7);
    float now = exp(-age * 7.0);
    float thread = pow(fine, 3.0) * body;
    paint((hot * edge * (0.7 + 1.1 * now) + tint * thread * (0.5 + 0.8 * now) + deepen(tint) * body * (0.35 + 0.45 * now) * left_) * whole * rim,
      (body * 0.34 * left_ + edge * 0.4) * whole * rim);
  } else if (style < 1.5) {
    float wave = (texture2D(uNoise, vec2(along * 0.16 + seed, seed)).r - 0.5) * 1.6 * age;
    float d = abs(v - 0.5 + wave * 0.5) * 2.0;
    float core = exp(-d * d * 16.0);
    float sheath = exp(-d * d * 4.0);
    float torn = smoothstep(age * 0.9 - 0.1, age * 0.9 + 0.35, broad + 0.2);
    paint((hot * core * 0.8 * left_ * left_ + tint * sheath * 0.36 * left_) * torn * rim, (core * 0.4 + sheath * 0.34) * left_ * torn * rim);
  } else {
    float wide = spread(texture2D(uNoise, vec2(along * 0.030 + seed, v * 0.95 + seed)).r);
    float thin = spread(texture2D(uNoise, vec2(along * 0.045 - seed, v * 2.60)).r);
    float line = pow(wide, 4.0) * 0.5 + pow(thin, 5.0) * 0.8;
    float whole = smoothstep(age * 1.1 - 0.25, age * 1.1 + 0.1, wide * 0.5 + thin * 0.5) * smoothstep(0.0, 0.22, v) * (1.0 - smoothstep(0.78, 1.0, v));
    // They begin a little behind him, each at its own distance, or they would end in one straight cut.
    whole *= smoothstep(0.0, 0.16, age - 0.14 * broad);
    paint((hot * pow(thin, 7.0) * 0.9 + tint * line * 0.75) * whole * left_, line * 0.45 * whole * left_);
  }
}
`;

const FLOATS = 11;
/**
 * Points across a rung. The one in the middle keeps the core of a ribbon on its
 * path: with two, each half of a quad pulls it to its own side and the line saws.
 */
const ACROSS = 3;
const STRIDE = ACROSS * FLOATS;
/** Four triangles between two rungs, mirrored about the middle. */
const BETWEEN = [0, 3, 1, 1, 3, 4, 1, 4, 2, 2, 4, 5];

export interface Strip {
  name: string;
  order: number;
  /** The most rungs it can hold. */
  most: number;
  uniforms: Record<string, IUniform>;
  fragment: string;
}

export class Ribbons {
  private readonly mesh: Mesh<BufferGeometry, ShaderMaterial>;
  private readonly most: number;
  private readonly data: Float32Array;
  private readonly buffer: InterleavedBuffer;
  private rungs = 0;
  private warm = false;

  constructor(ctx: Pick<RenderContext, 'scene'>, uniforms: Record<string, IUniform>, strip?: Strip) {
    const { name, order, most, uniforms: own, fragment } = strip ?? { name: 'ribbons', order: ORDER.ribbon, most: 4800, uniforms: {}, fragment: FRAGMENT };
    this.most = most;
    this.data = new Float32Array(most * STRIDE);
    this.buffer = new InterleavedBuffer(this.data, FLOATS).setUsage(DynamicDrawUsage);
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new InterleavedBufferAttribute(this.buffer, 3, 0));
    geometry.setAttribute('aEdge', new InterleavedBufferAttribute(this.buffer, 4, 3));
    geometry.setAttribute('aTint', new InterleavedBufferAttribute(this.buffer, 4, 7));
    const index: number[] = [];
    for (let i = 0; i < most - 1; i++) for (const corner of BETWEEN) index.push(i * ACROSS + corner);
    geometry.setIndex(index);
    this.mesh = new Mesh(geometry, effectMaterial(name, { uNoise: uniforms.uNoise, ...own }, VERTEX, fragment));
    this.mesh.name = `vfx.${name}`;
    this.mesh.frustumCulled = false;
    this.mesh.matrixAutoUpdate = false;
    this.mesh.renderOrder = order;
    this.mesh.layers.enable(LAYER_REFLECT);
    ctx.scene.add(this.mesh);
  }

  /** Room for this many more rungs? Ask before starting a strip. */
  fits(rungs: number): boolean {
    return this.rungs + rungs <= this.most;
  }

  /** Adds one rung of the ladder: the two edge points, how old it is, and how it looks. */
  rung(at: Float64Array, { style, seed, tint, fades = tint, strength }: RungLook): void {
    let i = this.rungs * STRIDE;
    const { data } = this;
    const age = at[RUNG.age];
    const kind = this.kind(style, at);
    for (let point = 0; point < ACROSS; point++) {
      const v = point / (ACROSS - 1);
      data[i++] = at[1] + (at[4] - at[1]) * v;
      data[i++] = at[2] + (at[5] - at[2]) * v;
      data[i++] = at[3] + (at[6] - at[3]) * v;
      data[i++] = age;
      data[i++] = v;
      data[i++] = kind;
      data[i++] = seed;
      data[i++] = (tint.r + (fades.r - tint.r) * age) * strength;
      data[i++] = (tint.g + (fades.g - tint.g) * age) * strength;
      data[i++] = (tint.b + (fades.b - tint.b) * age) * strength;
      data[i++] = at[RUNG.along];
    }
    this.rungs++;
  }

  /** What the shader is told about its style. */
  protected kind(style: number, _at: Float64Array): number {
    return style;
  }

  /** Folds the strip to the middle of a rung, so the jump to the next ribbon has no area. */
  pinch(at: Float64Array): void {
    const from = this.rungs * STRIDE;
    const { data } = this;
    data.fill(0, from, from + STRIDE);
    for (let point = 0; point < ACROSS; point++) {
      const to = from + point * FLOATS;
      data[to] = (at[1] + at[4]) / 2;
      data[to + 1] = (at[2] + at[5]) / 2;
      data[to + 2] = (at[3] + at[6]) / 2;
      data[to + 3] = 1;
    }
    this.rungs++;
  }

  flush(): void {
    const { geometry } = this.mesh;
    if (this.rungs) {
      this.buffer.addUpdateRange(0, this.rungs * STRIDE);
      this.buffer.needsUpdate = true;
    }
    // The first frame draws one empty step, so the driver has the pipeline ready.
    const steps = this.rungs ? this.rungs - 1 : this.warm ? 0 : 1;
    this.warm = true;
    this.mesh.visible = steps > 0;
    geometry.setDrawRange(0, steps * BETWEEN.length);
    this.rungs = 0;
  }

  dispose(): void {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}
