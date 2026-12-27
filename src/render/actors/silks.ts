/** Ribbons of silk at the pommels of the flying blades. Three links each are simulated; the graphics card weaves a smooth, waving band through them. */
import { PlaneGeometry, Vector3, type Color, type IUniform } from 'three';
import type { RenderContext } from '../contracts';
import type { Environment } from '../environment';
import { LiveBatch } from '../vfx/batch';
import { effectMaterial, ORDER } from '../vfx/shading';

/** Where a ribbon is tied to the weapon, and its size in metres. */
export interface Hem {
  at: Vector3;
  length: number;
  width: number;
}

const NUMBERS = 5;

export function hemsOf(numbers: readonly number[] = []): Hem[] {
  return Array.from({ length: numbers.length / NUMBERS }, (_, i) => {
    const [x, y, z, length, width] = numbers.slice(i * NUMBERS, (i + 1) * NUMBERS);
    return { at: new Vector3(x, y, z), length, width };
  });
}

const LINKS = 3;
const LONGEST_STEP = 1 / 90;
/** Silk weighs next to nothing: it sinks slowly and goes where the air goes. */
const GRAVITY = 3.4;
const DRAG = 4.2;
/** Faster than any blade: a jump, not a motion. */
const JUMP = 60;

const before = new Vector3();
const link = new Vector3();
const moved = new Vector3();

export class Silk {
  readonly points = Array.from({ length: LINKS + 1 }, () => new Vector3());
  hem: Hem | null = null;
  /** How strongly it waves, from 0 to 1. */
  flow = 0;
  private readonly speeds = Array.from({ length: LINKS + 1 }, () => new Vector3());

  constructor(readonly seed: number) {}

  /** Lets it hang from a point. */
  hang(hem: Hem, from: Vector3): void {
    this.hem = hem;
    this.points.forEach((point, i) => point.copy(from).setY(from.y - (hem.length * i) / LINKS));
    for (const speed of this.speeds) speed.setScalar(0);
  }

  update(dt: number, from: Vector3, air: Vector3): void {
    const { hem, points, speeds } = this;
    if (!hem || dt <= 0) return;
    moved.subVectors(from, points[0]);
    if (moved.length() > JUMP * Math.max(dt, 1 / 60)) for (const point of points) point.add(moved);
    const steps = Math.ceil(dt / LONGEST_STEP);
    const h = dt / steps;
    const rest = hem.length / LINKS;
    const start = before.copy(points[0]);
    const [sx, sy, sz] = [start.x, start.y, start.z];
    let fast = 0;
    for (let n = 1; n <= steps; n++) {
      points[0].set(sx + ((from.x - sx) * n) / steps, sy + ((from.y - sy) * n) / steps, sz + ((from.z - sz) * n) / steps);
      for (let i = 1; i <= LINKS; i++) {
        const point = points[i];
        const speed = speeds[i];
        before.copy(point);
        speed.x += (air.x - speed.x) * DRAG * h;
        speed.y += (air.y - speed.y) * DRAG * h - GRAVITY * h;
        speed.z += (air.z - speed.z) * DRAG * h;
        point.addScaledVector(speed, h);
        link.subVectors(point, points[i - 1]);
        const size = link.length() || 1;
        point.copy(points[i - 1]).addScaledVector(link, rest / size);
        speed.subVectors(point, before).divideScalar(h).clampLength(0, 30);
        if (i === LINKS) fast = speed.length();
      }
    }
    this.flow += (Math.min(1, fast / 7) - this.flow) * (1 - Math.exp(-5 * dt));
  }
}

const VERTEX = /* glsl */ `
attribute vec4 aKnot;  // where it is tied, and half its width
attribute vec4 aFirst; // its first link, and a number of its own
attribute vec4 aNext;  // the second, and how strongly it waves
attribute vec4 aLast;  // the end, and how much of it is there
attribute vec3 aTint;
uniform float uNow;
varying vec2 vAt;      // across -1 to 1, along 0 to 1
varying float vFold;
varying vec3 vTint;
varying float vHere;
varying float vSeed;
void main() {
  vec3 p[6];
  p[1] = aKnot.xyz;
  p[2] = aFirst.xyz;
  p[3] = aNext.xyz;
  p[4] = aLast.xyz;
  p[0] = p[1] * 2.0 - p[2];
  p[5] = p[4] * 2.0 - p[3];
  float t = position.y + 0.5;
  float s = min(t * 3.0, 2.9999);
  int i = int(s);
  float f = s - float(i);
  vec3 a = p[i], b = p[i + 1], c = p[i + 2], d = p[i + 3];
  vec3 at = 0.5 * (2.0 * b + (c - a) * f + (2.0 * a - 5.0 * b + 4.0 * c - d) * f * f + (3.0 * b - a - 3.0 * c + d) * f * f * f);
  vec3 way = normalize(c - a + (2.0 * (2.0 * a - 5.0 * b + 4.0 * c - d) * f + 3.0 * (3.0 * b - a - 3.0 * c + d) * f * f) + vec3(0.0, -1e-4, 0.0));
  vec3 eye = normalize(cameraPosition - at);
  vec3 side = normalize(cross(way, eye) + vec3(1e-5, 0.0, 0.0));
  vec3 out_ = cross(side, way);
  float wave = t * 8.5 - uNow * (3.2 + 3.0 * aNext.w) + aFirst.w * 6.283;
  float swing = t * (0.022 + 0.030 * aNext.w);
  at += side * sin(wave) * swing + out_ * cos(wave * 0.83 + 1.0) * swing;
  // It winds about itself on the way down, which is what makes folds.
  float twist = sin(wave * 0.55 + aFirst.w * 9.0) * (0.35 + 0.9 * t);
  float wide = aKnot.w * (0.45 + 0.75 * smoothstep(0.0, 0.35, t) + 0.30 * t);
  at += (side * cos(twist) + out_ * sin(twist)) * position.x * 2.0 * wide;
  vAt = vec2(position.x * 2.0, t);
  vFold = twist + cos(wave) * 0.35;
  vTint = aTint;
  vHere = aLast.w;
  vSeed = aFirst.w;
  gl_Position = projectionMatrix * viewMatrix * vec4(at, 1.0);
}
`;

const FRAGMENT = /* glsl */ `
uniform vec3 uLit;
varying vec2 vAt;
varying float vFold;
varying vec3 vTint;
varying float vHere;
varying float vSeed;
void main() {
  // The end is cut like the tail of a swallow.
  float cut = 1.0 - (vAt.y - 0.86) / 0.14 * (1.0 - abs(vAt.x)) * 1.0;
  if (vAt.y > 0.86 && cut < 0.42) discard;
  float across = abs(vAt.x);
  float weave = 0.9 + 0.2 * texture2D(uNoise, vec2(vAt.x * 0.16 + vSeed, vAt.y * 1.9)).r;
  float shade = 0.42 + 0.58 * pow(abs(cos(vFold + vAt.x * 0.5)), 1.4);
  float peak = max(max(vTint.r, max(vTint.g, vTint.b)), 1e-3);
  vec3 dye = mix(vTint, vec3(peak), 0.16);
  // A pale border, and light that shines through where it is thin.
  float hem = smoothstep(0.66, 0.80, across) * (1.0 - smoothstep(0.93, 1.0, across));
  vec3 cloth = dye * shade * weave * uLit + mix(dye, vec3(peak), 0.55) * hem * (0.18 + 0.35 * uLit) + dye * 0.16 * shade;
  float whole = vHere * smoothstep(0.0, 0.03, vAt.y) * (1.0 - smoothstep(0.96, 1.0, across));
  paint(cloth * whole, 0.90 * whole);
}
`;

/** Ribbons of both fans together. */
const CAPACITY = 48;

export class Silks {
  private readonly batch: LiveBatch;
  private readonly now = { value: 0 };
  private readonly lit: IUniform<Vector3> = { value: new Vector3() };

  constructor(ctx: Pick<RenderContext, 'scene' | 'env'>) {
    this.batch = new LiveBatch(ctx.scene, {
      name: 'silks',
      shape: new PlaneGeometry(1, 1, 2, 22),
      material: effectMaterial('silks', { uNoise: ctx.env.uniforms.uNoise, uNow: this.now, uLit: this.lit }, VERTEX, FRAGMENT),
      layout: { aKnot: 4, aFirst: 4, aNext: 4, aLast: 4, aTint: 3 },
      capacity: CAPACITY,
      // Before anything that only glows.
      order: ORDER.ribbon - 2,
      reflect: true,
    });
  }

  /** The light cloth has around it: that of the sky and part of the moon's. */
  begin({ palette }: Environment, time: number): void {
    const { hemiSky, hemiIntensity, key, keyIntensity } = palette;
    const moon = keyIntensity * 0.14;
    this.now.value = time;
    this.lit.value.set(hemiSky.r * hemiIntensity + key.r * moon, hemiSky.g * hemiIntensity + key.g * moon, hemiSky.b * hemiIntensity + key.b * moon).clampScalar(0, 1);
  }

  /** `here` is how much of it there is, 0 to 1. */
  draw({ flow, hem, points, seed }: Silk, tint: Color, size: number, here: number): void {
    if (!hem || here <= 0.01) return;
    const { data } = this.batch;
    const start = this.batch.next();
    let i = start;
    for (const { x, y, z } of points) {
      data[i] = x;
      data[i + 1] = y;
      data[i + 2] = z;
      i += 4;
    }
    data[start + 3] = hem.width * 0.5 * size;
    data[start + 7] = seed;
    data[start + 11] = flow;
    data[start + 15] = here;
    data[i++] = tint.r;
    data[i++] = tint.g;
    data[i] = tint.b;
  }

  flush(): void {
    this.batch.flush();
  }

  dispose(): void {
    this.batch.dispose();
  }
}
