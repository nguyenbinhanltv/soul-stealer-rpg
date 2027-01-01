/**
 * The house style, patched into MeshStandardMaterial.
 *
 * Selective bloom works by construction: lit surfaces are capped just below 1,
 * and the bloom pass keeps only what is above 1. So nothing glows unless it is
 * emissive. Every lit material in the scene must go through stylize(); things
 * meant to glow use glowMaterial() or their own HDR shader.
 */
import { Color, MeshBasicMaterial, ShaderChunk, type IUniform, type MeshStandardMaterial } from 'three';
import { AIR_GLSL } from './air';
import { HUSH_GLSL, LOCAL_LIGHTS, SEASON_GLSL, type Environment } from './environment';
import { dress, type Grain } from './grain';
import { terrainUniforms, type Terrain } from './terrain';

/** Highest value a lit, non-emissive surface may reach. */
export const LIT_LIMIT = 0.96;

export interface StylizeOptions {
  /** Strength of the backlight on silhouettes. Default 0.5. */
  rim?: number;
  /** Share of the light it takes from lanterns and combat flashes. Default 1. */
  lamp?: number;
  /** World-space surface grain and bumps, for stone, wood and earth. Default 0. */
  detail?: number;
  /** What that grain is of. Told apart only with the scenery of `env.season`. */
  grain?: Grain;
  /** Level ground with turf and trails on it. Goes with the grain of earth. */
  terrain?: Terrain;
  /** Collects snow on upward faces while the season has any. */
  snow?: boolean;
  /** Turns dark and glossy close to the water line. */
  wet?: boolean;
  /** Sway in metres at full weight; the weight is uv.x and uv.y shifts the phase. */
  wind?: number;
  /** Adds the per-material flash and dissolve controls in `material.userData.fx`. */
  fx?: boolean;
  /** Belongs to one season: `turnOf(material)` says whether that one comes (1), goes (-1) or stays (0). Needs `fx`. */
  turns?: boolean;
  /** For two-sided leaves whose normals follow the clump: do not flip them on back faces. */
  softNormals?: boolean;
  /** What two fight on: it does not grow dark with what lies around them. */
  stage?: boolean;
}

export interface FxUniforms {
  /** 0..1 white-out when struck. */
  flash: IUniform<number>;
  /** 0 = whole, 1 = gone. The burning edge glows in `edge`. */
  dissolve: IUniform<number>;
  edge: IUniform<Color>;
  /** Extra glow on the silhouette, already multiplied by its strength; black for none. Above 1 it blooms. */
  aura: IUniform<Color>;
}

/**
 * Diffuse light from the lanterns and combat flashes, for a surface at `p` with
 * normal `n` (both in world space). Shared with the water shader.
 */
export const LOCAL_LIGHT_GLSL = /* glsl */ `
uniform vec4 uLightPosition[${LOCAL_LIGHTS}];
uniform vec3 uLightColor[${LOCAL_LIGHTS}];
vec3 localLight(vec3 p, vec3 n) {
  vec3 sum = vec3(0.0);
  for (int i = 0; i < ${LOCAL_LIGHTS}; i++) {
    vec3 d = uLightPosition[i].xyz - p;
    float r = uLightPosition[i].w;
    float q = dot(d, d);
    if (q >= r * r) continue;
    float fall = 1.0 - q / (r * r);
    sum += uLightColor[i] * (fall * fall * (0.25 + 0.75 * max(0.0, dot(n, d) / sqrt(q + 1e-4))));
  }
  return sum;
}
`;

const VERTEX_PARS = /* glsl */ `
varying vec3 vStWorld;
#ifdef ST_WIND
uniform float uTime;
uniform vec3 uWind;
uniform float uStWind;
#endif
`;

const VERTEX_WIND = /* glsl */ `
#ifdef ST_WIND
{
  float stPhase = uv.y * 6.2832;
  #ifdef USE_INSTANCING
  stPhase += instanceMatrix[3].x * 0.7 + instanceMatrix[3].z * 0.9;
  #endif
  float stSway = sin(uTime * 1.5 + stPhase) * 0.6 + sin(uTime * 3.7 + stPhase * 2.3) * 0.25 + 0.35;
  transformed.xz += uWind.xz * (stSway * uv.x * uStWind);
  transformed.y -= abs(stSway) * uv.x * uStWind * 0.15 * length(uWind.xz);
}
#endif
`;

/** The same for the scenery that has a wind of its own, see air.ts: it passes from one plant to the next, whichever way each is turned. */
const VERTEX_AIR = /* glsl */ `
#ifdef ST_WIND
{
  mat4 stPlace = modelMatrix;
  #ifdef USE_INSTANCING
  stPlace = stPlace * instanceMatrix;
  #endif
  float stBend = uv.x * uStWind * bendAt((stPlace * vec4(transformed, 1.0)).xz, uv.y * 6.2832);
  // Back into the plant, which is turned and has a size of its own.
  transformed += (vec4(uAir.z, 0.0, uAir.w, 0.0) * stPlace).xyz * (stBend / length(stPlace[0].xyz));
  transformed.y -= 0.15 * stBend * length(uAir.zw);
}
#endif
`;

const VERTEX_WORLD = /* glsl */ `
{
  vec4 stWorld = vec4(transformed, 1.0);
  #ifdef USE_BATCHING
  stWorld = batchingMatrix * stWorld;
  #endif
  #ifdef USE_INSTANCING
  stWorld = instanceMatrix * stWorld;
  #endif
  vStWorld = (modelMatrix * stWorld).xyz;
}
`;

const FRAGMENT_PARS = /* glsl */ `
varying vec3 vStWorld;
${LOCAL_LIGHT_GLSL}
${HUSH_GLSL}
uniform vec3 uRimColor;
uniform float uStRim;
uniform float uStLamp;
#if defined(ST_DETAIL) || defined(ST_SNOW) || defined(ST_FX) || defined(ST_TURN) || defined(ST_WET)
uniform sampler2D uNoise;
#endif
#ifdef ST_DETAIL
uniform float uStDetail;
#endif
#if defined(ST_SNOW) || defined(ST_TURN) || defined(ST_WET)
${SEASON_GLSL}
#endif
#ifdef ST_TURN
uniform float uStTurn;
#endif
#ifdef ST_WET
uniform float uWaterLevel;
#endif
#ifdef ST_FX
uniform float uStFlash;
uniform float uStDissolve;
uniform vec3 uStEdge;
uniform vec3 uStAura;
#endif
`;

const FRAGMENT_DISSOLVE = /* glsl */ `
#ifdef ST_FX
float stBurn = 1.0;
float stGone = uStDissolve;
#ifdef ST_TURN
if (uStTurn != 0.0) {
  // The old leaves are torn off as the front arrives, and the new ones open behind it.
  float stPast = passed(vStWorld.xz);
  stGone = uStTurn > 0.0 ? 1.0 - smoothstep(1.5, 8.0, stPast) : smoothstep(-2.0, 2.5, stPast);
}
#endif
if (stGone > 0.0) {
  float stN = texture2D(uNoise, vStWorld.xy * 0.45 + vStWorld.z * 0.31).r;
  stBurn = stN + 0.12 - stGone * 1.2;
  if (stBurn < 0.0) discard;
}
#endif
`;

const FRAGMENT_SOFT = /* glsl */ `
#ifdef ST_SOFT
normal *= faceDirection;
#endif
`;

const FRAGMENT_SURFACE = /* glsl */ `
vec3 stNormal = inverseTransformDirection(normal, viewMatrix);
#ifdef ST_DETAIL
{
  vec3 stW = pow(abs(stNormal), vec3(4.0));
  stW /= stW.x + stW.y + stW.z;
  vec3 stP = vStWorld * 0.42;
  vec4 stX = texture2D(uNoise, stP.zy);
  vec4 stY = texture2D(uNoise, stP.xz);
  vec4 stZ = texture2D(uNoise, stP.xy);
  // The finer layer is turned against the first, so their repeats never line up into a weave.
  vec2 stTurned = vec2(stP.x * 0.8 - stP.z * 0.6, stP.x * 0.6 + stP.z * 0.8) * 4.7 + stP.y * 5.3;
  float stFine = texture2D(uNoise, stP.xz * 2.3 + stP.y * 2.1).r * 0.45 + texture2D(uNoise, stTurned).r * 0.55;
  // Mostly fine grain: the models already carry their own broad stains.
  float stGrain = dot(stW, vec3(stX.r, stY.r, stZ.r)) * 0.3 + stFine * 0.7 - 0.5;
  diffuseColor.rgb *= 1.0 + stGrain * 1.1 * uStDetail;
  roughnessFactor = clamp(roughnessFactor + stGrain * 0.45 * uStDetail, 0.05, 1.0);
  vec3 stSlope = vec3(0.0, stX.a - 0.5, stX.b - 0.5) * stW.x
               + vec3(stY.b - 0.5, 0.0, stY.a - 0.5) * stW.y
               + vec3(stZ.b - 0.5, stZ.a - 0.5, 0.0) * stW.z;
  stNormal = normalize(stNormal - stSlope * 0.34 * uStDetail);
  normal = normalize((viewMatrix * vec4(stNormal, 0.0)).xyz);
}
#endif
#ifdef ST_WET
{
  float stWet = 1.0 - smoothstep(0.02, 0.42, vStWorld.y - uWaterLevel);
  // Rain darkens whatever faces the sky, and stands in the hollows.
  float stRain = rainAt(vStWorld.xz) * smoothstep(0.2, 0.8, stNormal.y);
  if (stRain > 0.0) stWet = max(stWet, stRain * (0.55 + 0.45 * smoothstep(0.42, 0.56, texture2D(uNoise, vStWorld.xz * 0.23 + 0.4).r)));
  diffuseColor.rgb *= 1.0 - 0.45 * stWet;
  roughnessFactor = mix(roughnessFactor, 0.22, stWet * 0.75);
}
#endif
#ifdef ST_SNOW
float stSnow = snowAt(vStWorld.xz);
if (stSnow > 0.0) {
  // Two unrelated scales, so the texture's repeat never shows. Wind has swept the thin places bare.
  vec4 stNear = texture2D(uNoise, vStWorld.xz * 0.23);
  vec4 stFar = texture2D(uNoise, vStWorld.zx * 0.067 + 0.37);
  float stGrit = stNear.r * 0.55 + stFar.r * 0.45;
  // Slopes up to about 50 degrees, such as roofs, still hold some.
  float stCover = smoothstep(0.76, 0.94, stNormal.y * 0.6 + 0.4 + (stGrit - 0.5) * 1.4) * stSnow;
  stCover *= smoothstep(0.0, 0.12, vStWorld.y + 0.05);
  // Soft drifts: hollows are bluer, crests catch the light.
  vec2 stDrift = (stNear.ba - 0.5) * 0.5 + (stFar.ab - 0.5) * 0.35;
  stNormal = normalize(stNormal - vec3(stDrift.x, 0.0, stDrift.y) * stCover);
  normal = normalize((viewMatrix * vec4(stNormal, 0.0)).xyz);
  // Bare ground is dark with meltwater, which is what makes the snow read as white.
  diffuseColor.rgb *= 1.0 - 0.42 * stSnow;
  diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.62, 0.72, 0.87), vec3(0.95, 0.97, 1.0), smoothstep(0.35, 0.65, stGrit)), stCover);
  roughnessFactor = mix(roughnessFactor, 0.94, stCover);
  metalnessFactor *= 1.0 - stCover;
}
#endif
`;

const FRAGMENT_LIGHT = /* glsl */ `
vec3 stLit = totalDiffuse + totalSpecular;
#if !defined(ST_STAGE) && (!defined(ST_FX) || defined(ST_TURN))
// Whoever fights stays in the light, wherever he stands.
if (uHush.w > 0.0) stLit *= hushAt(vStWorld.xz);
#endif
stLit += diffuseColor.rgb * localLight(vStWorld, stNormal) * uStLamp;
float stFacing = saturate(dot(normal, normalize(vViewPosition)));
{
  float stRim = pow(1.0 - stFacing, 3.0) * (0.35 + 0.65 * saturate(stNormal.y * 0.6 + 0.4));
  stLit += uRimColor * (stRim * uStRim);
}
#ifdef ST_SNOW
if (uFront.w > 0.0) {
  // A line of light runs over the stones with the front.
  float stAhead = passed(vStWorld.xz) - 0.4;
  stLit += (uRimColor * 0.32 + 0.04) * (uFront.w * exp(-stAhead * stAhead * 1.4)) * (0.35 + diffuseColor.rgb * 1.6);
}
#endif
#ifdef ST_FX
stLit = mix(stLit, vec3(1.0), uStFlash * 0.85);
#endif
stLit *= min(1.0, ST_LIT_LIMIT / max(max(stLit.r, stLit.g), max(stLit.b, 1e-4)));
#ifdef ST_FX
totalEmissiveRadiance += vec3(uStFlash * uStFlash * 0.35) + uStAura * pow(1.0 - stFacing, 2.5);
if (stGone > 0.0) totalEmissiveRadiance += uStEdge * (1.0 - smoothstep(0.0, 0.09, stBurn));
#endif
vec3 outgoingLight = stLit + totalEmissiveRadiance;
`;

const LIGHT_LINE = 'vec3 outgoingLight = totalDiffuse + totalSpecular + totalEmissiveRadiance;';

/** Sampled inside the triangle: at an antialiased edge, a plain varying runs on past it and can turn black. */
const centroid = (chunk: string) => chunk.replaceAll('varying', 'centroid varying');

function inject(source: string, marker: string, code: string, where: 'after' | 'replace'): string {
  if (!source.includes(marker)) throw new Error(`stylize: three's shader no longer contains "${marker}"`);
  return source.replace(marker, where === 'after' ? `${marker}\n${code}` : code);
}

/**
 * Patches a MeshStandardMaterial in place and returns it. Clones lose the
 * patch, so call this again on every clone; identical options share a program.
 */
export function stylize<M extends MeshStandardMaterial>(material: M, env: Environment, options: StylizeOptions = {}): M {
  const { rim = 0.5, lamp = 1, detail = 0, grain, terrain, snow = false, wet = false, wind = 0, fx = false, turns = false, softNormals = false, stage = false } = options;
  const defines: Record<string, string> = { ...material.defines, ST_LIT_LIMIT: LIT_LIMIT.toFixed(3) };
  if (detail > 0) defines.ST_DETAIL = '';
  if (snow) defines.ST_SNOW = '';
  if (wet) defines.ST_WET = '';
  if (wind > 0) defines.ST_WIND = '';
  if (fx) defines.ST_FX = '';
  if (turns) defines.ST_TURN = '';
  if (softNormals) defines.ST_SOFT = '';
  if (stage) defines.ST_STAGE = '';
  if (env.season && detail > 0 && grain) defines.ST_GRAIN = defines[`ST_${grain.toUpperCase()}`] = '';
  if (terrain && defines.ST_EARTH !== undefined) {
    defines.ST_TERRAIN = '';
    if (terrain.fallen) defines.ST_FALLEN = '';
  }
  material.defines = defines;

  const controls: FxUniforms = {
    flash: { value: 0 },
    dissolve: { value: 0 },
    edge: { value: new Color(1, 1, 1) },
    aura: { value: new Color(0, 0, 0) },
  };
  if (fx) material.userData.fx = controls;
  const turn: IUniform<number> = { value: 0 };
  if (turns) material.userData.turn = turn;

  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, env.uniforms, {
      uStRim: { value: rim },
      uStLamp: { value: lamp },
      uStDetail: { value: detail },
      uStWind: { value: wind },
      uStFlash: controls.flash,
      uStDissolve: controls.dissolve,
      uStEdge: controls.edge,
      uStAura: controls.aura,
      uStTurn: turn,
      ...(terrain && terrainUniforms(terrain)),
    });
    let v = shader.vertexShader;
    v = inject(v, '#include <common>', env.air ? `${VERTEX_PARS}\n#ifdef ST_WIND\n${AIR_GLSL}\n#endif` : VERTEX_PARS, 'after');
    v = inject(v, '#include <begin_vertex>', env.air ? VERTEX_AIR : VERTEX_WIND, 'after');
    v = inject(v, '#include <worldpos_vertex>', VERTEX_WORLD, 'after');
    v = inject(v, '#include <color_pars_vertex>', centroid(ShaderChunk.color_pars_vertex), 'replace');
    shader.vertexShader = v;
    let f = shader.fragmentShader;
    f = inject(f, '#include <common>', FRAGMENT_PARS, 'after');
    f = inject(f, '#include <clipping_planes_fragment>', FRAGMENT_DISSOLVE, 'after');
    f = inject(f, '#include <normal_fragment_begin>', FRAGMENT_SOFT, 'after');
    f = inject(f, '#include <normal_fragment_maps>', FRAGMENT_SURFACE, 'after');
    f = inject(f, LIGHT_LINE, FRAGMENT_LIGHT, 'replace');
    f = inject(f, '#include <color_pars_fragment>', centroid(ShaderChunk.color_pars_fragment), 'replace');
    shader.fragmentShader = f;
    if (env.season) dress(shader);
  };
  // The strengths are uniforms, so only the feature set decides which program is used.
  const key = `stylized:${Object.keys(defines).sort().join(',')}${env.season ? ',sky' : ''}`;
  material.customProgramCacheKey = () => key;
  material.needsUpdate = true;
  return material;
}

export const turnOf = (material: { userData: Record<string, unknown> }) => material.userData.turn as IUniform<number>;

export const fxOf = (material: { userData: Record<string, unknown> }) => material.userData.fx as FxUniforms;

/** An unlit material that blooms: `strength` 1 is plain, 2 to 6 glows. */
export function glowMaterial(color: Color, strength: number): MeshBasicMaterial {
  return new MeshBasicMaterial({ color: color.clone().multiplyScalar(strength), toneMapped: false });
}
