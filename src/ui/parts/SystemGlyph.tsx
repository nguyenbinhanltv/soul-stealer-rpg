import type { Family } from '../../world/build';
import type { Calling } from '../../world/callings';

/** What the other callings carry instead of a blade, in the same frame as a blade's glyph. */
const MARKS: Record<Exclude<Calling, 'sword'>, Record<Family, { body: string; detail: string }>> = {
  fist: {
    // Many light blows, one over the other.
    slash: {
      body: 'M2 33C7 21 17 12 31 10C25 21 15 30 2 33ZM2 55C7 43 17 34 31 32C25 43 15 52 2 55ZM2 77C7 65 17 56 31 54C25 65 15 74 2 77Z',
      detail: '',
    },
    // One long blow with its point ahead of it.
    pierce: {
      body: 'M16 4L21 36L17.600 84H14.400L11 36ZM5.500 40L8 54L6.300 76H4.700L3 54ZM26.500 40L29 54L27.300 76H25.700L24 54Z',
      detail: 'M16 20L17.600 38L16 62L14.400 38Z',
    },
    // A block that breaks.
    crush: {
      body: 'M15 12L29 22L30 44L18 58L4 50L2 27ZM7 60L15 63L10 72ZM20 64L28 57L27 69ZM15 74L21 72L19 82Z',
      detail: 'M15 12L13 27L20 36L14 46L18 58L17.500 46L24 36L17 26Z',
    },
  },
  // Three rings on the ground, seen from above, by what goes round in them.
  seal: {
    slash: {
      body: 'M16 28A16 16 0 1 0 16.010 28ZM16 31A13 13 0 1 1 15.990 31ZM7 47C9 39 17 35 25 38C19 40 14 43 7 47ZM25 41C23 49 15 53 7 50C13 48 18 45 25 41Z',
      detail: '',
    },
    pierce: {
      body: 'M16 28A16 16 0 1 0 16.010 28ZM16 31A13 13 0 1 1 15.990 31ZM19 33L9 46H15L12 55L23 42H17Z',
      detail: '',
    },
    crush: {
      body: 'M16 28A16 16 0 1 0 16.010 28ZM16 31A13 13 0 1 1 15.990 31ZM16 35L25 44L16 53L7 44Z',
      detail: 'M16 35L14.500 43L18 46L16 53L19.500 45.500L16.500 42.500Z',
    },
  },
};
export function SystemGlyph({ calling, family }: { calling: Exclude<Calling, 'sword'>; family: Family }) {
  const { body, detail } = MARKS[calling][family];
  return (
    <svg className="glyph" viewBox="0 0 32 88" aria-hidden="true">
      <path className="glyph__body" d={body} fillRule="evenodd" />
      {detail && <path className="glyph__detail" d={detail} />}
    </svg>
  );
}
