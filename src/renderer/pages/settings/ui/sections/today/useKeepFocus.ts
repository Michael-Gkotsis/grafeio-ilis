// Focus stays on the pressed move button after the list is drawn again.
//
// Purpose: `useKeepFocus`: a press keeps the button, and when the order changes the focus goes back to it (a moved row
//   loses the focus in the browser), or to the other arrow when it is greyed at an end.
// Does NOT: move anything.
// Owner layer: renderer/pages/settings. Why: the arrows work without a mouse only when the focus stays.
// Covering test: test/today-board-screen.test.ts.
import { useLayoutEffect, useRef } from 'react';

/** @param order - changes when the list is in another order */
export function useKeepFocus(order: string) {
  const pressed = useRef<HTMLButtonElement | null>(null);
  useLayoutEffect(() => {
    const button = pressed.current;
    if (!button) return;
    pressed.current = null;
    const to = button.disabled
      ? button.parentElement?.querySelector<HTMLButtonElement>('button[data-move]:not([disabled])')
      : button;
    to?.focus();
  }, [order]);
  return (button: HTMLButtonElement) => {
    pressed.current = button;
  };
}
