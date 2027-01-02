/** The material every transparent effect uses, and the GLSL they share. */
import { Color, DoubleSide, ShaderMaterial, type IUniform } from 'three';
import { HOSTILE_COLOR, SLASH_COLOR, SOUL_COLOR } from '../palette';

/** Drawing order of the transparent layers, from the ground up. Lantern halos sit at 5, fireflies at 6. */
export const ORDER = {
  /** Beneath the warnings, which nothing of his may hide. */
  seal: 0.5,
  /** What is over and done with, below everything that is happening. */
  scar: 0.4,
  /** What is written in ink, beneath the warnings too. */
  stroke: 0.6,
  ink: 0.62,
  telegraph: 1,
  /** Ink over ground that was in danger and is no longer: a blow has gone over it. */
  spent: 1.5,
  mark: 2,
  reticle: 3,
  wall: 4,
  ribbon: 7,
  soul: 8,
  bolt: 8,
  arc: 9,
  spark: 10,
  glint: 11,
  bar: 20,
  number: 21,
  edge: 22,
} as const;

/** Ink: what a stroke leaves where its light has gone. Keeps pale effects readable on snow. */
export const INK = new Color(0.012, 0.03, 0.06);
/** Wet ink, darker than anything it is written on, so it reads on snow and on wet stone alike. */
export const WET = new Color('#10191a');
export const WET_GLSL = `vec3(${WET.toArray().map((v) => v.toFixed(4)).join()})`;
/** Depth of the soul colour, for shells and the far end of strokes. */
export const SOUL_DEEP = new Color(0.03, 0.26, 0.62);
export const EMBER_DEEP = new Color(0.42, 0.02, 0.008);

export const COLORS = { soul: SOUL_COLOR, hostile: HOSTILE_COLOR, slash: SLASH_COLOR } as const;

/**
 * Effects blend premultiplied: `light` is added and `cover` hides what is
 * behind. Light alone vanishes on snow, and stacked light burns out to white;
 * a little cover solves both, because a pile of layers then settles at
 * light / cover instead of growing without end.
 */
export const GLSL = /* glsl */ `
#include <common>
uniform sampler2D uNoise;
void paint(vec3 light, float cover) {
  gl_FragColor = vec4(min(light, vec3(5.0)), saturate(cover));
}
// The noise texture hugs its middle value; this spreads it over 0..1.
float spread(float n) { return saturate((n - 0.27) * 2.2); }
// The shade a light falls to as it cools: cyan sinks into blue, vermilion into dark red.
vec3 deepen(vec3 tint) { return tint * (tint * 0.6 + 0.02) * vec3(0.8, 0.55, 1.0); }
// The shade it rises to at its hottest: nearly white for cold colours, molten gold for warm ones, and pale for a yellow that warns.
vec3 kindle(vec3 tint) {
  float warm = smoothstep(0.1, 0.6, tint.r - tint.b);
  vec3 molten = mix(vec3(1.0, 0.52, 0.17), vec3(1.0, 0.88, 0.5), smoothstep(0.62, 0.72, tint.g));
  return mix(mix(tint, vec3(1.0), 0.76), molten, warm);
}
`;

/**
 * A circle drawn with one stroke of a wide brush: heavy where it sets down, dry
 * and split into bristles where it lifts off. `p` is in metres around the centre,
 * `drawn` the share of the circle painted so far, `worn` how much of it has gone.
 * Returns its body, its bright spine, and the wet tip of the brush.
 */
export const BRUSH_GLSL = /* glsl */ `
vec3 brushRing(vec2 p, float radius, float thick, float drawn, float worn, float seed) {
  float l = length(p);
  float a = fract(atan(p.y, p.x) / 6.28318 + seed);
  float press = mix(1.15, 0.30, a) * smoothstep(-0.02, 0.035, a);
  float wobble = 1.0 + 0.016 * sin(a * 12.566 + seed * 9.0);
  // The brush sets down lightly, so the first instant is a stroke and not a dot.
  float d = (l - radius * wobble) / max(thick * press * (0.3 + 0.7 * smoothstep(0.0, 0.3, drawn)), 1e-3);
  float bristle = spread(texture2D(uNoise, vec2(a * 1.4 + seed * 3.0, d * 0.13 + seed)).r);
  float fine = spread(texture2D(uNoise, vec2(a * 2.7 - seed, d * 0.37 + seed * 5.0)).r);
  float dry = a * 0.42 + worn * 1.05 - 0.22;
  float whole = smoothstep(dry, dry + 0.26, bristle * 0.62 + fine * 0.38) * smoothstep(0.0, 0.02, drawn - a);
  float body = exp(-d * d * 1.7) * whole;
  float tip = drawn < 1.0 ? exp(-(drawn - a) * 16.0) : 0.0;
  return vec3(body, exp(-d * d * 9.0) * whole, tip * body);
}
`;

export function effectMaterial(
  name: string,
  uniforms: Record<string, IUniform>,
  vertexShader: string,
  fragmentShader: string,
  extra: { depthTest?: boolean } = {},
): ShaderMaterial {
  return new ShaderMaterial({
    name: `vfx.${name}`,
    uniforms,
    vertexShader,
    fragmentShader: `${GLSL}\n${fragmentShader}`,
    transparent: true,
    premultipliedAlpha: true,
    depthWrite: false,
    side: DoubleSide,
    toneMapped: false,
    ...extra,
  });
}
