/** The caps of a gamepad's buttons, with the names its maker gives them. */
import type { PadBrand, PadButton } from '../../engine/gamepad';
import { useT } from '../../i18n/useT';
import type { ModeId } from '../../modes';

export type PadPart = PadButton | 'stick';

const NAMES: Record<PadBrand, Partial<Record<PadButton, string>>> = {
  xbox: { south: 'A', east: 'B', west: 'X', north: 'Y', l1: 'LB', r1: 'RB', l2: 'LT', r2: 'RT', l3: 'LS', r3: 'RS', select: 'View', start: 'Menu' },
  playstation: { south: 'Cross', east: 'Circle', west: 'Square', north: 'Triangle', l1: 'L1', r1: 'R1', l2: 'L2', r2: 'R2', l3: 'L3', r3: 'R3', select: 'Create', start: 'Options' },
};

/** The same as a word in a line. */
export const padName = (brand: PadBrand, part: PadButton): string => NAMES[brand][part] ?? '';

/** Sony draws shapes instead of letters, here on a 12-unit grid. */
const SHAPES: Partial<Record<PadPart, string>> = {
  south: 'M2.500 2.500L9.500 9.500M9.500 2.500L2.500 9.500',
  east: 'M6 1.800A4.200 4.200 0 1 1 6 10.200A4.200 4.200 0 1 1 6 1.800Z',
  west: 'M2.300 2.300H9.700V9.700H2.300Z',
  north: 'M6 1.800L10.500 9.500H1.500Z',
};

export function PadKey({ brand, part, mode = 'tower' }: { brand: PadBrand; part: PadPart; mode?: ModeId }) {
  const t = useT(mode);
  const name = part === 'stick' ? t('common.stick') : NAMES[brand][part];
  const shape = brand === 'playstation' ? SHAPES[part] : undefined;
  return (
    <kbd className="key key--pad" aria-label={shape && name}>
      {shape ? (
        <svg viewBox="0 0 12 12" aria-hidden="true">
          <path d={shape} />
        </svg>
      ) : (
        name
      )}
    </kbd>
  );
}
