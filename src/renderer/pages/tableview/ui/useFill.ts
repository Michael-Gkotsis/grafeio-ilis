// The page fills the window: the table box takes what the other parts leave.
//
// Purpose: `useFill()` = a ref for the root; it sets `--tv-h` to the room from the top of the page to the window edge.
// Does NOT: scroll anything.
// Owner layer: renderer/pages/tableview.
// Why: the height above the page (top bar, office banner) is not fixed, so CSS alone cannot know it.
// Covering test: test/tableview-screen.test.ts (the screen mounts with no ResizeObserver).
import { useEffect, useRef } from 'react';

/** Room left under the dock, px. */
const UNDER = 10;
/** The page is never lower than this: a very small window scrolls instead. */
const MIN = 420;

/** The ref of the root element of the page. */
export function useFill() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => {
      const top = el.getBoundingClientRect().top + window.scrollY;
      el.style.setProperty('--tv-h', Math.max(MIN, window.innerHeight - top - UNDER) + 'px');
    };
    measure();
    window.addEventListener('resize', measure);
    // why the parent: an office banner above the page appears after the first draw
    const seen = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure);
    if (seen && el.parentElement) seen.observe(el.parentElement);
    return () => {
      window.removeEventListener('resize', measure);
      seen?.disconnect();
    };
  }, []);
  return ref;
}
