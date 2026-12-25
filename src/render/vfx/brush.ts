/**
 * The strokes of the brush: one picture, drawn in ink and packed by scripts/blender/models/brush.py, that every effect
 * written with a brush takes its marks from. On it black is nothing and white is ink.
 */
import { NoColorSpace, RedFormat, RepeatWrapping, type IUniform, type MeshStandardMaterial, type Texture } from 'three';
import type { AssetLibrary } from '../contracts';
import { INK } from './shading';

/**
 * wet, dry, split, breath, torn, hook  single strokes, from where the brush sets down to where it lifts off
 * body, hairs                          the body of a river dragon, and the hairs of a dry brush; both go on for ever
 * head                                 a dragon's head in profile that looks to the right, its neck runs out at the left
 * star, blot, spray                    lightning and ink in all directions, and ink thrown to the right
 * vein                                 a crack that runs to the right
 * plume, curl, quill                   feathers with their quills on the left
 * crown                                stone and water that a blow throws up from its lower edge
 * swirl                                a stroke wound up
 * turtle, bird, wing                   the golden turtle and the Lac bird, which look to the right, and her left wing
 */
const MARKS = ['wet', 'dry', 'split', 'breath', 'torn', 'hook', 'body', 'hairs', 'head', 'star', 'blot', 'spray', 'vein', 'plume', 'curl', 'quill', 'crown', 'swirl', 'turtle', 'bird', 'wing'] as const;
export type BrushMark = (typeof MARKS)[number];

/** Its place on the picture, from the left and from the top, 0 to 1. */
export type Place = readonly [left: number, top: number, right: number, bottom: number];

export interface Brush {
  readonly uniform: IUniform<Texture>;
  readonly places: Readonly<Record<BrushMark, Place>>;
  /** Height of the whole picture for its width. */
  readonly tall: number;
}

export function readBrush(assets: AssetLibrary): Brush {
  const [card] = assets.parts('brush', 'brush');
  const picture = (card.material as MeshStandardMaterial).map;
  if (!picture) throw new Error('brush.glb has no picture');
  // It holds amounts, not colours, and only one of them.
  picture.colorSpace = NoColorSpace;
  picture.format = RedFormat;
  picture.wrapS = RepeatWrapping;
  picture.needsUpdate = true;
  const places = assets.node('brush', 'brush').userData as Record<BrushMark, Place>;
  const { height, width } = picture.image as { height: number; width: number };
  return { uniform: { value: picture }, places, tall: height / width };
}

/** A mark as GLSL writes it. */
export const placeOf = ({ places }: Brush, mark: BrushMark): string => `vec4(${places[mark].map((v) => v.toFixed(6)).join(', ')})`;

/** Metres of way on the whole width of the hairs. */
export const HAIRS_LONG = 4.4;

/**
 * `inkAt(place, p, smooth)`: `p` runs from the left and from the top of a mark, and `smooth` is the same without any jumps. Gives
 *   x  how much ink lies there. The thinnest lines that were left open stay open, however small the mark is drawn
 *   y  how deep in the mark that is, its open lines included: 0 at its edge, 1 far inside
 *   z  how close to an open line
 *
 * `lasts(deep, along, v)`: how long a place lasts, 0 to 1. What lies deep in the mark lasts longer, and all of it goes the way
 * the hairs of a dry brush run: `along` is in metres, and `v` runs across, from 0 to 1.
 *
 * `stays(last, worn)`: what is left there when `worn` of the mark is gone, 0 to 1. It is an edge that moves, and never a fade.
 *
 * `written(s, tint, cover, seams, fill, left)`: ink, and light that shines through its open lines and hardly into it.
 * `left` is the share of the mark that is still there, `fill` the light of the ink itself.
 */
export const inkGlsl = (brush: Brush): string => /* glsl */ `
uniform sampler2D uBrush;
const vec3 INK = vec3(${INK.toArray().join(', ')});
const vec4 HAIRS = ${placeOf(brush, 'hairs')};
vec3 inkAt(vec4 place, vec2 p, vec2 smooth_) {
  vec2 at = mix(place.xy, place.zw, p);
  vec2 q = (place.zw - place.xy) * smooth_ * 0.7;
  float deep = smoothstep(0.12, 0.85, textureLod(uBrush, at, 3.4).r);
  return vec3(smoothstep(0.35, 0.8, textureGrad(uBrush, at, dFdx(q), dFdy(q)).r), deep, deep * (1.0 - textureLod(uBrush, at, 2.3).r));
}
float lasts(float deep, float along, float v) {
  return 0.45 * deep + 0.55 * textureLod(uBrush, mix(HAIRS.xy, HAIRS.zw, vec2(along / ${HAIRS_LONG.toFixed(1)}, v)), 1.0).r;
}
float stays(float last, float worn) {
  return smoothstep(worn * 1.12 - 0.12, worn * 1.12, last);
}
void written(vec3 s, vec3 tint, float cover, float seams, float fill, float left_) {
  float peak = max(max(tint.r, max(tint.g, tint.b)), 1e-3);
  vec3 hot = kindle(tint / peak) * peak;
  float ink = s.x * cover;
  float open = s.y * (1.0 - s.x);
  // What shines faintly keeps its colour, and only lightning turns white.
  vec3 light = INK * ink + mix(tint, hot, 0.6) * (open * seams) + tint * (s.z * s.x * seams * 0.22) + mix(tint, hot, s.y * saturate(fill * 0.8 - 0.5)) * (s.x * fill);
  paint(light * left_, saturate(ink + open * cover * 0.8) * left_);
}
`;

/** For looking marks up by number, in the order given. */
export const marksGlsl = (brush: Brush, marks: readonly BrushMark[]): string =>
  `const vec4 MARKS[${marks.length}] = vec4[](${marks.map((mark) => placeOf(brush, mark)).join(', ')});`;
