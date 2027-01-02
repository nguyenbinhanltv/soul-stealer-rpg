/**
 * The ground of the open world as it is drawn with a brush: turf with an edge of ink, bare soil, and trails that are
 * trodden hard with stones in them. Where each of them lies stands in one small picture, see shore/survey.ts. What it
 * looks like close by comes from the one noise texture, so there is nothing to load.
 *
 * It belongs to the grain of earth, see grain.ts, and takes its light, its snow and its limit from there.
 */
import { Color, Vector3, type IUniform, type Texture } from 'three';
import type { BiomeId } from '../game/types';
import { flags } from '../flags';

/** Metres that one step of the plan stands for: a trail from its middle outwards, and how far that is told at all. */
export const PLAN = { reach: 12 };

/** What grows over the soil in each season, in its shade and at its tips, and what the trails are of, and what has fallen on it. No hue here is one of a warning. */
export const TERRAIN: Record<BiomeId, { shade: string; turf: string; tip: string; path: string; stone: string; fallen: string }> = {
  spring: { shade: '#2f4238', turf: '#4f6a4c', tip: '#8ea377', path: '#857a72', stone: '#8d8c8b', fallen: '#c3a1a8' },
  summer: { shade: '#22372a', turf: '#426336', tip: '#8aa055', path: '#7d785f', stone: '#85897c', fallen: '#7c8a4c' },
  autumn: { shade: '#262a28', turf: '#3d4239', tip: '#6c6d5c', path: '#6a645c', stone: '#7a7874', fallen: '#b8873a' },
  winter: { shade: '#3a4c5e', turf: '#7289a0', tip: '#b4c6d6', path: '#5d6873', stone: '#7c8996', fallen: '#8b9cae' },
};
/**
 * How far the brush holds back in a season. Strokes, pebbles and fallen leaves all over took the eye from the hero and from his foes, so the
 * turf of these three seasons is laid on as a wash of ink with soft edges, in whole patches. Judges who did not know which was which took
 * that 33 times out of 33. Snow is another matter: soft edges on it looked like a grey veil to them, so there a trail has a hard one.
 */
const CALM: Record<BiomeId, number> = { spring: 1, summer: 1, autumn: 1, winter: 0 };
const PARTS = ['shade', 'turf', 'tip', 'path', 'stone', 'fallen'] as const;

/** What a surface needs to be drawn as such ground. `size`: metres that the plan covers from edge to edge. */
export interface Terrain {
  plan: Texture;
  size: number;
  /** The one season of an area that has only one. */
  only?: BiomeId;
  /** Whether petals and leaves lie on it. */
  fallen?: boolean;
}

export function terrainUniforms({ plan, size, only }: Terrain): Record<string, IUniform> {
  const seasons: BiomeId[] = only ? [only, only, only] : ['spring', 'summer', 'autumn'];
  return {
    uPlan: { value: plan },
    uPlanSize: { value: size },
    uCalm: { value: new Vector3(...seasons.map((season) => (flags.calm ? CALM[season] : 0))) },
    ...Object.fromEntries(PARTS.map((part) => ['uGround_' + part, { value: seasons.map((season) => new Color(TERRAIN[season][part])) }])),
  };
}

export const TERRAIN_PARS = /* glsl */ `
#ifdef ST_TERRAIN
uniform sampler2D uPlan; // R metres from the middle of a trail, G how thickly it grows
uniform float uPlanSize;
uniform vec3 uCalm; // for each season, how far the brush holds back
${PARTS.map((part) => `uniform vec3 uGround_${part}[3];`).join('\n')}
float stPath = 0.0;
#define ST_OF(row) (row[0] * stSeasons.x + row[1] * stSeasons.y + row[2] * stSeasons.z)
#endif
`;

/**
 * Where two seasons meet the wind has swept together what falls on either side: petals and leaves lie in one bed along the line, the thicker
 * the nearer.
 */
const MEETS = /* glsl */ `
  vec2 stOff = vec2(stAt.x + 28.0, stAt.y - 20.0);
  vec2 stNigh = exp(-stOff * stOff * 0.035) * vec2(1.0, smoothstep(-2.0, 4.0, stOff.x));
  // It keeps away from where there is fighting, as everything does that is as warm as a warning.
  float stOpen = smoothstep(0.16, 0.50, stPlan.g);
  float stMeet = max(stNigh.x, stNigh.y) * stOpen;
  vec3 stAcross = stNigh.x > stNigh.y ? (stOff.x > 0.0 ? uGround_fallen[1] : stOff.y > 0.0 ? uGround_fallen[0] : uGround_fallen[2]) : (stOff.y > 0.0 ? uGround_fallen[2] : uGround_fallen[0]);
`;
/** Comes after the soil of grain.ts has found its tone, and lays turf and trails over it. */
export const TERRAIN_SURFACE = /* glsl */ `
#ifdef ST_TERRAIN
{
  vec4 stPlan = texture2D(uPlan, stP.xz / uPlanSize + 0.5);
  // The seasons meet along a line that wanders, see seasonAt().
  vec2 stAt = stP.xz + (stBroad.r - 0.5) * vec2(26.0, -26.0) + (stClods.r - 0.5) * 5.0;
  vec3 stSeasons = vec3(0.0, smoothstep(1.6, -1.6, stAt.x + 28.0), 0.0);
  stSeasons.z = (1.0 - stSeasons.y) * smoothstep(1.6, -1.6, stAt.y - 20.0);
  stSeasons.x = 1.0 - stSeasons.y - stSeasons.z;
  float stSeasonFall = 0.7 * stSeasons.x + stSeasons.z;
  float stCalm = dot(uCalm, stSeasons);
  float stStill = stCalm * stSeasons.z;

  // Short strokes of a fine brush, in two ways that take turns.
  vec2 stWay = vec2(stP.x * 0.88 + stP.z * 0.47, stP.z * 0.88 - stP.x * 0.47);
  float stBlades = texture2D(uNoise, stWay * vec2(1.9, 0.62)).r;
  if (uFine > 0.0) {
    vec2 stOther = vec2(stP.x * 0.91 - stP.z * 0.42, stP.z * 0.91 + stP.x * 0.42);
    stBlades = mix(stBlades, texture2D(uNoise, stOther * vec2(2.1, 0.66) + 0.37).r, smoothstep(0.38, 0.62, stBroad.g + (stClods.r - 0.5) * 0.5));
  }

  float stFrom = stPlan.r * ${PLAN.reach.toFixed(1)} + (stClods.r - 0.5) * 2.2 + (stBlades - 0.5) * 0.7;
  stPath = 1.0 - smoothstep(1.05, 1.5, stFrom);
  ${flags.calm ? `#ifdef ST_SNOW
  // On snow it is one stroke of ink with a hard edge, and not crumbs of it.
  stFrom = stPlan.r * ${PLAN.reach.toFixed(1)} + (stClods.r - 0.5) * 2.0 + (stBroad.g - 0.5) * 1.6;
  stPath = 1.0 - smoothstep(1.28, 1.42, stFrom);
  #endif` : ''}
  float stHigh = stPlan.g + (stClods.r - 0.5) * mix(0.62, ${flags.inkland ? '0.14' : flags.bleached ? 'mix(0.36, 0.14, stSeasons.z)' : '0.36'}, stCalm) + (stBlades - 0.5) * mix(0.3, 0.07, stCalm)${flags.inkland ? ' + ((stBroad.g - 0.5) * 0.3 + 0.03 * stSeasons.x - 0.035 * stSeasons.y) * stCalm' : flags.bleached ? ' + (stBroad.g - 0.5) * 0.3 * stStill' : ''} - 0.5 * (1.0 - smoothstep(1.2, 2.6, stFrom));
  float stTurf = smoothstep(0.445 - 0.02 * stCalm, 0.475 + 0.03 * stCalm, stHigh);
  // Just before the turf begins the brush has left its ink.
  float stInk = smoothstep(0.35 - 0.10 * stCalm, 0.44 + 0.02 * stCalm, stHigh) * (1.0 - stTurf);
  float stLip = stTurf * (1.0 - smoothstep(0.475, 0.56, stHigh));

  // It lies in cushions: dark between them, and light where the blades on top of one catch the sky.
  float stCushion = smoothstep(0.30, 0.66, stClods.r + (stBroad.r - 0.5) * 0.5);
  // The brush is not pressed down equally everywhere: single strokes on top of a cushion, and only a wash between them.
  float stLively = smoothstep(0.36, 0.62, stClods.r + (stBroad.a - 0.5) * 1.1);
  vec3 stGreen = mix(ST_OF(uGround_shade), ST_OF(uGround_turf), 0.20 + 0.58 * stCushion + (0.10 + 0.26 * stLively) * mix(smoothstep(0.32, 0.64, stBlades), 0.5, 0.7 * stCalm));
  stGreen = mix(stGreen, ST_OF(uGround_tip), (0.03 + 0.37 * stCushion * stLively) * (1.0 - 0.84 * stCalm) * smoothstep(0.54, 0.72, stBlades) + stLip * mix(0.22, 0.06, stCalm));
  stGreen *= 0.90 + 0.30 * smoothstep(0.34, 0.66, stBroad.r);
  // Its green is half ink.
  stGreen = mix(stGreen, dot(stGreen, vec3(0.30, 0.59, 0.11)) * vec3(0.94, 1.02, 1.0), 0.42 * stCalm);
  // At dusk it is the dark of the picture, and the worn soil beside it has the light.
  stGreen *= mix(vec3(1.0), vec3(0.66, 0.74, 0.86), stStill);
${flags.inkland ? `  // In spring and summer it is large shapes of ink on pale ground, and nobody is lost between the two.
  stGreen *= mix(vec3(1.0), mix(vec3(0.44, 0.50, 0.58), vec3(0.54, 0.60, 0.68), stSeasons.y), stCalm * (1.0 - stSeasons.z));
` : ''}
  vec4 stSet = texture2D(uNoise, stWay * 0.30 + 0.13 + (stClods.ba - 0.5) * 0.045);
  // Bare soil shows the brush as well, and here and there it has dried and split.
  float stDry = smoothstep(0.50, 0.62, stClods.g) * (1.0 - stDamp) * stNear;
  float stCrack = (1.0 - smoothstep(0.006, 0.020, abs(stSet.r - 0.5))) * stDry;
  vec3 stSoilColour = diffuseColor.rgb * (1.0 - 0.45 * stInk) * (1.0 + mix(0.55, 0.2, stCalm) * (stBlades - 0.5)) * (1.0 - 0.34 * stCrack);
  vec3 stTrod = ST_OF(uGround_path) * (0.80 + mix(0.5, 0.2, stCalm) * (stBlades - 0.5));
  #ifndef ST_SNOW
  stTone *= 1.0 - 0.6 * stPath;
  #endif
  stSoilColour = mix(stSoilColour, stTrod, stPath * 0.72);
  // Flat stones, each with its line of ink, where the trail is worn deepest, and a few elsewhere.
  float stLaid = max((1.0 - smoothstep(0.7, 1.5, stFrom)) * smoothstep(0.46, 0.54, stClods.g), 0.55 * smoothstep(0.60, 0.68, stBroad.g));
  stLaid = mix(stLaid, 0.6 * (1.0 - smoothstep(0.5, 1.2, stFrom)) * smoothstep(0.53, 0.60, stClods.g), stCalm);
  float stStone = (1.0 - smoothstep(0.26, 0.29, stSet.g)) * stLaid;
  float stRim = (1.0 - smoothstep(0.29, 0.37, stSet.g)) * stLaid - stStone;
  stSoilColour = mix(stSoilColour * (1.0 - 0.5 * stRim), ST_OF(uGround_stone) * (0.86 + 0.4 * (stBlades - 0.5)), stStone);

${flags.bleached ? `  // Straw, bleached by a summer: in the light of dusk it is the light of the picture, and who fights on it stands dark before it.
  #ifndef ST_SNOW
  stSoilColour = mix(stSoilColour, vec3(0.56, 0.56, 0.52) * (0.80 + 0.24 * stClods.r + 0.16 * (stBlades - 0.5)) * (1.0 - 0.5 * stInk), 0.82 * stSeasons.z * (1.0 - 0.7 * stStone));
${flags.inkland ? `  {
    // Spring and summer have pale ground as well. In spring there is less light to it, and a broad brush has swept over it with what ink it had left.
    float stSweep = texture2D(uNoise, stWay * vec2(0.045, 0.13) + 0.31).r + (stClods.g - 0.5) * 0.22 + (stBlades - 0.5) * 0.12;
    vec3 stPale = mix(vec3(0.37, 0.39, 0.38), vec3(0.42, 0.42, 0.34), stSeasons.y) * (0.80 + 0.24 * stClods.r + 0.16 * (stBlades - 0.5));
    stPale *= 1.0 - 0.6 * smoothstep(0.53, 0.66, stSweep) * (1.0 - stSeasons.y) * (1.0 - 0.7 * stPath);
    stSoilColour = mix(stSoilColour, stPale * (1.0 - 0.5 * stInk), 0.78 * stCalm * (1.0 - stSeasons.z) * (1.0 - 0.7 * stStone));
  }
` : ''}  #endif
` : ''}  diffuseColor.rgb = mix(stSoilColour, stGreen, stTurf);
  stTone *= 1.0 - 0.75 * max(stTurf, stStone);
  stDamp *= 1.0 - max(stTurf, stPath);
  #ifdef ST_FALLEN
  // Petals in spring and leaves in autumn lie in drifts, and never where somebody is warned of a blow.
  ${flags.drifts ? MEETS : 'const float stMeet = 0.0;'}
  float stDrifts = smoothstep(0.50 + 0.06 * stCalm, 0.64 + 0.04 * stCalm, stClods.g * 0.55 + stBroad.b * 0.45 + 0.13 * stMeet) * smoothstep(0.02, 0.30, stPlan.g) * max(stSeasonFall, stMeet);
  stDrifts = mix(stDrifts, smoothstep(0.55, 0.60, stBroad.b * 0.7 + stClods.g * 0.3 + 0.13 * stMeet) * smoothstep(0.10, 0.34, stPlan.g), stStill);
  if (stDrifts > 0.0) {
    vec4 stLeaf = texture2D(uNoise, stWay.yx * 0.72 + 0.57 + (stClods.ba - 0.5) * 0.11);
    float stLying = (1.0 - smoothstep(0.16, 0.20, stLeaf.g)) * step(0.62 - 0.30 * stDrifts, stLeaf.r + 0.1 * stDrifts);
    vec3 stLitter = ST_OF(uGround_fallen);
    ${flags.drifts ? `stLitter = mix(stLitter, stAcross, step(0.5, stLeaf.b + 0.1 * (stMeet - 1.0)) * step(0.02, stMeet));
    // What lies below it has lost its colour, or so much gold at dusk would be as red as a warning.
    diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(dot(stLitter, vec3(0.34))), stLitter, 0.6) * 0.30, 0.6 * stMeet * stDrifts);` : ''}
    // Gold on the dark of autumn is seen at once, so that few of them are enough.
    float stFew = mix(1.0, 0.42 * smoothstep(0.50, 0.58, stLeaf.r), stStill);
    diffuseColor.rgb = mix(diffuseColor.rgb, stLitter * (0.45 + 1.0 * stLeaf.r), stLying * mix(0.9, 0.6, stCalm) * stFew);
    diffuseColor.rgb *= 1.0 - 0.35 * (smoothstep(0.30, 0.20, stLeaf.g) - stLying) * stDrifts * stFew;
  }
  // The low sun comes in between the trunks: long streaks of it on the ground, and cool shade beside them. Never as bright
  // where there is fighting.
  if (stSeasons.z > 0.0) {
    vec2 stRay = vec2(stP.x * 0.936 - stP.z * 0.351, stP.x * 0.351 + stP.z * 0.936);
    float stSun = texture2D(uNoise, stRay * vec2(0.0125, 0.071) + 0.21).r * 0.7 + texture2D(uNoise, stRay * vec2(0.05, 0.19) + 0.63).r * 0.3;
    stSun = smoothstep(0.47, 0.60, stSun) * (0.45 + 0.55 * smoothstep(0.10, 0.42, stPlan.g));
    diffuseColor.rgb *= mix(vec3(1.0), mix(vec3(0.80, 0.90, 1.06), vec3(1.72, 1.50, 1.14), stSun), stSeasons.z);
  }
  #endif
  // Turf stands a little higher than the soil, and its edge catches the light.
  stSlope = mix(stSlope, vec3(stClods.b - 0.5, 0.0, stClods.a - 0.5) * 0.5, stTurf);
  stSlope += vec3(stClods.b - 0.5, 0.0, stClods.a - 0.5) * (1.3 * (stInk + stLip));
}
#endif
`;

/** On a trail the snow is trodden away. */
export const TERRAIN_SNOW = /* glsl */ `
  #ifdef ST_TERRAIN
  stCover *= 1.0 - ${flags.calm ? '0.95' : '0.8'} * stPath;
  #endif
`;
