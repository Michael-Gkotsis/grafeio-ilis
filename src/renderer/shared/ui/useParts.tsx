// A long list drawn in parts while its box is scrolled.
// Purpose: `useParts` gives how many rows to draw and the `onScroll` of the box; `RestRows` keeps the room of the others.
// Does NOT: virtualise (drawn rows stay in the page) or know what a row is.
// Owner layer: renderer/shared/ui. Why: a calendar has 31 cells for each of its hundreds of rows; an Atom cannot draw
//   them at once.
// Covering test: test/use-parts.test.ts, test/office-row-calendar.test.ts.
import { useEffect, useRef, useState, type UIEvent } from 'react';

// with no window (the tests that draw to text) a usual screen
const winPx = () => (typeof window === 'undefined' ? 800 : window.innerHeight);

/**
 * How many rows must be drawn when the box shows up to `endPx` of the list: one more window below it, in whole parts.
 * @param rowPx the height of a row; a real row may be taller, never much lower.
 */
export const partsTo = (endPx: number, windowPx: number, rowPx: number, step: number): number =>
  Math.ceil((endPx + windowPx) / rowPx / step) * step;

/**
 * `step` rows, then `step` more each time the box is scrolled near its end, and always at least `need` rows.
 * No `step` = all rows and no scroll handler. With `rowPx` the rows follow the scroll place, also after a jump, and
 * `rest` is the height of the rows that are not drawn: draw it with {@link RestRows}, so the scrollbar is the same as
 * with all rows.
 */
export function useParts(total: number, step?: number, need = 0, rowPx = 0) {
  const [n, setN] = useState(() => (step && rowPx ? partsTo(0, winPx(), rowPx, step) : (step ?? 0)));
  // why during render: a row that is asked for must be in the page in the same commit
  if (step && need > n) setN(need + step);
  const top = useRef(0);
  useEffect(() => {
    if (!step || !rowPx) return;
    // a bigger window (or smaller letters) shows more rows with no scroll
    const grow = () => setN((was) => Math.max(was, partsTo(top.current + winPx(), winPx(), rowPx, step)));
    window.addEventListener('resize', grow);
    return () => window.removeEventListener('resize', grow);
  }, [step, rowPx]);
  const onScroll = (e: UIEvent<HTMLElement>) => {
    const box = e.currentTarget;
    top.current = box.scrollTop;
    if (!step || n >= total) return;
    const end = box.scrollTop + box.clientHeight;
    if (rowPx) setN((was) => Math.max(was, partsTo(end, winPx(), rowPx, step)));
    else if (end > box.scrollHeight - box.clientHeight) setN(n + step);
  };
  const count = step ? n : total;
  return { count, onScroll: step ? onScroll : undefined, rest: Math.max(0, total - count) * rowPx };
}

/** The empty room under the drawn rows of a table with `cols` columns; nothing when all are drawn (`px` 0). */
export function RestRows({ px, cols }: { px: number; cols: number }) {
  if (!px) return null;
  return (
    <tbody aria-hidden="true">
      <tr>
        <td colSpan={cols} style={{ height: px }} />
      </tr>
    </tbody>
  );
}
