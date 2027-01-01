// Έντυπα › form page, «Στήλες»: which column of the open table is open, and if the list «+ Πρόσθεσε στήλη» shows.
// Purpose: `useColsView`, `ColsView`.
// Does NOT: change the columns (ui/build/ColsEditor.tsx does, through the setters of the builder).
// Owner layer: renderer/pages/reports. Why: the step and the paper pane both read it (the paper marks the open
//   column, a press on the paper opens a column), so it lives with the page and not inside the list.
// Covering test: test/reports-cols-step.test.ts.
import { useState } from 'react';

/** What «Στήλες» shows now. */
export interface ColsView {
  /** The open column from 0; -1 = all rows are closed. */
  open: number;
  /** The list «+ Πρόσθεσε στήλη» takes the place of the step. */
  add: boolean;
  /** What the last press in that list did, in words ('' = nothing yet). */
  said: string;
  /** What the user looks for in that list. */
  q: string;
  /** Opens a column; -1 closes all. */
  openCol: (i: number) => void;
  setAdd: (on: boolean) => void;
  /** The list goes away and column (or row) `i` is the open one. */
  back: (i: number) => void;
  setQ: (q: string) => void;
  /** A column was added from the list: it is the open one, and the line under the list says it. */
  added: (i: number, said: string) => void;
}

const NONE = { open: -1, add: false, said: '', q: '' };

/**
 * The view of «Στήλες». `key` names what is on view (the step, the table): when it changes, every row is closed again
 * and the list is gone, so a column index never points into another table.
 */
export function useColsView(key: string): ColsView {
  const [st, setSt] = useState({ key, ...NONE });
  const cur = st.key === key ? st : { key, ...NONE };
  return {
    open: cur.open,
    add: cur.add,
    said: cur.said,
    q: cur.q,
    openCol: (open) => setSt({ ...cur, open }),
    setAdd: (add) => setSt({ ...cur, add, said: '', q: '' }),
    back: (open) => setSt({ ...cur, ...NONE, open }),
    setQ: (q) => setSt({ ...cur, q }),
    added: (open, said) => setSt({ ...cur, open, said }),
  };
}
