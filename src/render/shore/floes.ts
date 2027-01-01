/**
 * Broken ice, and stone that is laid like it: plates of every shape whose edges fit each other. The way over the frozen water is made of
 * them, and those that the ice has pushed up lie along its banks. It is scenery: where one can walk is said by constrain().
 */
import * as T from 'three';
import { extendShader, rewrite } from '../actors/patch';

type Flat = readonly [x: number, z: number];
/** Linear tones of a plate: its top, the broken edge that catches the light, and its side under that. */
export interface Tones {
  readonly top: T.Color;
  readonly edge: T.Color;
  readonly side: T.Color;
}
export const ICE_TONES: Tones = { top: new T.Color(0x9dbccb), edge: new T.Color(0xe2f1f6), side: new T.Color(0x3a6a80) };
export const STONE_TONES: Tones = { top: new T.Color(0x77766f), edge: new T.Color(0x98968c), side: new T.Color(0x3b3a39) };

/** Metres: how far apart the middles of two plates are, the crack between them, the bevel, and how deep they reach. */
const PLATE = { apart: 2.7, crack: [0.02, 0.085], bevel: 0.075, deep: 0.34, lies: 0.09, uneven: 0.045 };
/** How likely a plate of so many square metres has split once more, and the smallest that lies there by itself. */
const SPLITS = { share: 0.62, from: 2.6, least: 0.22 };

/** What is left of a shape on that side of the line through `m` which looks away from `n`. */
function cut(shape: readonly Flat[], [mx, mz]: Flat, [nx, nz]: Flat): Flat[] {
  const left: Flat[] = [],
    off = ([x, z]: Flat) => (x - mx) * nx + (z - mz) * nz;
  shape.forEach((a, i) => {
    const b = shape[(i + 1) % shape.length],
      da = off(a),
      db = off(b);
    if (da <= 0) left.push(a);
    if (da < 0 !== db < 0 && da !== db) {
      const t = da / (da - db);
      left.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
    }
  });
  return left;
}
/** The shape with every side moved inwards. Plates are convex, so what is left of one is one shape. */
function inset(shape: readonly Flat[], by: number): Flat[] {
  let left: Flat[] = [...shape];
  shape.forEach((a, i) => {
    const b = shape[(i + 1) % shape.length],
      length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (length < 1e-4) return;
    // Outwards, for shapes that run the way area() finds positive.
    const n: Flat = [(b[1] - a[1]) / length, -(b[0] - a[0]) / length];
    left = cut(left, [a[0] - n[0] * by, a[1] - n[1] * by], n);
  });
  return left;
}
const area = (shape: readonly Flat[]) => shape.reduce((sum, a, i) => sum + a[0] * shape[(i + 1) % shape.length][1] - shape[(i + 1) % shape.length][0] * a[1], 0) / 2;

/** Plates that fit together over a strip, each given by its corners. `half`: metres to either side of its middle that they surely cover. */
export function plates(half: number, from: number, to: number, rand: () => number): Flat[][] {
  const { apart } = PLATE,
    sites: { at: Flat; laid: boolean }[] = [],
    across = Math.ceil((half * 2) / apart) + 1,
    along = Math.ceil((to - from) / apart) + 1;
  // One more all round, which only says where the outermost ones break off.
  for (let i = -1; i <= along; i++)
    for (let j = -1; j <= across; j++)
      sites.push({
        at: [(j - (across - 1) / 2 + (i % 2 ? 0.25 : -0.25) + (rand() - 0.5) * 0.8) * apart, from + (i + (rand() - 0.5) * 0.8) * ((to - from) / (along - 1))],
        laid: i >= 0 && i < along && j >= 0 && j < across,
      });
  return sites
    .filter((s) => s.laid)
    .map(({ at }) => {
      const r = apart * 1.5;
      let shape: Flat[] = [[at[0] - r, at[1] - r], [at[0] + r, at[1] - r], [at[0] + r, at[1] + r], [at[0] - r, at[1] + r]];
      for (const { at: other } of sites) {
        const n: Flat = [other[0] - at[0], other[1] - at[1]];
        if (other !== at && Math.hypot(...n) < 2 * r) shape = cut(shape, [at[0] + n[0] / 2, at[1] + n[1] / 2], n);
      }
      return shape;
    })
    .flatMap((shape) => split(shape, rand))
    .filter((shape) => shape.length > 2 && area(shape) > SPLITS.least);
}
/** A large plate may have gone to pieces along a line through somewhere near its middle, and its halves again. */
function split(shape: Flat[], rand: () => number): Flat[][] {
  const turn = rand() * 2 * Math.PI,
    [aside, along, goes] = [rand() - 0.5, rand() - 0.5, rand()];
  if (area(shape) < SPLITS.from || goes > SPLITS.share) return [shape];
  const mid = [0, 1].map((n) => shape.reduce((sum, p) => sum + p[n], 0) / shape.length),
    m: Flat = [mid[0] + aside * 1.1, mid[1] + along * 1.1],
    n: Flat = [Math.cos(turn), Math.sin(turn)];
  return [cut(shape, m, n), cut(shape, m, [-n[0], -n[1]])].flatMap((half) => (half.length > 2 ? split(half, rand) : []));
}

/** Raises plates into bodies with a bevel. All of them are one shape, and so one draw. */
export function raised(shapes: readonly (readonly Flat[])[], { top, edge, side }: Tones, rand: () => number): T.BufferGeometry {
  const at: number[] = [],
    tint: number[] = [],
    put = (corner: readonly [number, number, number], color: T.Color, k: number) => {
      at.push(...corner);
      tint.push(color.r * k, color.g * k, color.b * k);
    };
  for (const shape of shapes) {
    const crack = PLATE.crack[0] + (PLATE.crack[1] - PLATE.crack[0]) * rand() ** 2,
      outer = inset(shape, crack),
      inner = inset(shape, crack + PLATE.bevel),
      k = 0.74 + 0.5 * rand(),
      [tx, tz] = [(rand() - 0.5) * PLATE.uneven, (rand() - 0.5) * PLATE.uneven],
      up = PLATE.lies + rand() * PLATE.uneven,
      [mx, mz] = [0, 1].map((n) => inner.reduce((sum, p) => sum + p[n], 0) / inner.length),
      // It lies a little askew, never enough for a foot to sink in.
      high = ([x, z]: Flat, down: number) => up + (x - mx) * tx + (z - mz) * tz - down;
    if (inner.length < 3) continue;
    inner.forEach((a, i) => {
      const b = inner[(i + 1) % inner.length];
      put([mx, up, mz], top, k * 0.94);
      put([b[0], high(b, 0), b[1]], top, k);
      put([a[0], high(a, 0), a[1]], top, k);
    });
    // The two outlines have other corners where a short side is gone, so each corner of the outer one looks for its nearest.
    const near = (p: Flat) => inner.reduce((best, q) => (Math.hypot(q[0] - p[0], q[1] - p[1]) < Math.hypot(best[0] - p[0], best[1] - p[1]) ? q : best));
    outer.forEach((a, i) => {
      const b = outer[(i + 1) % outer.length],
        [ia, ib] = [near(a), near(b)],
        [a1, b1] = [a, b].map((p) => [p[0], high(p, PLATE.bevel * 0.55), p[1]] as const),
        [a2, b2] = [a, b].map((p) => [p[0], up - PLATE.deep, p[1]] as const),
        [a0, b0] = [ia, ib].map((p) => [p[0], high(p, 0), p[1]] as const);
      for (const corner of [a0, b0, b1, a0, b1, a1]) put(corner, edge, k);
      for (const corner of [a1, b1, b2, a1, b2, a2]) put(corner, side, corner[1] < 0 ? 0.45 : 1);
    });
  }
  const body = new T.BufferGeometry();
  body.setAttribute('position', new T.Float32BufferAttribute(at, 3));
  body.setAttribute('color', new T.Float32BufferAttribute(tint, 3));
  body.computeVertexNormals();
  return body;
}

/** Clear ice: one looks into it, where old cracks stand white at two depths, and the wind has left snow on parts of it only. */
const INSIDE = /* glsl */ `
float iDrift = texture2D(uNoise, vStWorld.xz * 0.085 + 0.13).r;
{
  float iUp = smoothstep(0.55, 0.9, stNormal.y);
  vec2 iEye = (cameraPosition - vStWorld).xz / max(1.0, cameraPosition.y - vStWorld.y);
  float iCloud = texture2D(uNoise, vStWorld.xz * 0.19 + 0.4).r;
  vec2 iBent = (texture2D(uNoise, vStWorld.xz * 0.13).ba - 0.5) * 1.3;
  float iCrack = 0.0;
  for (int k = 0; k < 2; k++) {
    vec2 iAt = vStWorld.xz - iEye * (0.07 + 0.26 * float(k)) + iBent;
    float iA = texture2D(uNoise, iAt * 0.083 + float(k) * 0.37).r - 0.5;
    float iB = texture2D(uNoise, iAt.yx * 0.19 + 0.71 - float(k) * 0.2).r - 0.5;
    iCrack += ((1.0 - smoothstep(0.003, 0.020, abs(iA))) + 0.55 * (1.0 - smoothstep(0.004, 0.026, abs(iB)))) * (1.0 - 0.45 * float(k));
  }
  diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * mix(vec3(0.26, 0.47, 0.58), vec3(0.72, 0.90, 0.98), smoothstep(0.34, 0.66, iCloud)), iUp);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.66, 0.80, 0.90), min(1.0, iCrack) * 0.62 * iUp);
  roughnessFactor = mix(roughnessFactor, 0.28, iUp);
}
`;
export const icy = (material: T.MeshStandardMaterial) =>
  extendShader(material, 'ice', (shader) => {
    rewrite(shader, 'fragmentShader', '#ifdef ST_SNOW\nfloat stSnow', `${INSIDE}\n#ifdef ST_SNOW\nfloat stSnow`);
    rewrite(shader, 'fragmentShader', 'stCover *= smoothstep(0.0, 0.12, vStWorld.y + 0.05);', 'stCover *= smoothstep(0.0, 0.12, vStWorld.y + 0.05) * smoothstep(0.47, 0.60, iDrift);');
  });

/** A few single plates around the origin, for those that stand askew along a bank. */
export const shards = (count: number, tones: Tones, rand: () => number) =>
  Array.from({ length: count }, () => {
    const sides = 5 + Math.floor(rand() * 2),
      shape = Array.from({ length: sides }, (_, i): Flat => {
        const turn = ((i + rand() * 0.55) * 2 * Math.PI) / sides,
          r = 0.62 + rand() * 0.38;
        return [Math.cos(turn) * r, Math.sin(turn) * r * 0.8];
      });
    return raised([shape], tones, rand);
  });
