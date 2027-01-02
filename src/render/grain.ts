/**
 * What the scenery is made of: stone in dry strokes of a brush, wood in fibres, wet earth, and snow combed by the
 * wind. All of it is drawn from the one noise texture while a surface is lit, inside of what stylize() already does,
 * so it takes its light and its limit from there. Nothing here is a picture that has to be loaded.
 */
import { ShaderChunk, type WebGLProgramParametersWithUniforms } from 'three';
import { rewrite } from './actors/patch';
import { flags } from '../flags';
import { KEPT_SHADOW_GLSL, OTHER_SHADOW_GLSL } from './keptShadow';
import { SKY_LIGHT_GLSL } from './season';
import { TERRAIN_PARS, TERRAIN_SNOW, TERRAIN_SURFACE } from './terrain';

/** A `bank` is rock and earth in one body, told apart by the colours that it is painted with. */
export const GRAINS = ['stone', 'wood', 'earth', 'bank'] as const;
export type Grain = (typeof GRAINS)[number];

const GRAIN: Record<string, Grain> = { M_Stone: 'stone', M_Wood: 'wood' };
/** What a part of a model is made of, by the name of its material. Bronze and leaves have no grain. */
export const grainOf = (template: { name: string }): Grain | undefined => GRAIN[template.name];

const PARS = /* glsl */ `
uniform float uFine; // 0 or 1: whether there is time for the finest layer
${SKY_LIGHT_GLSL}
${KEPT_SHADOW_GLSL}
#if defined(ST_EARTH) || defined(ST_BANK)
#define ST_SOIL
float stDamp = 0.0;
#endif
#ifdef ST_EARTH
#define ST_BARE 0.40
#define ST_WHITE ${flags.bleached ? 'vec3(0.84, 0.77, 0.71)' : '0.30'}
#else
#define ST_BARE 0.50
#define ST_WHITE 0.98
#endif
${TERRAIN_PARS}
`;

/**
 * The boulders round the pond as ink draws them: a dry brush leaves their ridges bare, ink gathers in the grooves between them, and they
 * stand dark and wet in the water. How sharply a face bends is read from its own normals, so there is nothing to paint or to load. What
 * lies on the stage itself is left alone: there are the warnings.
 */
const RIDGES = /* glsl */ `
  #ifdef ST_BANK
  {
    vec3 stU = dFdx(stP), stV = dFdy(stP);
    // One over the metres of the curve: more than nothing on a ridge, less in a groove.
    float stBend = (dot(dFdx(stNormal), stU) + dot(dFdy(stNormal), stV)) / max(dot(stU, stU) + dot(stV, stV), 1e-7);
    float stOff = smoothstep(7.6, 8.6, length(stP.xz)) * (1.0 - stSoil);
    if (stOff > 0.0) {
      vec4 stBrush = texture2D(uNoise, stP.xz * 0.83 + stP.y * vec2(0.71, 0.37));
      float stRidge = smoothstep(0.5, 2.6, stBend) * smoothstep(0.34, 0.46, stBrush.r);
      // Strokes that run down a face, close together where it turns away from the light: the axe cuts of the old painters.
      float stAcross = stP.x * stNormal.z - stP.z * stNormal.x;
      // They come in groups, broad ones and thin ones, with bare rock between.
      vec4 stGroup = texture2D(uNoise, vec2(stAcross * 0.21 + stP.y * 0.17, stP.y * 0.23 - stAcross * 0.09) + 0.47);
      float stHair = texture2D(uNoise, vec2(stAcross * 0.46 + stP.y * 0.16, stP.y * 0.21 + stGroup.b * 0.3)).r * 0.78
                   + texture2D(uNoise, vec2(stAcross * 1.5 + stP.y * 0.5, stP.y * 0.62 + stGroup.a)).r * 0.22;
      float stCut = smoothstep(0.515, 0.555, stHair + 0.08 * (0.45 - stNormal.y)) * (0.45 + 0.55 * smoothstep(0.40, 0.58, stGroup.r)) * (1.0 - 0.75 * smoothstep(0.5, 0.9, stNormal.y));
      float stGroove = smoothstep(-0.6, -3.0, stBend);
      float stFoot = 1.0 - smoothstep(0.04, 0.34, stP.y + (stBrush.g - 0.5) * 0.3);
      // From above they take the light of the moon, and their sides stay in the dark.
      float stTop = smoothstep(0.35, 0.95, stNormal.y) - 0.45;
      stTone += stOff * (1.5 * stRidge - 0.60 * stGroove - 0.60 * stFoot - 0.46 * stCut + 0.45 * stTop);
      stRough -= stOff * 0.35 * stFoot;
    }
  }
  #endif
`;

/**
 * The floor of the Tower is swept: one pale stone to its very edge, where foes come from, with a broad wash over it and next to no grain,
 * and every joint is ink, whether moss grows in it or not. The seal in the middle keeps most of its own colours.
 */
const SWEPT = /* glsl */ `
  #ifdef ST_BANK
  {
    float stFar = length(stP.xz);
    float stFloor = (1.0 - smoothstep(6.5, 6.9, stFar)) * smoothstep(0.55, 0.85, stNormal.y) * smoothstep(-0.16, -0.08, stP.y);
    if (stFloor > 0.0) {
      vec3 stPaint = diffuseColor.rgb;
      float stY = dot(stPaint, vec3(0.2126, 0.7152, 0.0722));
      float stMoss = smoothstep(0.30, 0.55, 1.0 - stPaint.b / max(max(stPaint.r, stPaint.g), 1e-4));
      float stJoint = max(1.0 - smoothstep(0.07, 0.17, stY), stMoss);
      vec3 stPale = vec3(0.37, 0.365, 0.335) * (0.80 + 0.40 * smoothstep(0.30, 0.70, texture2D(uNoise, stP.xz * 0.043 + 0.31).g));
      // Each slab keeps a breath of the colour it is painted with.
      stPale = mix(stPale, stPaint * stPale / max(stY, 0.1), 0.16);
      float stSeal = 1.0 - smoothstep(1.62, 1.74, stFar);
      diffuseColor.rgb = mix(stPaint, mix(stPale, vec3(0.028, 0.032, 0.036), stJoint), stFloor * 0.92 * (1.0 - 0.75 * stSeal));
      stTone *= 1.0 - 0.75 * stFloor;
      stSlope *= 1.0 - 0.7 * stFloor;
      roughnessFactor = mix(roughnessFactor, max(roughnessFactor, 0.86), stFloor);
    }
  }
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
  #if defined(ST_EARTH)
  const float stSoil = 1.0;
  #elif defined(ST_BANK)
  // Soil, turf and moss are painted brown or green, and rock is grey. What is steep stays rock, and the arena is paved.
  float stSoil = smoothstep(0.35, 0.55, 1.0 - vColor.b / max(max(vColor.r, vColor.g), 1e-4));
  stSoil *= smoothstep(0.60, 0.85, stNormal.y) * smoothstep(7.0, 7.6, length(stP.xz));
  #else
  const float stSoil = 0.0;
  #endif
  float stTone = 0.0;
  float stRough = 0.0;
  vec3 stSlope = vec3(0.0);
  #ifndef ST_EARTH
  if (stSoil < 1.0) {
    vec3 stW = pow(abs(stNormal), vec3(4.0));
    stW /= stW.x + stW.y + stW.z;
    #ifdef ST_WOOD
    // Fibres: long along a post or a board, and narrow across it.
    vec4 stX = texture2D(uNoise, vec2(stP.z * 1.25, stP.y * 0.12));
    vec4 stZ = texture2D(uNoise, vec2(stP.x * 1.25, stP.y * 0.12 + 0.4));
    vec4 stY = texture2D(uNoise, vec2(stP.z * 1.25 + 0.2, stP.x * 0.12));
    stTone = (dot(stW, vec3(stX.r, stY.r, stZ.r)) - 0.5) * 0.95;
    stSlope = vec3(stZ.b - 0.5, 0.0, 0.0) * stW.z + vec3(0.0, 0.0, stX.b - 0.5) * stW.x + vec3(0.0, 0.0, stY.b - 0.5) * stW.y;
    #else
    // Down the sides it runs in strokes, as rock is drawn with a dry brush. From above it is only worn.
    vec4 stX = texture2D(uNoise, vec2(stP.z * 0.62 + stP.y * 0.11, stP.y * 0.17 + 0.3));
    vec4 stZ = texture2D(uNoise, vec2(stP.x * 0.62 - stP.y * 0.11, stP.y * 0.17));
    vec4 stY = texture2D(uNoise, stP.xz * 0.36);
    stTone = (smoothstep(0.34, 0.66, dot(stW, vec3(stX.r, stY.r, stZ.r))) - 0.5) * mix(0.62, 0.34, stW.y);
    stSlope = vec3(stZ.b - 0.5, 0.0, 0.0) * stW.z + vec3(0.0, 0.0, stX.b - 0.5) * stW.x + vec3(stY.b - 0.5, 0.0, stY.a - 0.5) * stW.y;
    #endif
    if (stNear > 0.0) {
      vec2 stTurned = vec2(stP.x * 0.8 - stP.z * 0.6, stP.x * 0.6 + stP.z * 0.8) * 1.9 + stP.y * vec2(2.2, 1.7);
      vec4 stFine = texture2D(uNoise, stTurned);
      stTone += (stFine.r - 0.5) * 0.52 * stNear;
      #ifndef ST_WOOD
      // Pocks, where the weather has eaten into it.
      stTone -= (1.0 - smoothstep(0.10, 0.26, stFine.g)) * 0.16 * stNear;
      #endif
      stSlope += vec3(stFine.b - 0.5, 0.0, stFine.a - 0.5) * 0.45 * stNear;
    }
    stRough = stTone * 0.3 * (1.0 - stSoil);
    stSlope *= 0.42;
  }
  #endif
  #ifdef ST_SOIL
  if (stSoil > 0.0) {
    // Water stands in the hollows, and what it leaves behind is darkest along its edge.
    vec4 stBroad = texture2D(uNoise, stP.xz * 0.033 + 0.17);
    // Each layer is turned against the others, so their repeats never line up into a weave.
    vec4 stClods = texture2D(uNoise, vec2(stP.x * 0.79 - stP.z * 0.61, stP.x * 0.61 + stP.z * 0.79) * 0.19 + 0.41);
    float stLow = stBroad.r * 0.68 + stClods.r * 0.32;
    stDamp = smoothstep(0.50, 0.60, stLow);
    float stRing = (stLow - 0.515) * 26.0;
    float stClay = (stClods.r - 0.5) * 0.55 - stDamp * 0.30 - 0.16 * exp(-stRing * stRing);
    vec2 stRuts = (stClods.ba - 0.5) * 0.42 * (1.0 - 0.85 * stDamp);
    if (stNear > 0.0) {
      vec4 stGrit = texture2D(uNoise, vec2(stP.x * 0.92 + stP.z * 0.39, stP.z * 0.92 - stP.x * 0.39) * 0.67);
      // Small stones lie where it is dry.
      float stPebble = (1.0 - smoothstep(0.13, 0.24, stGrit.g)) * smoothstep(0.50, 0.40, stLow);
      float stLoose = stNear * smoothstep(0.30, 0.62, stClods.r);
      stClay += (stGrit.r - 0.5) * 0.22 * stNear;
      #ifndef ST_TERRAIN
      stClay += stPebble * 0.20 * stLoose;
      #endif
      stRuts += (stGrit.ba - 0.5) * (0.24 - 0.18 * stDamp) * stLoose;
    }
    stDamp *= stSoil;
    stTone = mix(stTone, stClay, stSoil);
    stSlope = mix(stSlope, vec3(stRuts.x, 0.0, stRuts.y), stSoil);
    ${TERRAIN_SURFACE}
  }
  #endif
${flags.ridges ? RIDGES : ''}
${flags.swept ? SWEPT : ''}
  diffuseColor.rgb *= max(0.0, 1.0 + stTone * uStDetail);
  roughnessFactor = clamp(roughnessFactor + stRough * uStDetail, 0.05, 1.0);
  #ifdef ST_SOIL
  roughnessFactor = mix(roughnessFactor, 0.42, stDamp);
  #endif
  stNormal = normalize(stNormal - stSlope * uStDetail);
  normal = normalize((viewMatrix * vec4(stNormal, 0.0)).xyz);
}
#endif
`;

/** Wet earth shows a little of the sky, softly, and never as a mirror. */
const SHEEN = /* glsl */ `
#ifdef ST_SOIL
{
  vec3 stEye = inverseTransformDirection(normalize(vViewPosition), viewMatrix);
  stLit += skyLight(reflect(-stEye, stNormal)) * (stDamp * (0.02 + 0.24 * pow(1.0 - stFacing, 3.0)));
}
#endif
`;

const SNOW: readonly (readonly [string, string])[] = [
  // The ground lies below the height at which the pond keeps stones free of it.
  ['stCover *= smoothstep(0.0, 0.12, vStWorld.y + 0.05);', '#ifndef ST_EARTH\n  stCover *= smoothstep(0.0, 0.12, vStWorld.y + 0.05);\n  #endif' + TERRAIN_SNOW],
  // Level ground is covered nearly everywhere, and keeps darker than what stands on it.
  ['(stGrit - 0.5) * 1.4) * stSnow;', '(stGrit - ST_BARE) * 1.4) * stSnow;'],
  ['smoothstep(0.35, 0.65, stGrit)), stCover);', 'smoothstep(0.35, 0.65, stGrit)) * ST_WHITE, stCover);'],
  // The wind combs it: long low ridges across its way, instead of heaps alike on every side.
  ['vec4 stNear = texture2D(uNoise, vStWorld.xz * 0.23);', 'vec4 stNear = texture2D(uNoise, vec2(vStWorld.x * 0.8 - vStWorld.z * 0.6, (vStWorld.x * 0.6 + vStWorld.z * 0.8) * 2.4) * 0.17);'],
  // Nothing under it shines any more.
  ['metalnessFactor *= 1.0 - stCover;', 'metalnessFactor *= 1.0 - stCover;\n  #ifdef ST_SOIL\n  stDamp *= 1.0 - stCover;\n  #endif'],
];

const HEMISPHERE = 'irradiance += getHemisphereLightIrradiance( hemisphereLights[ i ], geometryNormal );';
/** The sun is the only light of its kind. What the set takes from it lies in a map that is kept. */
const SUN = 'getDirectionalLightInfo( directionalLight, directLight );';
const SHADED = `${SUN}\n\t\tdirectLight.color *= receiveShadow ? keptShadow( vStWorld, stNormal, OTHER_SHADOW ) : 1.0;`;

/** Goes over a shader that stylize() has patched. */
export function dress(shader: WebGLProgramParametersWithUniforms) {
  const change = (from: string, to: string) => rewrite(shader, 'fragmentShader', from, to);
  for (const line of [HEMISPHERE, SUN]) if (!ShaderChunk.lights_fragment_begin.includes(line)) throw new Error(`grain: three's lights no longer say "${line}"`);
  change('uniform float uStLamp;', `uniform float uStLamp;\n${PARS}`);
  change(
    '#include <lights_fragment_begin>',
    OTHER_SHADOW_GLSL + ShaderChunk.lights_fragment_begin.replace(HEMISPHERE, 'irradiance += skyLight( stNormal );').replace(SUN, SHADED),
  );
  change('#ifdef ST_DETAIL\n{', `${SURFACE}\n#if defined(ST_DETAIL) && !defined(ST_GRAIN)\n{`);
  change('stLit *= min(1.0, ST_LIT_LIMIT', `${SHEEN}\nstLit *= min(1.0, ST_LIT_LIMIT`);
  for (const [plain, combed] of SNOW) change(plain, combed);
}
