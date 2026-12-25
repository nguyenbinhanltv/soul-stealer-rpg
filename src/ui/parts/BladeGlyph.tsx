/** The sign of a flying blade: its outline in the form that it has at its tier, point up. */
import type { BladeArchetype, BladeTier } from '../../game/types';
import { GLYPHS } from './glyphs';

/** Tiers 1 and 2 have the first form, 3 and 4 the second, and the last tier the third. */
const formOf = (tier: BladeTier) => (tier <= 2 ? 0 : tier <= 4 ? 1 : 2);

export function BladeGlyph({ archetype, tier }: { archetype: BladeArchetype; tier: BladeTier }) {
  const { body, detail } = GLYPHS[archetype][formOf(tier)];
  return (
    <svg className="glyph" viewBox="0 0 32 88" aria-hidden="true">
      <path className="glyph__body" d={body} />
      <path className="glyph__detail" d={detail} />
    </svg>
  );
}
