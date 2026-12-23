// The width of a box of a card, followed when the window changes.
//
// Purpose: `useWidth(ref)` = the inner width in px; 0 before it is measured and in tests.
// Does NOT: measure heights.
// Owner layer: renderer/pages/tableview.
// Covering test: test/tableview-today-screen.test.ts (the cards mount with no ResizeObserver).
import { useLayoutEffect, useState, type RefObject } from 'react';

/** The width of the box of `ref`. */
export function useWidth(ref: RefObject<HTMLElement | null>): number {
  const [width, setWidth] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => setWidth(el.clientWidth);
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const seen = new ResizeObserver(measure);
    seen.observe(el);
    return () => seen.disconnect();
  }, []);
  return width;
}
