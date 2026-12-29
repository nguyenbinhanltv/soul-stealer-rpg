/** The keys of a fight, as a row of hexagons, and the count of what still has to rest. */
import type { ButtonHTMLAttributes, ReactNode } from 'react';

/** Whole seconds, and tenths for the last one. */
export const secondsLeft = (seconds: number): number => (seconds >= 1 ? Math.ceil(seconds - 1e-9) : Math.ceil(10 * seconds - 1e-9) / 10);

/** Nothing once it can be used again. */
export function Cool({ seconds, says }: { seconds: number; says: (left: number) => string }) {
  if (seconds <= 0) return null;
  const left = secondsLeft(seconds);
  return (
    <span className="hub-cool" aria-label={says(left)}>
      {left}
    </span>
  );
}

interface HexProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children' | 'title'> {
  label: string;
  icon: ReactNode;
  /** The key cap under it. */
  hint: ReactNode;
  ready?: boolean;
  /** How long it still rests, over the sign. */
  cool?: ReactNode;
  /** Lies round the hexagon, outside what is clipped to it. */
  rings?: ReactNode;
}

export function Hex({ label, icon, hint, ready = true, cool, rings, ...button }: HexProps) {
  return (
    <button aria-label={label} title={label} {...button}>
      {rings}
      <span className="hub-hex" data-ready={ready}>
        {icon}
        {cool}
      </span>
      <span className="hub-key">
        {hint} <span className="hub-sr">{label}</span>
      </span>
    </button>
  );
}
