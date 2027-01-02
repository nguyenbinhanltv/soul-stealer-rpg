/** Single pictures from the brush that face the camera or lie on the ground: a dragon's head, lightning, ink that is thrown. Beneath the warnings, like all ink. */
import { Color, PlaneGeometry, Vector3, type IUniform } from 'three';
import type { RenderContext } from '../contracts';
import { LiveBatch } from './batch';
import { inkGlsl, marksGlsl, type Brush, type BrushMark } from './brush';
import { effectMaterial, ORDER } from './shading';

const SHOWN = ['head', 'star', 'blot', 'spray', 'vein', 'plume', 'curl', 'quill', 'crown', 'swirl', 'turtle', 'bird', 'wing', 'torn'] as const satisfies readonly BrushMark[];
export type Shown = (typeof SHOWN)[number];
/** Enough for three swords that go through five enemies each, and for what the others leave. */
const MOST = 240;

/**
 * The head of the dragon, from the left and from the top of its mark, and its height for its width. What it runs along goes
 * in at the middle of its neck and out at the corner of its mouth, round which its jaws turn.
 */
const NECK = 0.77;
export const JAW = [0.66, 0.58] as const;
const FLAT = 0.513;
const EYE = [0.744, 0.39];
/** The middle of its open mouth, in radians below that line. */
const THROAT = 0.11;
/**
 * In radians: how far below that line its jaws part to be torn open, and how far the upper and the lower one turn. They part over
 * the tongue, which goes with the lower one. Then the same for where they meet to shut: there the lower one does nearly all of it,
 * or the snout would break.
 */
const TEARS = [-0.01, 0.46, 0.42];
const SHUTS = [-0.1, 0.25, 0.63];
/** The least of its length that is drawn if it flies towards the eye or away from it. */
const SHORT = 0.6;
/** If its top points down more steeply than this it turns over: a camera has gone round it, in the picture mode or at the end of a run. In play that hardly ever happens. */
export const OVER = -0.4;
/** How far its jaws are shut: 1 all the way, 0 as they were drawn, and this if they are torn open as wide as they go. */
export const AGAPE = -0.35;

const vertex = (brush: Brush) => /* glsl */ `
attribute vec4 aPlace;  // where its root lies, and metres from its left to its right end
attribute vec4 aWay;    // where its right end points, in the world, and which mark
attribute vec4 aTint;   // rgb, cover
attribute vec4 aLight;  // of the ink itself, between its lines, pull towards the eye, seed
attribute vec4 aState;  // how much of it is gone, whether that begins at its edges, 0, or at its left end, 1, how far its jaws are shut, and which part of it its root is, from its left end, 0, to its right end, 1
attribute float aHand;  // which side of it is up, 1 or -1, see handOf in trail.ts, and twice that if it lies on the ground
varying vec2 vAt;
varying vec4 vPlace;
varying vec4 vTint;
varying vec4 vLight;
varying vec4 vState;
uniform vec3 uEye;
${marksGlsl(brush, SHOWN)}
void main() {
  vPlace = MARKS[int(aWay.w + 0.5)];
  float head = step(aWay.w, 0.5);
  float flat_ = (vPlace.w - vPlace.y) / (vPlace.z - vPlace.x) * ${brush.tall.toFixed(3)};
  // With its jaws shut the snout reaches beyond the end of its mark.
  float x = (position.x + 0.5) * (1.0 + 0.06 * head);
  vec2 p = vec2(x - aState.w, position.y * flat_);
  // From its neck to the corner of its mouth a head lies on the line it runs along.
  p.y += head * flat_ * mix(${NECK} - 0.5, ${JAW[1]} - 0.5, x / ${JAW[0]});
  // One that flies up or down the picture is drawn shorter, as its body is, or it would hide its prey.
  vec3 sight = uEye - aPlace.xyz;
  vec3 crest = cross(normalize(aWay.xyz), normalize(sight)) * aHand;
  if (head > 0.5 && crest.y < ${OVER} * length(crest)) crest = -crest;
  p.x *= mix(1.0, max(length(crest), ${SHORT}), head);
  p *= aPlace.w;
  vec4 c = viewMatrix * vec4(aPlace.xyz, 1.0);
  // What leads into the depth moves towards the middle of the picture, too.
  vec3 way = mat3(viewMatrix) * aWay.xyz;
  vec2 along = way.xy - c.xy * (way.z / min(c.z, -0.1));
  along = dot(along, along) > 1e-6 ? normalize(along) : vec2(1.0, 0.0);
  vec2 up = vec2(-along.y, along.x);
  // The side that is up for the eye, also in the pond, which mirrors it.
  if (dot(up, (mat3(viewMatrix) * crest).xy) < 0.0) up = -up;
  c.xy += along * p.x + up * p.y;
  // Slides along the line of sight, out of the body it has struck or behind the steel it belongs to, but never past an eye that is close.
  float far = length(c.xyz);
  // In the pond the eye lies below the water, and whatever slides into that is cut off.
  float pull = cameraPosition.y < 0.0 ? min(aLight.z, far * max(aPlace.y - 0.3 * aPlace.w, 0.0) / (aPlace.y - cameraPosition.y)) : aLight.z;
  c.xyz *= 1.0 - min(pull, 0.5 * far) / max(far, 1e-3);
  if (abs(aHand) > 1.5) {
    vec2 on = normalize(aWay.xz);
    c = viewMatrix * vec4(aPlace.xyz + vec3(on.x, 0.0, on.y) * p.x + vec3(on.y, 0.0, -on.x) * (p.y * sign(aHand)), 1.0);
  }
  vAt = vec2(x, 0.5 - position.y);
  vTint = aTint;
  vLight = aLight;
  vState = vec4(aState.xyz, head);
  gl_Position = projectionMatrix * c;
}
`;

const fragment = (brush: Brush) => /* glsl */ `
varying vec2 vAt;
varying vec4 vPlace;
varying vec4 vTint;
varying vec4 vLight;
varying vec4 vState;
uniform vec2 uSnow;
${inkGlsl(brush)}
const vec2 JAW = vec2(${JAW.join(', ')});
const vec2 LONG = vec2(1.0, ${FLAT});
void main() {
  vec2 at = vAt;
  // Both jaws turn about the corner of the mouth. What lies between them is pressed together, what lies behind them stretched.
  vec2 q = (at - JAW) * LONG;
  float jaws = vState.z;
  float far = length(q);
  float ray = atan(q.y, q.x);
  bool gapes = false;
  if (vState.w > 0.5) {
    // Where they part or meet, and how far the upper and the lower one turn.
    vec3 hinge = jaws > 0.0 ? vec3(${SHUTS.join(', ')}) : vec3(${TEARS.join(', ')});
    float from = ray - hinge.x;
    float turned = from + jaws * smoothstep(-0.02, 0.06, q.x) * (from > 0.0 ? hinge.z * (1.0 - smoothstep(0.0, 1.6, from)) : -hinge.y * (1.0 - smoothstep(0.0, 1.3, -from)));
    float held = from > 0.0 ? max(turned, 0.0) : min(turned, 0.0);
    // Torn open wider than they were drawn there is nothing between them.
    gapes = held != turned && far > 0.06;
    // Beyond its edges lie other marks, and there is none of its ink.
    vec2 to = JAW + vec2(cos(held + hinge.x), sin(held + hinge.x)) * far / LONG;
    at = clamp(to, 0.0, 1.0);
    gapes = gapes || at != to;
  }
  vec3 s = inkAt(vPlace, at, vAt);
  if (gapes) s = vec3(0.0);
  float hair = lasts(s.y, vAt.x * 1.4 + vLight.w * 7.0, vAt.y);
  float last = mix(hair, vAt.x * 0.7 + hair * 0.3, vState.y);
  // The neck ends in hairs and not in a cut.
  if (vState.w > 0.5) last -= 1.0 - smoothstep(0.0, 0.16, vAt.x);
  // Nor does a crown, which was drawn on a line, or a body where the ground cuts it off.
  else if (jaws > 0.0) last -= 1.15 * (1.0 - smoothstep(0.0, jaws > 0.99 ? 0.3 : 0.6 * (1.0 - jaws), jaws - vAt.y));
  float left_ = stays(last, vState.x);
  written(s, vTint.rgb, vTint.a * (1.0 - 0.15 * uSnow.y), vLight.y, vLight.x, left_);
  if (vState.w > 0.5) {
    // Lightning in its throat, which draws its jaws from behind, and between its teeth once they are shut. Its eye goes last.
    float front = step(0.0, q.x);
    float throat = exp(-far * far / 0.018) * (1.0 - smoothstep(0.3, 0.6, abs(ray - ${THROAT}))) * front * (1.0 - s.x) * saturate(1.0 - jaws);
    float seam = far * (ray - (${SHUTS[0]}) + 0.25 * (hair - 0.5)) / 0.007;
    seam = exp(-seam * seam) * (1.0 - smoothstep(0.16, 0.24, far)) * front * saturate(jaws);
    vec2 e = (at - vec2(${EYE.join(', ')})) * LONG;
    float eye = exp(-dot(e, e) / 0.00035) * (1.0 - smoothstep(0.7, 1.0, vState.x));
    float lit = vLight.y * left_;
    vec3 glow = kindle(vTint.rgb) * ((throat * 0.9 + seam * 1.1) * lit + eye * 0.8 * vLight.y);
    gl_FragColor = vec4(min(gl_FragColor.rgb + glow, vec3(5.0)), saturate(gl_FragColor.a + (throat * 0.5 + seam * 0.6) * vTint.a * left_ + eye * vTint.a));
  }
}
`;

const LAYOUT = { aPlace: 4, aWay: 4, aTint: 4, aLight: 4, aState: 4, aHand: 1 };

/** One picture, for this frame only. */
export interface Print {
  mark: Shown;
  /** Where its root lies, and which part of it that is: 0 its left end, 0.5 its middle, 1 its right end. */
  readonly at: Vector3;
  root: number;
  /** Where its right end points, in the world, and which of its sides is up, see `handOf`. That matters for a head only. */
  readonly way: Vector3;
  hand: number;
  /** It lies on the ground. */
  flat: boolean;
  /** Metres from its left to its right end. */
  size: number;
  readonly tint: Color;
  cover: number;
  /** How brightly the ink itself shines, and what lies between its lines. */
  fill: number;
  seams: number;
  /** Metres towards the eye. */
  pull: number;
  /** 0 whole, 1 gone. */
  worn: number;
  /** It wears away from its left end on, and not from its edges. */
  sweeps: boolean;
  /** A head: how far its jaws are shut, from `AGAPE` to 1. Anything else: where the ground cuts it off, as a share of its height from the top, or 0. */
  shut: number;
  seed: number;
}

export const newPrint = (mark: Shown): Print => ({ mark, at: new Vector3(), root: 0.5, way: new Vector3(1, 0, 0), hand: 1, flat: false, size: 1, tint: new Color(), cover: 0.8, fill: 0, seams: 0, pull: 0, worn: 0, sweeps: false, shut: 0, seed: 0 });

export class Inks {
  private readonly batch: LiveBatch;

  constructor({ camera, scene }: Pick<RenderContext, 'scene' | 'camera'>, uniforms: Record<string, IUniform>, brush: Brush) {
    this.batch = new LiveBatch(scene, {
      name: 'inks',
      shape: new PlaneGeometry(1, 1),
      material: effectMaterial('inks', { uNoise: uniforms.uNoise, uSnow: uniforms.uSnow, uBrush: brush.uniform, uEye: { value: camera.position } }, vertex(brush), fragment(brush)),
      layout: LAYOUT,
      capacity: MOST,
      order: ORDER.ink,
      reflect: true,
    });
  }

  draw({ mark, at, root, way, hand, flat, size, tint, cover, fill, seams, pull, worn, sweeps, shut, seed }: Print): void {
    if (worn >= 1 || cover < 0.01) return;
    const { data } = this.batch;
    let i = this.batch.next();
    data[i++] = at.x;
    data[i++] = at.y;
    data[i++] = at.z;
    data[i++] = size;
    data[i++] = way.x;
    data[i++] = way.y;
    data[i++] = way.z;
    data[i++] = SHOWN.indexOf(mark);
    data[i++] = tint.r;
    data[i++] = tint.g;
    data[i++] = tint.b;
    data[i++] = cover;
    data[i++] = fill;
    data[i++] = seams;
    data[i++] = pull;
    data[i++] = seed;
    data[i++] = worn;
    data[i++] = sweeps ? 1 : 0;
    data[i++] = mark === 'crown' ? 1 : shut;
    data[i++] = root;
    data[i++] = flat ? 2 * hand : hand;
  }

  flush(): void {
    this.batch.flush();
  }

  dispose(): void {
    this.batch.dispose();
  }
}
