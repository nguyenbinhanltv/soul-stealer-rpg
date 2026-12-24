/**
 * Walls of water that cross the whole pond, and jets as thick as a tree. A wall
 * is drawn exactly where the rules have it: its two feet mark how deep it is, and
 * nothing of it reaches into its gap.
 */
import { BufferGeometry, Float32BufferAttribute, type IUniform, type Vector3 } from 'three';
import { DRAGON } from '../../game/config';
import type { RenderContext } from '../contracts';
import { LiveBatch } from './batch';
import { Pool, progress, type Timed } from './pool';
import { COLORS, effectMaterial, ORDER } from './shading';

const { opening, thick } = DRAGON.billow;
/** Metres from its feet to its lip, how far its back reaches behind it, and how far the lip hangs over. */
const WALL = { height: 2.3, back: 1.5, lip: 0.55 };
/** The pond it crosses, in metres round the middle. */
const POND = 16.6;

const WALL_VERTEX = /* glsl */ `
attribute vec4 aPlace;  // a point of the wall, the way it goes
attribute vec4 aShape;  // place of the gap, height, seed, seconds alive
uniform sampler2D uNoise;
varying vec4 vWall;     // metres to the left, up the profile, rise, metres from the gap
varying vec4 vLook;     // seed, seconds alive, height, how much of it there is towards the banks
void main() {
  vec2 way = aPlace.zw;
  vec2 left = vec2(way.y, -way.x);
  float along = dot(aPlace.xy, way);
  float chord = sqrt(max(0.0, ${POND.toFixed(1)} * ${POND.toFixed(1)} - along * along));
  float l = position.x * chord;
  float v = position.y;
  float open = abs(l - aShape.x) - ${opening.toFixed(2)};
  float banks = smoothstep(0.0, 0.16, 1.0 - abs(position.x));
  float seed = aShape.z;
  float alive = aShape.w;
  float swell = clamp((texture2D(uNoise, vec2(l * 0.045 + seed, alive * 0.16)).r - 0.27) * 2.2, 0.0, 1.0);
  float torn = clamp((texture2D(uNoise, vec2(l * 0.21 - seed, alive * 0.7)).r - 0.27) * 2.2, 0.0, 1.0);
  float rise = v < 0.72 ? pow(v / 0.72, 1.9) : pow(max(0.0, (1.0 - v) / 0.28), 0.6);
  // It rears up beside the gap, so its edges are the first thing one sees.
  float edge = smoothstep(-0.05, 0.5, open) * (1.0 + 0.35 * exp(-max(open, 0.0) * 1.1));
  float height = aShape.y * (0.62 + 0.32 * swell + 0.24 * torn) * edge * banks;
  float s = v < 0.72 ? mix(-${WALL.back.toFixed(2)}, 0.12, v / 0.72) : mix(0.12, ${(thick / 2).toFixed(2)}, (v - 0.72) / 0.28);
  s += ${WALL.lip.toFixed(2)} * rise * rise * edge;
  vec2 p = way * (along + s) + left * l;
  vec3 world = vec3(p.x, rise * height + 0.03, p.y);
  vWall = vec4(l, v, rise, open);
  vLook = vec4(seed, alive, height, banks);
  gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.0);
}
`;

const WALL_FRAGMENT = /* glsl */ `
uniform vec3 uTint;
uniform vec3 uKey;
varying vec4 vWall;
varying vec4 vLook;
void main() {
  float open = vWall.w;
  if (open < 0.0) discard;
  float l = vWall.x;
  float v = saturate(vWall.y);
  float rise = saturate(vWall.z);
  float seed = vLook.x;
  float alive = vLook.y;
  // Water is pulled up the face, and slides down the back.
  float sheet = spread(texture2D(uNoise, vec2(l * 0.10 + seed, rise * 0.30 - alive * 0.55)).r);
  float thread = spread(texture2D(uNoise, vec2(l * 0.46 - seed, rise * 0.36 - alive * 1.05)).r);
  float fine = spread(texture2D(uNoise, vec2(l * 1.10 + seed * 3.0, rise * 0.55 - alive * 1.6)).r);
  float vein = pow(thread, 2.2) * (0.35 + 0.65 * sheet);
  float lip = smoothstep(0.60, 1.0, rise);
  float torn = smoothstep(lip * 0.60 - 0.08, lip * 0.60 + 0.10, thread * 0.55 + fine * 0.45);
  float behind = smoothstep(0.0, 0.34, v);
  float foam = lip * smoothstep(0.35, 0.75, fine * 0.6 + thread * 0.4);
  // Where exactly it begins to hurt, and where it does not.
  float foot = step(0.72, v) * (1.0 - smoothstep(0.045, 0.085, rise));
  float post = 1.0 - smoothstep(0.03, 0.11, open);
  vec3 deep = vec3(0.010, 0.042, 0.060) * (0.7 + 1.1 * sheet) + vec3(0.05, 0.15, 0.17) * rise * rise * (0.4 + 0.6 * sheet);
  vec3 light = deep + vec3(0.30, 0.42, 0.44) * (vein * 0.55 * rise + foam * 0.95) * (0.45 + 0.35 * uKey);
  light += uTint * (smoothstep(0.86, 1.0, rise) * (0.35 + 0.9 * thread) + 0.10 * vein * rise + 1.5 * foot + 1.3 * post);
  float cover = (0.72 + 0.22 * sheet) * behind;
  float whole = max(torn, max(foot, post)) * vLook.w * smoothstep(0.02, 0.22, vLook.z + foot);
  paint(light * whole * behind, cover * whole);
}
`;

const JET_VERTEX = /* glsl */ `
attribute vec4 aFrom;   // where it leaves the mouth, half its width at the far end
attribute vec4 aTo;     // where it ends, seed
attribute vec2 aTime;   // seconds since it broke loose, share of its life
varying vec4 vJet;      // metres along, across, share of the way, seed
varying vec2 vTime;
void main() {
  float s = position.x;
  vec3 way = aTo.xyz - aFrom.xyz;
  float size = max(length(way), 1e-3);
  vec3 at = aFrom.xyz + way * s;
  vec3 aside = normalize(cross(way / size, cameraPosition - at));
  float half_ = aFrom.w * mix(0.34, 1.0, sqrt(s)) * (1.0 - 0.45 * aTime.y);
  at += aside * position.y * half_;
  vJet = vec4(s * size, position.y, s, aTo.w);
  vTime = aTime;
  gl_Position = projectionMatrix * viewMatrix * vec4(at, 1.0);
}
`;

const JET_FRAGMENT = /* glsl */ `
uniform vec3 uTint;
varying vec4 vJet;
varying vec2 vTime;
void main() {
  float x = abs(vJet.y);
  float run = vJet.x * 0.085 - vTime.x * 3.4;
  float broad = spread(texture2D(uNoise, vec2(run, vJet.y * 0.16 + vJet.w)).r);
  float fine = spread(texture2D(uNoise, vec2(run * 2.3, vJet.y * 0.55 - vJet.w)).r);
  float head = 1.0 - smoothstep(vTime.x / 0.06 - 0.12, vTime.x / 0.06, vJet.z);
  float edge = 0.62 + 0.38 * broad;
  float body = 1.0 - smoothstep(edge - 0.16, edge, x);
  float left_ = smoothstep(vTime.y * 1.3 - 0.35, vTime.y * 1.3 - 0.05, broad * 0.5 + fine * 0.3 + (1.0 - x) * 0.25);
  float whole = body * head * left_;
  float core = exp(-x * x * 9.0);
  float skin = smoothstep(edge - 0.42, edge - 0.10, x) * body;
  vec3 light = vec3(0.03, 0.09, 0.11) + vec3(0.62, 0.78, 0.80) * (core * (0.55 + 0.6 * fine) + 0.30 * fine * broad) + uTint * skin * (0.55 + 0.8 * fine);
  paint(light * whole, whole * (0.55 + 0.35 * core));
}
`;

const ACROSS = 200;
const UP = [0, 0.12, 0.28, 0.44, 0.58, 0.68, 0.76, 0.86, 0.94, 1];

/** A sheet that runs from `fromX` to 1 in steps, with the given rows across. */
function sheet(steps: number, fromX: number, rows: readonly number[]): BufferGeometry {
  const position: number[] = [];
  const index: number[] = [];
  const row = rows.length;
  for (let i = 0; i <= steps; i++) {
    for (const v of rows) position.push(fromX + ((1 - fromX) * i) / steps, v, 0);
    if (i === steps) break;
    for (let j = 0; j < row - 1; j++) {
      const k = i * row + j;
      index.push(k, k + row, k + 1, k + 1, k + row, k + row + 1);
    }
  }
  return new BufferGeometry().setAttribute('position', new Float32BufferAttribute(position, 3)).setIndex(index);
}

interface Jet extends Timed {
  from: [number, number, number];
  to: [number, number, number];
  half: number;
  seed: number;
}

export class Billows {
  private readonly walls: LiveBatch;
  private readonly jets: LiveBatch;
  private readonly pool = new Pool<Jet>(8, () => ({ born: 0, life: 1, from: [0, 0, 0], to: [0, 0, 1], half: 0.5, seed: 0 }));

  constructor({ scene }: RenderContext, { uNoise, uKey }: Record<string, IUniform>) {
    const uTint = { value: COLORS.hostile };
    this.walls = new LiveBatch(scene, {
      name: 'billows',
      shape: sheet(ACROSS, -1, UP),
      material: effectMaterial('billows', { uNoise, uKey, uTint }, WALL_VERTEX, WALL_FRAGMENT),
      layout: { aPlace: 4, aShape: 4 },
      capacity: DRAGON.billow.count + 2,
      order: ORDER.wall,
      reflect: true,
    });
    this.jets = new LiveBatch(scene, {
      name: 'jets',
      shape: sheet(24, 0, [-1, 0, 1]),
      material: effectMaterial('jets', { uNoise, uTint }, JET_VERTEX, JET_FRAGMENT),
      layout: { aFrom: 4, aTo: 4, aTime: 2 },
      capacity: this.pool.items.length,
      order: ORDER.ribbon,
      reflect: true,
    });
  }

  /** A wall for this frame only. `risen` is how much of its height it has. */
  wall(x: number, z: number, dirX: number, dirZ: number, gap: number, risen: number, seed: number, alive: number): void {
    const { data } = this.walls;
    let i = this.walls.next();
    data[i++] = x;
    data[i++] = z;
    data[i++] = dirX;
    data[i++] = dirZ;
    data[i++] = gap;
    data[i++] = WALL.height * risen;
    data[i++] = seed;
    data[i++] = alive;
  }

  jet(now: number, life: number, from: Vector3, x: number, y: number, z: number, half: number): void {
    const jet = this.pool.take(now, life);
    jet.from = [from.x, from.y, from.z];
    jet.to = [x, y, z];
    jet.half = half;
    jet.seed = Math.random();
  }

  flush(now: number): void {
    const { data } = this.jets;
    for (const jet of this.pool.items) {
      const t = progress(jet, now);
      if (t < 0) continue;
      let i = this.jets.next();
      for (const v of jet.from) data[i++] = v;
      data[i++] = jet.half;
      for (const v of jet.to) data[i++] = v;
      data[i++] = jet.seed;
      data[i++] = now - jet.born;
      data[i++] = t;
    }
    this.walls.flush();
    this.jets.flush();
  }

  dispose(): void {
    this.walls.dispose();
    this.jets.dispose();
  }
}
