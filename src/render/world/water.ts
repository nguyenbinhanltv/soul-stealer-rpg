import { steadyMirror } from './reflectionHistory';
import { iceSites } from './iceLut';
import { BED, BED_GLSL } from '../bed';
import { flags } from '../../flags';
import { reflectionScale } from '../quality';
import { KEPT_SHADOW_GLSL, OTHER_SHADOW_GLSL } from '../keptShadow';
import { lightFormat } from '../targets';
/**
 * The pond. A planar reflection bent by drifting noise and by live ripples from
 * footsteps, blades and shockwaves; foam where it meets stone; ice in winter.
 */
import {
  CircleGeometry,
  CustomBlending,
  Frustum,
  HalfFloatType,
  LinearFilter,
  LinearMipmapLinearFilter,
  MathUtils,
  Matrix4,
  Mesh,
  NormalBlending,
  OneFactor,
  OneMinusSrcAlphaFactor,
  PerspectiveCamera,
  Plane,
  ShaderMaterial,
  SrcAlphaFactor,
  UniformsLib,
  UniformsUtils,
  Vector2,
  Vector3,
  Vector4,
  WebGLRenderTarget,
  ZeroFactor,
} from 'three';
import { GIANT, ICE, ISSEN } from '../../game/config';
import { openness } from '../../game/ice';
import { channelWidth, paperX } from '../../game/workshops/route';
import type { GameEvent, SimState } from '../../game/types';
import { LAYER_REFLECT, type FrameInfo, type RenderContext, type SceneSystem } from '../contracts';
import { MOONPATH_GLSL } from './moonpath';
import { HEAVEN_GLSL, HUSH_GLSL, SEASON_GLSL, WATER_LEVEL } from '../environment';
import { LOCAL_LIGHT_GLSL } from '../stylized';

const RIPPLES = 14;
/** How high the water stands over the stones while the dragon is about, hardly higher than their tops; seconds to rise and to ebb, and how far the sheet reaches. */
const FLOOD = { level: 0.019, rises: 2.4, ebbs: 3.4, reach: 9.6, under: 0.0025 };
/** How much of the stones is seen through the flood in their middle, how much darker the water is there, and from where to where it is lost. The pond has
 * its own sheet from there on. */
const SEEN = { share: 0.27, darkens: 0.7, from: 3.0, until: 5.0 };
/**
 * The pool of the Tower as ink. `cap`: no light on it grows beyond this, be it snow or the sky in it, but for that of lamps and of the moon.
 * `share`: of what is darker. From `near` to `far` metres it goes over into the water under the mist. The maze of the fox stays a mirror,
 * and the water of the four workshops as it has been painted. In an eclipse the floor itself is dark, and its edge would be lost on ink:
 * then so much of it is taken back. The lips of broken ice stay as light as they are, for those who must not step there.
 */
const INK = { cap: 0.062, share: 0.8, near: 17, far: 32, eclipse: 0.75 };
/** Seconds in which it is over the stones and gone again: for the fox it only wells up. */
type Tide = Pick<typeof FLOOD, 'rises' | 'ebbs'>;
const HUSHED: Tide = { rises: 0.75, ebbs: 1.5 };
/** Under an ordeal it does so too, so that all of it mirrors the sky, but wind and thunder still go over it. */
const TRIED: Tide = { rises: 1.8, ebbs: 1.8 };
const TRIED_CALM = 0.55;
/** Where the giant stands no ice holds: how far round him, and seconds in which it breaks and closes again. */
const HOLE = { radius: 9, breaks: 1.2, heals: 5 };
/** Seconds in which a hole opens under a blow. */
const OPENS = 0.07;

const VERTEX = /* glsl */ `
#include <common>
#include <fog_pars_vertex>
#include <shadowmap_pars_vertex>
uniform mat4 uMirror;
varying vec3 vWorld;
varying vec2 vData;
varying vec4 vMirrorUv;
void main() {
  #include <beginnormal_vertex>
  #include <defaultnormal_vertex>
  #include <begin_vertex>
  #include <project_vertex>
  #include <worldpos_vertex>
  #include <shadowmap_vertex>
  #include <fog_vertex>
  vWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;
  vData = uv;
  vMirrorUv = uMirror * vec4(vWorld, 1.0);
}
`;

const FRAGMENT = /* glsl */ `
#include <common>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <shadowmap_pars_fragment>
#include <shadowmask_pars_fragment>
${LOCAL_LIGHT_GLSL}
uniform sampler2D uNoise;
uniform sampler2D tReflection;
uniform vec3 uDeep[2];    // ahead of a new season, and behind it
uniform vec3 uShallow[2];
uniform vec3 uKey;
uniform vec3 uKeyDir;
uniform vec3 uSkyTint;
uniform float uTime;
#ifdef KEPT
${KEPT_SHADOW_GLSL}
${OTHER_SHADOW_GLSL}
#endif
${HEAVEN_GLSL}
uniform float uFlood;
uniform vec4 uWorkshopWater; // absorption RGB, strength. The papermill also has running water.
uniform float uMill;
uniform float uInk;        // how much of the pool of the Tower is ink
uniform float uStill;     // the maze of the fox, and partly an ordeal: nothing stirs, and the pond is all mirror
uniform vec4 uHole;       // x, z, radius, how far it is open
uniform vec4 uHoles[HOLES]; // the same for those that blows have broken
${SEASON_GLSL}
${HUSH_GLSL}
uniform int uRippleCount;
uniform int uBrushes;
uniform vec4 uStrokes[8];
uniform vec2 uAxes[8];
uniform vec4 uRipples[RIPPLES];
uniform vec2 uRippleShape[RIPPLES];
varying vec3 vWorld;
varying vec2 vData;
varying vec4 vMirrorUv;

/**
 * Slope of the drifting surface. Read from the coarser mip levels on purpose: a pond swells
 * in broad soft waves, and fine ones would shred every reflection into flecks.
 */
vec2 drift(vec2 p) {
  float texels = log2(max(max(length(dFdx(p)), length(dFdy(p))), 1e-5) * 256.0);
  vec2 a = textureLod(uNoise, p * 0.071 + vec2(uTime * 0.0063, uTime * 0.0047), max(3.0, texels - 3.8)).ba - 0.5;
  vec2 b = textureLod(uNoise, p * 0.19 + vec2(-uTime * 0.0101, uTime * 0.0083), max(3.4, texels - 2.4)).ba - 0.5;
  vec2 c = textureLod(uNoise, p * 0.53 + vec2(uTime * 0.0171, -uTime * 0.0133), max(3.6, texels - 0.9)).ba - 0.5;
  return a * 0.85 + b * 0.75 + c * 0.42;
}

/** Rings where drops fall: slope (xy) and light on their edges (z). One drop at a time in each cell of a grid. */
vec3 rainRings(vec2 p, float cells, float salt) {
  vec2 q = p * cells;
  vec2 cell = floor(q);
  vec3 h = fract(sin(vec3(dot(cell, vec2(127.1, 311.7)), dot(cell, vec2(269.5, 183.3)), dot(cell, vec2(419.2, 371.9))) + salt) * 43758.5453);
  float beat = uTime * (1.3 + h.z * 0.7) + h.x * 7.0;
  float t = fract(beat);
  // A new place for every drop, far enough from the edge for the ring to stay inside its cell.
  vec2 at = 0.3 + 0.4 * fract(h.xy + floor(beat) * vec2(0.37, 0.71));
  vec2 d = fract(q) - at;
  float l = length(d) + 1e-4;
  float w = l - t * 0.3;
  float ring = exp(-w * w * 900.0) * (1.0 - t) * (1.0 - t);
  return vec3(d / l * sign(-w) * ring, ring);
}

/** How far the nearest cell centre is ahead of the second nearest: 0 along the border between cells. */
#ifdef ICE_TABLE
uniform sampler2D uSites;
#endif
float cellEdge(vec2 p) {
  vec2 cell = floor(p);
  float first = 8.0;
  float second = 8.0;
  for (int j = -1; j <= 1; j++) {
    for (int i = -1; i <= 1; i++) {
      vec2 at = cell + vec2(float(i), float(j));
      #ifdef ICE_TABLE
      vec2 r = at + texture2D(uSites, (at + 64.5) / 128.0).rg - p;
      #else
      vec2 r = at + fract(sin(vec2(dot(at, vec2(127.1, 311.7)), dot(at, vec2(269.5, 183.3)))) * 43758.5453) - p;
      #endif
      float d = dot(r, r);
      if (d < first) { second = first; first = d; }
      else if (d < second) second = d;
    }
  }
  return sqrt(second) - sqrt(first);
}

#ifdef MOONPATH
${MOONPATH_GLSL}
#endif

void main() {
  vec2 p = vWorld.xz;
  // Only show the upper sheet between the wooden banks. A circular seam
  // beyond them would be visible in the reflection at the north landing.
  if (uMill > 0.0 && vWorld.y > 0.0 &&
      (abs(abs(p.x) - ${paperX[1].toFixed(3)}) > ${(channelWidth+.035).toFixed(3)} || abs(p.y) > 10.03)) discard;
  float come = season(p);
  vec3 deep = mix(uDeep[0], uDeep[1], come);
  vec3 shallow = mix(uShallow[0], uShallow[1], come);
  vec3 view = normalize(cameraPosition - vWorld);
  // With the flood over the stones in the middle there is no shore there any more, and nothing to see but deep water.
  float drowned = uFlood * (1.0 - smoothstep(9.5, 11.5, length(p)));
  float shore = vData.x * (1.0 - drowned);
  float depth = mix(vData.y, 0.9, drowned);
  float shadow = getShadowMask();
  #ifdef KEPT
  shadow *= keptShadow(vWorld, vec3(0.0, 1.0, 0.0), OTHER_SHADOW);
  #endif

  float grit = texture2D(uNoise, p * 0.047 + 0.13).r;
  float fine = texture2D(uNoise, p * 0.31).r;
  // Ice grows out from the banks and leaves the middle of the pond open.
  // A flood breaks it up from the middle to the banks.
  float breaks = uFlood * 0.62 + uStill * 0.7 + uHole.w * 0.7 * (1.0 - smoothstep(uHole.z * 0.55, uHole.z, length(p - uHole.xy)));
  float winter = mix(uSnow.x, uSnow.y, come);
  // Blows break it as well: open water with a torn edge, and a pale lip round it.
  float torn = 0.0;
  float lip = 0.0;
  float under = 0.0;
  if (winter > 0.0) {
    for (int i = 0; i < HOLES; i++) {
      if (uHoles[i].w <= 0.0) continue;
      vec2 d = p - uHoles[i].xy;
      float r = uHoles[i].z * uHoles[i].w;
      float bent = length(d) + (fine - 0.5) * 0.55 + 0.10 * sin(atan(d.y, d.x) * 7.0 + uHoles[i].x * 3.0);
      torn = max(torn, 1.0 - smoothstep(r - 0.09, r, bent));
      under = max(under, step(bent, r) * exp((bent - r) * 3.2));
      // Broken ice stands up a little all round: white at the edge, and fading into what still holds.
      float edgeDistance = (bent - r) * 16.0;
      lip = max(lip, (step(r, bent) * exp(-(bent - r) * 5.0) * (0.45 + 0.75 * grit) + 0.35 * exp(-edgeDistance * edgeDistance)) * smoothstep(0.0, 0.25, uHoles[i].w));
    }
  }
  float ice = smoothstep(0.50 + breaks, 0.54 + breaks, grit * 0.80 + fine * 0.12 + shore * 0.22 + 0.06 * (1.0 - smoothstep(0.0, 0.7, depth))) * winter * (1.0 - torn);
  // Where no snow lies on it the ice is clear: black, still, and split by a few long cracks.
  float glass = winter * (1.0 - ice) * (1.0 - torn) * (1.0 - smoothstep(0.0, 0.25, breaks));

  vec2 slope = drift(p) * mix(1.0, 0.18, max(ice, glass * 0.92));
  float crest = 0.0;
  for (int i = 0; i < uRippleCount; i++) {
    float strength = uRipples[i].w;
    vec2 d = p - uRipples[i].xy;
    float l = length(d) + 1e-3;
    float age = uRipples[i].z;
    float w = l - age * uRippleShape[i].x;
    float band = exp(-w * w * uRippleShape[i].y);
    float wave = band * strength;
    float phase = cos(w * 9.0);
    slope += d / l * phase * wave;
    crest += max(0.0, phase) * wave;
  }
  if (uFront.w > 0.0) {
    // The front pushes a wave before it, and leaves the water ruffled for a while.
    float past = passed(p);
    float surge = exp(-past * past * 0.9) * uFront.w;
    float wake = smoothstep(-0.5, 0.5, past) * exp(-max(past, 0.0) * 0.35) * uFront.w;
    vec2 away = normalize(p - uFront.xy + 1e-4);
    slope += away * (cos(past * 3.2) * surge * 0.8 + sin(past * 5.5 + fine * 5.0) * wake * 0.22);
    crest += surge * 0.7 + wake * 0.18 * fine;
  }
  crest *= 1.0 - glass * 0.7;
  slope *= 1.0 - glass * 0.55;
  float rain = rainAt(p) * (1.0 - ice);
  if (rain > 0.0) {
    vec3 rings = rainRings(p, 1.7, 0.0) + rainRings(p.yx + 3.7, 2.6, 5.0);
    slope += rings.xy * rain * 0.75;
    crest += rings.z * rain * 0.75;
  }
  slope *= mix(1.0, 0.1, uStill);
  crest *= mix(1.0, 0.35, uStill);
  vec3 n = normalize(vec3(-slope.x, 1.0, -slope.y));

  float facing = saturate(dot(n, view));
  float fresnel = mix(0.3 + 0.7 * pow(1.0 - facing, 3.0), 0.92, uStill * 0.85);

  vec3 body = mix(shallow, deep, smoothstep(0.05, 0.85, depth));
${BED_GLSL}  body *= mix(vec3(1.), uWorkshopWater.rgb, uWorkshopWater.a);
  body *= 0.72 + 0.28 * shadow;
  body += body * uKey * 0.10 * shadow;
  vec3 lamp = localLight(vWorld, n);
  body += lamp * (body * 1.6 + 0.022);

  #ifdef REFLECT
  vec2 uvm = vMirrorUv.xy / vMirrorUv.w + n.xz * vec2(0.10, 0.16);
  // Slightly out of focus, as still water never is a perfect mirror.
  vec4 mirrored = textureLod(tReflection, uvm, mix(1.1, 0.35, uStill));
  vec3 mirror = min(mirrored.rgb, vec3(5.0));
  #else
  vec3 mirror = uSkyTint * (0.75 + n.x * 1.4 - n.z * 1.8);
  if (uHeaven > 0.0) {
    // Without a mirror the pond looks up at the clouds of an ordeal by itself.
    vec2 whirl = heavenAt(reflect(-view, normalize(vec3(n.x * 0.1, 1.0, n.z * 0.1))));
    mirror = mix(mirror * (1.0 - 0.6 * uHeaven), uSkyTint * 0.08 + slate(uSkyTint) * whirl.y * 3.0, whirl.x * 0.95);
  }
  #endif
  #ifdef BED
  // One looks into shallow water rather than at it, from as high above it as the camera is.
  fresnel *= 1.0 - ${BED.clears.toFixed(2)} * clear * (1.0 - uStill);
  #endif
  vec3 c = mix(body, mirror, fresnel * mix(1.0, 0.35, ice));
  float moonlit = 0.0;
  #ifdef MOONPATH
  if (uDiscLight.a > 0.0) {
    vec4 moon = moonOn(p, view, slope);
    #ifdef REFLECT
    // Whatever stands before it is in the mirror too. The sky is not: it leaves no mark there.
    moon.a *= 1.0 - smoothstep(0.1, 0.7, mirrored.a);
    #endif
    moonlit = moon.a * (1.0 - 0.9 * ice);
    c = mix(c, moon.rgb, moonlit);
  }
  #endif

  vec2 fineSlope = slope * 1.6 + (texture2D(uNoise, p * 0.9 + vec2(uTime * 0.02, uTime * 0.013)).ba - 0.5) * 0.55;
  vec3 sparkleN = normalize(vec3(-fineSlope.x, 1.0, -fineSlope.y));
  float glint = pow(saturate(dot(sparkleN, normalize(view + uKeyDir))), 260.0);
  c += uKey * glint * 0.32 * shadow * (1.0 - ice) * (1.0 - 0.6 * glass);

  // Thin bright lines that lap at stone, broken up so they never look stamped.
  float lap = sin(shore * 13.0 - uTime * 1.15 + grit * 11.0);
  float foam = smoothstep(0.80, 0.98, lap) * smoothstep(0.12, 0.55, shore) * smoothstep(0.34, 0.62, fine);
  foam = max(foam * 0.42, smoothstep(0.80, 0.98, shore) * 0.6);
  vec3 foamLight = (shallow * 1.6 + 0.10) * (0.55 + 0.45 * shadow) + lamp * 0.12;
  c = mix(c, foamLight, foam * 0.55 * (1.0 - ice) * (1.0 - glass));
  c += (shallow * 0.9 + 0.05 + lamp * 0.1) * crest * 0.55;

  if (uMill > 0.0) {
    // The wash can only clear a mark between these same rails. Ripples,
    // reflection, broken ice and movement are still those of this pond.
    float edge = ${channelWidth.toFixed(3)} - abs(abs(p.x) - ${paperX[1].toFixed(3)});
    float run = min(edge, 10.0 - abs(p.y));
    float mask = smoothstep(-0.05,0.04,run);
    float bank = 1.0-smoothstep(.0,.42,abs(run));
    vec2 flow = vec2(p.x*.53,(p.y-uTime*.86)*.145);
    vec4 streak = texture2D(uNoise,flow+vec2(fine*.097,.035*grit));
    float pulp = smoothstep(.61,.78,streak.r*.66+texture2D(uNoise,flow*vec2(3.,1.2)).r*.34);
    c = mix(c,c*vec3(.69,1.12,1.1)+vec3(.002,.033,.04),mask);
    c *= 1. - .54*bank;
    c += (vec3(.19,.32,.29)+lamp*.13)*(pulp*(.23+.77*bank)+.11*bank*grit)*mask*(1.-ice);
  }

  if (glass > 0.0) {
    float veil = texture2D(uNoise, p * 0.11 + 0.37).r;
    vec2 bent = p + vec2(veil, grit) * 1.6;
    float split = (1.0 - smoothstep(0.0, 0.035, cellEdge(bent * 0.31 + 4.0))) * smoothstep(0.34, 0.6, veil);
    split = max(split, (1.0 - smoothstep(0.0, 0.03, cellEdge(bent * 0.8 + 2.0))) * 0.4 * smoothstep(0.5, 0.7, grit));
    vec3 frost = vec3(0.44, 0.58, 0.70) * (uKey * 0.24 * (0.4 + 0.6 * shadow) + 0.30 + lamp * 0.8);
    c = mix(c, frost, glass * (split * 0.62 + smoothstep(0.46, 0.80, veil) * 0.16 + 0.05));
  }
  if (ice > 0.0) {
    // Clear dark sheets split by cracks, dusted with snow towards the banks.
    float faint = texture2D(uNoise, p * 0.057 + 0.61).r;
    vec2 bent = p + vec2(faint, grit) * 2.2;
    float crack = (1.0 - smoothstep(0.0, 0.045, cellEdge(bent * 0.36))) * smoothstep(0.30, 0.55, faint);
    crack = max(crack, (1.0 - smoothstep(0.0, 0.05, cellEdge(bent * 0.95 + 9.0))) * 0.45 * smoothstep(0.42, 0.62, grit));
    float dust = smoothstep(0.52, 0.70, fine * 0.35 + faint * 0.60 + shore * 0.10);
    vec3 sheet = mix(vec3(0.10, 0.17, 0.23), vec3(0.20, 0.31, 0.39), fine);
    sheet = mix(sheet, vec3(0.72, 0.82, 0.92), crack * 0.75);
    sheet = mix(sheet, vec3(0.70, 0.80, 0.92), dust * 0.9);
    // A raised lip where the sheet ends.
    sheet += smoothstep(0.0, 0.5, ice) * (1.0 - smoothstep(0.5, 1.0, ice)) * 0.5;
    sheet *= uKey * 0.24 * (0.4 + 0.6 * shadow) + 0.30;
    sheet += lamp * sheet * 0.8;
    c = mix(c, sheet + mirror * fresnel * mix(0.55, 0.12, dust), ice);
  }

  // Black water: the sky hardly shows in so small an opening, and not at all under the edge.
  c *= mix(vec3(1.0), vec3(0.30, 0.38, 0.44) * (1.0 - 0.65 * under), torn * winter);
  c = mix(c, vec3(0.72, 0.84, 0.94) * (uKey * 0.24 * (0.4 + 0.6 * shadow) + 0.34 + lamp * 0.8), min(lip, 1.0) * winter * 0.62);

  for (int i=0; i<uBrushes; i++) {
    vec4 mark = uStrokes[i];
    vec2 axis = uAxes[i];
    float t = mark.z;
    vec2 offset = p - mark.xy - axis * (1.0 + 1.8*t);
    vec2 uv = vec2(dot(offset,axis),dot(offset,vec2(-axis.y,axis.x)));
    uv.y += (grit - 0.5) * (0.7 + t) + 0.08 * uv.x * uv.x;
    uv /= vec2(2.1 + t, 0.24 + t) * mark.w;
    float ink = (1.0-smoothstep(0.02,1.0,dot(uv,uv))) * (1.0-t);
    c = mix(c, vec3(0.009,0.018,0.026), ink * (0.48 + 0.32*fine));
  }
  // Where more of the light is that of a lamp, less of it goes out.
  if (uHush.w > 0.0) c *= mix(hushAt(p), 1.0, smoothstep(0.12, 0.8, lamp.g / (lamp.g + 0.6)));
  float covers = 1.0;
  #ifdef SEEN
  // Two fingers of water hide no stone. What shines on it does, and so does water that is still and mirrors everything.
  float seen = drowned * (1.0 - ice) * (1.0 - smoothstep(0.0, 0.3, uStill)) * (1.0 - smoothstep(${SEEN.from.toFixed(1)}, ${SEEN.until.toFixed(1)}, length(p) + (fine - 0.5) * 0.9));
  seen *= (1.0 - smoothstep(0.08, 0.5, max(c.r, max(c.g, c.b)))) * (0.75 + 0.5 * grit);
  #if defined(REFLECT) && defined(MOONPATH)
  // Whoever stands there is in the mirror, which is what tells water from a floor.
  seen *= 1.0 - 0.8 * smoothstep(0.1, 0.7, mirrored.a);
  #endif
  // Wet stone is dark, and a warning needs it to be.
  c *= 1.0 - ${SEEN.darkens.toFixed(2)} * seen;
  covers -= ${SEEN.share.toFixed(2)} * seen;
  #endif
  gl_FragColor = vec4(c, covers);
  #include <fog_fragment>
  #ifdef INKPOOL
  // A pool of ink round the floor: nothing in it is as light as the stones, but for the light of the lamps and the moon.
  float poolY = dot(gl_FragColor.rgb, vec3(0.2126, 0.7152, 0.0722));
  float byLamp = lamp.g / (lamp.g + 0.35);
  float cap = ${INK.cap.toFixed(3)} * (1.0 + 5.0 * max(byLamp * byLamp, moonlit * 0.5) + 9.0 * winter * min(lip, 1.0));
  float inkY = poolY * ${INK.share.toFixed(2)};
  inkY /= 1.0 + inkY / cap;
  vec3 hue = gl_FragColor.rgb / (poolY + 1e-4);
  float rust = smoothstep(0.0, 0.5, hue.r - hue.b);
  hue = mix(hue, vec3(0.58, 1.0, 2.1), (0.2 + 0.55 * rust) * (1.0 - byLamp));
  float inked = uInk * (1.0 - smoothstep(${INK.near.toFixed(1)}, ${INK.far.toFixed(1)}, length(p))) * (1.0 - drowned) * (1.0 - 0.7 * uStill) * (1.0 - min(1.0, 1.2 * uWorkshopWater.a));
  gl_FragColor.rgb = mix(gl_FragColor.rgb, hue * inkY, inked);
  #endif
}
`;

interface Ripple {
  x: number;
  z: number;
  age: number;
  strength: number;
  speed: number;
  life: number;
  sharp: number;
}

export function createWater(ctx: RenderContext): SceneSystem {
  return createPond(ctx, ctx);
}

export type PondContext = Pick<RenderContext, 'env' | 'scene' | 'renderer' | 'camera' | 'meter' | 'quality' | 'assets' | 'selectReflection'>;
type Pond = SceneSystem & {
  water: Mesh;
  splash: (x: number, z: number, strength: number, speed?: number) => void;
  drawPond: (dt: number) => void;
};

/** The same surface can be placed in a field without running an arena simulation. */
export function createPond(ctx: PondContext, arena?: Pick<RenderContext, 'anchors' | 'giant'>): Pond {
  const { env, scene, renderer, camera, meter } = ctx;
  const { palette } = env;

  const target = new WebGLRenderTarget(4, 4, {
    type: HalfFloatType,
    minFilter: LinearMipmapLinearFilter,
    magFilter: LinearFilter,
    generateMipmaps: true,
  });
  target.texture.name = 'pond.reflection';
  const sites: { value: ReturnType<typeof iceSites> | null } = { value:null };
  const uniforms = UniformsUtils.merge([UniformsLib.lights, UniformsLib.fog, {}]);
  const strokes = Array.from({length:8},()=>new Vector4());
  const axes = strokes.map(()=>new Vector2());
  let wet = 0;
  Object.assign(uniforms, env.uniforms, {
    uBrushes:{value:0}, uStrokes:{value:strokes}, uAxes:{value:axes},
    uSites: sites,
    tReflection: { value: target.texture },
    uMirror: { value: new Matrix4() },
    uDeep: { value: [env.before.waterDeep, env.after.waterDeep] },
    uShallow: { value: [env.before.waterShallow, env.after.waterShallow] },
    uKey: { value: palette.key },
    uKeyDir: { value: palette.keyDirection },
    uSkyTint: { value: palette.skyMid },
    uFlood: { value: 0 },
    uWorkshopWater: { value: new Vector4(1,1,1,0) },
    uMill: { value: 0 },
    uInk: { value: 1 },
    uStill: { value: 0 },
    uHole: { value: new Vector4(GIANT.home.x, GIANT.home.z + 2.4, HOLE.radius, 0) },
    uRippleCount: { value: 0 },
    uRipples: { value: Array.from({ length: RIPPLES }, () => new Vector4()) },
    uRippleShape: { value: Array.from({ length: RIPPLES }, () => new Vector2(1, 1)) },
  });
  const material = new ShaderMaterial({
    vertexShader: VERTEX,
    fragmentShader: FRAGMENT,
    uniforms,
    lights: true,
    fog: true,
    defines: { RIPPLES, HOLES: ICE.hole.most, ...(ctx.quality.reflection > 0 && { REFLECT: '' }), ...(env.kept && { KEPT: '' }), ...(flags.shallows && env.season && { BED: '' }), ...(flags.moonpath && env.season && (arena || flags.moonwater) && { MOONPATH: '' }), ...(flags.drowned && env.season && arena && { SEEN: '' }), ...(flags.inkpool && env.season && arena && { INKPOOL: '' }) },
  });
  const water = new Mesh(ctx.assets.parts('diorama', 'water')[0].geometry, material);
  water.name = 'water';
  water.receiveShadow = true;
  scene.add(water);
  // The pond has a hole where the stones are. When the dragon brings the flood, or the fox her maze, a sheet of water covers them.
  const sheet = new Mesh(new CircleGeometry(FLOOD.reach, 72).rotateX(-Math.PI / 2), material);
  const data = sheet.geometry.attributes.uv;
  for (let i = 0; i < data.count; i++) data.setXY(i, 0, 0.9);
  sheet.name = 'flood';
  sheet.visible = false;
  sheet.receiveShadow = true;
  if ('SEEN' in material.defines) {
    // Only this sheet lets something through, and it is drawn once that is there. The pond keeps the same program.
    Object.assign(material, { blendSrc: SrcAlphaFactor, blendDst: OneMinusSrcAlphaFactor, blendSrcAlpha: ZeroFactor, blendDstAlpha: OneFactor });
    sheet.renderOrder = 1;
    sheet.onBeforeRender = () => void (material.blending = CustomBlending);
    sheet.onAfterRender = () => void (material.blending = NormalBlending);
  }
  scene.add(sheet);
  let flood = 0;

  // --- Ripples ---
  const ripples: Ripple[] = Array.from({ length: RIPPLES }, () => ({ x: 0, z: 0, age: 0, strength: 0, speed: 1, life: 0, sharp: 6 }));
  const splash = (x: number, z: number, strength: number, speed = 1.5, life = 1.3, sharp = 7) => {
    let slot = ripples[0];
    for (const r of ripples) {
      if (r.age >= r.life) {
        slot = r;
        break;
      }
      if (r.strength * (1 - r.age / r.life) < slot.strength * (1 - slot.age / slot.life)) slot = r;
    }
    Object.assign(slot, { x, z, age: 0, strength, speed, life, sharp });
  };
  /** Lets the flood in or out. Everything that knows the level of the water hears of it. */
  const swell = (dt: number, called: boolean, { ebbs, rises }: Tide) => {
    flood = MathUtils.clamp(flood + (called ? dt / rises : -dt / ebbs), 0, 1);
    const risen = MathUtils.smoothstep(flood, 0, 1);
    const level = MathUtils.lerp(WATER_LEVEL, FLOOD.level, risen);
    env.uniforms.uWaterLevel.value = SURFACE.y = level;
    water.position.y = level - WATER_LEVEL;
    sheet.position.y = level - FLOOD.under;
    sheet.visible = flood > 0;
    material.uniforms.uFlood.value = risen;
  };
  let hole = 0;
  const breakIce = (dt: number, broken: boolean) => {
    hole = MathUtils.clamp(hole + (broken ? dt / HOLE.breaks : -dt / HOLE.heals), 0, 1);
    (material.uniforms.uHole.value as Vector4).w = MathUtils.smoothstep(hole, 0, 1);
  };
  let stride = 0;
  let dashTrail = 0;
  let furrow = 0;
  let wake: 1 | -1 = 1;
  let wades = 0;
  let parted = 0;
  let keel = 0;

  // --- Mirror ---
  const mirror = new PerspectiveCamera();
  mirror.layers.set(LAYER_REFLECT);
  const position = new Vector3();
  const look = new Vector3();
  const plane = new Plane();
  const clip = new Vector4();
  const q = new Vector4();
  const frameSize = new Vector2();
  const NORMAL = new Vector3(0, 1, 0);
  const SURFACE = new Vector3(0, WATER_LEVEL, 0);

  const reflectedArea = new Frustum(), reflectedProjection = new Matrix4();
  const lastView = new Matrix4(), lastLens = new Matrix4();
  let reflected = false;
  let skipped=false, since=Infinity, surface=Infinity, fast=true;
  const renderReflection = () => {
    renderer.getDrawingBufferSize(frameSize);
    const scale = reflectionScale(frameSize.x, frameSize.y, ctx.quality, ctx.env.adaptiveMirror);
    const width = Math.max(1, Math.round(frameSize.x * scale));
    const height = Math.max(1, Math.round(frameSize.y * scale));
    // uMirror still projects world points through the last rendered camera.
    if (ctx.env.temporal && ctx.quality.level==='medium' && !meter.timing &&
        !fast && !skipped && since<.04 && surface===SURFACE.y &&
        width===target.width && height===target.height && lastLens.equals(camera.projectionMatrix)
        && steadyMirror(camera.matrixWorld,lastView)) {
      skipped=true;
      return;
    }
    if (reflected && width === target.width && height === target.height &&
        lastView.equals(camera.matrixWorld) && lastLens.equals(camera.projectionMatrix)) return;
    skipped=false; since=0; surface=SURFACE.y;
    reflected = true;
    lastView.copy(camera.matrixWorld);
    lastLens.copy(camera.projectionMatrix);
    if (target.width !== width || target.height !== height) target.setSize(width, height);
    // In a large picture its light is packed like that of the picture itself.
    const format = env.season && lightFormat(renderer, frameSize.x, frameSize.y);
    if (format && format.type !== target.texture.type) {
      target.dispose();
      Object.assign(target.texture, format);
    }

    // Mirror the camera across the surface.
    position.setFromMatrixPosition(camera.matrixWorld);
    look.set(0, 0, -1).transformDirection(camera.matrixWorld);
    mirror.position.set(position.x, 2 * SURFACE.y - position.y, position.z);
    mirror.up.set(0, 1, 0).transformDirection(camera.matrixWorld);
    mirror.up.y *= -1;
    look.y *= -1;
    look.add(mirror.position);
    mirror.lookAt(look);
    mirror.far = camera.far;
    mirror.updateMatrixWorld();
    mirror.projectionMatrix.copy(camera.projectionMatrix);
    // A mirrored view needs its horizontal lens shift mirrored as well.
    mirror.projectionMatrix.elements[8] *= -1;

    const toUv = material.uniforms.uMirror.value as Matrix4;
    toUv.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
    toUv.multiply(mirror.projectionMatrix).multiply(mirror.matrixWorldInverse);

    // Tilt the near plane onto the surface so nothing below it leaks in (Lengyel's oblique clipping).
    plane.setFromNormalAndCoplanarPoint(NORMAL, SURFACE).applyMatrix4(mirror.matrixWorldInverse);
    clip.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant);
    const e = mirror.projectionMatrix.elements;
    q.set((Math.sign(clip.x) + e[8]) / e[0], (Math.sign(clip.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]);
    clip.multiplyScalar(2 / clip.dot(q));
    e[2] = clip.x;
    e[6] = clip.y;
    e[10] = clip.z + 1;
    e[14] = clip.w;

    // Last frame's shadow map is good enough in a rippling mirror.
    const autoUpdate = renderer.shadowMap.autoUpdate;
    renderer.shadowMap.autoUpdate = false;
    meter.begin('mirror');
    const previous = renderer.getRenderTarget();
    try {
      reflectedArea.setFromProjectionMatrix(reflectedProjection.multiplyMatrices(mirror.projectionMatrix, mirror.matrixWorldInverse));
      ctx.selectReflection?.(reflectedArea);
      renderer.setRenderTarget(target);
      if (!renderer.autoClear) renderer.clear();
      renderer.render(scene, mirror);
    } finally {
      ctx.selectReflection?.(null);
      renderer.setRenderTarget(previous);
      meter.end();
      renderer.shadowMap.autoUpdate = autoUpdate;
    }
  };

  function updateRipples(dt: number) {
    const shapes = material.uniforms.uRippleShape.value as Vector2[];
    const values = material.uniforms.uRipples.value as Vector4[];
    // Preserve summation order while omitting expired slots from the fragment loop.
    let count = 0;
    for (const r of ripples) {
      r.age += dt;
      const left = Math.max(0, 1 - r.age / Math.max(r.life, 1e-3));
      if (left <= 0 || r.life <= 0 || r.strength <= 0) continue;
      values[count].set(r.x, r.z, r.age, r.strength * left * left);
      shapes[count++].set(r.speed, r.sharp);
    }
    material.uniforms.uRippleCount.value = count;
  }

  return {
    name: 'water',
    water, splash,
    drawPond(dt) {
      since += dt;
      fast = false;
      reflected = false;
      updateRipples(dt);
      if (ctx.quality.reflection > 0) renderReflection();
    },
    onContextRestored() { since=Infinity; reflected = false; },
    onEvent(event: GameEvent) {
      if (!arena) return;
      const { anchors } = arena;
      since=Infinity; reflected = false;
      if (env.inkFlow && (event.type === 'dash' || event.type === 'slash' || event.type === 'bossDefeated')) {
        wet = Math.min(8, wet + 1);
        for (let i=wet-1; i>0; i--) {
          strokes[i].copy(strokes[i-1]);
          axes[i].copy(axes[i-1]);
        }
        strokes[0].set(event.x,event.z,0,event.type==='bossDefeated'?3:1);
        if(event.type==='dash') axes[0].set(event.dirX,event.dirZ);
        else if(event.type==='slash') axes[0].set(Math.sin(event.facing),Math.cos(event.facing));
        else axes[0].set(1,0);
      }
      switch (event.type) {
        case 'dash':
          splash(event.x, event.z, 0.75, 2.6, 1.1);
          dashTrail = event.duration;
          break;
        case 'rideStart':
        case 'rideEnd':
          splash(event.x, event.z, 0.8, 3, 1.2, 5);
          break;
        case 'issen':
          splash(event.x, event.z, 0.9, 3.4, 1.2);
          dashTrail = ISSEN.lands;
          break;
        case 'toll':
          splash(event.x, event.z, event.full ? 1.4 : 0.4, event.full ? 9 : 3, event.full ? 2 : 1, 3);
          if (event.full) splash(event.x, event.z, 1, 5.5, 2.4, 4);
          break;
        case 'issenLand':
          splash(event.x, event.z, 1.3, 5, 1.6, 3);
          break;
        case 'sheathed':
          splash(event.x, event.z, 0.5, 2.2, 1.6, 4);
          break;
        case 'slash':
          if (event.drawn) splash(event.x + Math.sin(event.facing) * 1.8, event.z + Math.cos(event.facing) * 1.8, 0.9, 5.5, 1.1, 4);
          if (event.form === 'whirl') splash(event.x, event.z, 0.8, 5.5, 1, 4);
          else if (event.form === 'rise') splash(event.x + Math.sin(event.facing) * 1.3, event.z + Math.cos(event.facing) * 1.3, 0.8, 3.4, 1.1, 4);
          else splash(event.x + Math.sin(event.facing) * 1.4, event.z + Math.cos(event.facing) * 1.4, 0.28, 3, 0.8, 5);
          break;
        case 'landed':
          splash(event.x, event.z, 1, 3.6, 1.4, 4);
          break;
        case 'bladeImpact':
          splash(event.x, event.z, event.archetype === 'crush' ? 1.3 : 0.6, event.archetype === 'crush' ? 4.5 : 2.4, 1.5, 4);
          break;
        case 'boltTurned':
          splash(event.x, event.z, 0.7, 3.6, 1.2, 4);
          break;
        case 'parry':
          splash(event.x, event.z, 1.1, 4.4, 1.3, 4);
          break;
        case 'returnEnd':
          if (event.hit) splash(event.x, event.z, 0.8, 3, 1.2, 4);
          break;
        case 'crescent':
          splash(event.x, event.z, 1, 5, 1.1, 4);
          break;
        case 'relic':
          splash(event.x, event.z, 1.4, 5, 1.8, 3);
          break;
        case 'recallCleave':
          splash(event.x, event.z, 1.1, 6, 1.1, 3);
          break;
        case 'wheelForm':
        case 'wheelRelease':
          splash(event.x, event.z, 1.2, 6, 1.4, 3);
          break;
        case 'wheelTurn':
          splash(event.x, event.z, 0.5, 4, 1.1, 4);
          break;
        case 'skyfall':
        case 'boltCaught':
          splash(event.x, event.z, 1.5, 6, 1.8, 3);
          break;
        case 'grasp':
        case 'dredge':
        case 'myriad':
          splash(event.x, event.z, 1.1, 4, 1.6, 4);
          break;
        case 'myriadRise':
        case 'myriadFall':
          splash(event.x, event.z, event.type === 'myriadFall' ? 3.4 : 2, 7, 2.4, 2);
          break;
        case 'hit':
          if (event.source === 'myriad' && !event.crit) splash(event.x, event.z, 0.5, 2.4, 0.9, 5);
          break;
        case 'splash':
          splash(event.x, event.z, 1.5 * event.size, 5, 1.8, 3);
          break;
        case 'jet':
          splash(event.x + Math.sin(event.facing) * event.length * 0.5, event.z + Math.cos(event.facing) * event.length * 0.5, 1.1, 6, 1.4, 3);
          break;
        case 'artDraw':
        case 'groundImpact':
          splash(event.x, event.z, 1.2, 5, 1.6, 3);
          break;
        case 'collide':
          splash(event.x, event.z, 0.8, 3 + event.count, 1.3, 4);
          break;
        case 'bambooRise':
          splash(event.x, event.z, 0.45, 2.4, 1, 5);
          break;
        case 'bambooFall':
          for (const share of [0.3, 0.75]) splash(event.x + Math.sin(event.heading) * event.length * share, event.z + Math.cos(event.heading) * event.length * share, 0.8, 3, 1.2, 4);
          break;
        case 'lash':
          for (const share of [0.45, 0.9]) splash(event.x + Math.sin(event.facing) * event.length * share, event.z + Math.cos(event.facing) * event.length * share, 0.8, 3.4, 1.1, 4);
          break;
        case 'mazeRise':
          splash(event.x, event.z, 1.2, 7, 1.8, 3);
          break;
        case 'shadeBurst':
        case 'foxFound':
          splash(event.x, event.z, 1.5, 5, 1.6, 3);
          break;
        case 'poleStrike':
          splash(event.x, event.z, 1.2, 4.6, 1.4, 4);
          break;
        case 'crash':
        case 'slip':
          splash(event.x, event.z, 0.5, 2.4, 1.4, 4);
          break;
        case 'enemySpawn':
          if (event.kind === 'gate') splash(event.x, event.z, 2.4, 4, 2.4, 3);
          else if (event.kind !== 'spider') splash(event.x, event.z, 0.8, 1.8, 1.8, 5);
          break;
        case 'kill':
          splash(event.x, event.z, 0.6, 2.2, 1.4);
          break;
        case 'bladeLaunch':
          splash(anchors.root.x, anchors.root.z, 0.2, 2.6, 0.7);
          break;
        default:
          break;
      }
    },
    update(frame: FrameInfo, sim: Readonly<SimState>) {
      if (!arena) return;
      const { anchors, giant } = arena;
      const cached = env.iceLut && ctx.quality.level !== 'high';
      if (cached !== !!sites.value) {
        if (cached) {
          sites.value = iceSites();
          material.defines.ICE_TABLE = '';
        } else {
          sites.value?.dispose();
          sites.value = null;
          delete material.defines.ICE_TABLE;
        }
        material.needsUpdate = true;
      }
      since+=frame.dt;
      fast=!!sim.boss || sim.player.action==='dash' || sim.player.action==='issen' || sim.projectiles.length>0;
      if (frame.dt || frame.simDt) reflected = false;
      const { player } = sim;
      const still = sim.fox?.still ?? 0;
      // In the maze the mirror goes from bank to bank, so that no stone lies where somebody ought to be seen in it.
      const tried = sim.ordeal !== null && sim.ordeal.phase !== 'passes';
      swell(frame.simDt, sim.dragon !== null || still > 0 || tried, sim.fox ? HUSHED : sim.ordeal ? TRIED : FLOOD);
      const site = sim.workshop?.site;
      const tint = material.uniforms.uWorkshopWater.value as Vector4;
      if (site === 'paper') tint.set(.52,.59,1.08,.92);
      else if (site === 'kiln') tint.set(1.08,.46,.43,.88);
      else if (site === 'puppet') tint.set(.34,.65,.94,.96);
      else if (site === 'drum') tint.set(.81,.63,.45,.93);
      else tint.set(1,1,1,0);
      material.uniforms.uMill.value = Number(site === 'paper');
      material.uniforms.uInk.value = 1 - INK.eclipse * palette.eclipse;
      sheet.scale.set(site === 'paper' ? .91 : site === 'puppet' ? .61 : 1, 1, site === 'paper' ? 1.48 : site === 'puppet' ? .61 : 1);
      if (site === 'paper' || site === 'puppet') {
        // Just the hole above the old dais. Leave the tide and actors alone.
        sheet.visible = true;
        sheet.position.y = .012;
      }
      breakIce(frame.simDt, sim.giant !== null);
      env.uniforms.uHoles.value.forEach((value, i) => {
        const broken = sim.holes[i];
        if (broken) value.set(broken.x, broken.z, broken.radius, openness(broken) * Math.min(1, broken.age / OPENS));
        else value.w = 0;
      });
      material.uniforms.uStill.value = Math.max(MathUtils.smoothstep(still, 0, 1), env.uniforms.uHeaven.value * TRIED_CALM);
      const speed = Math.hypot(player.vx, player.vz);
      if (player.action === 'run' && speed > 1) {
        stride += speed * frame.simDt;
        if (stride > 1.5) {
          stride = 0;
          splash(anchors.root.x, anchors.root.z, 0.34, 1.35, 1.2, 9);
        }
      }
      if (dashTrail > 0) {
        dashTrail -= frame.simDt;
        stride += frame.simDt;
        if (stride > 0.05) {
          stride = 0;
          splash(anchors.root.x, anchors.root.z, 0.4, 1.8, 0.9, 8);
        }
      }
      furrow += frame.simDt;
      if (furrow > 0.09) {
        furrow = 0;
        if (player.action === 'ride') {
          // Two lines of ripples that part behind the blade.
          const { headX, headZ } = sim.ride;
          wake = wake === 1 ? -1 : 1;
          splash(anchors.root.x - headX * 0.6 + headZ * wake * 0.45, anchors.root.z - headZ * 0.6 - headX * wake * 0.45, 0.6, 2.6, 1.2, 6);
        }
        for (const { x, z } of sim.crescents) splash(x, z, 0.55, 2.6, 1.2, 6);
        for (const { x, z, dirX, dirZ, run } of sim.ridges) splash(x + dirX * run, z + dirZ * run, 0.8, 3, 1.5, 4);
        for (const { x, z, anim, attack, kind } of sim.enemies) {
          if (anim === 'attack' && attack === 'rush') splash(x, z, 0.6, 2.8, 1.2, 6);
          else if (kind === 'dragon' && anim !== 'death') splash(x, z, 0.7, 2.6, 1.3, 5);
          else if (kind === 'mada' && anim === 'move') splash(x, z, 0.35, 1.8, 1.2, 7);
          else if (kind === 'giant' && anim !== 'death') {
            // Around his waist, and wherever a hand lies in the water.
            const about = [{ x: GIANT.home.x, y: 0, z: GIANT.home.z + 0.4 }, ...giant.palms];
            wades = (wades + 1) % about.length;
            const part = about[wades];
            if (part.y < 0.9) splash(part.x, part.z, wades === 0 ? 0.32 : 0.4, 2, 1.4, 6);
          }
        }
      }
      if (sim.ferry && sim.ferry.waits <= 0) {
        // The bow parts the water, now to the left and now to the right, and the hull closes it again behind.
        parted += frame.foeDt;
        if (parted > 0.42) {
          parted = 0;
          keel = (keel + 1) % 3;
          const { x, z, facing } = sim.ferry;
          const along = keel === 2 ? -3.6 : 3.3;
          const aside = keel === 2 ? 0 : 0.35 - 0.7 * keel;
          splash(x + Math.sin(facing) * along + Math.cos(facing) * aside, z + Math.cos(facing) * along - Math.sin(facing) * aside, keel === 2 ? 0.3 : 0.42, 1.7, 1.5, 6);
        }
      }
      updateRipples(frame.dt);
      if (!env.inkFlow || sim.tick===0) wet = 0;
      for (let i=0;i<wet;i++) strokes[i].z += frame.simDt * .72;
      while (wet && strokes[wet-1].z >= 1) wet--;
      material.uniforms.uBrushes.value = wet;
    },
    beforeRender() {
      if (ctx.quality.reflection > 0) renderReflection();
    },
    setQuality(quality) {
      since=Infinity; reflected = false;
      const on = quality.reflection > 0;
      if (on === 'REFLECT' in material.defines) return;
      if (on) material.defines.REFLECT = '';
      else {
        delete material.defines.REFLECT;
        // Three lazily allocates it again on the next reflected frame.
        target.dispose();
      }
      material.needsUpdate = true;
    },
    dispose() {
      water.removeFromParent();
      sheet.removeFromParent();
      sites.value?.dispose();
      sheet.geometry.dispose();
      material.dispose();
      target.dispose();
    },
  };
}
