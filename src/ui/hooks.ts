import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type RefObject } from 'react';
import { useHud } from './store';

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

/** Something that is kept in this browser. It is read again whenever the account has been heard of, because that may have
 * put something else in its place while the screen was open. */
export function useSaved<T>(read: () => T): [saved: T, set: (saved: T) => void] {
  const tower = useHud((s) => s.tower);
  const [last, setLast] = useState(() => ({ saved: read(), tower }));
  if (last.tower !== tower) setLast({ saved: read(), tower });
  return [last.saved, (saved) => setLast({ saved, tower })];
}

/** A value as it was while the screen that shows it was open. It goes on showing that until it has faded out. */
export function useWhileOpen<T>(open: boolean, value: T): T {
  const last = useRef(value);
  if (open) last.current = value;
  return last.current;
}

/** What is less than this is a bar of the browser, not a keyboard. */
const KEYBOARD = 80;

/** How much of the page the on-screen keyboard covers from below. A page that is pinched larger has none. */
export function keyboardInset(height: number, view: Pick<VisualViewport, 'height' | 'offsetTop' | 'scale'>): number {
  if (view.scale > 1.01) return 0;
  const covered = Math.round(height - view.height - view.offsetTop);
  return covered > KEYBOARD ? covered : 0;
}

/** Lets the styles make room for the keyboard, and keeps the field that is typed in at the top of its list. */
export function useKeyboardInset(): void {
  useEffect(() => {
    const view = window.visualViewport;
    if (!view) return;
    const page = document.documentElement;
    const fit = (event?: Event) => {
      const inset = keyboardInset(window.innerHeight, view);
      page.style.setProperty('--keyboard', inset + 'px');
      page.toggleAttribute('data-keyboard', inset > 0);
      const field = document.activeElement;
      const list = field instanceof HTMLInputElement && field.closest('.settings__list');
      // Whoever moves the page about with a finger is not pulled back.
      if (inset && list && event?.type !== 'scroll')
        list.scrollTop += field.getBoundingClientRect().top - list.getBoundingClientRect().top - 4;
    };
    fit();
    view.addEventListener('resize', fit);
    view.addEventListener('scroll', fit);
    document.addEventListener('focusin', fit);
    return () => {
      view.removeEventListener('resize', fit);
      view.removeEventListener('scroll', fit);
      document.removeEventListener('focusin', fit);
      page.style.removeProperty('--keyboard');
      page.removeAttribute('data-keyboard');
    };
  }, []);
}

/** Moves focus to an element as soon as it becomes active, so keys act on what is on screen. */
export function useFocusWhen(active: boolean, target: RefObject<HTMLElement | null>): void {
  useEffect(() => {
    if (active) target.current?.focus({ preventScroll: true });
  }, [active, target]);
}
