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

/** How a stroke through the air is drawn, see \`Arc.hand\`. */
export const HAND = { sheet: 0, threads: 1, dry: 2 } as const;
export type Hand = (typeof HAND)[keyof typeof HAND];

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
 */
export const BUNDLES = { sheaf: 6, dry: 7, burst: -3, bloom: -4 } as const;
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
 * curtain  short strokes that climb where the ring stands. \`width\`: how many there are to a metre
 */
export const RINGS = { dust: 4, dial: 5, curtain: 6 } as const;
/** The share of its life after which a dial is closed. From the half of it on it comes apart. */
export const DIAL_CLOSES = 0.3;
export const RINGS_VERTEX = /* glsl */ `
  if (kind > 5.5) {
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
