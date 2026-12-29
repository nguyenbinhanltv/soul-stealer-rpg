import type { MouseEvent, PointerEvent, TouchEvent } from 'react';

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

/**
 * Handlers for a button that acts as the finger or the mouse goes down on it, and goes on for as long as it is held:
 * waiting for a click would cost a dash its timing. `onTap` is for whoever can click but not hold.
 */
export function hold(onPress: () => void, onRelease?: () => void, onTap = onPress) {
  return {
    onPointerDown(event: PointerEvent<HTMLElement>) {
      if (event.button) return;
      event.currentTarget.setPointerCapture(event.pointerId);
      onPress();
    },
    onLostPointerCapture: onRelease,
    onClick: (event: MouseEvent) => event.detail === 0 && onTap(),
  };
}
