/**
 * The bolt in the cleft of a split blade: a crooked line of light that is never the same twice. Now and then it strikes
 * anew at rest, and many times a second in flight. The model marks the floor of the cleft with a material of its own
 * (`storm` in scripts/blender/lib/forge.py), so the lightning is part of the blade and costs no draw call.
 */

/** New shapes per second at rest, and how many more in full flight. After `around` of them it begins again, so that the numbers stay small. */
export const STRIKES = { rest: 1.7, flight: 12, around: 96 };

/**
 * `lightning(at, pixel, tint)`: its light at a place in the space of the blade, across and along, in metres, as is the size of a pixel.
 * uCleft: half the width of the cleft, and between which heights it closes. uStrikes counts the shapes it has taken.
 */
export const STORM_GLSL = /* glsl */ `
uniform vec3 uCleft;
uniform float uStrikes;
float chance(float n) { return fract(sin(n * 91.3458) * 4745.5453); }
// A line with a corner every \`cell\` metres, each pushed aside by chance: how far aside it is there, and how steep.
vec2 crooked(float y, float cell, float shape) {
  float k = floor(y / cell);
  float from = chance(k + shape * 17.17);
  float to = chance(k + 1.0 + shape * 17.17);
  return vec2(mix(from, to, y / cell - k) * 2.0 - 1.0, (to - from) * 2.0 / cell);
}
float toBolt(vec2 at, float room, float shape) {
  vec2 line = crooked(at.y, 0.105, shape) * 0.60 + crooked(at.y, 0.031, shape + 3.7) * 0.24;
  return abs(at.x - room * line.x) / sqrt(1.0 + pow2(room * line.y));
}
vec3 lightning(vec2 at, float pixel, vec3 tint) {
  float room = uCleft.x * (1.0 - saturate((at.y - uCleft.y) / (uCleft.z - uCleft.y)));
  // Never thinner than what a pixel can show.
  float half_ = max(0.0044, 0.85 * pixel);
  float shape = floor(uStrikes);
  float t = uStrikes - shape;
  // The new shape flares up at once, and the last one dies away behind it.
  float now = toBolt(at, room, shape);
  float last = toBolt(at, room, shape - 1.0);
  float fork = toBolt(at, room * 1.15, shape + 0.41);
  float forked = step(0.52, chance(floor(at.y / 0.17) + shape * 5.3));
  float power = 1.3 - 0.45 * t;
  float gone = 0.7 * pow2(1.0 - t);
  float core = power * smoothstep(half_, half_ * 0.35, now) + gone * smoothstep(half_, half_ * 0.35, last) + 0.55 * power * forked * smoothstep(half_ * 0.6, half_ * 0.15, fork);
  float haze = power * exp(-now / 0.0062) + gone * exp(-last / 0.0062) + 0.05;
  float peak = max(tint.r, max(tint.g, tint.b));
  return mix(tint, vec3(peak), 0.72) * (1.35 * core) + tint * (0.60 * haze);
}`;
