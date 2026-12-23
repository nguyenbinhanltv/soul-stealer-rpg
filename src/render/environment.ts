/** The current season as numbers: blends palettes over time and feeds the shared shader uniforms. */
import { Color, Vector3, Vector4, type DataTexture, type IUniform } from 'three';
import type { BiomeId } from '../game/types';
import { createNoiseTexture } from './noise';
import { PALETTES, type BiomePalette } from './palette';

/** Height of the pond surface. The dais and slabs the ronin walks on sit at 0. */
export const WATER_LEVEL = -0.06;

const TRANSITION = 1.8;

/** Local lights every stylised surface and the water react to: the lanterns first, then short flashes. */
export const LANTERN_LIGHTS = 8;
export const FLASH_LIGHTS = 4;
export const LOCAL_LIGHTS = LANTERN_LIGHTS + FLASH_LIGHTS;

function copyPalette(from: BiomePalette): BiomePalette {
  const out = { ...from } as Record<string, unknown>;
  for (const [key, value] of Object.entries(from)) {
    out[key] = value instanceof Color || value instanceof Vector3 ? value.clone() : value;
  }
  return out as unknown as BiomePalette;
}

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
  uSnow: IUniform<number>;
  uRimColor: IUniform<Color>;
  /** xz: wind direction times strength; y: current gust 0..1. */
  uWind: IUniform<Vector3>;
  uWaterLevel: IUniform<number>;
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
  /** Season being left, and how far the change has come (1 = settled). */
  previous: BiomeId;
  blend = 1;
  /** Asked for while another change was still under way. */
  private queued: BiomeId | null = null;

  private readonly from: BiomePalette;
  private readonly flashes: Flash[] = Array.from({ length: FLASH_LIGHTS }, () => ({ color: new Color(), strength: 0, life: 1, left: 0 }));

  constructor(biome: BiomeId) {
    this.biome = biome;
    this.previous = biome;
    this.palette = copyPalette(PALETTES[biome]);
    this.from = copyPalette(PALETTES[biome]);
    this.uniforms = {
      uTime: { value: 0 },
      uSnow: { value: this.palette.snow },
      uRimColor: { value: this.palette.rim },
      uWind: { value: new Vector3() },
      uWaterLevel: { value: WATER_LEVEL },
      uNoise: { value: createNoiseTexture() },
      uLightPosition: { value: Array.from({ length: LOCAL_LIGHTS }, () => new Vector4(0, -100, 0, 1)) },
      uLightColor: { value: Array.from({ length: LOCAL_LIGHTS }, () => new Color(0, 0, 0)) },
    };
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

  /** Fades to a season. A change already under way hurries to its end first, so nothing jumps. */
  setBiome(biome: BiomeId): void {
    if (this.blend < 1) {
      this.queued = biome;
      return;
    }
    if (biome === this.biome) return;
    blendPalette(this.from, this.palette, this.palette, 0);
    this.previous = this.biome;
    this.biome = biome;
    this.blend = 0;
  }

  /** `pace` is how fast wind, water and whatever falls move: less than 1 in still water. */
  update(dt: number, pace = 1): void {
    if (this.blend < 1) {
      this.blend = Math.min(1, this.blend + (dt / TRANSITION) * (this.queued ? 3 : 1));
      const t = this.blend * this.blend * (3 - 2 * this.blend);
      blendPalette(this.palette, this.from, PALETTES[this.biome], t);
      if (this.blend === 1 && this.queued) {
        const next = this.queued;
        this.queued = null;
        this.setBiome(next);
      }
    }
    const u = this.uniforms;
    u.uTime.value += dt * pace;
    u.uSnow.value = this.palette.snow;
    const t = u.uTime.value;
    const gust = 0.5 + 0.5 * Math.sin(t * 0.37) * Math.sin(t * 0.83 + 1.7);
    const strength = this.palette.wind * (0.55 + 0.9 * gust);
    u.uWind.value.set(strength * 0.86, gust, strength * 0.51);
    for (let i = 0; i < FLASH_LIGHTS; i++) {
      const f = this.flashes[i];
      f.left = Math.max(0, f.left - dt);
      const fade = f.left / f.life;
      u.uLightColor.value[LANTERN_LIGHTS + i].copy(f.color).multiplyScalar(f.strength * fade * fade);
    }
  }

  dispose(): void {
    this.uniforms.uNoise.value.dispose();
  }
}
