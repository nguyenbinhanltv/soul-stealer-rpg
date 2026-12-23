/** Art direction: one palette per season, plus the colours that never change. */
import { Color, Vector3 } from 'three';
import type { BiomeId, BladeTier, BlessingId, EliteTrait } from '../game/types';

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
  /** 0..1 snow gathered on upward faces. */
  snow: number;
  wind: number;
  exposure: number;
  /** Colour grade: added to shadows, multiplied into highlights. */
  shadowTint: Color;
  highlightTint: Color;
}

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
    snow: 0,
    wind: 0.5,
    exposure: 1.05,
    shadowTint: c('#04090f'),
    highlightTint: c('#fff4f2'),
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
    snow: 0,
    wind: 0.9,
    exposure: 1.0,
    shadowTint: c('#0c0406'),
    highlightTint: c('#fff0e2'),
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
    snow: 1,
    wind: 0.35,
    exposure: 0.95,
    shadowTint: c('#050a12'),
    highlightTint: c('#f3f8ff'),
  },
};

/** Souls and everything the player's blades do reads cold; everything hostile reads hot. */
export const SOUL_COLOR = c('#5ff0ff');
export const HOSTILE_COLOR = c('#ff3a1f');
export const SLASH_COLOR = c('#e8fbff');

/** Hostile, so all of them are warm: the gold of a shield, an ember about to burst, the rose at the hem of a shadow. */
export const TRAIT_COLORS: Record<EliteTrait, Color> = { aegis: c('#ffc25a'), volatile: c('#ff7420'), shade: c('#ff2a78') };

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
};

/** Glow of a flying blade by tier, index 0 unused. */
export const TIER_COLORS: readonly Color[] = [
  c('#000000'),
  c('#9fc6d6'),
  c('#4fe0c0'),
  c('#4aa8ff'),
  c('#a86bff'),
  // Gold, not red: red means danger.
  c('#ffb52e'),
];
/** HDR strength of that glow. Above 1 blooms. */
export const TIER_GLOW: readonly number[] = [0, 1.6, 2.4, 3.2, 4.2, 5.5];

export const tierColor = (tier: BladeTier) => TIER_COLORS[tier];
