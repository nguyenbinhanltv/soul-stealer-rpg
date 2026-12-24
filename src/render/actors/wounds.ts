/** What the blades that undo an enemy leave on its body: light in the cracks of stone, holes clean through paper, a cut that a soul shines out of. */
import { MathUtils, Vector3, type IUniform, type MeshStandardMaterial } from 'three';
import { UNDOING } from '../../game/config';
import type { BladeArchetype, EnemyState } from '../../game/types';
import { depthOf } from '../../game/wounds';
import { SOUL_COLOR } from '../palette';
import { addAfter, extendShader, rewrite } from './patch';

/** How open the wounds are, 0 to 1, how brightly they burn, and a number that makes no two bodies alike. */
type Controls = IUniform<Vector3>;

/** Strength of the rim light by which the parts that can break are known, see `Rims`. */
export interface Fabric {
  /** Whoever is this tall has cracks and holes of the size given below. */
  height: number;
  rim: number;
  /** Lit paper burns through as well. */
  lit?: boolean;
}

/** Highest number of blades that can go through one piece of paper. */
const HOLES = 3;

/** Everything is worked out for the body at rest, so that wounds move with it. */
const PARS = /* glsl */ `
uniform vec3 uWound;
uniform vec3 uWoundTint;
varying vec3 vWoundAt;
float woundLine = 0.0;
float woundHalo = 0.0;
`;

/** Stone breaks into blocks, so its cracks run along straight lines and meet at corners. They spread from a few places over the whole. */
const CRACKS = /* glsl */ `
vec3 woundDice(vec3 p) {
  p = fract(p * vec3(0.1031, 0.1030, 0.0973));
  p += dot(p, p.yxz + 33.33);
  return fract((p.xxy + p.yxx) * p.zyx);
}
/** How far it is to the border between the two closest blocks. Only the eight around are looked at; a crack that stops short now and then looks right. */
float woundSeam(vec3 p) {
  vec3 cell = floor(p - 0.5);
  vec3 first = vec3(9.0);
  vec3 second = vec3(9.0);
  for (int i = 0; i < 8; i++) {
    vec3 g = cell + vec3(i & 1, (i >> 1) & 1, i >> 2);
    vec3 d = g + 0.14 + 0.72 * woundDice(g) - p;
    if (dot(d, d) < dot(first, first)) { second = first; first = d; }
    else if (dot(d, d) < dot(second, second)) second = d;
  }
  return dot(0.5 * (first + second), normalize(second - first));
}
`;

const CRACKED = /* glsl */ `
vec3 at = vWoundAt * WOUND_SCALE + uWound.z * 7.0;
// Not the change of the distance itself, which jumps where another block comes closer.
float px = 0.6 * length(fwidth(at));
float grown = 0.0;
if (uWound.x > 0.0 && WOUND_HERE) {
  float spreading = texture2D(uNoise, at.xz * 0.055 + at.y * 0.083 + uWound.z, 2.0).r;
  grown = smoothstep(spreading - 0.03, spreading + 0.12, 0.24 + uWound.x * 0.55);
}
if (grown > 0.0) {
  // The blurred noise bends the seams a little, the sharp one frays them.
  vec3 bend = vec3(texture2D(uNoise, at.yz * 0.11, 2.5).r, texture2D(uNoise, at.zx * 0.11 + 0.3, 2.5).r, texture2D(uNoise, at.xy * 0.11 + 0.6, 2.5).r) - 0.5;
  float fray = texture2D(uNoise, at.xy * 0.4 + at.z * 0.3, 1.0).r;
  float d = woundSeam(at + bend * 1.1 + (fray - 0.5) * 0.13);
  float wide = 0.030 * grown * smoothstep(0.30, 0.62, fray + 0.35 * grown - 0.12) * (0.8 + 0.6 * uWound.y);
  woundLine = (1.0 - smoothstep(wide - px * 0.6, wide + px * 0.6, d)) * smoothstep(0.0, 0.004, wide);
  woundHalo = exp(-d * 13.0) * grown;
}
`;

/** Each blade has gone in on one side and out on the other. Whatever is not paper, such as the ribs, still stands in the hole. */
const TORN = /* glsl */ `
if (uWound.x > 0.0 && WOUND_HERE) {
  vec3 at = vWoundAt * WOUND_SCALE;
  float ragged = texture2D(uNoise, at.xy * 0.36 + at.z * 0.27 + uWound.z).r - 0.5;
  float nearest = 9.0;
  for (int i = 0; i < ${HOLES}; i++) {
    float n = float(i);
    float size = smoothstep(n, n + 1.0, uWound.x * ${HOLES.toFixed(1)});
    if (size <= 0.0) continue;
    // Never straight through its face.
    float turn = (i == 1 ? -1.25 : 1.05 + n * 0.3) + 0.3 * sin(uWound.z * 30.0 + n);
    vec3 way = normalize(vec3(sin(turn), 0.24 * cos(n * 2.6 + uWound.z * 9.0), cos(turn)));
    vec3 from = at - vec3(0.0, 0.735 - 0.115 * n + 0.05 * sin(uWound.z * 20.0 + n * 4.0), 0.0);
    nearest = min(nearest, length(cross(from, way)) - size * (0.074 - 0.010 * n) - ragged * 0.115 * size);
  }
  if (nearest < 0.0) discard;
  woundLine = 1.0 - smoothstep(0.004, 0.013, nearest);
  woundHalo = exp(-nearest * 26.0);
}
`;

/** One slanting cut like a crescent moon, widest over the heart. */
const CUT = /* glsl */ `
if (uWound.x > 0.0) {
  vec3 at = vWoundAt * WOUND_SCALE - vec3(0.0, 0.70, 0.0);
  float lean = uWound.z < 0.5 ? 0.62 : -0.62;
  float along = at.x * cos(lean) + at.y * sin(lean);
  float across = at.y * cos(lean) - at.x * sin(lean) + along * along * 1.1;
  float d = abs(across + (texture2D(uNoise, at.xy * 0.9 + at.z).r - 0.5) * 0.02);
  float reach = max(0.0, 1.0 - pow2(along / (0.34 * uWound.x)));
  float wide = 0.021 * reach;
  woundLine = (1.0 - smoothstep(wide * 0.5, wide + fwidth(d), d)) * step(1e-3, reach);
  woundHalo = exp(-d * 24.0) * reach;
}
`;

const SORTS: Record<BladeArchetype, { functions: string; code: string; burnt: number; glow: string }> = {
  slash: { functions: '', code: CUT, burnt: 0.6, glow: 'vec2(2.4, 0.42)' },
  pierce: { functions: '', code: TORN, burnt: 0.94, glow: 'vec2(1.9, 0.05)' },
  crush: { functions: CRACKS, code: CRACKED, burnt: 0.55, glow: 'vec2(1.9, 0.20)' },
};

const LAST_LINE = 'vec3 outgoingLight = stLit + totalEmissiveRadiance;';

/** Lets a welded material show the wounds of the family named. */
export function woundable(material: MeshStandardMaterial, family: BladeArchetype, { height, rim, lit = false }: Fabric, strongest: number, controls: Controls): MeshStandardMaterial {
  const { functions, code, burnt, glow } = SORTS[family];
  // The rim light is stored as a share of the strongest, in steps of 1/255.
  const known = `abs(vSurface.z - ${(rim / strongest).toFixed(4)}) < 0.004`;
  const local = code.replaceAll('WOUND_HERE', lit ? `(${known} || vSurface.w > 0.5)` : `(${known})`).replaceAll('WOUND_SCALE', (family === 'crush' ? 5.2 / height : 1 / height).toFixed(4));
  return extendShader(material, `wounds-${family}-${height}-${rim}-${lit}`, (shader) => {
    Object.assign(shader.uniforms, { uWound: controls, uWoundTint: { value: SOUL_COLOR } });
    addAfter(shader, 'vertexShader', '#include <common>', 'varying vec3 vWoundAt;');
    addAfter(shader, 'vertexShader', '#include <begin_vertex>', 'vWoundAt = position;');
    addAfter(shader, 'fragmentShader', 'varying vec4 vSurface;', `${PARS}\n${functions}`);
    addAfter(shader, 'fragmentShader', '#include <clipping_planes_fragment>', local);
    addAfter(shader, 'fragmentShader', '#include <roughnessmap_fragment>', `diffuseColor.rgb *= 1.0 - ${burnt.toFixed(2)} * saturate(woundHalo + woundLine);`);
    rewrite(
      shader,
      'fragmentShader',
      LAST_LINE,
      /* glsl */ `{
        vec2 shine = ${glow} * vec2(woundLine, woundHalo) * (0.62 + 1.9 * uWound.y);
        totalEmissiveRadiance = totalEmissiveRadiance * (1.0 - 0.8 * woundLine) + mix(uWoundTint, vec3(1.0), 0.45) * shine.x + uWoundTint * shine.y;
      }
      ${LAST_LINE}`,
    );
  });
}

/** Per second: how quickly a wound opens, and how quickly it cools down. */
const OPENS = 13;
const COOLS = 2.6;

/** Follows the wounds of one enemy. */
export class Wounds {
  readonly controls: Controls = { value: new Vector3() };
  private seen = 0;

  reset(seed: number): void {
    this.seen = 0;
    this.controls.value.set(0, 0, seed);
  }

  /** `leaving` is how far its death has come, 0 to 1: what is left of it bursts into light. */
  update(enemy: EnemyState, dt: number, leaving: number): void {
    const { value } = this.controls;
    if (enemy.wounds > this.seen) value.y = 1;
    this.seen = enemy.wounds;
    value.x += (depthOf(enemy) - value.x) * (1 - Math.exp(-OPENS * dt));
    value.y *= Math.exp(-COOLS * dt);
    if (enemy.wounds > 0) value.y = Math.max(value.y, 1.4 * MathUtils.smoothstep(leaving, 0, 0.3));
  }
}

export const familyOf = (kind: EnemyState['kind']) => UNDOING[kind].by;
