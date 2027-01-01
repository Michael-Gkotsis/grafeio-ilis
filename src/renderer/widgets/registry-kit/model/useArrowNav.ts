// ↑/↓ in a registry table: move the selection to the previous or next row and keep it in view.
// Purpose: `useArrowNav(rows, curKey, setSel, rowH, headH)` returns `{ body, curIn, go }`: `body` is the ref of the
//   scrolling table body, `curIn` the place of the selected row in `rows` (-1 = none), `go(i)` selects row `i`.
// Does NOT: draw anything or run when a field has the focus or a window is open (the arrow keys then belong to it).
// Owner layer: renderer/widgets/registry-kit. Why: ported from main (screens/assets.ts useArrowNav, #383): the register
//   of weapons and the vehicles move the same way; rows are fixed height, so the scroll position is a sum.
// Covering test: test/oplismos-redesign.test.ts, test/oximata-redesign.test.ts.
import { useCallback, useEffect, useRef } from 'react';
import type { AssetRow } from '../../../../core/assets/assets';
import { typingText } from '../../../shared/lib/typing';

/** ↑/↓ moves the selection when no field has the focus and no window is open. */
function useArrowKeys(go: (i: number) => void, at: number) {
  const goRef = useRef(go);
  goRef.current = go;
  const atRef = useRef(at);
  atRef.current = at;
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if ((e.key !== 'ArrowDown' && e.key !== 'ArrowUp') || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      if (atRef.current < 0) return;
      if (typingText(document.activeElement) || document.querySelector('.ui-overlay, .wpop, .ui-dd__pop')) return;
      e.preventDefault();
      goRef.current(atRef.current + (e.key === 'ArrowDown' ? 1 : -1));
    };
    document.addEventListener('keydown', h);
    return () => document.removeEventListener('keydown', h);
  }, []);
}

/** The hook. `rowH` and `headH` are the heights in px of a row and of the table head. */
export function useArrowNav(
  rows: AssetRow[],
  curKey: string | undefined,
  setSel: (key: string) => void,
  rowH: number,
  headH: number,
  /** Place of row `i` in a list that also has band rows (default `i`). */
  lineOf: (i: number) => number = (i) => i,
) {
  const body = useRef<HTMLDivElement>(null);
  const curIn = curKey ? rows.findIndex((r) => r.key === curKey) : -1;
  const go = useCallback(
    (i: number) => {
      const r = rows[i];
      if (!r) return;
      setSel(r.key);
      const el = body.current;
      if (!el) return;
      const top = lineOf(i) * rowH;
      const vis = el.clientHeight - headH;
      if (top < el.scrollTop) el.scrollTop = top;
      else if (top + rowH > el.scrollTop + vis) el.scrollTop = top + rowH - vis;
    },
    [rows, setSel, rowH, headH, lineOf],
  );
  useArrowKeys(go, curIn);
  return { body, curIn, go };
}
