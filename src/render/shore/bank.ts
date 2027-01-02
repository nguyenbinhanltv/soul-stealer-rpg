/**
 * Where water ends in the open world: a strip of wet ground that lies over the cut edge of the sheet of water. Towards the water it runs
 * out in tongues with a line of foam before them, or of rime in winter, and towards the land it dries. It is one draw, and nobody can
 * walk or fight on it that could not before.
 */
import * as T from 'three';
import { extendShader, rewrite } from '../actors/patch';
import type { Environment } from '../environment';
import { EARTH, seasonAt } from '../season';
import { stylize } from '../stylized';

type Flat = readonly [x: number, z: number];

/** Metres: a step along the bank, how far the strip reaches over the water and over the land, and its height at both ends. */
const BANK = { step: 0.75, water: 1.9, land: 2.5, over: 0.012, under: -0.128 };

/** The outermost edge of a flat sheet, as the corners one meets on the way around it. What touches itself there is one sheet. */
export function outline(sheet: T.BufferGeometry): Flat[] {
  const at = sheet.getAttribute('position'),
    index = sheet.index!,
    ids = new Map<string, number>(),
    spots: Flat[] = [];
  const id = (i: number) => {
    const key = Math.round(at.getX(i) * 200) + ',' + Math.round(at.getZ(i) * 200);
    let known = ids.get(key);
    if (known === undefined) {
      ids.set(key, (known = spots.length));
      spots.push([at.getX(i), at.getZ(i)]);
    }
    return known;
  };
  // An edge that only one triangle has is a border, and it is walked the way the triangle goes.
  const edges = new Map<string, readonly [number, number]>();
  for (let i = 0; i < index.count; i += 3) {
    const t = [0, 1, 2].map((k) => id(index.getX(i + k)));
    t.forEach((a, k) => {
      const b = t[(k + 1) % 3];
      if (a === b || edges.delete(b + '>' + a)) return;
      edges.set(a + '>' + b, [a, b]);
    });
  }
  const next = new Map<number, number[]>();
  for (const [a, b] of edges.values()) next.set(a, [...(next.get(a) ?? []), b]);
  let longest: Flat[] = [],
    best = 0;
  for (const start of next.keys()) {
    const loop: Flat[] = [];
    let here: number | undefined = start;
    while (here !== undefined) {
      loop.push(spots[here]);
      here = next.get(here)?.pop();
      if (here === start) break;
    }
    const wide = loop.length < 3 ? 0 : Math.max(...loop.map((p) => p[0])) - Math.min(...loop.map((p) => p[0]));
    if (wide > best) [longest, best] = [loop, wide];
  }
  return longest;
}

/** The same way around in even steps and with its corners rounded off. */
export function even(loop: readonly Flat[], step: number): Flat[] {
  const lengths = loop.map((a, i) => Math.hypot(loop[(i + 1) % loop.length][0] - a[0], loop[(i + 1) % loop.length][1] - a[1])),
    count = Math.max(8, Math.round(lengths.reduce((a, b) => a + b, 0) / step)),
    each = lengths.reduce((a, b) => a + b, 0) / count;
  let points: Flat[] = [],
    at = 0,
    gone = 0;
  for (let k = 0; k < count; k++) {
    while (gone + lengths[at] < k * each && at < loop.length - 1) gone += lengths[at++];
    const a = loop[at],
      b = loop[(at + 1) % loop.length],
      t = lengths[at] ? Math.min(1, (k * each - gone) / lengths[at]) : 0;
    points.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
  }
  for (let round = 0; round < 2; round++)
    points = points.map((p, i) => {
      const a = points[(i + count - 1) % count],
        b = points[(i + 1) % count];
      return [(a[0] + 2 * p[0] + b[0]) / 4, (a[1] + 2 * p[1] + b[1]) / 4];
    });
  return points;
}

/** A strip along the edge of a sheet of water that lies at this place. Its second coordinate is the metres from the edge, land above 0. */
export function strip(loop: readonly Flat[], water: number, place: { x: number; z: number }, only?: 'winter'): T.BufferGeometry {
  const points = even(loop, BANK.step),
    { length } = points,
    rows = [-BANK.water, -0.5, 0.6, BANK.land],
    at: number[] = [],
    across: number[] = [],
    tint: number[] = [],
    index: number[] = [],
    tone = new T.Color(),
    dry = new T.Color(),
    turn = Math.sign(points.reduce((sum, a, i) => sum + a[0] * points[(i + 1) % length][1] - points[(i + 1) % length][0] * a[1], 0));
  points.forEach(([x, z], i) => {
    const a = points[(i + length - 1) % length],
      b = points[(i + 1) % length],
      long = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1,
      out: Flat = [(turn * (b[1] - a[1])) / long, (-turn * (b[0] - a[0])) / long];
    rows.forEach((row, k) => {
      const p: Flat = [x + out[0] * row, z + out[1] * row];
      at.push(p[0], row < 1 ? water + BANK.over : BANK.under, p[1]);
      across.push(0, row);
      const earth = EARTH[only ?? seasonAt(p[0] + place.x, p[1] + place.z)];
      tone.set(earth.dark).lerp(dry.set(earth.base), 0.62);
      tint.push(tone.r, tone.g, tone.b);
      if (k === rows.length - 1) return;
      const here = i * rows.length + k,
        then = ((i + 1) % length) * rows.length + k;
      // Facing up, whichever way the edge is walked.
      if (turn < 0) index.push(here, here + 1, then, then, here + 1, then + 1);
      else index.push(here, then, here + 1, then, then + 1, here + 1);
    });
  });
  const body = new T.BufferGeometry();
  body.setAttribute('position', new T.Float32BufferAttribute(at, 3));
  body.setAttribute('normal', new T.Float32BufferAttribute(at.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  body.setAttribute('uv', new T.Float32BufferAttribute(across, 2));
  body.setAttribute('color', new T.Float32BufferAttribute(tint, 3));
  body.setIndex(index);
  return body;
}

const WET = /* glsl */ `
{
  vec2 bP = vStWorld.xz;
  vec4 bBroad = texture2D(uNoise, bP * 0.071 + 0.19);
  vec4 bNear = texture2D(uNoise, bP * 0.31 + 0.47);
  // Metres from where the water ends, along a line that wanders in bays and tongues.
  float bE = vBank + (bBroad.r - 0.5) * 2.1 + (bNear.r - 0.5) * 0.28;
  float bWaves = 0.07 * sin(uTime * 0.7 + bBroad.g * 23.0) * (1.0 - uBankIce);
  float bTip = bE + 0.95 - bWaves;
  float bDries = (bNear.r - 0.5) * 2.6 + (bBroad.b - 0.5) * 1.6;
  float bOver = smoothstep(0.0, 0.10, bTip) * (1.0 - smoothstep(0.35, 1.5, bE + bDries * smoothstep(-0.2, 1.0, vBank)));
  float bWetness = 1.0 - smoothstep(-0.8, 0.7, bE);

  // Stones lie in heaps, the small ones between the large.
  vec2 bMoved = (bNear.ba - 0.5) * 0.06;
  vec4 bSmall = texture2D(uNoise, bP * 0.47 + 0.77 + bMoved);
  vec4 bLarge = texture2D(uNoise, bP.yx * 0.21 + 0.31 + bMoved);
  float bHeap = bNear.r * 0.6 + bBroad.g * 0.4;
  float bMany = smoothstep(0.46, 0.56, bHeap), bFew = smoothstep(0.50, 0.44, bBroad.b + (bNear.g - 0.5) * 0.2);
  float bBig = (1.0 - smoothstep(0.19, 0.22, bLarge.g)) * bFew;
  float bStone = max((1.0 - smoothstep(0.23, 0.29, bSmall.g)) * bMany, bBig);
  float bInk = max((1.0 - smoothstep(0.29, 0.38, bSmall.g)) * bMany, (1.0 - smoothstep(0.22, 0.27, bLarge.g)) * bFew) * (1.0 - bStone);
  float bTone = bBig > 0.5 ? bLarge.r : bSmall.r;
  // Silt, in the soft washes that the last waves have left.
  vec3 bSoil = diffuseColor.rgb * (1.50 - 0.72 * bWetness) * (0.66 + 0.68 * (0.5 * bNear.r + 0.5 * bBroad.r));
  bSoil *= 1.0 + 0.16 * sin(bE * 9.0 + bNear.g * 5.0) * bWetness;
  diffuseColor.rgb = mix(bSoil * (1.0 - 0.5 * bInk), (diffuseColor.rgb * 1.15 + 0.05) * (0.55 + 0.9 * bTone) * (1.0 - 0.3 * bWetness), bStone);
  // Where the water has just been: a pale line, broken here and there, and a second one that the last wave has left.
  float bFoam = (1.0 - smoothstep(0.02, 0.15, abs(bTip - 0.12))) * smoothstep(0.30, 0.52, bNear.g + 0.12);
  bFoam = max(bFoam, 0.45 * (1.0 - smoothstep(0.01, 0.07, abs(bTip - 0.46))) * smoothstep(0.44, 0.58, bBroad.g + (bNear.r - 0.5) * 0.3));
  float bRime = uBankIce * (1.0 - smoothstep(0.05, 0.75, bTip + (bNear.r - 0.5) * 0.8));
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.50, 0.60, 0.68), max(bFoam * 0.62 * (1.0 - uBankIce), bRime * 0.8));
  diffuseColor.a *= bOver;
  roughnessFactor = mix(0.9, 0.34, bWetness * (1.0 - bFoam));
}
`;

/** What such a strip is made of. */
export function wetGround(env: Environment, winter: boolean) {
  const ground = stylize(new T.MeshStandardMaterial({ vertexColors: true, transparent: true, depthWrite: false, roughness: 0.6 }), env, { rim: 0.12, detail: 0.3, lamp: 0.62, snow: winter });
  ground.polygonOffset = true;
  ground.polygonOffsetFactor = ground.polygonOffsetUnits = -1;
  return extendShader(ground, 'bank', (shader) => {
    Object.assign(shader.uniforms, { uTime: env.uniforms.uTime, uBankIce: { value: winter ? 1 : 0 } });
    rewrite(shader, 'vertexShader', '#include <common>', '#include <common>\nvarying float vBank;');
    rewrite(shader, 'vertexShader', '#include <begin_vertex>', '#include <begin_vertex>\nvBank = uv.y;');
    rewrite(shader, 'fragmentShader', 'uniform float uStLamp;', 'uniform float uStLamp;\nuniform float uBankIce;\nuniform float uTime;\nvarying float vBank;');
    rewrite(shader, 'fragmentShader', '#ifdef ST_WET\n{', `${WET}\n#ifdef ST_WET\n{`);
  });
}
