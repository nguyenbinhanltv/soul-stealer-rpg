/** The keys of a fight, as a row of hexagons, and the count of what still has to rest. */
import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { secondsLeft } from '../format';

/** Nothing once it can be used again. */
export function Cool({ seconds, says, writes = String }: { seconds: number; says: (left: string) => string; writes?: (left: number) => string }) {
  if (seconds <= 0) return null;
  const left = writes(secondsLeft(seconds));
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
  /** No clock runs for it: something else is missing. */
  lacks?: boolean;
  /** How long it still rests, over the sign. */
  cool?: ReactNode;
  /** Lies round the hexagon, outside what is clipped to it. */
  rings?: ReactNode;
}

export function Hex({ label, icon, hint, ready = true, lacks = false, cool, rings, ...button }: HexProps) {
  return (
    <button aria-label={label} title={label} data-ringed={!!rings || undefined} {...button}>
      {rings}
      <span className="hub-hex" data-ready={ready} data-lacks={lacks || undefined}>
        {icon}
        {cool}
      </span>
      <span className="hub-key">
        {hint} <span className="hub-sr">{label}</span>
      </span>
    </button>
  );
}
