import type { MouseEvent, PointerEvent } from 'react';

const lastTouchByKey = new Map<string, number>();

/**
 * Fires immediately on touch/pen pointerdown (even while other fingers hold joysticks/pedals)
 * and suppresses the trailing synthetic click event on mobile WebViews so toggles never double-fire.
 * Desktop mouse clicks and keyboard activations (Enter/Space) continue to work normally.
 */
export function fastTapProps(key: string, fn: () => void) {
  return {
    onPointerDown: (e: PointerEvent<HTMLElement>) => {
      e.stopPropagation();
      if (e.pointerType !== 'mouse') {
        lastTouchByKey.set(key, performance.now());
        fn();
      }
    },
    onClick: (e: MouseEvent<HTMLElement>) => {
      e.stopPropagation();
      const last = lastTouchByKey.get(key) ?? 0;
      if (performance.now() - last < 700) return;
      fn();
    },
  };
}
