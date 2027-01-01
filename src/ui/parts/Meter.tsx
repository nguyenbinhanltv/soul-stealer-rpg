/** Bars. They slide instead of resizing, so a change costs no layout. */
import { useLayoutEffect, useRef } from 'react';
import { clamp01 } from '../format';
import { REDUCED_MOTION } from '../hooks';

const slide = (fraction: number) => `translateX(${(clamp01(fraction) - 1) * 100}%)`;

interface MeterProps {
  label: string;
  /** 0..1 */
  value: number;
  /** The value in words, for screen readers. */
  text: string;
  className?: string;
  /** Leaves recently lost value visible for a moment. */
  trail?: boolean;
  /** Lights up whatever it gains at one stroke. */
  gains?: boolean;
}

export function Meter({ label, value, text, className = '', trail = false, gains = false }: MeterProps) {
  return (
    <div
      className={`meter ${className}`}
      role="meter"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(clamp01(value) * 100)}
      aria-valuetext={text}
    >
      {trail && <Trail value={value} />}
      <span className="meter__fill" style={{ transform: slide(value) }} />
      {gains && <Gain value={value} />}
    </div>
  );
}

interface Fall {
  from: number;
  to: number;
  animation: Animation;
}

/** Where a fall has got to; its easing is already part of `progress`. */
function heightOf({ from, to, animation }: Fall): number {
  return from + (to - from) * (animation.effect?.getComputedTiming().progress ?? 1);
}

/**
 * The part just lost. Every new hit starts it again from where it stood, while
 * healing leaves it alone: a plain CSS transition would restart on both and
 * hang in place for as long as souls keep healing.
 */
function Trail({ value }: { value: number }) {
  const bar = useRef<HTMLSpanElement>(null);
  const previous = useRef(value);
  const fall = useRef<Fall | null>(null);

  useLayoutEffect(() => {
    const before = previous.current;
    previous.current = value;
    if (!bar.current || value >= before) return;
    const from = Math.max(before, fall.current ? heightOf(fall.current) : 0);
    fall.current?.animation.cancel();
    const animation = bar.current.animate([{ transform: slide(from) }, { transform: slide(value) }], {
      delay: 380,
      duration: matchMedia(REDUCED_MOTION).matches ? 1 : 620,
      easing: 'cubic-bezier(0.5, 0, 0.2, 1)',
      fill: 'both',
    });
    fall.current = { from, to: value, animation };
  }, [value]);

  return <span ref={bar} className="meter__trail" />;
}

/** Less than this share of a bar at one stroke is a trickle. */
const STROKE = 0.03;
/** Whether that much is worth lighting up. A bar that was empty is filled for whoever comes next, and nobody has won it back. */
export const isGain = (before: number, now: number): boolean => before > 0 && clamp01(now) - before >= STROKE;

/** The part just won. It is there at once, glows, and becomes like the rest. */
function Gain({ value }: { value: number }) {
  const bar = useRef<HTMLSpanElement>(null);
  const previous = useRef(value);

  useLayoutEffect(() => {
    const before = previous.current;
    previous.current = value;
    if (!bar.current || !isGain(before, value)) return;
    const transform = `translateX(${clamp01(before) * 100}%) scaleX(${clamp01(value) - clamp01(before)})`;
    bar.current.animate([{ transform, opacity: 1 }, { transform, opacity: 1, offset: 0.35 }, { transform, opacity: 0 }], { duration: 1100, easing: 'ease-out' });
  }, [value]);

  return <span ref={bar} className="meter__gain" />;
}
