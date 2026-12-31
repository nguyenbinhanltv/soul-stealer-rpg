/**
 * Dust, smoke and breath that have been simulated beforehand, see scripts/blender/heavy. A picture of it does not say how bright it is
 * but how open it lies and from which side light gets at it, so it is lit here by the light of the place it is in, and turned any way it
 * is still lit from above. How thick it is decides what it is made of: thin it is dust, and where much of it lies together it is ink.
 */
import { Color, PlaneGeometry, type IUniform, type Texture, type Vector3 } from 'three';
import type { RenderContext } from '../contracts';
import { RingBatch } from './batch';
import { effectMaterial, ORDER } from './shading';

/** One simulation: in which row of the sheet it begins and how many pictures lie in a row, how many rows high they are if it is not one, how
 * many there are, how many metres one of them shows, and where in it the blow is, from its lower left corner. */
export type Sheet = { readonly tall?: number; readonly row: number; readonly across: number; readonly count: number; readonly size: readonly [number, number]; readonly at: readonly [number, number] };

/** Black enough for ink. Anything blacker takes no light, and looks cut out. */
const SOOT = new Color(0.04, 0.042, 0.047);

export type Puff = {
  /** Which way it goes. Without it the picture faces the eye as it was taken, from the height of the camera of the game. */
  way?: Pick<Vector3, 'x' | 'y' | 'z'>;
  /** It was taken from straight above and lies level, its way ahead of it. A number tilts it that far about its way. */
  flat?: number;
  size: number;
  life: number;
  delay?: number;
  tint: Color;
  /** How much of it hides what is behind, 0 to 1, and how far its thick parts are ink. */
  cover?: number;
  ink?: number;
  /** It is ink and nothing else, 0 to 1: wet, with an edge, and paler where it runs out. */
  wet?: number;
  /** Light from below, as from a groove it comes out of. Of wet ink it reaches the edges, and only as long as that is fresh. */
  glow?: { readonly tint: Color; readonly power: number };
  /** Light of the blow in it, for two pictures. */
  heat?: number;
  /** Where in the simulation it begins, 0 to 1, and how it goes on: below one it is quick first. */
  from?: number;
  to?: number;
  pace?: number;
  flip?: boolean;
  /** Metres towards the eye by which it is held before other things. */
  near?: number;
  /** Metres a second that all of it drifts. */
  drift?: readonly [number, number, number];
};

const VERTEX = /* glsl */ `
attribute float aSlot;
attribute vec4 aFrom;   // position, birth
attribute vec4 aWay;    // direction or nothing, life
attribute vec4 aFrame;  // width, height, where the blow is in it
attribute vec4 aSheet;  // row, pictures in a row, how many rows there are in the sheet, pace
attribute vec2 aShown;  // first and last picture
attribute vec4 aTint;   // rgb, cover
attribute vec4 aBody;   // ink, heat, mirrored, towards the eye
attribute vec3 aDrift;
attribute vec4 aGlow;   // rgb, power; below nothing it is that of wet ink
uniform float uNow;
varying vec2 vUv;
varying vec4 vTint;
varying vec4 vBody;
varying vec4 vAt;      // corners of this picture and of the next one
varying vec3 vCell;    // size of a picture, and how far it is between the two
varying vec3 vLight;
varying float vAge;
varying float vSeed;
varying vec4 vGlow;
varying float vWet;
varying float vHigh;
uniform vec3 uKeyDir;
vec2 corner(float nth) { return vec2(mod(nth, aSheet.y), aSheet.x + floor(nth / aSheet.y)) * vec2(1.0 / aSheet.y, 1.0 / aSheet.z); }
void main() {
  float age = uNow - aFrom.w;
  float t = age / max(aWay.w, 1e-3);
  if (t < 0.0 || t >= 1.0) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    return;
  }
  vec3 p = aFrom.xyz + aDrift * (1.0 - exp(-3.0 * age)) / 3.0;
  vec3 eye = normalize(cameraPosition - p);
  vec3 u, v;
  float hand = sign(aBody.z), level = abs(aBody.z) - 3.0;
  if (level > -1.9) {
    u = normalize(vec3(aWay.x, 0.0, aWay.z));
    v = vec3(u.z, 0.0, -u.x) * cos(level) + vec3(0.0, sin(level) * hand, 0.0);
  } else if (dot(aWay.xyz, aWay.xyz) > 0.01) {
    u = normalize(aWay.xyz);
    v = normalize(cross(eye, u));
    v *= v.y < 0.0 ? -1.0 : 1.0;
  } else {
    u = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
    v = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
  }
  vec3 to = normalize(cross(u, v));
  to *= dot(to, eye) < 0.0 ? -1.0 : 1.0;
  // What goes somewhere is mirrored across its way, what does not from left to right.
  vec2 side = dot(aWay.xyz, aWay.xyz) > 0.01 ? vec2(1.0, hand) : vec2(hand, 1.0);
  vec2 q = (uv - aFrame.zw) * aFrame.xy * side;
  vec3 at = p + u * q.x + v * q.y;
  vUv = uv;
  float shown = mix(aShown.x, aShown.y, pow(t, aSheet.w));
  vCell = vec3(1.0 / aSheet.y, 1.0 / aSheet.z, fract(shown));
  vAt = vec4(corner(floor(shown)), corner(min(floor(shown) + 1.0, aShown.y)));
  vLight = vec3(dot(uKeyDir, u) * side.x, dot(uKeyDir, v) * side.y, dot(uKeyDir, to));
  vTint = aTint;
  vBody = aBody;
  vWet = max(0.0, aBody.x - 1.0);
  vBody.x = min(aBody.x, 1.0);
  vGlow = aGlow;
  vHigh = at.y;
  vAge = t;
  vSeed = fract(aSlot * 0.61803 + aFrom.w * 1.7);
  // Born this many pictures ago: what burns white does so for two of them.
  vBody.y *= 1.0 - smoothstep(1.6, 3.4, age * 60.0);
  gl_Position = projectionMatrix * viewMatrix * vec4(at, 1.0);
  // What hangs below the ground lies on it, seen from the eye at the same place.
  vec3 ray = cameraPosition - at;
  vec3 held = at + ray * max(0.0, (0.06 - at.y) / max(ray.y, 0.1));
  vec4 nearer = projectionMatrix * viewMatrix * vec4(held + eye * aBody.w, 1.0);
  gl_Position.z = nearer.z / nearer.w * gl_Position.w;
}
`;

const FRAGMENT = /* glsl */ `
uniform sampler2D uSheet;
uniform vec3 uKey;
uniform vec3 uHemi;
uniform vec3 uInk;
varying vec2 vUv;
varying vec4 vTint;
varying vec4 vBody;
varying vec4 vAt;
varying vec3 vCell;
varying vec3 vLight;
varying float vAge;
varying float vSeed;
varying vec4 vGlow;
varying float vWet;
varying float vHigh;
void main() {
  // What is too fine for the simulation: eddies push its picture about a little, and its thin places are grainy.
  vec2 eddy = texture2D(uNoise, vUv * vec2(1.7, 0.9) + vSeed).ba - 0.5;
  vec2 at = vUv + eddy * 0.035;
  // Its pictures begin with their upper edge.
  at.y = 1.0 - at.y;
  at = clamp(at, 0.004, 0.996) * vCell.xy;
  vec4 body = mix(texture2D(uSheet, vAt.xy + at), texture2D(uSheet, vAt.zw + at), vCell.z);
  vec2 rim = smoothstep(vec2(0.0), vec2(0.05, 0.12), vUv) * smoothstep(vec2(0.0), vec2(0.12), 1.0 - vUv);
  float thick = body.a * rim.x * rim.y;
  float grain = spread(texture2D(uNoise, vUv * vec2(3.4, 1.7) + vSeed * 3.0).r);
  // It does not fade as a whole: it tears where it is thin.
  float gone = smoothstep(0.45, 1.0, vAge);
  float left = saturate(thick * (1.1 + 0.25 * grain) - (0.10 + 0.75 * gone) * (1.0 - thick) * (0.35 + 0.65 * (1.0 - grain)) - 0.5 * gone * gone);
  // Once it hangs in the air whoever stands in it can be seen again.
  left *= (1.0 - 0.5 * smoothstep(0.22, 0.6, vAge)) * (1.0 - smoothstep(0.86, 1.0, vAge));
  // Ink holds together: where there is enough of it it has an edge, and what runs out of it is a pale wash.
  float full = smoothstep(0.2, 0.42, thick + 0.16 * (grain - 0.5) - 0.62 * gone * gone);
  float wash = 0.42 * smoothstep(0.05, 0.3, thick) * (1.0 - gone);
  left = mix(left, max(full * (1.0 - smoothstep(0.7, 1.0, vAge)), wash), vWet);
  if (left < 0.004) discard;
  vec2 slope = (body.gb - 0.5) * 2.0;
  float open = body.r;
  // Light that falls on it from its side, light that shines through its thin parts, and that of the sky.
  float key = saturate(open * 0.9 + dot(slope, vLight.xy) * 1.5 + vLight.z * 0.12);
  float ink = vBody.x * smoothstep(0.5, 0.95, thick - 0.18 * grain) * (1.0 - 0.7 * smoothstep(0.3, 0.75, vAge));
  ink = mix(ink, 0.35 + 0.65 * full, vWet);
  // What has run out of ink is ink with water in it, and darkens what it lies on.
  vec3 stuff = mix(vTint.rgb * (1.0 - 0.72 * vWet), uInk, ink);
  vec3 light = uKey * key * key * 1.25 + uHemi * (0.12 + 0.62 * open);
  vec3 seen = stuff * light;
  // Wet, the light of the place stands on its back in a few broken crescents, until it has dried.
  vec3 leans = normalize(vec3(slope * 2.6, 0.7)), half_ = normalize(normalize(vec3(vLight.xy, max(vLight.z, 0.25))) + vec3(0.0, 0.0, 1.0));
  float streaks = smoothstep(0.5, 0.8, spread(texture2D(uNoise, vUv * vec2(2.3, 5.1) + vSeed * 7.0 + vAge * 0.12).g));
  seen += (uKey * 0.6 + uHemi * 1.6) * pow(saturate(dot(leans, half_)), 90.0) * (0.1 + 1.5 * streaks) * full * (1.0 - smoothstep(0.15, 0.6, vAge)) * vWet;
  seen += uHemi * 0.022 * open * grain * full * vWet;
  float edge = smoothstep(0.1, 0.3, thick) * (1.0 - smoothstep(0.3, 0.62, thick));
  float from = mix(exp(-2.4 * max(vHigh, 0.0)) * (0.55 - 0.9 * slope.y) * (0.4 + 0.8 * open), edge * (0.4 + 0.9 * grain) * (0.12 + exp(-1.5 * max(vHigh, 0.0))), vWet);
  seen += pow(vGlow.rgb, vec3(1.4)) * vGlow.a * max(from, 0.0) * (1.0 - smoothstep(mix(0.25, 0.02, vWet), mix(0.9, 0.42, vWet), vAge));
  // The blow itself, for two pictures: what is thin glows through and what is thick keeps its folds.
  seen = mix(seen, vec3(0.96, 0.97, 0.98) * (0.28 + 0.95 * open * open), 0.85 * saturate(vBody.y * (0.15 + 0.8 * thick)));
  paint(min(seen, vec3(1.0)) * left * vTint.a, left * vTint.a);
}
`;

const LAYOUT = { aGlow: 4, aFrom: 4, aWay: 4, aFrame: 4, aSheet: 4, aShown: 2, aTint: 4, aBody: 4, aDrift: 3, aSlot: 1 };

export class Smoke {
  private readonly batch: RingBatch;
  private readonly sheet: IUniform<Texture | null> = { value: null };
  private readonly rows: number;
  private now = 0;

  constructor(
    ctx: Pick<RenderContext, 'scene'>,
    uniforms: Record<string, IUniform>,
    name: string,
    private readonly sheets: Readonly<Record<string, Sheet>>,
    capacity: number,
    order: number = ORDER.stroke,
  ) {
    this.rows = Math.max(...Object.values(sheets).map(({ row, across, count, tall = 1 }) => row + Math.ceil(count / across) * tall));
    this.batch = new RingBatch(ctx.scene, {
      name: `smoke.${name}`,
      shape: new PlaneGeometry(1, 1, 1, 6),
      material: effectMaterial(`smoke.${name}`, { uNoise: uniforms.uNoise, uNow: uniforms.uNow, uKey: uniforms.uKey, uKeyDir: uniforms.uKeyDir, uHemi: uniforms.uHemi, uInk: { value: SOOT }, uSheet: this.sheet }, VERTEX, FRAGMENT),
      layout: LAYOUT,
      capacity,
      order,
    });
  }

  /** The pictures. Until they are there nothing may be added. */
  wear(sheet: Texture) {
    this.sheet.value = sheet;
  }

  setTime(now: number) {
    this.now = now;
  }

  add(sheet: string, x: number, y: number, z: number, { way, flat, size, life, delay = 0, tint, cover = 1, ink = 0, wet = 0, glow, heat = 0, from = 0, to = 1, pace = 0.6, flip = false, near = 0, drift }: Puff) {
    const { row, across, count, tall = 1, size: [wide, high], at: [u, v] } = this.sheets[sheet];
    const { data } = this.batch;
    let i = this.batch.next(this.now + delay + life);
    const hand = (flip ? -1 : 1) * (flat === undefined ? 1 : 3 + flat);
    for (const value of [glow?.tint.r ?? 0, glow?.tint.g ?? 0, glow?.tint.b ?? 0, glow?.power ?? 0, x, y, z, this.now + delay, way?.x ?? 0, way?.y ?? 0, way?.z ?? 0, life, wide * size, high * size, u, v, row / tall, across, this.rows / tall, pace, from * (count - 1), to * (count - 1), tint.r, tint.g, tint.b, cover, wet ? 1 + wet : ink, heat, hand, near, drift?.[0] ?? 0, drift?.[1] ?? 0, drift?.[2] ?? 0])
      data[i++] = value;
  }

  flush() {
    this.batch.flush(this.now);
  }

  dispose() {
    this.batch.dispose();
  }
}
