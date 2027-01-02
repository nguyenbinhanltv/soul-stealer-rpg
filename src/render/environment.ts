/** The current season as numbers: blends palettes over time and feeds the shared shader uniforms. */
import { Color, MathUtils, Vector2, Vector3, Vector4, type DataTexture, type IUniform } from 'three';
import { flags } from '../flags';
import { ICE } from '../game/config';
import type { BiomeId, OmenId } from '../game/types';
import { Air } from './air';
import { KeptShadow } from './keptShadow';
import { createNoiseTexture } from './noise';
import { paletteOf, type BiomePalette } from './palette';
import { SeasonLight } from './season';

/** Height of the pond surface. The dais and slabs the ronin walks on sit at 0. */
export const WATER_LEVEL = -0.06;

/**
 * A season arrives as a front of wind that runs outwards from one place. Behind
 * it the pond is in the new season already, ahead of it still in the old one,
 * while the light changes over the whole of it. `gust` is how hard it blows.
 */
const PASSAGE = { seconds: 3.3, gust: 1 };
const CHANGE = { seconds: 2.2, gust: 0.6 };
/** Metres it runs, which takes it past the last tree from anywhere on the pond, and the place it counts as gone. */
const FRONT = { from: -2, reach: 52, gone: 1e4 };
/** How much stronger the wind blows meanwhile, and how strong the wind of autumn is. */
const GUST_WIND = 1.6;
const GALE_WIND = 2.1;
/** Metres a second at which leaves in the air fly with it. */
const BLOWN = 6.5;

/**
 * The clouds of an ordeal wind up about an eye, which the pond mirrors right behind him, see the camera.
 * `heavenAt`: how much of the sky in this direction belongs to them, and how bright they are there.
 */
export const HEAVEN_GLSL = /* glsl */ `
uniform float uHeaven; // 0..1 heaven tries him
const vec3 EYE = vec3(0.0, 0.6649, -0.7469);

vec2 heavenAt(vec3 d) {
  vec3 aside = vec3(-1.0, 0.0, 0.0);
  vec2 q = vec2(dot(d, aside), dot(d, cross(EYE, aside))) / max(0.2, 1.0 + dot(d, EYE)) * 2.0;
  float far = length(q);
  // The turn goes round a whole number of times, so the arms close.
  float turn = atan(q.y, q.x) * 0.15915;
  float winds = log(far + 0.03);
  float tuft = textureLod(uNoise, vec2(turn * 2.0 + winds * 0.5 + uTime * 0.05, winds * 0.24 + uTime * 0.02), 0.0).r;
  float shred = textureLod(uNoise, vec2(turn * 6.0 + winds * 1.5 + uTime * 0.11, winds * 0.7 + uTime * 0.05), 0.0).r;
  float arm = 0.5 + 0.5 * cos(6.28318 * (turn * 3.0 + winds * 0.85 + uTime * 0.07) + (tuft - 0.5) * 7.0);
  // Dark in the middle; the clouds that stand round it catch what light there is.
  float open = smoothstep(0.03, 0.2, far + (shred - 0.5) * 0.08);
  float walls = smoothstep(0.30, 0.86, arm * 0.5 + tuft * 0.45 + shred * 0.28) * open * (0.45 + 1.1 * exp(-far * 2.4));
  return vec2(uHeaven * exp(-far * far * 0.5), walls);
}

/** Whatever the season, they are the colour of slate. */
vec3 slate(vec3 light) {
  return mix(light, vec3(0.80, 0.90, 1.12) * dot(light, vec3(0.3, 0.5, 0.2)), 0.62);
}
`;

/** Metres on which the light around a fight that is set apart from its surroundings goes out. */
export const HUSH_FADES = 5;

/** For shaders with the uniforms of the environment. */
export const HUSH_GLSL = /* glsl */ `
uniform vec4 uHush; // a fight: x, z, metres from there that stay as they are, and how much of the light is gone beyond
/** What is left of the light of sun, moon and sky at a place. Lamps burn on. */
float hushAt(vec2 p) { return 1.0 - uHush.w * smoothstep(0.0, 1.0, (length(p - uHush.xy) - uHush.z) * ${(1 / HUSH_FADES).toFixed(4)}); }
`;

/** For shaders with `uNoise` and the uniforms of the environment. Everything on the ground tells the season from here. */
export const SEASON_GLSL = /* glsl */ `
uniform vec4 uFront; // centre, radius, strength of the gust
uniform vec2 uSnow;  // ahead of the front, and behind it
uniform vec2 uRain;  // the same
/** Metres by which the front has passed a place; negative ahead of it. */
float passed(vec2 p) { return uFront.z - length(p - uFront.xy); }
/** 0 where the old season still lies, 1 where the new one has come. */
float season(vec2 p) {
  if (uFront.z > 999.0) return 1.0;
  return smoothstep(0.0, 1.8, passed(p) + (textureLod(uNoise, p * 0.09, 0.0).r - 0.5) * 6.0);
}
float snowAt(vec2 p) { return uSnow.x == uSnow.y ? uSnow.y : mix(uSnow.x, uSnow.y, season(p)); }
float rainAt(vec2 p) { return uRain.x == uRain.y ? uRain.y : mix(uRain.x, uRain.y, season(p)); }
`;

/** Local lights every stylised surface and the water react to: the lanterns first, then short flashes. */
export const LANTERN_LIGHTS = 8;
export const FLASH_LIGHTS = 4;
export const LOCAL_LIGHTS = LANTERN_LIGHTS + FLASH_LIGHTS;

function blendPalette(out: BiomePalette, a: BiomePalette, b: BiomePalette, t: number): void {
  const o = out as unknown as Record<string, unknown>;
  const from = a as unknown as Record<string, unknown>;
  const to = b as unknown as Record<string, unknown>;
  for (const key of Object.keys(from)) {
    const value = o[key];
    if (value instanceof Color) value.lerpColors(from[key] as Color, to[key] as Color, t);
    else if (value instanceof Vector3) value.lerpVectors(from[key] as Vector3, to[key] as Vector3, t).normalize();
    else o[key] = (from[key] as number) + ((to[key] as number) - (from[key] as number)) * t;
  }
}

export interface EnvironmentUniforms {
  [name: string]: IUniform;
  uTime: IUniform<number>;
  /** Snow ahead of the front, and behind it. */
  uSnow: IUniform<Vector2>;
  /** Rain, the same way. */
  uRain: IUniform<Vector2>;
  /** xy: where the season set out from (x, z); z: how far it has come; w: strength of the gust. */
  uFront: IUniform<Vector4>;
  uRimColor: IUniform<Color>;
  /** How brightly lightning lights up the whole sky, 0 to 1. */
  uGlare: IUniform<number>;
  /** How far the clouds have closed over an ordeal, 0 to 1. */
  uHeaven: IUniform<number>;
  /** The moon or the sun as the pond shows it: where it stands, and its light. */
  uDiscAt: IUniform<Vector4>;
  uDiscLight: IUniform<Vector4>;
  /** xz: wind direction times strength; y: current gust 0..1. */
  uWind: IUniform<Vector3>;
  /** Metres by which the wind of autumn has carried everything light so far, along x and z. */
  uBlown: IUniform<Vector2>;
  uWaterLevel: IUniform<number>;
  /** Holes in the ice of winter: x, z, radius, and how far open each of them is, 0 to 1. */
  uHoles: IUniform<Vector4[]>;
  uNoise: IUniform<DataTexture>;
  /** xyz position, w reach in metres. */
  uLightPosition: IUniform<Vector4[]>;
  /** Colour times strength; black when unused. */
  uLightColor: IUniform<Color[]>;
}

interface Flash {
  color: Color;
  strength: number;
  life: number;
  left: number;
}

export class Environment {
  /** Live palette. Read it every frame; its colours are blended in place. */
  readonly palette: BiomePalette;
  /** Shared by reference with every stylised material. */
  readonly uniforms: EnvironmentUniforms;
  biome: BiomeId;
  omen: OmenId | null = null;
  /** Season being left, and how far the change has come (1 = settled). */
  previous: BiomeId;
  blend = 1;
  /** What lies ahead of the front, and behind it. Their colours are replaced in place. */
  readonly before: BiomePalette;
  readonly after: BiomePalette;
  /** Share of the glare that is let through; the app lowers it for people who prefer reduced motion. */
  glareScale = 1;
  accents = false;
  patterns = false;
  drawVolumes = false;
  finisher = false;
  silkHits: Readonly<Record<'slash' | 'pierce' | 'crush', number>> | null = null;
  temporal = false;
  distantLod = false;
  inkFlow = false;
  ghost?: {x:number;z:number;facing:number};
  weather = false;
  iceLut = false;
  staticShadows = false;
  adaptiveMirror = false;
  /** The light of the sky and the mist of the season, for the scenery that has them. */
  readonly season?: SeasonLight;
  /** The gusts that bend whatever grows there. */
  readonly air?: Air;
  /** The shadow of its set, for the scenery that keeps one. */
  readonly kept?: KeptShadow;
  /** The wind of autumn: its direction on the ground times its force. Set by whatever draws it. */
  readonly gale = new Vector2();
  private pace = CHANGE;
  /** Asked for while another change was still under way. */
  private queued: Parameters<Environment['setBiome']> | null = null;

  private readonly flashes: Flash[] = Array.from({ length: FLASH_LIGHTS }, () => ({ color: new Color(), strength: 0, life: 1, left: 0 }));

  /** `open`: nothing there mirrors the sky, as the map of the Tower does, so that share of its light is counted in. */
  constructor(biome: BiomeId, open = false, scenery = flags.scenery) {
    this.biome = biome;
    this.previous = biome;
    this.palette = paletteOf(biome, null);
    this.before = paletteOf(biome, null);
    this.after = paletteOf(biome, null);
    this.uniforms = {
      uTime: { value: 0 },
      uSnow: { value: new Vector2().setScalar(this.palette.snow) },
      uRain: { value: new Vector2() },
      uFront: { value: new Vector4(0, 0, FRONT.gone, 0) },
      uRimColor: { value: this.palette.rim },
      uGlare: { value: 0 },
      uHeaven: { value: 0 },
      // three's Vector4 begins with w = 1, and that would be night everywhere.
      uHush: { value: new Vector4(0, 0, 0, 0) },
      // The moon or the sun as the pond shows it, see `world/moonpath.ts`. Nothing of it while nobody says where it stands.
      uDiscAt: { value: new Vector4(0, 1, 0, 1) },
      uDiscLight: { value: new Vector4(0, 0, 0, 0) },
      uWind: { value: new Vector3() },
      uBlown: { value: new Vector2() },
      uWaterLevel: { value: WATER_LEVEL },
      uHoles: { value: Array.from({ length: ICE.hole.most }, () => new Vector4()) },
      uNoise: { value: createNoiseTexture() },
      uLightPosition: { value: Array.from({ length: LOCAL_LIGHTS }, () => new Vector4(0, -100, 0, 1)) },
      uLightColor: { value: Array.from({ length: LOCAL_LIGHTS }, () => new Color(0, 0, 0)) },
    };
    if (!scenery) return;
    this.season = new SeasonLight(biome, open);
    this.air = new Air();
    this.kept = new KeptShadow();
    Object.assign(this.uniforms, this.season.uniforms, this.air.uniforms, this.kept.uniforms);
  }

  /** Lights the surroundings for a moment. Strength 1 is a lantern, 3 a heavy blow. */
  flash(x: number, y: number, z: number, color: Color, strength: number, seconds: number, reach = 5): void {
    // Reuse the slot that is closest to going dark.
    let slot = 0;
    for (let i = 1; i < FLASH_LIGHTS; i++) if (this.flashes[i].left < this.flashes[slot].left) slot = i;
    const f = this.flashes[slot];
    f.color.copy(color);
    f.strength = strength;
    f.life = f.left = seconds;
    this.uniforms.uLightPosition.value[LANTERN_LIGHTS + slot].set(x, y, z, reach);
  }

  /** Sends a season out from (x, z). A change already under way hurries to its end first, so nothing jumps. */
  setBiome(biome: BiomeId, x = 0, z = 0, passage = false, omen: OmenId | null = null): void {
    if (this.blend < 1) {
      this.queued = [biome, x, z, passage, omen];
      return;
    }
    if (biome === this.biome && omen === this.omen) return;
    blendPalette(this.before, this.palette, this.palette, 0);
    const next = paletteOf(biome, omen);
    blendPalette(this.after, next, next, 0);
    this.season?.turn(biome, omen);
    this.previous = this.biome;
    this.biome = biome;
    this.omen = omen;
    this.blend = 0;
    this.pace = passage ? PASSAGE : CHANGE;
    this.uniforms.uFront.value.set(x, z, FRONT.from, 0);
  }

  /** Leaves and flowers change places. Under a new omen alone they stay as they are. */
  get turning(): boolean {
    return this.blend < 1 && this.biome !== this.previous;
  }

  /** Lightning lights up the sky and everything under it. */
  glare(strength: number): void {
    const { uGlare } = this.uniforms;
    uGlare.value = Math.max(uGlare.value, strength * this.glareScale);
  }

  /** Metres by which the front has passed a place; negative ahead of it. */
  passed(x: number, z: number): number {
    const front = this.uniforms.uFront.value;
    return front.z - Math.hypot(x - front.x, z - front.y);
  }

  /** How hard the front blows at a place, 0 to 1. */
  gustAt(x: number, z: number): number {
    const passed = this.passed(x, z);
    return this.uniforms.uFront.value.w * Math.exp(-passed * passed * 0.06);
  }

  /** `pace` is how fast wind, water and whatever falls move: less than 1 in still water. */
  update(dt: number, pace = 1): void {
    if (this.blend < 1) {
      this.blend = Math.min(1, this.blend + (dt / this.pace.seconds) * (this.queued ? 3 : 1));
      const come = MathUtils.smoothstep(this.blend, 0.04, 0.86);
      blendPalette(this.palette, this.before, this.after, come);
      this.season?.blend(come);
      if (this.blend === 1 && this.queued) {
        const next = this.queued;
        this.queued = null;
        this.setBiome(...next);
      }
    }
    this.season?.update();
    const u = this.uniforms;
    this.moveFront(u.uFront.value);
    u.uTime.value += dt * pace;
    u.uSnow.value.set(this.before.snow, this.after.snow);
    u.uRain.value.set(this.before.rain, this.after.rain);
    u.uGlare.value *= Math.exp(-9 * dt);
    const t = u.uTime.value;
    const gust = 0.5 + 0.5 * Math.sin(t * 0.37) * Math.sin(t * 0.83 + 1.7);
    const strength = this.palette.wind * (0.55 + 0.9 * gust) + GUST_WIND * u.uFront.value.w;
    // It has a direction of its own, and nothing else blows beside it.
    const { gale } = this;
    const force = Math.min(1, gale.length());
    u.uWind.value.set(strength * 0.86 * (1 - force) + gale.x * GALE_WIND, Math.max(gust, force), strength * 0.51 * (1 - force) + gale.y * GALE_WIND);
    u.uBlown.value.addScaledVector(gale, BLOWN * dt * pace);
    this.air?.update(u.uWind.value, dt * pace);
    for (let i = 0; i < FLASH_LIGHTS; i++) {
      const f = this.flashes[i];
      f.left = Math.max(0, f.left - dt);
      const fade = f.left / f.life;
      u.uLightColor.value[LANTERN_LIGHTS + i].copy(f.color).multiplyScalar(f.strength * fade * fade);
    }
  }

  /** It sets out slowly and gathers speed, and the gust dies away with it. */
  private moveFront(front: Vector4): void {
    const t = this.blend;
    if (t === 1) {
      front.z = FRONT.gone;
      front.w = 0;
      return;
    }
    front.z = MathUtils.lerp(FRONT.from, FRONT.reach, t * (0.4 + 0.6 * t));
    front.w = this.pace.gust * MathUtils.smoothstep(t, 0, 0.12) * (1 - MathUtils.smoothstep(t, 0.55, 1));
  }

  dispose(): void {
    this.kept?.dispose();
    this.uniforms.uNoise.value.dispose();
  }
}
