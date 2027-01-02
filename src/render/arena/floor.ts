/**
 * What is cut into the floor of the arena. Its border is a band of pale stone with the old pattern of nested squares and the
 * eight signs in the eight directions, so that it is seen where the ring ends before one runs into it. Inside of it the floor
 * stays plain and dark: nothing there may look like a warning or draw the eye from the two who fight.
 */
import { Vector2, Vector3, type Color, type MeshStandardMaterial } from 'three';
import { flags } from '../../flags';
import { ringCenter, ringRadius } from '../../world/versus';
import { extendShader, rewrite } from '../actors/patch';

/** Metres from the middle between which the band lies, and half the room that each of the eight signs takes in it. */
export const CUT = { band: [ringRadius - 0.84, ringRadius - 0.12], sign: 0.72 } as const;
/** Linear, as the shader has them: what the band is laid of, and the metal along it. */
const LAID = new Vector3(0.37, 0.4, 0.44),
  METAL = new Vector3(0.36, 0.27, 0.14);

/** Length of a square along the band, so that a whole number of them lies between two signs. */
const MIDDLE = (CUT.band[0] + CUT.band[1]) / 2,
  BETWEEN = (Math.PI * MIDDLE) / 8 - CUT.sign,
  SQUARE = BETWEEN / Math.round(BETWEEN / 0.7);

const n = (v: number) => v.toFixed(3);

/**
 * The light on the floor, in parts of what it would have by day: between these metres from the middle of the fight it falls from `near` to
 * `far`, and on the band to `band`. Dark stone sets off both who fight and every sign of a blow: 26 votes to 0 against the lighter one.
 */
export const POOL = flags.spotlit ? { from: 2.6, to: 8, near: 0.84, far: 0.36, band: 0.92 } : { from: 4, to: 11, near: 1, far: 0.56, band: 0.86 };

const PARS = /* glsl */ `
#define BAND_FROM ${n(CUT.band[0])}
#define BAND_WIDE ${n(CUT.band[1] - CUT.band[0])}
#define SIGN ${n(CUT.sign)}
#define RING ${n(ringRadius)}
#define SQUARE ${n(SQUARE)}
uniform vec2 uRing;
uniform vec3 uLit;
uniform float uLampsAt;
uniform vec3 uLampLight;
uniform vec3 uLaid;
uniform vec3 uMetal;
/** 1 inside of a stripe of this half width around v, with edges as soft as a pixel. */
float fStripe(float v, float half_, float soft) { return 1.0 - smoothstep(half_ - soft, half_ + soft, abs(v)); }
/** Across the band from 0 to 1: three bars for each of the eight signs, whole or broken, the lowest one towards the middle. */
float fSigns(float along, float v, int which, float soft) {
  float row = clamp(floor((v - 0.5) / 0.26 + 0.5), -1.0, 1.0);
  float bar = fStripe(v - 0.5 - row * 0.26, 0.075, soft * 1.5) * fStripe(along, 0.46, soft);
  if ((which >> (int(row) + 1) & 1) == 0) bar *= 1.0 - fStripe(along, 0.075, soft);
  return bar;
}
/** Nested squares side by side along the band, and in the eight directions a sign. */
float fBand(vec2 at, float r, float soft) {
  float v = (r - BAND_FROM) / BAND_WIDE;
  float turn = atan(at.x, at.y) * 1.2732395;
  float sector = floor(turn + 0.5);
  float along = (turn - sector) * ${n((Math.PI / 4) * ((CUT.band[0] + CUT.band[1]) / 2))};
  if (abs(along) < SIGN) {
    const int lines[8] = int[8](7, 3, 5, 1, 0, 4, 2, 6);
    return max(fSigns(along, v, lines[(int(sector) + 8) % 8], soft), fStripe(abs(along) - SIGN + 0.05, 0.022, soft));
  }
  float u = fract((abs(along) - SIGN) / SQUARE);
  float c = max(abs(u - 0.5) * 1.08, abs(v - 0.5));
  return max(fStripe(c - 0.36, 0.042, soft * 1.5), fStripe(c - 0.15, 0.048, soft * 1.5));
}
`;

/**
 * The stones show that they were cut by hand: short strokes of a chisel that run round the middle, and edges that feet have worn pale,
 * with rime on them. It is all of the tone of the stone itself, so that nothing of it is looked at before the two who fight.
 */
const HEWN = /* glsl */ `
  {
    vec3 hN = inverseTransformDirection(normalize(vNormal), viewMatrix);
    vec3 hU = dFdx(vStWorld), hV = dFdy(vStWorld);
    float hBend = (dot(dFdx(hN), hU) + dot(dFdy(hN), hV)) / max(dot(hU, hU) + dot(hV, hV), 1e-7);
    float hTurn = atan(fAt.x, fAt.y);
    // Three rings of strokes, each a little against the next, so that they never line up into a record.
    float hRow = fR * 1.15 + 0.35 * sin(hTurn * 3.0) + 0.6 * (fWorn - 0.5);
    float hStroke = texture2D(uNoise, vec2(hTurn * 1.909859, hRow)).r * 0.6 + texture2D(uNoise, vec2(hTurn * 3.819719 + 0.37, hRow * 2.3 + 0.2)).r * 0.4;
    float hCut = smoothstep(0.50, 0.60, hStroke) - 0.55 * smoothstep(0.46, 0.38, hStroke);
    float hTop = smoothstep(0.90, 0.98, hN.y) * (1.0 - fIn) * smoothstep(2.7, 3.2, fR);
    diffuseColor.rgb *= 1.0 + (0.19 * hCut - 0.045) * hTop;
    float hEdge = smoothstep(0.7, 3.0, hBend) * smoothstep(0.30, 0.50, fFine) * (1.0 - fIn) * (1.0 - fMoss);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.38, 0.46, 0.56), 0.32 * hEdge);
  }
`;

const CARVED = /* glsl */ `
{
  vec2 fAt = vStWorld.xz - uRing;
  float fR = length(fAt);
  float fUp = smoothstep(0.75, 0.95, stNormal.y);
  float fSoft = max(0.012, fwidth(fR));
  float fWorn = texture2D(uNoise, fAt * 0.11 + 0.3).r;
  float fFine = texture2D(uNoise, fAt * 0.47).r;

  float fIn = smoothstep(${n(CUT.band[0])} - fSoft, ${n(CUT.band[0])} + fSoft, fR) * (1.0 - smoothstep(${n(CUT.band[1])} - fSoft, ${n(CUT.band[1])} + fSoft, fR));
  // Old moss is only a dark stain here: green on the floor would be looked at.
  float fMoss = clamp((diffuseColor.g - max(diffuseColor.r, diffuseColor.b)) * 14.0, 0.0, 1.0);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(0.3, 0.6, 0.1))) * vec3(0.80, 0.94, 0.98), 0.72 * fMoss);
  // Feet have worn the middle pale. Before the band it is a little darker, and never as dark as the ink that a skill leaves on it.
  diffuseColor.rgb *= (0.95 - 0.08 * smoothstep(2.0, 11.0, fR + (fWorn - 0.5) * 3.0) * (1.0 - fIn)) * (0.90 + 0.20 * fFine);

  ${flags.hewn ? HEWN : ''}
  float fLay = fIn * fUp;
  vec3 fPale = uLaid * (0.72 + 0.5 * fFine) * (1.0 - 0.55 * fBand(fAt, fR, fSoft) * smoothstep(0.24, 0.40, fWorn));
  diffuseColor.rgb = mix(diffuseColor.rgb, fPale, fLay * (0.66 + 0.24 * smoothstep(0.3, 0.6, fFine)));
  float fRail = (fStripe(fR - ${n(CUT.band[0] - 0.05)}, 0.04, fSoft) + fStripe(fR - ${n(CUT.band[1] + 0.03)}, 0.04, fSoft)) * fUp;
  diffuseColor.rgb = mix(diffuseColor.rgb, uMetal * (0.8 + 0.5 * fFine), fRail * 0.9);
  roughnessFactor = mix(roughnessFactor, 0.5, max(fRail, 0.5 * fLay));
  metalnessFactor = mix(metalnessFactor, 0.6, fRail);

  // Like a stage: light where the two fight, and dusk far from them. The border stays what one can see from everywhere.
  float fFar = smoothstep(${n(POOL.from)}, ${n(POOL.to)}, length(vStWorld.xz - uLit.xy));
  diffuseColor.rgb *= mix(1.0, mix(${n(POOL.near)}, mix(${n(POOL.far)}, ${n(POOL.band)}, fIn), fFar), uLit.z);
  // The eight lamps beyond the border throw their warmth over it, in between the eight signs.
  float fOff = (fract(atan(fAt.x, fAt.y) * 1.2732395) - 0.5) * 0.7853982;
  float fLamp = length(fR * vec2(cos(fOff), sin(fOff)) - vec2(uLampsAt, 0.0));
  diffuseColor.rgb *= 1.0 + uLampLight * (1.5 * exp(-fLamp * fLamp * 0.075) * fUp * uLit.z);

  #ifdef FAR_STONES
  // The stones out on the ice are no floor: they lie in the dark around it, under snow.
  float fOut = smoothstep(RING + 0.35, RING + 1.3, fR);
  float fSnow = smoothstep(0.34, 0.50, fFine * 0.6 + fWorn * 0.4 + 0.04 * smoothstep(1.3, 4.0, fR - RING)) * fUp;
  vec3 fCold = mix(diffuseColor.rgb * 0.55, vec3(0.44, 0.52, 0.62), fSnow * 0.85);
  diffuseColor.rgb = mix(diffuseColor.rgb, fCold * mix(1.0, 0.30 + 0.9 * exp(-fLamp * fLamp * 0.22), uLit.z), fOut);
  #endif

  // A breath of rime lies along the band, thinner the further in.
  float fRime = smoothstep(9.4, 11.4, fR + (fWorn - 0.5) * 3.0) * (0.35 + 0.65 * smoothstep(0.35, 0.75, fFine));
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.42, 0.52, 0.66), fRime * 0.16 * fUp * (1.0 - fIn));
}
`;

/**
 * Goes over the stone of the floor after stylize(). `lit`: where the light of the stage falls, x and z, and 1 if it is dark away from it. `lamps`: how far from the middle the eight
 * lamps stand, and the colour of their light. `far`: the stones beyond the border lie in the dark with all else there, and under snow.
 */
export function carve(stone: MeshStandardMaterial, lit: Vector3, lamps: number, light: Color, far = false) {
  return extendShader(stone, far ? 'arena floor and far stones' : 'arena floor', (shader) => {
    Object.assign(shader.uniforms, { uRing: { value: new Vector2(ringCenter.x, ringCenter.z) }, uLaid: { value: LAID }, uMetal: { value: METAL }, uLit: { value: lit }, uLampsAt: { value: lamps }, uLampLight: { value: light } });
    rewrite(shader, 'fragmentShader', 'uniform float uStLamp;', `uniform float uStLamp;\n${far ? '#define FAR_STONES\n' : ''}${PARS}`);
    // After the stone has its own tone and before water darkens it.
    rewrite(shader, 'fragmentShader', '#ifdef ST_WET\n{', `${CARVED}\n#ifdef ST_WET\n{`);
  });
}
