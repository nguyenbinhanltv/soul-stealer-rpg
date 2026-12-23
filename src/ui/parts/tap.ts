import type { TouchEvent } from 'react';

/**
 * Handlers for a button used during play. While one finger holds the stick, a tap with another gives
 * no click, so touches are answered as they end. That also cancels the click, so nothing happens twice.
 */
export function tap(act: () => void) {
  return {
    onClick: act,
    onTouchEnd(event: TouchEvent<HTMLElement>) {
      const { clientX: x, clientY: y } = event.changedTouches[0];
      const box = event.currentTarget.getBoundingClientRect();
      if (!event.cancelable) return;
      event.preventDefault();
      if (x >= box.left && x <= box.right && y >= box.top && y <= box.bottom) act();
    },
  };
}
