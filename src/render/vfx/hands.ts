/**
 * What the traces of the three callings are made of once effects have depth. Nobody should need the colour to tell them apart:
 *
 * A blade is a line. A hard white edge pulls threads of light after it, and between them there is nothing.
 * A fist is ink and dust. It gives no light of its own: a brush that has nearly run dry is dragged into the point it strikes, and black ink
 * breaks open behind whoever stood there.
 * An array is a circle, and nobody else's trace is one: rings of short strokes and dots, one over the other, that light up in turn.
 *
 * Every piece here is only compiled with `DEEP`, see depth.ts.
 */
import { WET_GLSL as wet } from './shading';

const LOT_GLSL = /* glsl */ `
float lot(float n) { return fract(sin(n * 12.9898) * 43758.5453); }
/** How a hair hangs that is no longer pulled: slow waves, and no grain in them. From -1 to 1. */
float slack(float x, float seed) {
  return 0.55 * sin(x * 0.9 + seed * 17.0) + 0.30 * sin(x * 2.1 - seed * 31.0) + 0.15 * sin(x * 4.3 + seed * 53.0);
}
`;

/** How a stroke through the air is drawn, see \`Arc.hand\`. The nails and the brush are those of the foes and need no depth, see arcs.ts. */
export const HAND = { sheet: 0, threads: 1, dry: 2, nails: 3, brush: 4 } as const;
export type Hand = (typeof HAND)[keyof typeof HAND];

/** What foes draw through the air, for vfx/arcs.ts as well. Their strokes need no depth, so they are in every mode. */
export const FOES_GLSL = /* glsl */ `/** Four nails side by side. Each is a furrow of ink with a rim that burns, so it reads as black on snow and as light at night. */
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
void byFoes(float s, float along, float across, float age, float fade, float seed, float side, float power, vec3 tint) {
  if (vHand > 3.5) brushed(s, along, across, age, fade, seed, side, power, tint);
  // The strip is folded along its edge, and one side is enough.
  else if (side < 0.0) discard;
  else nails(s, along, across, age, fade, seed, power, tint);
}
`;

/** For vfx/arcs.ts. \`s\`: share of the way, \`along\` in metres, \`across\` from the edge inwards. */
export const STROKES_GLSL = /* glsl */ `
${LOT_GLSL}
void threads(float s, float along, float across, float age, float fade, float seed, float side, float power, vec3 tint) {
  vec3 hot = kindle(tint);
  float old = saturate(age / fade);
  float lead = exp(-age * 24.0);
  float px = max(fwidth(across), 1e-4);
  float edge = 1.0 - smoothstep(0.010, 0.010 + max(px * 1.3, 0.016), across);
  edge *= (1.0 - smoothstep(0.5, 1.0, old)) * smoothstep(0.0, 0.08, s);
  // Each thread keeps a distance of its own, sets in a little later, and goes slack before it goes out.
  float hangs = slack(along * 1.5 + across * 1.7, seed) * (0.035 + 0.11 * old) * across;
  float u = (across + hangs) * 9.0;
  float id = floor(u) + floor(seed * 91.0) + step(0.0, side) * 7.0;
  float off = abs(fract(u) - 0.5 - (lot(id) - 0.5) * 0.6);
  float pu = max(fwidth(u), 0.03);
  float thin = 0.018 + 0.05 * lot(id + 3.0) * lot(id + 3.0);
  float line = (1.0 - smoothstep(thin, thin + pu, off)) * min(1.0, 2.0 * thin / pu + 0.3);
  float begins = lot(id + 1.7) * 0.55;
  float ends = 0.2 + 0.7 * lot(id + 9.1);
  line *= smoothstep(begins, begins + 0.25, s) * (1.0 - smoothstep(ends, ends + 0.16, old)) * (0.2 + 0.8 * lot(id + 5.0));
  float far = 1.0 - across * 0.6;
  float veil = pow(1.0 - across, 2.4) * (0.10 + 0.6 * lead) * (1.0 - old);
  vec3 light = hot * edge * (1.4 + 2.6 * lead) + mix(tint, hot, 0.35 + 0.5 * lead) * line * far * (0.95 + 1.1 * lead) + tint * veil * 0.32;
  paint(light * power, edge * 0.55 + line * far * 0.35 + veil * 0.2);
}

/** A brush that has nearly run dry. The pale between its hairs is the air that it presses out of the way. */
void bristles(float s, float along, float across, float age, float fade, float seed, float side, float power, vec3 tint) {
  float old = saturate(age / fade);
  float broad = spread(texture2D(uNoise, vec2(along * 0.035 + seed, across * 1.2 + seed * 5.0 + step(0.0, side) * 0.21)).r);
  float hair = spread(texture2D(uNoise, vec2(along * 0.05 - seed, across * 4.3 + seed * 2.0)).r);
  float grain = broad * 0.5 + hair * 0.5;
  float dry = 0.34 + 0.20 * s + 0.75 * old;
  float ends = smoothstep(0.0, 0.05, s) * (1.0 - smoothstep(0.86, 1.0, across));
  float ink = smoothstep(dry, dry + 0.10, grain + 0.12 * (1.0 - across)) * ends;
  float paper = smoothstep(dry - 0.34, dry, grain) * ends * (1.0 - 0.6 * across) * (1.0 - old);
  float front = exp(-across * 12.0) * exp(-age * 18.0) * ends;
  paint((tint * (paper * (1.0 - ink) * 0.30 + front * 0.75)) * power + ${wet} * ink * 0.94, max(ink * 0.94, paper * 0.34 + front * 0.3));
}
`;

/**
 * For vfx/glints.ts:
 *
 * sheaf  threads of light from one point to another. \`turn\`: how far they run together towards the end, or, below zero, how far they come
 *        out of one point
 * dry    the same with a brush that has nearly run dry
 * burst  threads that fly out of a point on all sides and leave it empty
 * bloom  ink that breaks open: beaten air as its paper, black petals, and for a moment white cracks in the middle, as hot as `heat` says
 *
 * and with the flag `shine`:
 *
 * flower  petals of molten metal round a white heart, as large as it gets in its first picture. `heat`: how many petals, `line`: how much
 *         longer those are that lie the way of the blow, which is `turn`
 * pillar  light that stands up from one point to another, torn at its upper end
 * dart    a streak with a round bright head, which draws a tail behind it
 * forked  lightning from one point to another, with two branches that find nothing
 */
export const BUNDLES = { sheaf: 6, dry: 7, pillar: 8, forked: 9, dart: 10, burst: -3, bloom: -4, flower: -5 } as const;
export const BUNDLES_GLSL = /* glsl */ `
${LOT_GLSL}
/** One drag of a broad brush that has nearly run dry: its hairs lose the ground one by one, first at both sides. */
void dragged() {
  float q = vAt.x;
  float t = vPhase.x;
  float shape = vPhase.z;
  float seed = vPhase.w;
  float wide = shape >= 0.0 ? mix(1.0, 1.0 - shape, smoothstep(0.0, 0.92, q)) : mix(1.0 + shape, 1.0, pow(q, 0.75));
  float bent = vAt.y - (shape < 0.0 ? (lot(seed) - 0.5) * 0.5 * q * q : 0.0);
  float u = bent / max(wide, 0.02);
  if (abs(u) >= 1.0) discard;
  float side = 1.0 - u * u;
  float broad = spread(texture2D(uNoise, vec2(q * 0.10 + seed, u * 0.55 + seed * 3.0)).r);
  float hairs = spread(texture2D(uNoise, vec2(q * 0.16 - seed, u * 1.9 + seed * 7.0)).r);
  float splits = spread(texture2D(uNoise, vec2(q * 0.22 + seed * 5.0, u * 4.6)).r);
  float grain = broad * 0.42 + hairs * 0.36 + splits * 0.22;
  float span = max(vLine.x - vLine.y, 1e-3);
  float x = (q - vLine.y) / span;
  // It is wet where it is pressed down, and dry where it is lifted.
  float wet = shape < 0.0 ? 1.0 - q : q;
  float dry = 0.74 - 0.36 * wet - 0.12 * side + 0.55 * smoothstep(0.2, 1.0, t);
  float ends = smoothstep(-0.02, 0.10 + 0.25 * hairs, x) * (1.0 - smoothstep(0.72 + 0.28 * splits, 1.02, x)) * smoothstep(0.0, 0.25, side);
  float ink = smoothstep(dry, dry + 0.07, grain) * ends;
  float paper = smoothstep(dry - 0.42, dry - 0.02, broad * 0.7 + hairs * 0.3) * ends * side * (1.0 - smoothstep(0.25, 0.75, t));
  vec3 tint = vTint.rgb;
  paint((tint * paper * (1.0 - ink) * 0.42 * vPhase.y + ${wet} * ink) * vTint.a, max(ink * 0.95, paper * 0.42) * vTint.a);
}

void sheaf() {
  float q = vAt.x;
  float t = vPhase.x;
  float shape = vPhase.z;
  float seed = vPhase.w;
  float power = vPhase.y;
  float wide = shape >= 0.0 ? mix(1.0, 1.0 - shape, smoothstep(0.0, 0.95, q)) : mix(1.0 + shape, 0.62, pow(q, 0.7));
  // What flies apart is bent by the air, each bundle its own way.
  float bent = shape < 0.0 ? vAt.y - (lot(seed) - 0.5) * 0.9 * q * q : vAt.y;
  float u = bent / max(wide, 0.015);
  if (abs(u) >= 1.0) discard;
  const float MANY = 17.0;
  float hangs = slack(q * 5.0 + u * 1.3, seed) * (1.0 - u * u);
  float c = (u * 0.5 + 0.5 + hangs * (0.04 + 0.12 * t)) * MANY;
  float id = floor(c) + floor(seed * 97.0);
  float off = abs(fract(c) - 0.5 - (lot(id) - 0.5) * 0.4);
  float pc = max(fwidth(c), 0.05);
  // Every one of them has its own way to go, and only the longest go all of it.
  float span = max(vLine.x - vLine.y, 1e-3);
  float head = vLine.x - span * 0.22 * lot(id + 2.0) * (shape < 0.0 ? 2.2 : 0.4);
  float tail = vLine.y + span * 0.5 * lot(id + 5.0);
  float run = saturate((q - tail) / max(head - tail, 1e-3));
  float on = step(tail, q) * step(q, head) * smoothstep(0.0, 0.25, run) * (1.0 - smoothstep(0.92, 1.0, run));
  vec3 tint = vTint.rgb;
  vec3 hot = kindle(tint);
  // Brightest where they meet, and gone where they part.
  float meets = shape < 0.0 ? (1.0 - run) * (1.0 - run) : run;
  float thin = (0.03 + 0.06 * lot(id + 8.0)) * (0.35 + 0.65 * meets);
  float line = (1.0 - smoothstep(thin, thin + pc, off)) * min(1.0, 2.0 * thin / pc + 0.3) * on * (0.25 + 0.75 * lot(id + 12.0));
  // The way of the steel itself.
  float whole = smoothstep(vLine.y, vLine.y + span * 0.3, q) * (1.0 - smoothstep(vLine.x - 0.05, vLine.x, q));
  float steel = exp(-u * u / 0.0032) * whole;
  vec3 light = mix(tint, hot, 0.3 + 0.7 * meets) * line * (0.35 + 1.35 * meets) + hot * steel * 1.5 * (shape < 0.0 ? 1.0 - q : 1.0);
  paint(light * power, (line * 0.35 + steel * 0.5) * vTint.a * 2.0 * saturate(power));
}

void burst() {
  float l = length(vAt);
  if (l >= 1.0) discard;
  float t = vPhase.x;
  float seed = vPhase.w;
  const float MANY = 46.0;
  // They bend a little on their way, all of them the same way round.
  float bend = atan(vAt.y, vAt.x) + (lot(seed) - 0.5) * 1.1 * l * l + slack(l * 5.0, seed) * 0.10 * l;
  float a = (bend / 6.28318 + 0.5) * MANY;
  float id = mod(floor(a), MANY) + floor(seed * 89.0);
  float off = abs(fract(a) - 0.5 - (lot(id) - 0.5) * 0.7) * 6.28318 * l / MANY;
  float px = max(fwidth(l), 1e-4);
  // Most of them go the way of the blade, there and back, and few across it.
  float ahead = abs(cos(bend));
  float far = lot(id + 3.0);
  float tip = (0.18 + 0.82 * far * far * far) * mix(0.42, 1.0, ahead * ahead) * (1.0 - exp(-t * 11.0));
  float root = tip * (0.12 + 0.7 * smoothstep(0.0, 0.85, t) * (0.6 + 0.4 * lot(id + 6.0)));
  float run = saturate((l - root) / max(tip - root, 1e-3));
  float hair = 0.0065 * (1.0 - run) + 0.0008;
  float line = (1.0 - smoothstep(hair, hair + px, off)) * min(1.0, hair * 2.0 / px + 0.35) * smoothstep(0.0, 0.35, run) * (1.0 - smoothstep(0.55, 1.0, run));
  float heart = exp(-l * l * 260.0) * exp(-t * 16.0);
  float rest = 1.0 - smoothstep(0.45, 1.0, t);
  vec3 tint = vTint.rgb;
  vec3 hot = kindle(tint);
  float bright = 0.25 + 0.75 * lot(id + 11.0);
  vec3 light = mix(tint, hot, 0.25 + 0.75 * bright * (1.0 - t)) * line * bright * 1.5 + hot * heart * 1.4;
  paint(light * vPhase.y * rest, (line * bright * 0.4 + heart * 0.5) * rest * vTint.a * 2.0);
}

/** One ring of petals: how deep inside one of them this place lies, 0 on its edge and 1 on its spine, and how far out. */
vec2 petals(float l, float turn, float many, float broad, float longest, float seed, float ahead) {
  float k = turn * many;
  float id = mod(floor(k), many) + floor(seed * 61.0);
  float off = abs(fract(k) - 0.5 - (lot(id) - 0.5) * 0.4) * 6.28318 * l / many;
  float far = longest * mix(0.40, 1.0, pow(lot(id + 3.0), 0.7)) * mix(1.0, ahead, 0.8);
  float q = l / max(far, 1e-3);
  // Narrow at its root, broad at a third, and drawn out to a point.
  float wide = broad * 2.2 * pow(q, 0.8) * pow(max(0.0, 1.0 - q), 1.15) * (0.45 + 0.95 * lot(id + 7.0));
  return vec2(q < 1.0 ? saturate(1.0 - off / max(wide, 1e-4)) : 0.0, q);
}
void flower() {
  float l = length(vAt);
  if (l >= 1.0) discard;
  float t = vPhase.x;
  float seed = vPhase.w;
  float angle = atan(vAt.y, vAt.x);
  float ahead = mix(1.0, 0.62 + 0.38 * cos(angle), vLine.x);
  // They curl a little as they go out, all of them the same way round.
  float turn = angle / 6.28318 + 0.5 + (lot(seed) - 0.5) * 0.22 * l * (1.0 + 0.2 * t);
  float grow = 0.84 + 0.16 * (1.0 - exp(-t * 9.0));
  float many = max(5.0, floor(vExtra + 0.5));
  vec2 broad = petals(l, turn, many, 1.05 / many, grow, seed, ahead);
  vec2 thin = petals(l, turn + 0.5 / many, many, 0.22 / many, grow * 1.15, seed + 0.31, ahead);
  // Each goes out from its root, and what is left of it breaks where the grain is thin.
  float grain = spread(texture2D(uNoise, vec2(turn * 6.0, l * 0.5 + seed)).r);
  float gone = smoothstep(0.20, 0.85, t);
  float left_ = smoothstep(gone * 1.15 - 0.30, gone * 1.15, broad.y * 0.55 + grain * 0.6);
  float a = smoothstep(0.0, 0.22, broad.x) * left_;
  float b = smoothstep(0.0, 0.35, thin.x) * smoothstep(gone * 0.9, gone * 0.9 + 0.12, thin.y);
  float heat = exp(-t * 5.5);
  vec3 tint = vTint.rgb;
  vec3 hot = kindle(tint);
  // Its rim is the dark of cooling metal, its spine glows, and its root is white.
  vec3 body = mix(tint * tint * vec3(0.62, 0.36, 0.22), tint * 1.05, smoothstep(0.10, 0.75, broad.x));
  // It has been drawn with a dry brush: long hairs run out along it, and it cools towards its tip.
  float hairs = spread(texture2D(uNoise, vec2(turn * 9.0 + seed, l * 0.16)).r);
  body *= (0.38 + 0.95 * hairs) * mix(1.25, 0.45, broad.y);
  body = mix(body, hot * 1.5, smoothstep(0.45, 1.0, broad.x) * (1.0 - broad.y) * (0.25 + 0.75 * heat));
  body = mix(body, vec3(1.8), exp(-l * l * 22.0) * heat);
  float heart = exp(-l * l * 90.0) * exp(-t * 12.0);
  // After a third of its life there is nothing warm in it any more, only cold ash in the shape of it.
  float warm = 1.0 - smoothstep(0.24, 0.40, t);
  vec3 ash = vec3(0.10, 0.115, 0.14) * (0.5 + 0.9 * grain);
  float glow = pow(max(0.0, 1.0 - l), 2.6) * heat;
  vec3 light = tint * glow * 0.55 + mix(ash, body, warm) * a + mix(tint, hot, 0.7) * b * (0.5 + 1.2 * heat) * (1.0 - a) * warm + vec3(2.4) * heart;
  float cover = max(a * mix(0.24, 0.85, warm), max(b * 0.45 * warm, heart));
  float rest = 1.0 - smoothstep(0.55, 1.0, t);
  paint(light * mix(1.0, vPhase.y, warm) * rest * vTint.a, cover * vTint.a * rest);
}

void pillar() {
  float q = vAt.x;
  float t = vPhase.x;
  float seed = vPhase.w;
  float runs = spread(texture2D(uNoise, vec2(vAt.y * 0.22 + seed, q * 0.45 - t * 0.3)).r);
  float fine = spread(texture2D(uNoise, vec2(vAt.y * 0.75 - seed, q * 1.3 - t * 0.5)).r);
  float wide = mix(1.0, 0.16, smoothstep(0.08, 1.0, t)) * (0.62 + 0.38 * exp(-q * 7.0));
  float x = abs(vAt.y + (runs - 0.5) * 0.35 * q) / max(wide, 0.02);
  float core = exp(-x * x * 26.0);
  float sheath = exp(-x * x * 3.4) * (0.25 + 0.75 * runs) * (0.4 + 0.6 * fine);
  // Its foot is round, as something is that stands on the ground and is seen from above.
  float foot = 0.05 * (1.0 - sqrt(max(0.0, 1.0 - vAt.y * vAt.y)));
  float ends = smoothstep(foot, foot + 0.05, q) * (1.0 - smoothstep(0.50, 1.0, q + (fine - 0.5) * 0.45)) * smoothstep(1.0, 0.75, abs(vAt.y));
  float rest = 1.0 - smoothstep(0.35, 1.0, t);
  vec3 tint = vTint.rgb;
  paint((kindle(tint) * core * 2.0 + tint * sheath * 0.8) * ends * rest * vPhase.y, (core * 0.6 + sheath * 0.4) * ends * rest * vTint.a);
}

void dart() {
  float span = max(vLine.x - vLine.y, 1e-3);
  float q = (vAt.x - vLine.y) / span;
  if (q <= 0.0 || q >= 1.0) discard;
  float h = max(0.0, (q - 0.86) / 0.14);
  float swell = q < 0.86 ? pow(q / 0.86, 1.5) : sqrt(max(0.0, 1.0 - h * h));
  float grain = spread(texture2D(uNoise, vec2(vAt.x * 0.35 + vPhase.w, vAt.y * 0.22 + vPhase.w * 5.0)).r);
  float off = vAt.y / max(swell, 0.02);
  off *= off;
  float core = exp(-off / 0.05);
  float sheath = exp(-off / 0.36) * (0.3 + 0.7 * grain) * smoothstep(1.0, 0.6, off);
  vec3 tint = vTint.rgb;
  float full = pow(q, 1.4);
  paint((kindle(tint) * core * (0.7 + 1.5 * full) + tint * sheath * 0.7) * full * vPhase.y, vTint.a * (core * 0.6 + sheath * 0.5) * full * saturate(vPhase.y));
}

float knees(float q, float parts, float k) {
  float at = q * parts;
  return mix(lot(floor(at) + k), lot(floor(at) + 1.0 + k), fract(at)) - 0.5;
}
void forked() {
  float q = vAt.x;
  float t = vPhase.x;
  float seed = floor(vPhase.w * 97.0);
  float ends = min(1.0, min(q, 1.0 - q) * 6.0);
  float way = (knees(q, 6.0, seed) * 0.95 + knees(q, 17.0, seed + 40.0) * 0.34 + knees(q, 43.0, seed + 90.0) * 0.12) * ends;
  float found = abs(vAt.y - way);
  float thin = found;
  for (int i = 0; i < 2; i++) {
    float from = 0.22 + 0.42 * lot(seed + 5.0 + float(i));
    float run = (q - from) / 0.3;
    if (run <= 0.0 || run >= 1.0) continue;
    float start = (knees(from, 6.0, seed) * 0.95) * min(1.0, min(from, 1.0 - from) * 6.0);
    float side = i == 0 ? 1.0 : -1.0;
    float off = abs(vAt.y - start - side * run * 0.75 - knees(q, 23.0, seed + 150.0 + float(i) * 31.0) * 0.3);
    thin = min(thin, off + run * 0.03);
  }
  float px = max(fwidth(vAt.y), 1e-4);
  float core = 1.0 - smoothstep(0.030, 0.030 + px * 1.4, found);
  float twig = (1.0 - smoothstep(0.014, 0.014 + px * 1.4, thin)) * 0.7;
  float around = exp(-thin * thin * 60.0);
  // There at once, and then only the burnt air. It never comes back: lightning that flickers is hard on the eyes.
  float beats = mix(1.0, 0.55, smoothstep(0.16, 0.34, t)) * (1.0 - smoothstep(0.34, 1.0, t));
  float tips = smoothstep(0.0, 0.03, q) * (1.0 - smoothstep(0.97, 1.0, q)) * (1.0 - smoothstep(0.8, 1.0, abs(vAt.y)));
  vec3 tint = vTint.rgb;
  float line = max(core, twig);
  paint((mix(tint, vec3(1.0), 0.75) * line * 2.1 + tint * around * 0.55) * beats * tips * vPhase.y, (line * 0.75 + around * 0.28) * min(1.0, beats * 1.4) * tips * vTint.a);
}

void bloom() {
  float l = length(vAt);
  if (l >= 1.0) discard;
  float t = vPhase.x;
  float seed = vPhase.w;
  float power = vPhase.y;
  float grow = 1.0 - exp(-t * 15.0);
  float r = l / max(grow, 0.05);
  float a = atan(vAt.y, vAt.x) / 6.28318 + 0.5;
  float rim = 1.0 - smoothstep(0.72, 1.0, l);
  float rag = spread(texture2D(uNoise, vAt * 0.31 + seed).r);
  float paper = (1.0 - smoothstep(0.25, 0.92, r + (rag - 0.5) * 0.6)) * rim * (1.0 - smoothstep(0.30, 0.85, t + (0.5 - rag) * 0.4));
  // It is thrown out in tongues, broad ones and hairs, and each of them runs dry at a place of its own. Whole numbers, or there would be a seam.
  float tongues = spread(texture2D(uNoise, vec2(a * 2.0, l * 0.10 + seed)).r);
  float hairs = spread(texture2D(uNoise, vec2(a * 5.0 + 0.3, l * 0.16 - seed)).r);
  float splits = spread(texture2D(uNoise, vec2(a * 11.0, l * 0.30 + seed * 3.0)).r);
  float grain = tongues * 0.50 + hairs * 0.32 + splits * 0.18;
  float dry = 0.30 + 0.44 * smoothstep(0.05, 0.95, r) + 0.55 * smoothstep(0.18, 1.0, t);
  float ink = smoothstep(dry, dry + 0.06, grain) * smoothstep(1.02, 0.90, r);
  // The middle is swept empty as it goes out.
  ink *= smoothstep(0.55 * t, 0.55 * t + 0.10, l + (hairs - 0.5) * 0.2);
  // One turn of the brush round it, broken off again and again.
  float d = (l - 0.80 * grow + (rag - 0.5) * 0.09) / (0.018 + 0.03 * tongues);
  ink = max(ink, exp(-d * d) * smoothstep(0.50 + 0.45 * t, 0.62 + 0.45 * t, tongues * 0.6 + hairs * 0.4) * 0.9);
  // It cracks white where it was struck, and only for a few frames.
  float k = a * 9.0 + 0.20 * (abs(fract(l * 4.3 + seed) - 0.5) + abs(fract(l * 9.7 - seed * 3.0) - 0.5) * 0.6);
  float id = mod(floor(k), 9.0) + floor(seed * 61.0);
  float crack = abs(fract(k) - 0.5 - (lot(id) - 0.5) * 0.5) * 6.28318 * l / 9.0;
  float far = 0.16 + 0.36 * lot(id + 4.0);
  float thin = 0.018 * max(0.0, 1.0 - l / far);
  float white = (1.0 - smoothstep(thin, thin + max(fwidth(l), 1e-4), crack)) * step(l, far);
  white = max(white, 1.0 - smoothstep(0.02, 0.07, l)) * exp(-t * 7.0) * vExtra;
  vec3 tint = vTint.rgb;
  float cover = max(ink * 0.95, paper * 0.46) * vTint.a;
  paint((tint * paper * (1.0 - ink) * 0.46 * power + ${wet} * ink) * vTint.a + kindle(tint) * white * 1.7 * power, max(cover, min(1.0, white)));
}
`;

/**
 * For vfx/walls.ts:
 *
 * dust     a bank of dust that is thrown up and falls back, with no light in it but that of the day
 * dial     a level ring of strokes and dots. \`lean\`: before the point how many of them there are, after it how many
 *          times a second it goes round, and by its sign which way; \`height\`: how far it is tilted; and as it goes on, they light up
 *          one after the other
 * curtain  short strokes that climb where the ring stands. `width`: how many there are to a metre
 *
 * and with the flag `shine`:
 *
 * funnel   wind that goes round and up. `width`: how much wider it is at the top, `lean`: how many threads it has
 * bell     half a bell of bronze, open behind, that hangs before whoever looks `lean`'s way. `width`: how many of its three plates are lit,
 *          and a half more without its body. Its seed is how far it has come apart, and its progress the time since it was struck last
 * front    beaten air that stands up as a wall and rolls on, `lean`'s way. `width`: how far it goes to either side, in radians
 */
export const RINGS = { dust: 4, dial: 5, curtain: 6, funnel: 7, bell: 8, front: 9 } as const;
/** How far a bell goes round to either side, in radians. */
export const BELL_HALF = 1.3;
/** The share of its life after which a dial is closed. From the half of it on it comes apart. */
export const DIAL_CLOSES = 0.3;
export const RINGS_VERTEX = /* glsl */ `
  if (kind > 8.5) {
    rise = v;
    float x = turn * 2.0 - 1.0;
    float b = aShape.z + x * aShape.x;
    float torn = clamp((texture2D(uNoise, vec2(turn * 2.6 + aPhase.y, aPhase.w * 0.5)).r - 0.27) * 2.2, 0.0, 1.0);
    // Highest in the middle, and its crest hangs over.
    float high = aShape.y * (0.62 + 0.5 * torn) * (1.0 - 0.45 * x * x);
    float r = aPlace.w * (1.0 - 0.10 * x * x) + 0.55 * v * v * aShape.y * 0.4;
    world += vec3(sin(b) * r, v * high + 0.03, cos(b) * r);
    vWall = vec4(x, v, torn, aPlace.w * aShape.x);
  } else if (kind > 7.5) {
    rise = v;
    float b = aShape.z + (turn * 2.0 - 1.0) * ${BELL_HALF.toFixed(2)};
    float dome = smoothstep(0.66, 1.0, v);
    float r = aPlace.w * (0.82 + 0.18 * exp(-v * 9.0)) * sqrt(max(0.0, 1.0 - 0.80 * dome * dome));
    vec3 out_ = vec3(sin(b), 0.0, cos(b));
    world += out_ * r + vec3(0.0, v * aShape.y, 0.0);
    vWall = vec4(turn * 2.0 - 1.0, v, abs(dot(normalize(out_ + vec3(0.0, dome * 1.4, 0.0)), normalize(cameraPosition - world))), aShape.x);
  } else if (kind > 6.5) {
    rise = v;
    // A narrow waist a third of the way up, and it sways.
    float r = aPlace.w * (1.12 - 0.34 * sin(3.14159 * pow(v, 0.6)) + aShape.x * v * v);
    vec2 sway = vec2(sin(aPhase.w * 3.1 + v * 3.0), cos(aPhase.w * 2.6 + v * 2.4)) * 0.16 * v;
    world += vec3(dir.x * r + sway.x, v * aShape.y, dir.y * r + sway.y);
    vWall = vec4(turn, v, 0.0, aShape.z);
  } else if (kind > 5.5) {
    rise = v;
    float r = aPlace.w * (1.0 + aShape.z * v);
    world += vec3(dir.x * r, v * aShape.y, dir.y * r);
    vWall = vec4(turn, v, aPlace.w, aShape.x);
  } else if (kind > 4.5) {
    float r = aPlace.w - (1.0 - v) * aShape.x;
    world += vec3(dir.x * r, aShape.y * sin(a + aPhase.y * 6.28318), dir.y * r);
    // One of its strokes with the gap after it, against the breadth of the ring.
    vWall = vec4(turn, v, 6.28318 * aPlace.w / (max(1.0, floor(abs(aShape.z))) * aShape.x), aShape.z);
  } else if (kind > 3.5) {
    float puff = clamp((texture2D(uNoise, vec2(turn * 7.0 - aPhase.y, aPhase.w * 0.3)).r - 0.27) * 2.2, 0.0, 1.0);
    rise = pow(sin(3.14159 * pow(v, 0.8)), 0.8);
    float r = aPlace.w + (v - 0.5) * aShape.x + aShape.z * rise * aShape.y + (puff - 0.5) * 0.25;
    world += vec3(dir.x * r, rise * aShape.y * (0.35 + 0.95 * puff) + 0.02, dir.y * r);
    vWall = vec4(turn, v, rise, puff);
  }
`;
export const RINGS_GLSL = /* glsl */ `
#define DIAL_CLOSES ${DIAL_CLOSES.toFixed(2)}
${LOT_GLSL}
uniform vec3 uKey;
uniform vec3 uHemi;
void bank(float turn, float v, float rise, float puff) {
  float t = vPhase.x;
  float seed = vPhase.y;
  float alive = vPhase.w;
  // As coarse along it as across it, or it would look combed.
  float broad = spread(texture2D(uNoise, vec2(turn * 4.0 + seed, v * 0.62 - alive * 0.16)).r);
  float fine = spread(texture2D(uNoise, vec2(turn * 11.0 - seed, v * 1.7 - alive * 0.30)).r);
  float grain = broad * 0.62 + fine * 0.38;
  float gone = 0.10 + t * 1.05;
  float whole = smoothstep(gone, gone + 0.42, grain * 0.75 + 0.42 * puff * (1.0 - 0.5 * t)) * smoothstep(0.0, 0.35, v) * (1.0 - smoothstep(0.55, 0.98, v));
  // Lit from above and dark underneath.
  float up = saturate(rise * 0.45 + grain * 0.75 - 0.15);
  vec3 lit = uKey * (0.18 + 0.62 * up * up) + uHemi * (0.26 + 0.2 * up);
  float cover = vTint.a * whole;
  paint(vTint.rgb * lit * vPhase.z * cover, cover);
}

void dial(float turn, float v, float cell, float many) {
  float t = vPhase.x;
  float seed = vPhase.y;
  float power = vPhase.z;
  float count = floor(abs(many));
  float runs = sign(many) * vPhase.w * fract(abs(many));
  float x = turn * count + runs * count;
  float id = mod(floor(x), count);
  float f = fract(x) - 0.5;
  float px = max(fwidth(turn * count), 0.02);
  float pv = max(fwidth(v), 0.004);
  // Every fourth stroke is a long one.
  float four = mod(id, 4.0);
  float from = four < 0.5 ? 0.16 : 0.40;
  float thin = 0.034 / cell;
  float stroke = (1.0 - smoothstep(thin, thin + px, abs(f))) * min(1.0, 2.0 * thin / px + 0.35) * smoothstep(from, from + pv, v) * (1.0 - smoothstep(0.76, 0.76 + pv, v));
  float dot_ = four < 0.5 ? 1.0 - smoothstep(0.0, 1.0, length(vec2(f * cell, v - 0.86) / (0.055 + pv))) : 0.0;
  // Two lines hold them. The outer one is broken off, each time somewhere else.
  float cut = step(0.12, fract(turn * 5.0 + seed + runs));
  float rim = (1.0 - smoothstep(pv, pv * 2.2, abs(v - 0.975))) * cut;
  float hem = 1.0 - smoothstep(pv * 0.7, pv * 1.8, abs(v - 0.03));
  float mark = max(max(stroke, dot_), max(rim, hem * 0.6));
  float share = fract(turn + seed);
  float at = t / DIAL_CLOSES;
  float lit = smoothstep(share - 0.01, share + 0.01, at * 1.02);
  float tip = lit * exp(-max(0.0, at - share) * 14.0) * step(at, 0.995);
  // It goes out in pieces, here one and there one, and never all of it at once.
  lit *= 1.0 - smoothstep(0.0, 0.10, t - 0.5 - 0.4 * lot(floor(id * 0.5) + floor(seed * 91.0)));
  vec3 tint = vTint.rgb;
  vec3 hot = kindle(tint);
  float show = mark * lit;
  // A little of ink under it, or it would be lost on snow.
  paint((mix(tint, hot, 0.35 * dot_ + 0.8 * tip) * show * (0.75 + 1.6 * tip)) * power, show * vTint.a * saturate(power * 1.5));
}

void funnel(float turn, float v, float many) {
  float t = vPhase.x;
  float seed = vPhase.y;
  float alive = vPhase.w;
  vec3 tint = vTint.rgb;
  vec3 hot = kindle(tint);
  float line = 0.0;
  float glow = 0.0;
  // It is thrown round once and soon slows down: whoever looks at one place sees one thread go by in a second, or two.
  float spun = 0.13 * (1.0 - exp(-7.0 * alive)) + 0.04 * alive;
  // Broad bands of air, and thin threads that go round faster than they do.
  float wind = spread(texture2D(uNoise, vec2(turn * 2.0 + v * 0.9 - spun * 2.4, v * 0.35 - alive * 0.08 + seed)).r);
  float hair = spread(texture2D(uNoise, vec2(turn * 3.0 + v * 1.1 - spun * 2.4, v * 0.55 - alive * 0.06 - seed), 1.5).r);
  for (int i = 0; i < 2; i++) {
    float n = i == 0 ? floor(many + 0.5) : floor(many * 0.6 + 0.5);
    float x = turn * n + v * (i == 0 ? 3.6 : 5.2) - spun * n + seed * 7.0;
    float id = mod(floor(x), n) + float(i) * 37.0 + floor(seed * 91.0);
    float px = max(fwidth(x), 0.02);
    float off = abs(fract(x) - 0.5 - (lot(id) - 0.5) * 0.5);
    float thin = 0.03 + 0.07 * lot(id + 2.0);
    float whole = smoothstep(lot(id + 4.0) * 0.5, lot(id + 4.0) * 0.5 + 0.15, v) * (1.0 - smoothstep(0.55 + 0.4 * lot(id + 6.0), 0.7 + 0.4 * lot(id + 6.0), v));
    line += (1.0 - smoothstep(thin, thin + px, off)) * min(1.0, 2.0 * thin / px + 0.3) * whole * (0.35 + 0.65 * lot(id + 9.0));
    glow += exp(-off * off * 60.0) * whole * 0.3;
  }
  float foot = smoothstep(0.0, 0.05, v) * (1.0 - smoothstep(0.62, 1.0, v + (wind - 0.5) * 0.3));
  float soft = foot * smoothstep(0.0, 0.05, t) * (1.0 - smoothstep(0.6, 1.0, t)) * (gl_FrontFacing ? 0.62 : 1.0);
  float sheet = smoothstep(0.35, 1.0, wind * 0.6 + hair * 0.5);
  vec3 light = mix(tint, hot, 0.45) * line * 1.25 + tint * (glow * 0.7 + sheet * 0.20);
  paint(light * soft * vPhase.z, (line * 0.4 + glow * 0.2 + sheet * 0.14) * soft * vTint.a * saturate(vPhase.z));
}

/** How far from his right to his left it is, x goes from -1 to 1. */
void bell(float x, float v, float faces, float lit) {
  float t = vPhase.x;
  float gone = vPhase.y;
  float alive = vPhase.w;
  vec3 tint = vTint.rgb;
  vec3 hot = kindle(tint);
  float many = floor(lit + 0.01);
  float bare = step(0.25, fract(lit + 0.01));
  float pv = max(fwidth(v), 1e-3);
  float px = max(fwidth(x), 1e-3);
  float a = abs(x);
  // Three plates, and the middle one is struck first.
  float side = a < 0.36 ? 0.0 : x < 0.0 ? 1.0 : 2.0;
  float middle = side < 0.5 ? 0.0 : side < 1.5 ? -0.68 : 0.68;
  vec2 p = vec2((x - middle) * 1.25, (v - 0.42) * 1.9);
  float l = length(p);
  float last = step(abs(side - (many - 1.0)), 0.1);
  float on = step(side, many - 0.5);
  // Lines of the casting: its lip, two bands, teeth between them as on the drums, and the seams of its plates.
  float line = 1.0 - smoothstep(0.012, 0.012 + pv * 1.3, abs(v - 0.02));
  line = max(line, (1.0 - smoothstep(0.004, 0.004 + pv, abs(v - 0.15))) * 0.8);
  line = max(line, (1.0 - smoothstep(0.004, 0.004 + pv, abs(v - 0.70))) * 0.7);
  float k = abs(fract(x * 10.0) - 0.5) * 2.0;
  line = max(line, smoothstep(-0.10, 0.10, (0.13 - v) / 0.085 - k) * step(0.045, v) * step(v, 0.13) * 0.55);
  float seam = 1.0 - smoothstep(0.006, 0.006 + px, abs(a - 0.36));
  seam = max(seam, 1.0 - smoothstep(0.010, 0.010 + px, 1.0 - a));
  line = max(line, seam * step(v, 0.72) * 0.6);
  // The star of a drum in the middle of each plate, eight rays of it.
  float ps = max(fwidth(l), 1e-3);
  float ray = abs(fract(atan(p.y, p.x) / 6.28318 * 8.0 + 0.5) - 0.5) * 2.0;
  float star = smoothstep(-0.06, 0.06, 1.0 - l / 0.27 - ray) * step(l, 0.28);
  float hoop = 1.0 - smoothstep(0.010, 0.010 + ps, abs(l - 0.33));
  float grain = spread(texture2D(uNoise, vec2(x * 0.55, v * 0.5 - alive * 0.05)).r);
  float rim = pow(1.0 - saturate(faces), 2.5);
  // It closes from both sides, and falls apart from its seams.
  float here = smoothstep(0.0, 0.25, alive / 0.13 - (1.0 - a) * 0.9);
  here *= smoothstep(gone * 1.3 - 0.25, gone * 1.3 + 0.02, grain * 0.8 + 0.12) * (1.0 - smoothstep(0.90, 1.0, v));
  float fresh = exp(-alive * 7.0);
  float blow = exp(-t * 5.0) * last * step(t, 0.999);
  // Where it is struck a wave goes out over all of it, fainter than the blow, or it would be a second flash.
  float wave = exp(-pow((length(vec2(x * 1.25, p.y)) - t * 2.4) / 0.10, 2.0)) * (1.0 - t) * step(t, 0.999);
  vec3 metal = vec3(1.0, 0.95, 0.88);
  vec3 light = metal * (line * (0.34 + 1.5 * fresh) + rim * (0.10 + 0.5 * fresh) * (1.0 - bare) + wave * 0.22);
  light += metal * (star + hoop * 0.5) * (1.0 - on) * (0.18 + 0.7 * fresh) * (1.0 - bare);
  float plate = on * smoothstep(0.155, 0.17, v) * (1.0 - smoothstep(0.66, 0.69, v));
  light += (mix(tint, hot, 0.25 + 0.6 * blow) * (star * 1.9 + hoop * 1.1) + tint * (0.10 + 0.30 * grain) * plate + tint * line * 0.9) * on * (0.75 + 2.2 * blow);
  float cover = max(line * 0.5, max((rim * 0.25 + 0.05) * (1.0 - bare), on * max(star * 0.6, plate * 0.16)));
  paint(light * here * vPhase.z, cover * here * vTint.a * saturate(vPhase.z * 1.5));
}

/** From one end to the other x goes from -1 to 1. Broad: metres from its middle to its end. */
void front(float x, float v, float torn, float broad) {
  float t = vPhase.x;
  float seed = vPhase.y;
  float alive = vPhase.w;
  vec3 tint = vTint.rgb;
  vec3 hot = kindle(tint);
  // Long hairs that are dragged up its face, and broad gusts in them.
  float hair = spread(texture2D(uNoise, vec2(x * broad * 0.42 + seed, v * 0.16 - alive * 0.14)).r);
  float gust = spread(texture2D(uNoise, vec2(x * broad * 0.13 - seed, v * 0.35 - alive * 0.1)).r);
  float ends = 1.0 - smoothstep(0.55, 1.0, abs(x) + (gust - 0.5) * 0.3);
  float crest = exp(-pow((v - 0.84 + 0.10 * gust) / 0.085, 2.0));
  float foot = 1.0 - smoothstep(0.02, 0.06, v);
  float body = smoothstep(0.0, 0.55, v) * (1.0 - smoothstep(0.80, 1.0, v + (hair - 0.5) * 0.25));
  float heat = exp(-t * 4.0);
  float left_ = smoothstep(t * 1.25 - 0.32, t * 1.25 + 0.02, hair * 0.55 + gust * 0.35 + 0.12 * crest) * smoothstep(0.0, 0.05, t);
  float thread = pow(hair, 2.2);
  vec3 light = tint * body * (0.16 + 0.95 * thread) + mix(tint, hot, 0.5 + 0.4 * heat) * crest * (0.35 + 1.1 * hair) * (0.6 + 1.2 * heat) + mix(tint, hot, 0.5) * foot * 0.55;
  paint(light * ends * left_ * vPhase.z, (body * (0.10 + 0.32 * thread) + crest * 0.42 + foot * 0.25) * ends * left_ * vTint.a * saturate(vPhase.z));
}

void curtain(float turn, float v, float radius, float dense) {
  float t = vPhase.x;
  float seed = vPhase.y;
  float many = floor(6.28318 * radius * dense);
  float x = turn * many;
  float id = floor(x) + floor(seed * 71.0);
  float px = max(fwidth(x), 0.02);
  float off = abs(fract(x) - 0.5 - (lot(id) - 0.5) * 0.5);
  float thin = 0.05 + 0.05 * lot(id + 1.0);
  float line = (1.0 - smoothstep(thin, thin + px, off)) * min(1.0, 2.0 * thin / px + 0.25);
  float climbs = fract(v * (0.7 + 0.8 * lot(id + 2.0)) - vPhase.w * (0.35 + 0.5 * lot(id + 3.0)) + lot(id + 4.0));
  float dash = smoothstep(0.0, 0.30, climbs) * (1.0 - smoothstep(0.42, 0.46, climbs));
  float high = 0.35 + 0.65 * lot(id + 5.0);
  float soft = pow(max(0.0, 1.0 - v / high), 1.2) * smoothstep(0.0, 0.03, v);
  // Whoever stands inside is seen through the near side.
  soft *= gl_FrontFacing ? 0.45 : 1.0;
  soft *= smoothstep(0.0, 0.06, t) * (1.0 - smoothstep(0.35, 1.0, t + 0.3 * lot(id + 6.0) - 0.15));
  vec3 tint = vTint.rgb;
  float show = line * dash * soft;
  paint(mix(tint, kindle(tint), climbs * 1.4) * show * vPhase.z * 1.5, show * vTint.a * saturate(vPhase.z));
}
`;
