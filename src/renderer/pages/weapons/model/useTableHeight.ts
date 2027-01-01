// The height of the table of «Όπλα ανά άτομο»: what is left of the window between the lines above it and the bar.
// Purpose: `useTableHeight`: a ref for the table box and its height in px, measured after each draw and on a resize.
// Does NOT: draw anything. Before the box is in the page (the first draw and server tests) it gives a plain value.
// Owner layer: renderer/pages/weapons. Why: new look, step 1: 11 rows at 1366 x 698 whatever lines show above.
// Covering test: test/weapons-look-screen.test.ts (the SSR draw).
import { useEffect, useLayoutEffect, useRef, useState } from 'react';

const DOCK_H = 52;
/** The gap of `.wscreen` above the bar, and the border of the table box. */
const GAP = 10;
const MIN_H = 200;

/**
 * @param below px under the box: the bar by default; less on a tab that has no bar now
 * @returns `ref` for the box and `height` for the list, head included
 */
export function useTableHeight(below = DOCK_H) {
  const ref = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState(430);
  const measure = () => {
    const el = ref.current;
    if (!el) return;
    const top = el.getBoundingClientRect().top + window.scrollY;
    const h = Math.max(MIN_H, Math.floor(window.innerHeight - top - below - GAP));
    setHeight((old) => (Math.abs(old - h) > 1 ? h : old));
  };
  useLayoutEffect(measure);
  useEffect(() => {
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, []);
  return { ref, height };
}
