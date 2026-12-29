/**
 * What the scenery is made of: stone in dry strokes of a brush, wood in fibres, wet earth, and snow combed by the
 * wind. All of it is drawn from the one noise texture while a surface is lit, inside of what stylize() already does,
 * so it takes its light and its limit from there. Nothing here is a picture that has to be loaded.
 */
import { ShaderChunk, type WebGLProgramParametersWithUniforms } from 'three';
import { rewrite } from './actors/patch';
import { SKY_LIGHT_GLSL } from './season';

export const GRAINS = ['stone', 'wood', 'earth'] as const;
export type Grain = (typeof GRAINS)[number];

const PARS = /* glsl */ `
uniform float uFine; // 0 or 1: whether there is time for the finest layer
${SKY_LIGHT_GLSL}
#ifdef ST_EARTH
float stDamp = 0.0;
#define ST_BARE 0.40
#define ST_WHITE 0.30
#else
#define ST_BARE 0.50
#define ST_WHITE 0.98
#endif
`;

/**
 * Each kind changes the tone, the roughness and the slope of a surface. The finest layer ends some way off, where it
 * would only flicker, and three samples from the sides become one from the side that a face is turned to.
 */
const SURFACE = /* glsl */ `
#ifdef ST_GRAIN
{
  vec3 stP = vStWorld;
  float stNear = uFine * (1.0 - smoothstep(20.0, 42.0, vViewPosition.z));
  #ifdef ST_EARTH
  // Water stands in the hollows, and what it leaves behind is darkest along its edge.
  vec4 stBroad = texture2D(uNoise, stP.xz * 0.033 + 0.17);
  // Each layer is turned against the others, so their repeats never line up into a weave.
  vec4 stClods = texture2D(uNoise, vec2(stP.x * 0.79 - stP.z * 0.61, stP.x * 0.61 + stP.z * 0.79) * 0.19 + 0.41);
  float stLow = stBroad.r * 0.68 + stClods.r * 0.32;
  stDamp = smoothstep(0.50, 0.60, stLow);
  float stRing = (stLow - 0.515) * 26.0;
  float stTone = (stClods.r - 0.5) * 0.55 - stDamp * 0.30 - 0.16 * exp(-stRing * stRing);
  vec2 stSlope = (stClods.ba - 0.5) * 0.42 * (1.0 - 0.85 * stDamp);
  if (stNear > 0.0) {
    vec4 stGrit = texture2D(uNoise, vec2(stP.x * 0.92 + stP.z * 0.39, stP.z * 0.92 - stP.x * 0.39) * 0.67);
    // Small stones lie where it is dry.
    float stPebble = (1.0 - smoothstep(0.13, 0.24, stGrit.g)) * smoothstep(0.50, 0.40, stLow);
    float stLoose = stNear * smoothstep(0.30, 0.62, stClods.r);
    stTone += (stGrit.r - 0.5) * 0.22 * stNear + stPebble * 0.20 * stLoose;
    stSlope += (stGrit.ba - 0.5) * (0.24 - 0.18 * stDamp) * stLoose;
  }
  diffuseColor.rgb *= 1.0 + stTone * uStDetail;
  roughnessFactor = mix(roughnessFactor, 0.42, stDamp);
  stNormal = normalize(stNormal - vec3(stSlope.x, 0.0, stSlope.y) * uStDetail);
  #else
  vec3 stW = pow(abs(stNormal), vec3(4.0));
  stW /= stW.x + stW.y + stW.z;
  #ifdef ST_STONE
  // Down the sides it runs in strokes, as rock is drawn with a dry brush. From above it is only worn.
  vec4 stX = texture2D(uNoise, vec2(stP.z * 0.62 + stP.y * 0.11, stP.y * 0.17 + 0.3));
  vec4 stZ = texture2D(uNoise, vec2(stP.x * 0.62 - stP.y * 0.11, stP.y * 0.17));
  vec4 stY = texture2D(uNoise, stP.xz * 0.36);
  float stFlat = stW.y;
  float stTone = (smoothstep(0.34, 0.66, dot(stW, vec3(stX.r, stY.r, stZ.r))) - 0.5) * mix(0.62, 0.34, stFlat);
  vec3 stSlope = vec3(stZ.b - 0.5, 0.0, 0.0) * stW.z + vec3(0.0, 0.0, stX.b - 0.5) * stW.x + vec3(stY.b - 0.5, 0.0, stY.a - 0.5) * stW.y;
  #else
  // Fibres: long along a post or a board, and narrow across it.
  vec4 stX = texture2D(uNoise, vec2(stP.z * 1.25, stP.y * 0.12));
  vec4 stZ = texture2D(uNoise, vec2(stP.x * 1.25, stP.y * 0.12 + 0.4));
  vec4 stY = texture2D(uNoise, vec2(stP.z * 1.25 + 0.2, stP.x * 0.12));
  float stTone = (dot(stW, vec3(stX.r, stY.r, stZ.r)) - 0.5) * 0.95;
  vec3 stSlope = vec3(stZ.b - 0.5, 0.0, 0.0) * stW.z + vec3(0.0, 0.0, stX.b - 0.5) * stW.x + vec3(0.0, 0.0, stY.b - 0.5) * stW.y;
  #endif
  if (stNear > 0.0) {
    vec2 stTurned = vec2(stP.x * 0.8 - stP.z * 0.6, stP.x * 0.6 + stP.z * 0.8) * 1.9 + stP.y * vec2(2.2, 1.7);
    vec4 stFine = texture2D(uNoise, stTurned);
    stTone += (stFine.r - 0.5) * 0.52 * stNear;
    #ifdef ST_STONE
    // Pocks, where the weather has eaten into it.
    stTone -= (1.0 - smoothstep(0.10, 0.26, stFine.g)) * 0.16 * stNear;
    #endif
    stSlope += vec3(stFine.b - 0.5, 0.0, stFine.a - 0.5) * 0.45 * stNear;
  }
  diffuseColor.rgb *= 1.0 + stTone * uStDetail;
  roughnessFactor = clamp(roughnessFactor + stTone * 0.3 * uStDetail, 0.05, 1.0);
  stNormal = normalize(stNormal - stSlope * 0.42 * uStDetail);
  #endif
  normal = normalize((viewMatrix * vec4(stNormal, 0.0)).xyz);
}
#endif
`;

/** Wet earth shows a little of the sky, softly, and never as a mirror. */
const SHEEN = /* glsl */ `
#ifdef ST_EARTH
{
  vec3 stEye = inverseTransformDirection(normalize(vViewPosition), viewMatrix);
  stLit += skyLight(reflect(-stEye, stNormal)) * (stDamp * (0.02 + 0.24 * pow(1.0 - stFacing, 3.0)));
}
#endif
`;

const SNOW: readonly (readonly [string, string])[] = [
  // The ground lies below the height at which the pond keeps stones free of it.
  ['stCover *= smoothstep(0.0, 0.12, vStWorld.y + 0.05);', '#ifndef ST_EARTH\n  stCover *= smoothstep(0.0, 0.12, vStWorld.y + 0.05);\n  #endif'],
  // Level ground is covered nearly everywhere, and keeps darker than what stands on it.
  ['(stGrit - 0.5) * 1.4) * stSnow;', '(stGrit - ST_BARE) * 1.4) * stSnow;'],
  ['smoothstep(0.35, 0.65, stGrit)), stCover);', 'smoothstep(0.35, 0.65, stGrit)) * ST_WHITE, stCover);'],
  // The wind combs it: long low ridges across its way, instead of heaps alike on every side.
  ['vec4 stNear = texture2D(uNoise, vStWorld.xz * 0.23);', 'vec4 stNear = texture2D(uNoise, vec2(vStWorld.x * 0.8 - vStWorld.z * 0.6, (vStWorld.x * 0.6 + vStWorld.z * 0.8) * 2.4) * 0.17);'],
  [
    'metalnessFactor *= 1.0 - stCover;',
    /* glsl */ `metalnessFactor *= 1.0 - stCover;
  if (uFine > 0.0 && stCover > 0.5) {
    // A few crystals catch the light, others from every step.
    vec3 stLook = normalize(cameraPosition - vStWorld);
    float stGlint = texture2D(uNoise, vStWorld.xz * 2.7 + stLook.xz * 0.6).r * texture2D(uNoise, vStWorld.zx * 3.9 - stLook.zx * 0.4).r;
    diffuseColor.rgb += smoothstep(0.52, 0.60, stGlint) * (1.0 - smoothstep(12.0, 30.0, vViewPosition.z)) * 0.35;
  }`,
  ],
];

const HEMISPHERE = 'irradiance += getHemisphereLightIrradiance( hemisphereLights[ i ], geometryNormal );';

/** Goes over a shader that stylize() has patched. */
export function dress(shader: WebGLProgramParametersWithUniforms) {
  const change = (from: string, to: string) => rewrite(shader, 'fragmentShader', from, to);
  if (!ShaderChunk.lights_fragment_begin.includes(HEMISPHERE)) throw new Error("grain: three's hemisphere light has changed");
  change('uniform float uStLamp;', `uniform float uStLamp;\n${PARS}`);
  change('#include <lights_fragment_begin>', ShaderChunk.lights_fragment_begin.replace(HEMISPHERE, 'irradiance += skyLight( stNormal );'));
  change('#ifdef ST_DETAIL\n{', `${SURFACE}\n#if defined(ST_DETAIL) && !defined(ST_GRAIN)\n{`);
  change('stLit *= min(1.0, ST_LIT_LIMIT', `${SHEEN}\nstLit *= min(1.0, ST_LIT_LIMIT`);
  for (const [plain, combed] of SNOW) change(plain, combed);
}
