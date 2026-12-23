/** Ink silhouettes of the three blade archetypes, tip up, after the models in blades.glb. */
import type { BladeArchetype } from '../../game/types';

/** Closed outlines, so a blade can be solid in the fan and hollow while it is away. */
const OUTLINES: Record<BladeArchetype, string> = {
  // Moon sabre: a crescent on a slim grip with a ring pommel.
  slash:
    'M6 3C25 10 36 37 19.500 60.500L23 61.800V64.200H17.700L17.400 77.400A4.200 4.200 0 1 1 14.600 77.400L14.300 64.200H9V61.800L13.300 60.500C19.500 42 18 19 6 3ZM16 79.400A2.100 2.100 0 1 0 16 83.600A2.100 2.100 0 1 0 16 79.400Z',
  // Thunder spear: a long needle rising from a winged guard.
  pierce:
    'M16 1L19.400 27V51L17.800 57.500L21 58L28.500 50.500L26.500 57L30 56.500L24 63L17.800 66V80L19.300 82L16 87L12.700 82L14.200 80V66L8 63L2 56.500L5.500 57L3.500 50.500L11 58L14.200 57.500L12.600 51V27Z',
  // Mountain breaker: a cleaver that flares from a narrow root to a slanted end.
  crush:
    'M4 3.500L28.500 13C31.500 29 29 38 24 45C21.800 49 21.300 54 21.300 59H26L24 64.500H18.300V78.500L20 81L16 86L12 81L13.700 78.500V64.500H8L6 59H10.300C9 40 5.500 22 4 3.500Z',
};

/** Lines drawn over the silhouette: they turn a flat shape into steel. */
const DETAILS: Record<BladeArchetype, string> = {
  slash: 'M13.800 13.500C23 26 25.600 42 18.300 56.500',
  pierce: 'M16 12V52',
  crush: 'M9.500 12C11 28 13.500 41 14 54M17.500 20V31M24.500 20V31M21 17V31M17.500 31H24.500',
};

export function BladeGlyph({ archetype }: { archetype: BladeArchetype }) {
  return (
    <svg className="glyph" viewBox="0 0 32 88" aria-hidden="true">
      <path className="glyph__body" fillRule="evenodd" d={OUTLINES[archetype]} />
      <path className="glyph__detail" d={DETAILS[archetype]} />
    </svg>
  );
}
