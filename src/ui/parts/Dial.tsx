/** The circle in the upper right corner. It opens the map, and each mode puts into it what he has to find his way by. */
import type { ReactNode } from 'react';
import { Mark } from './Mark';
import { tap } from './tap';

interface DialProps {
  /** What this corner is, and what pressing the circle does. */
  label: string;
  opens: string;
  open(): void;
  /** The key that does the same. */
  hint?: ReactNode;
  /** Where he is, over the circle. */
  place?: ReactNode;
  children: ReactNode;
}

export function Dial({ label, opens, open, hint, place, children }: DialProps) {
  return (
    <nav className="quick hub-map" aria-label={label}>
      <button aria-label={opens} {...tap(open)}>
        {place ? (
          <span className="wave__title">
            {hint}
            {place} <Mark of="full" />
          </span>
        ) : (
          hint
        )}
        {children}
      </button>
    </nav>
  );
}
