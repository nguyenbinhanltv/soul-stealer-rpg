/**
 * What a season looks like, in the Tower and in the open world alike. Its colours are in palette.ts. Here is what
 * follows from them: the light that a surface gets from the whole sky, the mist on the ground, and the earth itself.
 */
import { Color, Vector2, Vector3, type IUniform } from 'three';
import type { BiomeId, OmenId } from '../game/types';
import type { QualityLevel } from './contracts';
import { SIMPLER } from './farShape';
import { paletteOf, type BiomePalette } from './palette';

/** How thickly mist lies over the ground, as a multiple of the haze in the air. */
const MIST: Record<BiomeId, number> = { spring: 4, summer: 2.6, autumn: 6, winter: 3 };

/** The earth where nothing is built: what it is like everywhere, where it lies dark, where it lives, and where it is worn. */
export const EARTH: Record<BiomeId, { base: string; dark: string; living: string; pale: string }> = {
  spring: { base: '#4a5354', dark: '#27323b', living: '#5f7362', pale: '#a18f94' },
  summer: { base: '#474f46', dark: '#252e2a', living: '#596648', pale: '#99997c' },
  autumn: { base: '#40444a', dark: '#23262c', living: '#595244', pale: '#8b8272' },
  winter: { base: '#526476', dark: '#2f3f51', living: '#8ea3b4', pale: '#c3d2de' },
};

/** Where in the open world a season begins, and the metres one has to go back before it ends again. */
const BORDER = { summer: -28, autumn: 20, stay: 4 };
/** The season of a place on the shore. Coming from `was`, one keeps it a little longer, so pacing across a path never changes it. */
export function seasonAt(x: number, z: number, was?: BiomeId): BiomeId {
  const { summer, autumn, stay } = BORDER;
  const more = (season: BiomeId) => (was === undefined ? 0 : was === season ? stay : -stay);
  if (x < summer + more('summer')) return 'summer';
  return z < autumn + more('autumn') ? 'autumn' : 'spring';
}

/**
 * Nine colours that say how much light comes from around any direction: a constant, three slopes and five curves
 * over the sphere (spherical harmonics), with the factors of `SKY_LIGHT_GLSL` already in them.
 */
export type SkyLight = readonly Vector3[];
export const SKY_LIGHT_GLSL = /* glsl */ `
uniform vec3 uSkyLight[9];
vec3 skyLight(vec3 n) {
  vec3 sum = uSkyLight[0] + uSkyLight[1] * n.y + uSkyLight[2] * n.z + uSkyLight[3] * n.x;
  sum += uSkyLight[4] * (n.x * n.y) + uSkyLight[5] * (n.y * n.z) + uSkyLight[6] * (3.0 * n.z * n.z - 1.0);
  return max(sum + uSkyLight[7] * (n.x * n.z) + uSkyLight[8] * (n.x * n.x - n.y * n.y), vec3(0.0));
}
`;
/** The nine shapes towards `d`, each with its factor squared: once for the sky it is taken from, once for the light it gives. */
const SHAPES: readonly ((d: Vector3) => number)[] = [
  () => 0.0795775,
  (d) => 0.238732 * d.y,
  (d) => 0.238732 * d.z,
  (d) => 0.238732 * d.x,
  (d) => 1.193662 * d.x * d.y,
  (d) => 1.193662 * d.y * d.z,
  (d) => 0.099472 * (3 * d.z * d.z - 1),
  (d) => 1.193662 * d.x * d.z,
  (d) => 0.298416 * (d.x * d.x - d.y * d.y),
];
/** How much of each a matt surface still sees, as it looks at half of the sky at once. */
const SOFT = [1, 2 / 3, 2 / 3, 2 / 3, 1 / 4, 1 / 4, 1 / 4, 1 / 4, 1 / 4];

const RINGS = 24;
/** The side of the skyline behind which the sun or the moon stands during play, see sky.ts. */
const LOW_SUN = new Vector3(-0.26, 0.12, -0.96).normalize();
/** Share of the light from above that has the colours of the real sky. The rest is the plain light of the palette. */
const FROM_SKY = 0.6;
/** What the map of the sky adds to that in the Tower, see reflections.ts. The open world has none, so it is counted in here. */
const MIRRORED = 0.42 * Math.PI;

const toVector = ({ r, g, b }: Color) => new Vector3(r, g, b);
const brightness = (v: Vector3) => 0.2126 * v.x + 0.7152 * v.y + 0.0722 * v.z;
const ease = (from: number, to: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - from) / (to - from)));
  return t * t * (3 - 2 * t);
};

export function lightTowards(light: SkyLight, n: Vector3, out = new Vector3()): Vector3 {
  const curves = [1, n.y, n.z, n.x, n.x * n.y, n.y * n.z, 3 * n.z * n.z - 1, n.x * n.z, n.x * n.x - n.y * n.y];
  out.setScalar(0);
  light.forEach((colour, i) => out.addScaledVector(colour, curves[i]));
  return out.set(Math.max(0, out.x), Math.max(0, out.y), Math.max(0, out.z));
}

/** The light of the sky over a palette. `open`: also what the map of the sky would add, where there is none. */
export function skyLightOf(palette: BiomePalette, open = false): SkyLight {
  const { skyTop, skyMid, skyHorizon, disc, hemiSky, hemiGround, hemiIntensity } = palette;
  const light = SHAPES.map(() => new Vector3());
  const d = new Vector3();
  const seen = new Color();
  const plain = toVector(hemiSky).multiplyScalar(hemiIntensity);
  const low = toVector(hemiGround).multiplyScalar(hemiIntensity);
  // The earth throws back what falls on it, in the same proportion as in the plain light.
  const above = toVector(skyHorizon).lerp(toVector(skyMid), 0.7);
  const earth = new Color().copy(hemiGround).multiplyScalar(brightness(above) / brightness(toVector(hemiSky)));
  for (let ring = 0; ring < RINGS; ring++) {
    const y = ((ring + 0.5) / RINGS) * 2 - 1;
    const around = Math.sqrt(1 - y * y);
    for (let i = 0; i < 2 * RINGS; i++) {
      const angle = ((i + 0.5) / RINGS) * Math.PI;
      d.set(Math.sin(angle) * around, y, Math.cos(angle) * around);
      if (y < 0) seen.copy(earth);
      else {
        seen.copy(skyHorizon).lerp(skyMid, ease(0, 0.26, y)).lerp(skyTop, ease(0.16, 0.85, y));
        const glow = Math.max(0, d.dot(LOW_SUN));
        seen.r += disc.r * glow ** 6 * 0.12;
        seen.g += disc.g * glow ** 6 * 0.12;
        seen.b += disc.b * glow ** 6 * 0.12;
      }
      // Every direction of the grid stands for the same share of the sphere.
      const share = (4 * Math.PI) / (2 * RINGS * RINGS);
      SHAPES.forEach((shape, k) => {
        const weight = shape(d) * SOFT[k] * share;
        light[k].x += seen.r * weight;
        light[k].y += seen.g * weight;
        light[k].z += seen.b * weight;
      });
    }
  }
  // On level ground it is the plain light still, so whatever is shown there reads as it did. Only the sides are new.
  const level = lightTowards(light, new Vector3(0, 1, 0)).addScalar(1e-4);
  level.set(plain.x / level.x, plain.y / level.y, plain.z / level.z).multiplyScalar(FROM_SKY).addScalar(open ? MIRRORED : 0);
  for (const colour of light) colour.multiply(level);
  light[0].addScaledVector(plain, (1 - FROM_SKY) / 2).addScaledVector(low, (1 - FROM_SKY) / 2);
  light[1].addScaledVector(plain, (1 - FROM_SKY) / 2).addScaledVector(low, (FROM_SKY - 1) / 2);
  return light;
}

/** What there is of all this at the moment. It passes from one season to the next together with the palette. */
export class SeasonLight {
  /** How thick the mist on the ground is. */
  mist = 0;
  /** Share of the light that gets through, or more than all of it while lightning strikes. */
  power = 1;
  readonly uniforms: { uSkyLight: IUniform<Float32Array>; uFine: IUniform<number>; uFar: IUniform<Vector2> } = {
    /** The nine colours one after the other. Three would make such a row out of vectors again for every material. */
    uSkyLight: { value: new Float32Array(SHAPES.length * 3) },
    /** 1 where there is time for the finest layer of every surface. */
    uFine: { value: 1 },
    /** Metres at which a simpler shape begins to take over, and at which it has. */
    uFar: { value: new Vector2(...SIMPLER.high) },
  };
  private readonly known = new Map<string, SkyLight>();
  private readonly now = SHAPES.map(() => new Vector3());
  private from = { sky: this.now as SkyLight, mist: 0 };
  private to = this.from;
  constructor(biome: BiomeId, private readonly open: boolean) {
    this.from = this.to = this.of(biome, null);
    this.blend(1);
  }
  private of(biome: BiomeId, omen: OmenId | null) {
    const name = `${biome} ${omen}`;
    let sky = this.known.get(name);
    if (!sky) this.known.set(name, (sky = skyLightOf(paletteOf(biome, omen), this.open)));
    return { sky, mist: MIST[biome] };
  }
  /** How finely all is drawn, and how far that goes. */
  drawAt(level: QualityLevel) {
    this.uniforms.uFine.value = level === 'low' ? 0 : 1;
    this.uniforms.uFar.value.set(...SIMPLER[level]);
  }
  /** Sets out from what there is now. */
  turn(biome: BiomeId, omen: OmenId | null) {
    this.from = { sky: this.now.map((colour) => colour.clone()), mist: this.mist };
    this.to = this.of(biome, omen);
  }
  blend(t: number) {
    const { from, to } = this;
    this.now.forEach((colour, i) => colour.lerpVectors(from.sky[i], to.sky[i], t));
    this.mist = from.mist + (to.mist - from.mist) * t;
  }
  update() {
    const { value } = this.uniforms.uSkyLight;
    this.now.forEach(({ x, y, z }, i) => {
      value[i * 3] = x * this.power;
      value[i * 3 + 1] = y * this.power;
      value[i * 3 + 2] = z * this.power;
    });
  }
}
