// The height of the list and the card of «Οχήματα»: what is left of the window below the lines above them.
// Purpose: `useListHeight`: a ref for the box of list and card and its height in px, measured after each draw and on a resize.
// Does NOT: draw anything. Before the box is in the page (the first draw and server tests) it gives a plain value.
// Owner layer: renderer/pages/vehicles. Why: the page has no height of its own, so a percentage cannot keep the list and the
//   card inside the window; only they scroll (the same way as the table of «Όπλα»).
// Covering test: test/oximata-redesign.test.ts (the SSR draw).
import { useEffect, useLayoutEffect, useRef, useState } from 'react';

/** The room under the box. */
const GAP = 12;
const MIN_H = 240;

/** @returns `ref` for the box and its `height` */
export function useListHeight() {
  const ref = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState(430);
  const measure = () => {
    const el = ref.current;
    if (!el) return;
    const top = el.getBoundingClientRect().top + window.scrollY;
    const h = Math.max(MIN_H, Math.floor(window.innerHeight - top - GAP));
    setHeight((old) => (Math.abs(old - h) > 1 ? h : old));
  };
  useLayoutEffect(measure);
  useEffect(() => {
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, []);
  return { ref, height };
}
