/** Art direction: one palette per season, plus the colours that never change. */
import { Color, Vector3 } from 'three';
import { flags } from '../flags';
import { BLADES, RIDE, TIER_SCALE } from '../game/config';
import type { BiomeId, BladeArchetype, BladeState, BladeTier, BlessingId, EliteTrait, OmenId } from '../game/types';
import { COOL } from './bed';

export interface BiomePalette {
  skyTop: Color;
  skyMid: Color;
  skyHorizon: Color;
  /** Disc in the sky: a pale moon or a low red sun. */
  disc: Color;
  fog: Color;
  fogDensity: number;
  /** Key light, and the direction from the ground towards it. */
  key: Color;
  keyIntensity: number;
  keyDirection: Vector3;
  hemiSky: Color;
  hemiGround: Color;
  hemiIntensity: number;
  rim: Color;
  waterDeep: Color;
  waterShallow: Color;
  /** Two ends of the range leaves are tinted across. */
  leafA: Color;
  leafB: Color;
  lantern: Color;
  lanternIntensity: number;
  /** What glows in the air above the pond, and how much of it there is: embers, or fireflies. */
  mote: Color;
  motes: number;
  /** 0..1 snow gathered on upward faces. */
  snow: number;
  wind: number;
  exposure: number;
  /** Colour grade: added to shadows, multiplied into highlights. */
  shadowTint: Color;
  highlightTint: Color;
  /** Size of the disc in the sky, 1 on an ordinary night, and 0..1 how far it is covered. */
  moon: number;
  eclipse: number;
  /** 0..1 how much of the sky is overcast, and how hard it rains. */
  clouds: number;
  rain: number;
}

/** A sky without any sign in it. */
const QUIET = { moon: 1, eclipse: 0, clouds: 0, rain: 0 } as const;

const c = (hex: string, k = 1) => new Color(hex).multiplyScalar(k);
const dir = (x: number, y: number, z: number) => new Vector3(x, y, z).normalize();

export const PALETTES: Record<BiomeId, BiomePalette> = {
  // Blue hour under the blossoms: cool teal shadow, warm pink horizon.
  spring: {
    skyTop: c('#0b1626'),
    skyMid: c('#2b4058'),
    skyHorizon: c('#c98f9f'),
    disc: c('#ffe9e0'),
    fog: c('#33465a'),
    fogDensity: 0.017,
    key: c('#ffdcca'),
    keyIntensity: 3.1,
    keyDirection: dir(-6, 11, 5),
    hemiSky: c('#9db8da'),
    hemiGround: c('#2a2c33'),
    hemiIntensity: 1.0,
    rim: c('#ffc9da'),
    waterDeep: c('#071820'),
    waterShallow: c('#1d4a52'),
    leafA: c('#f08fb0'),
    leafB: c('#ffd9e2'),
    lantern: c('#ffc27a'),
    lanternIntensity: 1,
    mote: c('#ffc27a'),
    motes: 1,
    snow: 0,
    wind: 0.5,
    exposure: 1.05,
    shadowTint: c('#04090f'),
    highlightTint: c('#fff4f2'),
    ...QUIET,
  },
  // The hour after the rain: willows in wet jade, a pale gold sky, and the first fireflies.
  summer: {
    skyTop: c('#0c3440'),
    skyMid: c('#4f9a92'),
    skyHorizon: c('#f1e0ae'),
    disc: c('#fff0bd'),
    fog: c('#447a70'),
    fogDensity: 0.017,
    key: c('#fff0cc'),
    keyIntensity: 3.2,
    keyDirection: dir(7, 10, 4),
    hemiSky: c('#a6e0d2'),
    hemiGround: c('#28301f'),
    hemiIntensity: 1.05,
    rim: c('#e4f0a0'),
    waterDeep: c('#051d1a'),
    waterShallow: c('#1d5646'),
    leafA: c('#47913f'),
    leafB: c('#e3ee92'),
    lantern: c('#ffc66c'),
    lanternIntensity: 1.05,
    mote: c('#d8ff5a'),
    motes: 2.6,
    snow: 0,
    wind: 0.6,
    exposure: 1.03,
    shadowTint: c('#030c0a'),
    highlightTint: c('#f5fff4'),
    ...QUIET,
  },
  // Ember dusk: crimson maples against a burnt sky.
  autumn: {
    skyTop: c('#140a12'),
    skyMid: c('#4b1d22'),
    skyHorizon: c('#e2813f'),
    disc: c('#ff9a55'),
    fog: c('#3d2022'),
    fogDensity: 0.019,
    key: c('#ffb06a'),
    keyIntensity: 3.0,
    keyDirection: dir(-8, 8, 3),
    hemiSky: c('#c98a78'),
    hemiGround: c('#1f1516'),
    hemiIntensity: 0.85,
    rim: c('#ff8f52'),
    waterDeep: c('#12080b'),
    waterShallow: c('#43211c'),
    leafA: c('#a80f1c'),
    leafB: c('#f0602c'),
    lantern: c('#ffa14e'),
    lanternIntensity: 1.15,
    mote: c('#ffa14e'),
    motes: 1,
    snow: 0,
    wind: 0.9,
    exposure: 1.0,
    shadowTint: c('#0c0406'),
    highlightTint: c('#fff0e2'),
    ...QUIET,
  },
  // Moonlit snow: near-monochrome, so the lanterns are the only warmth.
  winter: {
    skyTop: c('#060a13'),
    skyMid: c('#1b2a41'),
    skyHorizon: c('#7d97b8'),
    disc: c('#eef5ff'),
    fog: c('#4d6076'),
    fogDensity: 0.022,
    key: c('#cfe0ff'),
    keyIntensity: 2.5,
    keyDirection: dir(5, 11, 6),
    hemiSky: c('#a9c1ea'),
    hemiGround: c('#39414f'),
    hemiIntensity: 1.05,
    rim: c('#d5e6ff'),
    waterDeep: c('#0a1521'),
    waterShallow: c('#2c4a61'),
    leafA: c('#dfe9f5'),
    leafB: c('#ffffff'),
    lantern: c('#ffbe78'),
    lanternIntensity: 1.2,
    mote: c('#ffbe78'),
    motes: 0.3,
    snow: 1,
    wind: 0.35,
    exposure: 0.95,
    shadowTint: c('#050a12'),
    highlightTint: c('#f3f8ff'),
    ...QUIET,
  },
};

type KeysOf<T> = { [K in keyof BiomePalette]: BiomePalette[K] extends T ? K : never }[keyof BiomePalette];

/** What an omen does to the light of any season: it pulls colours towards its own, and scales or replaces numbers. */
interface Veil {
  share: number;
  colors: Partial<Record<KeysOf<Color>, Color>>;
  scale: Partial<Record<KeysOf<number>, number>>;
  set: Partial<Record<KeysOf<number>, number>>;
}

const VEILS: Record<OmenId, Veil> = {
  // Lead-grey cloud from rim to rim; the lanterns and the lightning are all the light there is.
  storm: {
    share: 0.8,
    colors: {
      skyTop: c('#05080d'), skyMid: c('#18212b'), skyHorizon: c('#46545f'), disc: c('#8fa3b5'), fog: c('#2b3742'),
      key: c('#a9bdd2'), hemiSky: c('#8298ad'), hemiGround: c('#22272e'), rim: c('#b9cfe6'),
      waterDeep: c('#050b10'), waterShallow: c('#1c343f'), shadowTint: c('#03070b'), highlightTint: c('#eef5ff'),
    },
    scale: { keyIntensity: 0.5, hemiIntensity: 0.95, fogDensity: 1.25, lanternIntensity: 1.15 },
    set: { clouds: 1, rain: 1, wind: 1.5 },
  },
  // The red lies in the sky, in the water and on every edge. The ground stays dusky, or warnings would drown in it.
  blood: {
    share: 0.8,
    colors: {
      skyTop: c('#12040a'), skyMid: c('#3a0a14'), skyHorizon: c('#a52a24'), disc: c('#ff2a12'), fog: c('#2c1420'),
      key: c('#ffb3a2'), hemiSky: c('#9c7c9c'), hemiGround: c('#241219'), rim: c('#ff4a36'),
      waterDeep: c('#10040a'), waterShallow: c('#3d1420'), shadowTint: c('#0a0208'), highlightTint: c('#ffece6'),
    },
    scale: { keyIntensity: 0.8, hemiIntensity: 0.85 },
    set: { moon: 3.2 },
  },
  // Almost no light but that of one lantern.
  eclipse: {
    share: 0.92,
    colors: {
      skyTop: c('#020308'), skyMid: c('#0a0f1c'), skyHorizon: c('#2a3550'), disc: c('#cfe0ff'), fog: c('#0d131f'),
      key: c('#93a8d8'), hemiSky: c('#5f74a6'), hemiGround: c('#11141d'), rim: c('#8fa9e0'),
      waterDeep: c('#02050a'), waterShallow: c('#0d1a28'), shadowTint: c('#02040a'), highlightTint: c('#eaf1ff'),
    },
    scale: { keyIntensity: 0.36, hemiIntensity: 0.55 },
    set: { moon: 2.6, eclipse: 1 },
  },
};

export function copyPalette(from: BiomePalette): BiomePalette {
  const out = { ...from } as Record<string, unknown>;
  for (const [key, value] of Object.entries(from)) {
    out[key] = value instanceof Color || value instanceof Vector3 ? value.clone() : value;
  }
  return out as unknown as BiomePalette;
}

/**
 * Dusk in autumn: the low sun stays warm, and what it does not reach takes the blue of the sky away from it. With shade as orange as the
 * light, stone, earth, leaves and figures were all one colour. `sun`: how much stronger it shines
 * for that while no omen stands in the sky. Under the red one a warning has nothing to spare.
 */
const DUSK: Partial<Record<BiomeId, { sun: number; colors: Partial<Record<KeysOf<Color>, Color>> }>> = {
  autumn: { sun: 1.15, colors: { key: c('#ffbd85'), hemiSky: c('#838ba9'), hemiGround: c('#151a27'), fog: c('#2b242d'), shadowTint: c('#05070f') } },
};

/** The light of a season under an omen, or under a quiet sky. */
export function paletteOf(biome: BiomeId, omen: OmenId | null): BiomePalette {
  const palette = copyPalette(PALETTES[biome]);
  const cool = flags.shallows && COOL[biome];
  if (cool) {
    palette.waterDeep.copy(cool.waterDeep);
    palette.waterShallow.copy(cool.waterShallow);
  }
  const dusk = flags.dusk && DUSK[biome];
  if (dusk) {
    for (const [key, color] of Object.entries(dusk.colors) as [KeysOf<Color>, Color][]) palette[key].copy(color);
    if (!omen) palette.keyIntensity *= dusk.sun;
  }
  if (!omen) return palette;
  const { share, colors, scale, set } = VEILS[omen];
  for (const [key, color] of Object.entries(colors) as [KeysOf<Color>, Color][]) palette[key].lerp(color, share);
  for (const [key, factor] of Object.entries(scale) as [KeysOf<number>, number][]) palette[key] *= factor;
  return Object.assign(palette, set);
}

/** Souls and everything the player's blades do reads cold; everything hostile reads hot. */
export const SOUL_COLOR = c('#5ff0ff');
export const HOSTILE_COLOR = c('#ff3a1f');
/** What burns on a foe while it does nothing to anybody: old bronze, so dull that nobody takes it for the yellow of a warning either. */
export const REST_COLOR = c('#b58a58');
/**
 * What warns him can be told from souls by everybody, but not from grass, moss and maples: to whoever cannot tell red
 * from green a vermilion strip is a dark one on dark stone. Yellow is brighter than any ground, and lies far from cyan
 * for every kind of eye.
 */
const WARNING = { vermilion: '#ff3a1f', yellow: '#ffe11f' } as const;
export type WarningColor = keyof typeof WARNING;

/** Everybody who shows something hostile looks at the same colour, so it changes for all of them at once. */
export const setWarning = (color: WarningColor): Color => HOSTILE_COLOR.set(WARNING[color]);
export const SLASH_COLOR = c('#e8fbff');

/** Hostile, so they are warm: the gold of a shield, an ember about to burst, the rose at the hem of a shadow. A shade of ink has a mask of bone. */
export const TRAIT_COLORS: Record<EliteTrait, Color> = { aegis: c('#ffc25a'), volatile: c('#ff7420'), shade: flags.savage ? c('#cfc2a0') : c('#ff2a78') };

/** Gifts are the ronin's, so all of them are cold: from jade over silver and blue to violet. */
export const BLESSING_COLORS: Record<BlessingId, Color> = {
  gale: c('#5cf0c0'),
  thunder: c('#7fa8ff'),
  moons: c('#cfe4ff'),
  mirror: c('#4fc4ff'),
  ember: c('#8a80ff'),
  lotus: c('#d08cff'),
  swords: c('#5ff0ff'),
  bones: c('#9fd8d0'),
  aftershock: c('#6fd6e8'),
  twinforce: c('#a8c8ff'),
  gather: c('#74e0b4'),
  eye: c('#bfe6cf'),
};

/** Lightning belongs to nobody, so it is neither cold nor warm. */
export const STORM_COLOR = c('#d9ccff');
/** The moon on those who are dead already: they belong to nobody, either. */
export const DEAD_COLOR = c('#b7c1cb');

/** The light of a flying blade tells its family: moon silver, the blue of a storm, deep jade. How far it has come shows in how much of it there is. */
export const FAMILY_COLORS: Record<BladeArchetype, Color> = { slash: c('#dcecff'), pierce: c('#5b9bff'), crush: c('#2fd08c') };
/** Only what belongs to the last tier is golden. Not red: red means danger. */
export const GOLD = c('#ffb52e');
/** HDR strength of a blade's light by tier, index 0 unused. Above 1 blooms. */
export const TIER_GLOW: readonly number[] = [0, 1.6, 2.4, 3.2, 4.2, 5.5];

/** The light of a whole formation is that of its best blade, mixed with the light of souls: `share` of it, and more as long as that blade is a plain one. */
export function lightOf(blades: readonly BladeState[], share: number, out: Color): Color {
  let best: BladeState | null = null;
  for (const blade of blades) if (!best || blade.tier > best.tier) best = blade;
  return out.copy(best ? FAMILY_COLORS[best.archetype] : SOUL_COLOR).lerp(SOUL_COLOR, best && best.tier > 1 ? share : 0.6);
}

/** Which of its three shapes a blade wears: it changes at the third and at the last tier. */
export const formOf = (tier: BladeTier) => (tier <= 2 ? 0 : tier <= 4 ? 1 : 2);

/** How much larger a blade stays while it shoots on without him. */
const SHOT = 1.35;

/** How large a blade is drawn: under his feet any of them is as long as he needs it. */
export function sizeOf({ archetype, phase, tier }: Pick<BladeState, 'archetype' | 'phase' | 'tier'>): number {
  if (phase === 'ride') return RIDE.length / BLADES[archetype].length;
  return TIER_SCALE[tier] * (phase === 'dart' ? SHOT : 1);
}
