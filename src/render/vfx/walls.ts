/** Rings that stand up from the ground: shockwaves, splash crowns and pillars of light. */
import { BufferGeometry, Color, Float32BufferAttribute, type IUniform, type Vector3 } from 'three';
import type { RenderContext } from '../contracts';
import { LiveBatch } from './batch';
import type { Depth } from './depth';
import { RINGS, RINGS_GLSL, RINGS_VERTEX } from './hands';
import { easeOut, lerp } from './math';
import { Pool, progress, type Timed } from './pool';
import { effectMaterial, ORDER } from './shading';

/**
 * wave    a rolling crest whose feet mark the exact inner and outer radius
 * crown   water thrown up in pointed jets that thin out and tear
 * pillar  a quiet shaft of light
 * ripple  a low smooth swell with a bright crest
 *
 * and what has depth, see hands.ts: dust, dial, curtain, funnel, bell and front
 */
const KIND = { wave: 0, crown: 1, pillar: 2, ripple: 3, ...RINGS } as const;
export type WallKind = keyof typeof KIND;

const VERTEX = /* glsl */ `
attribute vec4 aPlace;  // centre, radius
attribute vec4 aShape;  // width, height, lean, kind
attribute vec4 aTint;   // rgb, cover
attribute vec4 aPhase;  // progress, seed, power, seconds alive
uniform sampler2D uNoise;
varying vec4 vWall;     // turn, up the profile, rise, facing
varying vec4 vTint;
varying vec4 vPhase;
varying float vKind;
void main() {
  float turn = position.x;
  float v = position.y;
  float a = turn * 6.28318;
  vec2 dir = vec2(sin(a), cos(a));
  float rough = texture2D(uNoise, vec2(turn * 5.0 + aPhase.y, aPhase.w * 0.55 + aPhase.y)).r;
  float ragged = clamp((rough - 0.27) * 2.2, 0.0, 1.0);
  float kind = aShape.w;
  vec3 world = aPlace.xyz;
  float rise;
  vec3 normal;
  if (kind < 0.5) {
    // A breaker: a long back, a steep face, and a lip torn by the noise.
    float fine = clamp((texture2D(uNoise, vec2(turn * 17.0 - aPhase.y, aPhase.w * 1.1)).r - 0.27) * 2.2, 0.0, 1.0);
    rise = v < 0.72 ? pow(v / 0.72, 2.2) : pow(max(0.0, (1.0 - v) / 0.28), 0.75);
    float height = aShape.y * (0.42 + 0.5 * ragged + 0.45 * fine * ragged);
    float r = aPlace.w + (v - 0.5) * aShape.x + aShape.z * rise * rise * height;
    world += vec3(dir.x * r, rise * height + 0.02, dir.y * r);
    normal = vec3(dir.x * (v - 0.55), 0.35, dir.y * (v - 0.55));
  } else if (kind < 1.5) {
    rise = v;
    float r = aPlace.w * (1.0 + aShape.z * pow(v, 1.6));
    world += vec3(dir.x * r, v * aShape.y, dir.y * r);
    normal = vec3(dir.x, 0.4, dir.y);
  } else if (kind < 2.5) {
    rise = v;
    world += vec3(dir.x * aPlace.w, v * aShape.y, dir.y * aPlace.w);
    normal = vec3(dir.x, 0.0, dir.y);
  } else {
    rise = sin(v * 3.14159);
    float r = aPlace.w + (v - 0.5) * aShape.x;
    world += vec3(dir.x * r, rise * rise * aShape.y * (0.7 + 0.5 * ragged) + 0.02, dir.y * r);
    normal = vec3(dir.x * (v - 0.5), 0.4, dir.y * (v - 0.5));
  }
  vWall = vec4(turn, v, rise, abs(dot(normalize(normal), normalize(cameraPosition - world))));
#ifdef DEEP
  if (kind > 3.5) {
    world = aPlace.xyz;
    ${RINGS_VERTEX}
  }
#endif
  vTint = aTint;
  vPhase = aPhase;
  vKind = kind;
  gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.0);
}
`;

const FRAGMENT = /* glsl */ `
varying vec4 vWall;
varying vec4 vTint;
varying vec4 vPhase;
varying float vKind;

float dice(float a) { return fract(sin(a) * 43758.5453); }

/**
 * How deep inside the water of a crown a point lies, 0 at its outline. Jets with
 * a thin neck and a round drop at the end grow out of one low sheet.
 */
float jets(float turn, float v, float seed) {
  float count = 10.0 + floor(seed * 5.0);
  float q = turn * count;
  // Neighbours rise together, so the crown has high and low sides instead of teeth.
  float crowd = 0.5 + 0.5 * sin(turn * 12.56637 + seed * 40.0);
  float found = saturate(1.0 - v / (0.13 + 0.17 * crowd));
  for (int i = -1; i <= 1; i++) {
    float place = floor(q) + float(i);
    float id = mod(place, count) + seed * 17.0;
    float top = 0.26 + 0.32 * crowd + 0.34 * dice(id * 12.9898);
    float up = v / top;
    float lean = (dice(id * 78.233) - 0.5) * 1.1;
    float x = q - place - 0.5 - (dice(id * 39.425) - 0.5) * 0.6 - lean * v * v;
    float big = 0.6 + 0.8 * dice(id * 5.17);
    if (up < 1.0) found = max(found, 1.0 - abs(x) / (big * (0.07 + 0.36 * (1.0 - up) * (1.0 - up))));
    found = max(found, 1.0 - length(vec2(x / 0.13, (v - top) / 0.065)) / big);
  }
  return found;
}
#ifdef DEEP
${RINGS_GLSL}
#endif

void main() {
#ifdef DEEP
  if (vKind > 3.5) {
    float across = saturate(vWall.y);
    if (vKind > 8.5) front(vWall.x, across, vWall.z, vWall.w);
    else if (vKind > 7.5) bell(vWall.x, across, vWall.z, vWall.w);
    else if (vKind > 6.5) funnel(vWall.x, across, vWall.w);
    else if (vKind > 5.5) curtain(vWall.x, across, vWall.z, vWall.w);
    else if (vKind > 4.5) dial(vWall.x, across, vWall.z, vWall.w);
    else bank(vWall.x, across, saturate(vWall.z), vWall.w);
    return;
  }
#endif
  float turn = vWall.x;
  float v = saturate(vWall.y);
  float rise = saturate(vWall.z);
  float seed = vPhase.y;
  float alive = vPhase.w;
  vec3 tint = vTint.rgb;
  vec3 hot = kindle(tint);
  if (vKind < 0.5) {
    // Water pulled upwards: long threads that climb the back of the wave.
    float sheet = spread(texture2D(uNoise, vec2(turn * 9.0 + seed, rise * 0.22 - alive * 0.75)).r);
    float thread = spread(texture2D(uNoise, vec2(turn * 41.0 - seed, rise * 0.30 - alive * 1.3)).r);
    float vein = pow(thread, 2.4) * (0.4 + 0.6 * sheet);
    float lip = smoothstep(0.62, 1.0, rise);
    float torn = smoothstep(lip * 0.55 - 0.05, lip * 0.55 + 0.12, thread * 0.6 + sheet * 0.4);
    // Two clean lines on the ground: this is exactly where it hurts.
    float foot = 1.0 - smoothstep(0.030, 0.055, min(v, (1.0 - v) * 1.8));
    float fade = 1.0 - smoothstep(0.88, 1.0, vPhase.x);
    vec3 light = deepen(tint) * (0.55 + 0.45 * sheet) + tint * (vein * 0.95 + 0.22 * rise) + hot * (lip * lip * (0.35 + 1.5 * vein) + foot * 1.15);
    float cover = vTint.a * (0.42 + 0.3 * sheet + 0.2 * vein);
    paint(light * vPhase.z * fade * max(torn, foot), max(cover * torn, foot * vTint.a) * fade);
  } else if (vKind < 1.5) {
    // Water flung up: clear inside, bright where its skin turns away, torn open from below as it falls.
    float t = vPhase.x;
    float mass = jets(turn, v, seed);
    float px = fwidth(mass);
    if (mass <= 0.0) discard;
    float streak = spread(texture2D(uNoise, vec2(turn * 13.0 + seed, v * 0.20 - alive * 0.5)).r);
    float hole = smoothstep(t * 1.25 - 0.45, t * 1.25 - 0.20, streak * 0.7 + v * 0.45);
    float whole = smoothstep(0.0, px * 1.5, mass) * hole * smoothstep(0.0, 0.06, v) * (1.0 - smoothstep(0.7, 1.0, t));
    float skin = 1.0 - smoothstep(0.0, 0.34, mass);
    float glint = smoothstep(0.62, 0.95, streak) * smoothstep(0.1, 0.5, mass);
    vec3 light = deepen(tint) * 0.16 + tint * (0.10 + 0.22 * v) + mix(tint, hot, 0.5) * (skin * (0.42 + 0.5 * v) + glint * 0.35);
    paint(light * whole * vPhase.z, vTint.a * whole * (0.42 + 0.5 * skin));
  } else if (vKind < 2.5) {
    // Rays that climb. The near side stays faint, so whoever stands inside can be seen.
    float ray = spread(texture2D(uNoise, vec2(turn * 3.0 + seed, v * 0.10 - alive * 0.09)).r);
    float thread = spread(texture2D(uNoise, vec2(turn * 9.0 - seed, v * 0.16 - alive * 0.20)).r);
    float shaft = ray * ray * 0.45 + pow(thread, 4.0) * 0.55;
    float soft = pow(saturate(vWall.w), 2.0) * pow(1.0 - v, 2.6) * smoothstep(0.0, 0.05, v);
    soft *= gl_FrontFacing ? 0.4 : 1.0;
    paint((tint * shaft + hot * pow(thread, 7.0) * 0.5) * soft * vPhase.z, vTint.a * shaft * soft * saturate(vPhase.z));
  } else {
    // Hairs of light that run round with the swell, like one turn of a brush.
    float grain = spread(texture2D(uNoise, vec2(turn * 2.0 + seed, v * 0.9 + seed * 3.0)).r);
    float off = (v - 0.66) / 0.075;
    float crest = exp(-off * off);
    float back = smoothstep(0.0, 0.62, v) * (1.0 - smoothstep(0.62, 0.74, v));
    float whole = smoothstep(vPhase.x - 0.1, vPhase.x + 0.25, grain + 0.1);
    paint((mix(tint, hot, 0.5) * crest * (0.4 + 0.9 * grain) + tint * back * back * (0.05 + 0.3 * grain * grain)) * whole * vPhase.z, vTint.a * (crest * 0.6 + back * back * 0.22) * whole);
  }
}
`;

const LAYOUT = { aPlace: 4, aShape: 4, aTint: 4, aPhase: 4 };
const AROUND = 160;
const UP = [0, 0.06, 0.25, 0.45, 0.6, 0.72, 0.84, 0.94, 1];

function ringShape(): BufferGeometry {
  const position: number[] = [];
  const index: number[] = [];
  const row = UP.length;
  for (let i = 0; i <= AROUND; i++) {
    for (const v of UP) position.push(i / AROUND, v, 0);
    if (i === AROUND) break;
    for (let j = 0; j < row - 1; j++) {
      const k = i * row + j;
      index.push(k, k + row, k + 1, k + 1, k + row, k + row + 1);
    }
  }
  return new BufferGeometry().setAttribute('position', new Float32BufferAttribute(position, 3)).setIndex(index);
}

/** A ring that runs its course by itself. Shockwaves are drawn directly from the simulation instead. */
export interface Wall extends Timed {
  kind: number;
  x: number;
  y: number;
  z: number;
  /** Stays around this point as it moves. */
  follow: Vector3 | null;
  /** Start and end radius; it slows down on the way. */
  from: number;
  to: number;
  width: number;
  height: number;
  lean: number;
  power: number;
  cover: number;
  readonly tint: Color;
  seed: number;
}

export class Walls {
  private readonly batch: LiveBatch;
  private readonly pool = new Pool<Wall>(24, () => ({
    born: 0, life: 1, kind: 0, x: 0, y: 0, z: 0, follow: null, from: 0, to: 1, width: 0.4, height: 0.5, lean: 0, power: 1, cover: 0.5, tint: new Color(), seed: 0,
  }));

  constructor(ctx: Pick<RenderContext, 'scene'>, { uNoise, uKey, uHemi }: Record<string, IUniform>, depth?: Depth) {
    const material = effectMaterial('walls', depth ? { uNoise, uKey, uHemi } : { uNoise }, VERTEX, FRAGMENT);
    this.batch = new LiveBatch(ctx.scene, {
      name: 'walls',
      shape: ringShape(),
      material: depth?.wears(material) ?? material,
      layout: LAYOUT,
      capacity: this.pool.items.length + 16,
      kept: this.pool.items.length + 6,
      order: ORDER.wall,
      reflect: true,
    });
  }

  add(kind: WallKind, now: number, life: number, x: number, y: number, z: number): Wall {
    const wall = this.pool.take(now, life);
    wall.kind = KIND[kind];
    wall.x = x;
    wall.y = y;
    wall.z = z;
    wall.follow = null;
    wall.lean = 0;
    wall.power = 1;
    wall.cover = 0.5;
    wall.seed = Math.random();
    return wall;
  }

  /** Draws one ring for this frame only. */
  draw(
    kind: WallKind, x: number, y: number, z: number, radius: number, width: number, height: number, lean: number,
    tint: Color, cover: number, power: number, t: number, seed: number, alive: number,
  ): void {
    this.write(KIND[kind], x, y, z, radius, width, height, lean, tint, cover, power, t, seed, alive);
  }

  flush(now: number): void {
    for (const w of this.pool.items) {
      const t = progress(w, now);
      if (t < 0) continue;
      if (w.follow) {
        w.x = w.follow.x;
        w.z = w.follow.z;
      }
      const alive = now - w.born;
      const radius = lerp(w.from, w.to, easeOut(t, 2.4));
      // A crown is thrown up and falls back; a pillar swells and thins; a ripple sinks as it spreads.
      const height = w.kind === KIND.funnel ? w.height * easeOut(Math.min(1, alive / 0.2), 2.2) : w.kind === KIND.crown ? w.height * (0.12 + 3.5 * t * (1 - t)) : w.kind === KIND.ripple ? w.height * (1 - 0.75 * t) : w.height;
      // Bright while it stands up, and then a quarter of that, so that whoever is inside can be seen.
      const power = w.kind === KIND.funnel ? w.power * (0.11 + 0.89 * Math.exp(-5.5 * Math.max(0, alive - 0.1))) : w.kind === KIND.pillar ? w.power * Math.min(1, t * 6) * (1 - t) ** 1.3 : w.power * (w.kind === KIND.ripple ? (1 - t) ** 1.2 : 1);
      this.write(w.kind, w.x, w.y, w.z, radius, w.width, height, w.lean, w.tint, w.cover * (w.kind === KIND.ripple ? 1 - t : 1), power, t, w.seed, alive);
    }
    this.batch.flush();
  }

  private write(
    kind: number, x: number, y: number, z: number, radius: number, width: number, height: number, lean: number,
    tint: Color, cover: number, power: number, t: number, seed: number, alive: number,
  ): void {
    const { data } = this.batch;
    let i = this.batch.next();
    data[i++] = x;
    data[i++] = y;
    data[i++] = z;
    data[i++] = radius;
    data[i++] = width;
    data[i++] = height;
    data[i++] = lean;
    data[i++] = kind;
    data[i++] = tint.r;
    data[i++] = tint.g;
    data[i++] = tint.b;
    data[i++] = cover;
    data[i++] = t;
    data[i++] = seed;
    data[i++] = power;
    data[i++] = alive;
  }

  dispose(): void {
    this.batch.dispose();
  }
}
