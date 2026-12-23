import { useCallback, useEffect, useState, useSyncExternalStore, type RefObject } from 'react';

export const REDUCED_MOTION = '(prefers-reduced-motion: reduce)';

export function useMediaQuery(query: string): boolean {
  const subscribe = useCallback(
    (notify: () => void) => {
      const list = matchMedia(query);
      list.addEventListener('change', notify);
      return () => list.removeEventListener('change', notify);
    },
    [query],
  );
  return useSyncExternalStore(subscribe, () => matchMedia(query).matches);
}

/**
 * Holds on to a value for a moment after it is gone, so whatever shows it can
 * fade out. While it lingers, `leaving` is true.
 */
export function useLinger<T>(value: T | null, ms: number): { shown: T | null; leaving: boolean } {
  const [last, setLast] = useState(value);
  if (value !== null && value !== last) setLast(value);
  useEffect(() => {
    if (value !== null || last === null) return;
    const timer = setTimeout(() => setLast(null), ms);
    return () => clearTimeout(timer);
  }, [value, last, ms]);
  return { shown: value ?? last, leaving: value === null && last !== null };
}

/** Moves focus to an element as soon as it becomes active, so keys act on what is on screen. */
export function useFocusWhen(active: boolean, target: RefObject<HTMLElement | null>): void {
  useEffect(() => {
    if (active) target.current?.focus({ preventScroll: true });
  }, [active, target]);
}
