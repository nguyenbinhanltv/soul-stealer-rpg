/** Brush strokes swept through the air: katana slashes, the recall cleave, claws and the warden's blade. */
import { BufferGeometry, Color, Float32BufferAttribute, Vector3, type IUniform } from 'three';
import type { RenderContext } from '../contracts';
import { LiveBatch } from './batch';
import type { Depth } from './depth';
import { HAND, STROKES_GLSL, type Hand } from './hands';
import { Pool, progress, type Timed } from './pool';
import { effectMaterial, ORDER } from './shading';

export interface Arc extends Timed {
  readonly at: Vector3;
  /** Point the stroke is swung around; it stays with it for `attached` seconds, then hangs in the air. */
  follow: Vector3 | null;
  attached: number;
  lift: number;
  facing: number;
  /** Start and end angle, 0 straight ahead, positive to the left (or up, when the plane stands upright). */
  from: number;
  to: number;
  /** Turns the plane of the stroke about the facing direction: 0 lies flat, a quarter turn stands upright. */
  roll: number;
  /** Radius of the cutting edge, and how much closer and slimmer the stroke is where it starts, 0 to 0.5. */
  reach: number;
  gather: number;
  /** Depth of the crescent behind the edge, and its thickness. */
  width: number;
  thick: number;
  /** Seconds the tip takes to travel the arc, and seconds each point lingers after it has passed. */
  sweep: number;
  fade: number;
  power: number;
  readonly tint: Color;
  seed: number;
  /** What it is made of, see hands.ts. Without depth all of them are sheets. */
  hand: Hand;
}

const VERTEX = /* glsl */ `
attribute vec4 aPlace;  // centre, facing
attribute vec4 aSweep;  // from, to, roll, reach
attribute vec4 aShape;  // width, thickness, gather, seed
attribute vec4 aTime;   // age, sweep, fade, power
attribute vec3 aTint;
attribute float aHand;
varying float vHand;
varying vec4 vStroke;   // metres along, across (0 edge .. 1 inner), seconds since the tip passed, side
varying vec4 vLook;     // seed, power, fade, position along
varying vec3 vTint;
void main() {
  float s = position.x;
  float across = abs(position.y);
  float side = sign(position.y);
  // The tip decelerates along the arc; this is the moment it passed this point.
  float passed = aTime.y * (1.0 - sqrt(max(0.0, 1.0 - s)));
  float age = aTime.x - passed;

  float swell = pow(max(0.0, sin(3.14159 * pow(s, 0.8))), 0.75) * (1.0 - 2.0 * aShape.z * (1.0 - smoothstep(0.0, 0.4, s)));
  float point = smoothstep(0.0, 0.028, age);
  float thin = 1.0 - 0.5 * smoothstep(0.0, aTime.z, age);
  float width = aShape.x * swell * point * thin;

  float f = aPlace.w;
  vec3 front = vec3(sin(f), 0.0, cos(f));
  vec3 left = vec3(cos(f), 0.0, -sin(f));
  vec3 rise = left * cos(aSweep.z) + vec3(0.0, sin(aSweep.z), 0.0);
  vec3 flat_ = cross(front, rise);
  float a = mix(aSweep.x, aSweep.y, s);
  float reach = aSweep.w * (1.0 - aShape.z * (1.0 - smoothstep(0.0, 0.8, s)));
  float r = reach + 0.05 * reach * smoothstep(0.0, aTime.z, age) - across * width;
  vec3 world = aPlace.xyz + (front * cos(a) + rise * sin(a)) * r + flat_ * (side * sin(across * 1.5708) * aShape.y * swell * point);
  world.y = max(world.y, 0.03);

  vStroke = vec4(s * abs(aSweep.y - aSweep.x) * aSweep.w, across, age, side);
  vLook = vec4(aShape.w, aTime.w, aTime.z, s);
  vTint = aTint;
  vHand = aHand;
  gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.0);
}
`;

const FRAGMENT = /* glsl */ `
varying vec4 vStroke;
varying vec4 vLook;
varying vec3 vTint;
varying float vHand;
#ifdef DEEP
${STROKES_GLSL}
#endif
/** Four nails side by side. Each is a furrow of ink with a rim that burns, so it reads as black on snow and as light at night. */
void nails(float s, float along, float across, float age, float fade, float seed, float power, vec3 tint) {
  float lane = across * 4.0;
  float n = min(floor(lane), 3.0);
  float off = abs(lane - n - 0.5);
  float px = fwidth(along) * 2.0 + fwidth(off);
  // The long finger leads; the others set in later and lift off sooner.
  float from = 0.02 + 0.055 * abs(n - 1.0);
  float t = (s - from) / (0.99 - 0.06 * abs(n - 1.4) - from);
  float rag = spread(texture2D(uNoise, vec2(along * 0.34 + seed, n * 0.29 + seed * 5.0), -0.6).r);
  float wide = 0.47 * smoothstep(0.0, 0.3, t) * pow(saturate(1.0 - t), 0.45) * (0.78 + 0.42 * rag);
  float body = (1.0 - smoothstep(wide - px, wide + px, off)) * step(0.02, wide);
  float rim = body * smoothstep(0.45, 0.95, off / max(wide, 1e-3));
  float gone = age / fade;
  // It tears from where it began, and its heat goes long before its ink.
  float left_ = smoothstep(gone * 1.35 - 0.35, gone * 1.35, rag * 0.5 + s * 0.5);
  float lead = exp(-age * 22.0);
  float warm = exp(-age * 9.0);
  vec3 light = kindle(tint) * (rim * (0.35 * warm + 2.2 * lead) + body * lead * 0.9)
    + tint * (rim * 1.2 + body * 0.06 + 0.5 * exp(-max(off - wide, 0.0) * 11.0) * step(0.02, wide)) * warm;
  paint(light * left_ * power, body * (0.94 - 0.35 * lead) * left_);
}
/** A wide brush full of ink, swung with all its weight: an edge of fire, black behind it, and hairs that part where it runs dry. It stands out from the red of a warning, where light alone is lost. */
void brushed(float s, float along, float across, float age, float fade, float seed, float side, float power, vec3 tint) {
  float broad = spread(texture2D(uNoise, vec2(along * 0.028 + seed, across * 0.9 + seed * 7.0), -0.6).r);
  float fine = spread(texture2D(uNoise, vec2(along * 0.05 - seed, across * 3.6 + seed * 3.0 + side * 0.11), -0.6).r);
  float hair = broad * 0.45 + fine * 0.55;
  float gone = age / fade;
  // It is wet where it sets down, and the further it has gone the more its hairs part.
  float dry = 0.06 + 0.30 * s * s + 0.62 * across * across + gone * 1.15;
  float body = smoothstep(dry - 0.22, dry + 0.10, hair + 0.42 * (1.0 - across)) * smoothstep(0.0, 0.05, s);
  float lead = exp(-age * 20.0);
  float warm = exp(-age * 6.5);
  float edge = exp(-pow(across / 0.045, 2.0)) * (1.0 - smoothstep(0.7, 1.0, gone)) * smoothstep(0.0, 0.05, s);
  // Only a strong one carries embers in its hairs; the others are ink and nothing else.
  float ember = pow(fine, 4.0) * (1.0 - across) * smoothstep(0.85, 1.1, power);
  vec3 light = kindle(tint) * (edge * (0.5 * warm + 3.0 * lead) + body * ember * (0.25 + 1.6 * lead))
    + tint * (edge * 1.1 + body * exp(-across * 9.0) * 0.55) * warm;
  paint(light * power, max(body * (0.9 - 0.25 * across), edge * 0.5));
}
void main() {
  float age = vStroke.z;
  if (age < 0.0) discard;
  float across = saturate(vStroke.y);
  float seed = vLook.x;
  if (vHand > 2.5) {
    if (vHand > 3.5) {
      brushed(vLook.w, vStroke.x, across, age, vLook.z, seed, vStroke.w, vLook.y, vTint);
      return;
    }
    // The strip is folded along its edge, and one side is enough.
    if (vStroke.w < 0.0) discard;
    nails(vLook.w, vStroke.x, across, age, vLook.z, seed, vLook.y, vTint);
    return;
  }
#ifdef DEEP
  if (vHand > 0.5) {
    if (vHand > 1.5) bristles(vLook.w, vStroke.x, across, age, vLook.z, seed, vStroke.w, vLook.y, vTint);
    else threads(vLook.w, vStroke.x, across, age, vLook.z, seed, vStroke.w, vLook.y, vTint);
    return;
  }
#endif
  // The inner bristles lift off first, so the last thing left is the line of the edge.
  float gone = age / (vLook.z * mix(1.0, 0.42, pow(across, 0.6)));
  float broad = spread(texture2D(uNoise, vec2(vStroke.x * 0.045 + seed, across * 0.62 + seed * 7.0 + vStroke.w * 0.17), -0.6).r);
  float fine = spread(texture2D(uNoise, vec2(vStroke.x * 0.11 - seed, across * 2.1 + seed * 3.0), -0.6).r);
  float bristle = broad * 0.55 + fine * 0.45;
  float whole = smoothstep(gone * 1.2 - 0.22, gone * 1.2 + 0.02, bristle);
  // Nothing hard at the very start of the stroke.
  whole *= smoothstep(0.0, 0.07, vLook.w);

  float lead = exp(-age * 34.0);
  float edge = exp(-pow(across / 0.036, 2.0));
  float near = exp(-across * 7.0);
  float body = pow(1.0 - across, 1.35);
  float thread = pow(fine, 3.0) * body;
  vec3 hot = kindle(vTint);
  vec3 light = hot * edge * (1.1 + 3.2 * lead)
    + hot * body * lead * (0.25 + 1.5 * thread)
    + vTint * (near * 0.42 + thread * (0.75 + 0.5 * lead))
    + deepen(vTint) * body * (0.55 + 0.35 * vStroke.w);
  float cover = body * (0.40 + 0.18 * lead) + edge * 0.45;
  paint(light * whole * vLook.y, cover * whole);
}
`;

const LAYOUT = { aPlace: 4, aSweep: 4, aShape: 4, aTime: 4, aTint: 3, aHand: 1 };
const ALONG = 60;
const ACROSS = [-1, -0.62, -0.28, 0, 0.28, 0.62, 1];

/** A strip folded along its cutting edge: x runs along the arc, y across from one inner rim over the edge to the other. */
export function strokeShape(): BufferGeometry {
  const position: number[] = [];
  const index: number[] = [];
  const row = ACROSS.length;
  for (let i = 0; i <= ALONG; i++) {
    for (const y of ACROSS) position.push(i / ALONG, y, 0);
    if (i === ALONG) break;
    for (let j = 0; j < row - 1; j++) {
      const k = i * row + j;
      index.push(k, k + row, k + 1, k + 1, k + row, k + row + 1);
    }
  }
  return new BufferGeometry().setAttribute('position', new Float32BufferAttribute(position, 3)).setIndex(index);
}

export class Arcs {
  private readonly batch: LiveBatch;
  private readonly pool = new Pool<Arc>(18, () => ({
    born: 0, life: 1, at: new Vector3(), follow: null, attached: 0, lift: 0, facing: 0, from: 0, to: 0, roll: 0,
    reach: 1, gather: 0, width: 0.5, thick: 0.1, sweep: 0.1, fade: 0.2, power: 1, tint: new Color(), seed: 0, hand: HAND.sheet,
  }));

  /** `low`: for wind close to the ground, which lies beneath the warnings and is not mirrored. */
  constructor(ctx: Pick<RenderContext, 'scene'>, uniforms: Record<string, IUniform>, low = false, depth?: Depth) {
    const material = effectMaterial('arcs', { uNoise: uniforms.uNoise }, VERTEX, FRAGMENT);
    this.batch = new LiveBatch(ctx.scene, {
      name: 'arcs',
      shape: strokeShape(),
      material: depth?.wears(material) ?? material,
      layout: LAYOUT,
      capacity: this.pool.items.length,
      order: low ? ORDER.stroke : ORDER.arc,
      reflect: !low,
    });
  }

  /** The caller sets every field that matters to it; the rest keep harmless defaults. */
  add(now: number, sweep: number, fade: number): Arc {
    const arc = this.pool.take(now, sweep + fade);
    arc.sweep = sweep;
    arc.fade = fade;
    arc.follow = null;
    arc.attached = sweep;
    arc.lift = 0;
    arc.roll = 0;
    arc.gather = 0;
    arc.thick = 0.1;
    arc.power = 1;
    arc.seed = Math.random();
    arc.hand = HAND.sheet;
    return arc;
  }

  flush(now: number): void {
    const { data } = this.batch;
    for (const arc of this.pool.items) {
      if (progress(arc, now) < 0) continue;
      const age = now - arc.born;
      if (arc.follow && age <= arc.attached) arc.at.set(arc.follow.x, arc.follow.y + arc.lift, arc.follow.z);
      let i = this.batch.next();
      data[i++] = arc.at.x;
      data[i++] = arc.at.y;
      data[i++] = arc.at.z;
      data[i++] = arc.facing;
      data[i++] = arc.from;
      data[i++] = arc.to;
      data[i++] = arc.roll;
      data[i++] = arc.reach;
      data[i++] = arc.width;
      data[i++] = arc.thick;
      data[i++] = arc.gather;
      data[i++] = arc.seed;
      data[i++] = age;
      data[i++] = arc.sweep;
      data[i++] = arc.fade;
      data[i++] = arc.power;
      data[i++] = arc.tint.r;
      data[i++] = arc.tint.g;
      data[i++] = arc.tint.b;
      data[i++] = arc.hand;
    }
    this.batch.flush();
  }

  dispose(): void {
    this.batch.dispose();
  }
}
