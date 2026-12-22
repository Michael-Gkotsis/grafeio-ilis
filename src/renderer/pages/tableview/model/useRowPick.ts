// «Διάλεξε γραμμές…»: the tick boxes beside the row names.
//
// Purpose: `useRowPick(key)` = whether the boxes show, which rows are ticked, and Shift+click ranges.
// Does NOT: hide anything (the dock does, through model/edit.ts).
// Owner layer: renderer/pages/tableview. Why: the table and the dock both read it; it ends when the view or the kind
//   of the rows changes (`key`).
// Covering test: test/tableview-headmenu.test.ts.
import { useRef, useState } from 'react';

interface Kept {
  key: string;
  ticked: ReadonlySet<string>;
}

/** The ticks of one table. */
export interface RowPick {
  /** null = no tick boxes. */
  ticked: ReadonlySet<string> | null;
  start: () => void;
  stop: () => void;
  /** @param order - the keys in the order of the screen, for Shift+click */
  toggle: (row: string, shift: boolean, order: string[]) => void;
}

/** @param key - the view and the row kind */
export function useRowPick(key: string): RowPick {
  const [kept, setKept] = useState<Kept | null>(null);
  const last = useRef('');
  const ticked = kept?.key === key ? kept.ticked : null;
  return {
    ticked,
    start: () => {
      last.current = '';
      setKept({ key, ticked: new Set() });
    },
    stop: () => setKept(null),
    toggle: (row, shift, order) => {
      const from = shift ? order.indexOf(last.current) : -1;
      const to = order.indexOf(row);
      const range = from < 0 ? [row] : order.slice(Math.min(from, to), Math.max(from, to) + 1);
      const on = !ticked?.has(row);
      last.current = row;
      setKept((was) => {
        const next = new Set(was?.ticked);
        for (const k of range) on ? next.add(k) : next.delete(k);
        return { key, ticked: next };
      });
    },
  };
}
