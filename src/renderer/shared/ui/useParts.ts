// A long list drawn in parts while its box is scrolled.
// Purpose: `useParts` gives how many rows to draw and the `onScroll` of the box.
// Does NOT: virtualise (drawn rows stay in the page) or know what a row is.
// Owner layer: renderer/shared/ui. Why: a total of several offices has hundreds of rows; an Atom cannot draw them at once.
// Covering test: test/office-row-calendar.test.ts.
import { useState, type UIEvent } from 'react';

/**
 * `step` rows, then `step` more each time the box is scrolled near its end, and always at least `need` rows.
 * No `step` = all rows and no scroll handler.
 */
export function useParts(total: number, step?: number, need = 0) {
  const [n, setN] = useState(step ?? 0);
  // why during render: a row that is asked for must be in the page in the same commit
  if (step && need > n) setN(need + step);
  const onScroll = (e: UIEvent<HTMLElement>) => {
    const box = e.currentTarget;
    if (step && n < total && box.scrollTop + box.clientHeight > box.scrollHeight - box.clientHeight) setN(n + step);
  };
  return { count: step ? n : total, onScroll: step ? onScroll : undefined };
}
