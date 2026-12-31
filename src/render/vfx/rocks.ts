/**
 * Stones that a blow breaks out of the ground. Each is a box that has been cut nine times, with flat faces of which every one is a little
 * lighter or darker than the next, since that is how a broken stone tells itself from a cast one. They leave the floor lying flat, as the
 * piece of it that they were, turn over a few times, bounce once and once more, and lie flat again. Under each goes its shadow.
 */
import { BufferAttribute, BufferGeometry, FrontSide, InstancedBufferGeometry, Mesh, NoBlending, PlaneGeometry, ShaderMaterial, Vector3, type Color, type IUniform } from 'three';
import type { RenderContext } from '../contracts';
import { LOCAL_LIGHT_GLSL } from '../stylized';
import { RingBatch } from './batch';
import { hash, pick, rand, type Range } from './math';
import { effectMaterial, ORDER } from './shading';
import { scaledCount } from './sparks';

export interface Throw {
  /** Half its length in metres. */
  readonly size: Range;
  /** Metres a second along the ground, and up. */
  readonly out: Range;
  readonly up: Range;
  readonly life: Range;
  /** How often it turns over. */
  readonly turns: Range;
  /** A plate instead of a stone. */
  readonly flat?: boolean;
}

const MOTION = /* glsl */ `
attribute vec4 aFrom;  // position, birth
attribute vec4 aGoes;  // velocity, life
attribute vec4 aRock;  // half its length, which of the shapes, half turns over, yaw
attribute vec4 aTint;  // rgb, how light it is
uniform float uNow;
const float FALLS = 11.0;
// Where it is: height, how far it has come, how much of its turning is done.
vec3 flight(float age, float up, out float rests) {
  float first = 2.0 * up / FALLS;
  float again = up * 0.34;
  float second = 2.0 * again / FALLS;
  float last = again * 0.3;
  float third = 2.0 * last / FALLS;
  rests = first + second + third;
  float a = min(age, first), b = clamp(age - first, 0.0, second), c = clamp(age - first - second, 0.0, third);
  float high = age < first ? up * a - 0.5 * FALLS * a * a : age < first + second ? again * b - 0.5 * FALLS * b * b : last * c - 0.5 * FALLS * c * c;
  return vec3(max(high, 0.0), a + 0.6 * b + 0.3 * c, (a + 0.45 * b + 0.2 * c) / (first + 0.45 * second + 0.2 * third));
}
`;
const VERTEX = /* glsl */ `
${MOTION}
attribute vec3 aFace;  // which shape it belongs to, how light it is, how far from its edge this is
varying vec3 vNormalW;
varying vec3 vWorld;
varying vec3 vTint;
varying float vVeil;
varying vec4 vStone;  // where on the stone, in metres, and how far from an edge
vec3 turnBy(vec3 v, vec3 axis, float a) {
  float c = cos(a);
  return v * c + cross(axis, v) * sin(a) + axis * dot(axis, v) * (1.0 - c);
}
void main() {
  float age = uNow - aFrom.w;
  if (age < 0.0 || age >= aGoes.w || aFace.x != aRock.y) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    return;
  }
  float rests;
  vec3 way = flight(age, max(aGoes.y, 0.05), rests);
  vec3 axis = normalize(vec3(aGoes.z + 0.35 * sin(aRock.w * 7.0), 0.0, -aGoes.x + 0.35 * cos(aRock.w * 5.0)) + 1e-4);
  float over = 3.14159 * aRock.z * way.z;
  vec3 up = vec3(0.0, 1.0, 0.0);
  float yaw = aRock.w + way.z * aRock.z * 0.7;
  // Hardly any of them comes to lie quite level.
  vec3 body = turnBy(turnBy(position * aRock.x, up, yaw), axis, over + 0.22 * sin(aRock.w * 11.0) * way.z);
  vNormalW = turnBy(turnBy(normal, up, yaw), axis, over + 0.22 * sin(aRock.w * 11.0) * way.z);
  // It sinks in the end: stone does not fade.
  float sinks = smoothstep(aGoes.w - 0.45, aGoes.w, age);
  vWorld = aFrom.xyz + vec3(aGoes.x, 0.0, aGoes.z) * way.y + vec3(0.0, way.x + aRock.x * (0.26 - 0.9 * sinks), 0.0) + body;
  vTint = aTint.rgb * aFace.y * aTint.w;
  // The dust it comes out of still lies over it, over one more than over the next.
  vVeil = fract(aRock.w * 3.7) * 0.85 * exp(-5.0 * age);
  vStone = vec4(position * aRock.x + aRock.w, aFace.z * aRock.x);
  gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
}
`;
const FRAGMENT = /* glsl */ `
#include <common>
${LOCAL_LIGHT_GLSL}
uniform vec3 uKey;
uniform vec3 uKeyDir;
uniform vec3 uHemi;
uniform sampler2D uNoise;
varying vec3 vNormalW;
varying vec3 vWorld;
varying vec3 vTint;
varying vec4 vStone;
varying float vVeil;
void main() {
  vec3 n = normalize(vNormalW);
  // The same grain as that of the floor, taken from the side that this face looks to, and edges from which it has crumbled.
  vec3 side = abs(cross(dFdx(vStone.xyz), dFdy(vStone.xyz)));
  vec2 on = side.x > max(side.y, side.z) ? vStone.yz : side.y > side.z ? vStone.xz : vStone.xy;
  float coarse = texture2D(uNoise, on * 0.9).r, fine = texture2D(uNoise, on * 4.3).r;
  float worn = 1.0 - smoothstep(0.0, 0.035, vStone.w - 0.05 * (fine - 0.5));
  vec3 stone = vTint * (0.62 + 0.42 * coarse + 0.44 * fine) * (1.0 + 0.3 * worn);
  n = normalize(n + 0.5 * (vec3(coarse, fine, texture2D(uNoise, on * 2.1 + 0.4).r) - 0.5));
  vec3 light = uKey * (0.8 * saturate(dot(n, uKeyDir))) + uHemi * (0.3 + 0.16 * n.y) + localLight(vWorld, n);
  // Close to the ground less light gets under it.
  light *= mix(0.62, 1.0, smoothstep(0.0, 0.16, vWorld.y + 0.05 * n.y));
  gl_FragColor = vec4(min(mix(stone * light, vTint * (0.45 * uKey + 0.4 * uHemi), vVeil), vec3(0.96)), 1.0);
}
`;
const SHADOW_VERTEX = /* glsl */ `
${MOTION}
uniform vec3 uKeyDir;
varying vec2 vAt;
varying float vDark;
void main() {
  float age = uNow - aFrom.w;
  if (age < 0.0 || age >= aGoes.w) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    return;
  }
  float rests;
  vec3 way = flight(age, max(aGoes.y, 0.05), rests);
  vec2 slides = uKeyDir.xz / max(uKeyDir.y, 0.35) * way.x;
  float size = aRock.x * (1.25 + 0.7 * way.x);
  vec3 at = vec3(aFrom.x + aGoes.x * way.y - slides.x + position.x * size * 2.0, 0.03, aFrom.z + aGoes.z * way.y - slides.y + position.y * size * 2.0);
  vAt = position.xy * 2.0;
  vDark = 0.62 / (1.0 + 1.6 * way.x) * (1.0 - smoothstep(aGoes.w - 0.45, aGoes.w, age));
  gl_Position = projectionMatrix * viewMatrix * vec4(at, 1.0);
  vec4 nearer = projectionMatrix * viewMatrix * vec4(at + normalize(cameraPosition - at) * 0.1, 1.0);
  gl_Position.z = nearer.z / nearer.w * gl_Position.w;
}
`;
const SHADOW = /* glsl */ `
varying vec2 vAt;
varying float vDark;
void main() {
  paint(vec3(0.0), vDark * smoothstep(1.0, 0.25, length(vAt)));
}
`;

const LAYOUT = { aFrom: 4, aGoes: 4, aRock: 4, aTint: 4 };
/** Stones first, then plates. */
const SHAPES = [{ cuts: 9, half: [1, 0.5, 0.7], seed: 3 }, { cuts: 8, half: [1, 0.55, 0.66], seed: 41 }, { cuts: 5, half: [1, 0.17, 0.8], seed: 77, level: true }] as const satisfies readonly Shape[];

type Corners = Vector3[];
/** How often it is cut, half its length, height and depth, and whether the cuts leave its upper side as it is. `far`: at which share of
 * the way out to its corners they go through. */
export type Shape = { readonly cuts: number; readonly half: readonly [number, number, number]; readonly seed: number; readonly level?: boolean; readonly far?: Range };
/** A box from which one plane after the other takes a corner off. */
function cut({ cuts, half: [hx, hy, hz], seed, level, far: [least, most] = [0.66, 0.92] }: Shape): Corners[] {
  let n = seed;
  const next = (from: number, to: number) => from + (to - from) * hash(n++);
  const corner = (i: number) => new Vector3(i & 1 ? hx : -hx, i & 2 ? hy : -hy, i & 4 ? hz : -hz);
  let faces: Corners[] = [[0, 4, 6, 2], [1, 3, 7, 5], [0, 1, 5, 4], [2, 6, 7, 3], [0, 2, 3, 1], [4, 5, 7, 6]].map((face) => face.map(corner));
  for (let i = 0; i < cuts; i++) {
    const normal = new Vector3(next(-1, 1), level ? next(-0.25, 0.25) : next(-1, 1), next(-1, 1)).normalize();
    const far = Math.max(...faces.flat().map((p) => p.dot(normal))) * next(least, most);
    const rim: Corners = [];
    faces = faces
      .map((face) =>
        face.flatMap((p, k) => {
          const q = face[(k + 1) % face.length];
          const [a, b] = [p.dot(normal) - far, q.dot(normal) - far];
          const kept = a <= 0 ? [p] : [];
          if (a * b >= 0) return kept;
          const between = p.clone().lerp(q, a / (a - b));
          rim.push(between);
          return [...kept, between];
        }),
      )
      .filter((face) => face.length > 2);
    if (rim.length < 3) continue;
    const middle = rim.reduce((sum, p) => sum.add(p), new Vector3()).divideScalar(rim.length);
    const u = rim[0].clone().sub(middle).normalize();
    const v = normal.clone().cross(u);
    const turn = (p: Vector3) => Math.atan2(p.clone().sub(middle).dot(v), p.clone().sub(middle).dot(u));
    faces.push(rim.sort((p, q) => turn(p) - turn(q)).filter((p, k, all) => p.distanceTo(all[(k + 1) % all.length]) > 1e-4));
  }
  return faces.filter((face) => face.length > 2);
}
/** All of them in one, so that one draw call does for them. Every corner knows which of them it belongs to. */
export function shapes(all: readonly Shape[] = SHAPES): BufferGeometry {
  const [position, normal, face] = [[] as number[], [] as number[], [] as number[]];
  for (const [which, shape] of all.entries())
    for (const [k, corners] of cut(shape).entries()) {
      const out = corners[1].clone().sub(corners[0]).cross(corners[2].clone().sub(corners[0])).normalize();
      if (out.dot(corners[0]) < 0) {
        corners.reverse();
        out.negate();
      }
      const light = 0.72 + 0.62 * hash(which * 31 + k * 7.7);
      // From its middle, so that every point knows how far it is from the edge.
      const middle = corners.reduce((sum, p) => sum.add(p), new Vector3()).divideScalar(corners.length);
      for (const [i, p] of corners.entries()) {
        const q = corners[(i + 1) % corners.length];
        const inside = middle.clone().sub(p).cross(q.clone().sub(p)).length() / Math.max(1e-4, q.distanceTo(p));
        for (const [at, deep] of [[middle, inside], [p, 0], [q, 0]] as const) {
          position.push(at.x, at.y, at.z);
          normal.push(out.x, out.y, out.z);
          face.push(which, light, deep);
        }
      }
    }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(position), 3));
  geometry.setAttribute('normal', new BufferAttribute(new Float32Array(normal), 3));
  geometry.setAttribute('aFace', new BufferAttribute(new Float32Array(face), 3));
  return geometry;
}

export class Rocks {
  private readonly batch: RingBatch;
  private readonly shadow: Mesh<InstancedBufferGeometry, ShaderMaterial>;
  private now = 0;

  constructor(private readonly ctx: Pick<RenderContext, 'scene' | 'quality'>, uniforms: Record<string, IUniform>, capacity = 168) {
    // Drawn after the dust that they come out of, which is made of flat pictures and would cut them in two. None of them has a hollow
    // that would hide a part of it, so they need no depth of their own, and every warning goes over them.
    const material = new ShaderMaterial({ name: 'vfx.rocks', uniforms, vertexShader: VERTEX, fragmentShader: FRAGMENT, side: FrontSide, transparent: true, depthWrite: false, blending: NoBlending });
    this.batch = new RingBatch(ctx.scene, { name: 'rocks', shape: shapes(), material, layout: LAYOUT, capacity, order: ORDER.stroke + 0.01 });
    const plane = new PlaneGeometry(1, 1);
    const geometry = new InstancedBufferGeometry();
    geometry.setIndex(plane.index);
    geometry.setAttribute('position', plane.getAttribute('position'));
    for (const key of Object.keys(LAYOUT)) geometry.setAttribute(key, this.batch.mesh.geometry.getAttribute(key));
    this.shadow = new Mesh(geometry, effectMaterial('rocks.shadow', { uNoise: uniforms.uNoise, uNow: uniforms.uNow, uKeyDir: uniforms.uKeyDir }, SHADOW_VERTEX, SHADOW));
    this.shadow.name = 'vfx.rocks.shadow';
    this.shadow.frustumCulled = this.shadow.matrixAutoUpdate = false;
    this.shadow.renderOrder = ORDER.scar + 0.01;
    ctx.scene.add(this.shadow);
  }

  setTime(now: number) {
    this.now = now;
  }
  /** Out of the ground here, that way, within so many radians to either side, in a few clumps as stone does and not evenly. */
  add({ size, out, up, life, turns, flat }: Throw, many: number, x: number, z: number, way: number, spread: number, tint: Color, { scale = 1, delay = 0, around = 0.12, clumps = 4 } = {}) {
    const { data } = this.batch;
    const middles = Array.from({ length: clumps }, (_, i) => way + spread * (clumps > 1 ? ((i + rand(0.15, 0.85)) / clumps) * 2 - 1 : rand(-1, 1)));
    for (let n = scaledCount(many, this.ctx.quality.particles); n > 0; n--) {
      // Many small ones, and few large.
      const large = Math.random() ** 2.4;
      const half = (size[0] + (size[1] - size[0]) * large) * scale;
      const a = middles[n % clumps] + rand(-0.16, 0.16);
      const speed = pick(out) * (1 - 0.45 * large) * Math.sqrt(scale);
      const lasts = pick(life);
      let i = this.batch.next(this.now + delay + lasts);
      for (const value of [x + Math.sin(a) * rand(0, around), 0, z + Math.cos(a) * rand(0, around), this.now + delay, Math.sin(a) * speed, pick(up) * (1 - 0.25 * large) * Math.sqrt(scale), Math.cos(a) * speed, lasts, half, flat ? 2 : n % 2, Math.round(pick(turns)), rand(0, 6.28), tint.r, tint.g, tint.b, rand(0.62, 1.2)])
        data[i++] = value;
    }
  }
  flush() {
    this.batch.flush(this.now);
    this.shadow.visible = this.batch.mesh.visible;
    this.shadow.geometry.instanceCount = this.batch.mesh.geometry.instanceCount;
  }
  dispose() {
    this.batch.dispose();
    this.shadow.removeFromParent();
    this.shadow.geometry.dispose();
    this.shadow.material.dispose();
  }
}
