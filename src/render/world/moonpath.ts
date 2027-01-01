/**
 * The moon on the pond, or the sun. A mirror that waves pull at tears it into a stain, and under a red moon the stain is as red as a
 * warning. So the water draws it by itself, as one paints it with lacquer: round, cut into strips by the ripples, and trailing off
 * towards whoever looks.
 */
import type { Color, Vector3, Vector4 } from 'three';
import type { BiomePalette } from '../palette';

/** How much the slope of the water moves it, as a share of what it does to everything else. */
const SWAY = 0.012;
/** The radius of an ordinary moon. The ripples are as wide under a large one, which they therefore bend less. */
const RADIUS = 0.03;
/** For the shader of the water, which knows `uNoise` and `uTime`. */
export const MOONPATH_GLSL = /* glsl */ `
uniform vec4 uDiscAt;    // where it stands, and the cosine of its radius
uniform vec4 uDiscLight; // its colour, and how much of it the clouds let through
/** Its light at a place of the water, and how much of that lies over the water. */
vec4 moonOn(vec2 p, vec3 view, vec2 slope) {
  vec3 to = reflect(-view, normalize(vec3(-slope.x * ${SWAY.toFixed(3)}, 1.0, -slope.y * ${SWAY.toFixed(3)})));
  vec2 away = normalize(uDiscAt.xz);
  vec3 side = vec3(-away.y, 0.0, away.x);
  // In radii of the disc; the second grows towards the eye.
  float radius = sqrt(2.0 * (1.0 - uDiscAt.w)), small = ${RADIUS.toFixed(3)} / radius;
  vec2 q = vec2(dot(to, side), dot(to, cross(uDiscAt.xyz, side))) / radius;
  q.y *= sign(cross(uDiscAt.xyz, side).y);
  // Long flat ripples across the way one looks.
  vec2 row = vec2(dot(p, side.xz), dot(p, away));
  float wide = fwidth(row.y) * 256.0, soft = fwidth(q.x) + 0.02;
  // Most of the water lies far from it.
  float off = (max(max(abs(q.x), -q.y), q.y * 0.4) - 1.0) / small;
  if (off > 5.0) return vec4(0.0);
  float broad = textureLod(uNoise, row * vec2(0.050, 0.42) + vec2(uTime * 0.0041, uTime * 0.021), log2(max(1.0, wide * 0.42))).r;
  float fine = textureLod(uNoise, row * vec2(0.110, 1.15) + vec2(-uTime * 0.0057, uTime * 0.034), log2(max(1.0, wide * 1.15))).r;
  float lower = smoothstep(-0.7, 1.0, q.y);
  float x = q.x + ((broad - 0.5) * mix(0.10, 0.9, lower) + (fine - 0.5) * mix(0.10, 0.5, lower)) * small;
  float far = length(vec2(x, q.y));
  float disc = 1.0 - smoothstep(1.0 - soft, 1.0 + soft, far);
  disc *= 1.0 - 0.85 * lower * smoothstep(0.54, 0.60, fine);
  // Strips that came loose from it, the fewer the further they are.
  float below = max(q.y - 0.8, 0.0) / small;
  float strip = smoothstep(0.50, 0.56, broad * 0.55 + fine * 0.45 - below * 0.022) * step(0.8, q.y);
  strip *= (1.0 - smoothstep(0.55, 1.0, abs(x) / (1.05 + below * 0.10))) * exp(-below * 0.30);
  float seas = smoothstep(0.34, 0.66, textureLod(uNoise, q * 0.11 + 0.31, 2.0).r);
  float halo = exp(-max(far - 1.0, 0.0) / small * 0.9) * (1.0 - smoothstep(3.0, 5.0, off));
  // A large one has seas one can see and a bright edge, or it is but a patch of colour.
  float edge = smoothstep(0.86, 0.98, far) * disc;
  float face = mix(0.35 + 0.95 * seas + 1.1 * edge, 0.72 + 0.4 * seas, clamp(small, 0.0, 1.0));
  return vec4(uDiscLight.rgb * face, uDiscLight.a * max(max(disc * 0.86, strip * 0.50), halo * 0.13));
}
`;

/** Writes down what the water has to know of the disc in the sky. `shape`: the cosine of its radius, and its brightness. */
export function shineOn(uniforms: { uDiscAt: { value: Vector4 }; uDiscLight: { value: Vector4 } }, palette: BiomePalette, direction: Vector3, shape: { x: number; y: number }, hidden: number) {
  const { r, g, b }: Color = palette.disc;
  // A large moon covers much of the pond, so it must be a dark one.
  const bright = (2.4 * shape.y) / palette.moon ** 1.1;
  uniforms.uDiscAt.value.set(direction.x, direction.y, direction.z, shape.x);
  uniforms.uDiscLight.value.set(r * bright, g * bright, b * bright, (1 - palette.eclipse) * (1 - 0.94 * hidden));
}
