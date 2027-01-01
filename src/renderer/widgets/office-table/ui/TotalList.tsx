// The list of a read-only page of several offices: a table in a box of its own, drawn in parts.
//
// Purpose: `TotalList` draws the rows the page gives (60 at first, 60 more near the end of the box).
// Does NOT: filter, sort or know what a row is (the page does).
// Owner layer: renderer/widgets/office-table. Why: «Υπηρεσίες» and «Εξοδούχοι» of a total have hundreds of rows; an Atom
//   cannot draw them at once.
// Covering test: test/office-guard-outs.test.ts.
import type { ReactNode } from 'react';
import { useParts } from '../../../shared/ui';

const STEP = 60;

export interface TotalRow {
  key: string;
  /** One for each heading. */
  cells: ReactNode[];
}

export interface TotalListProps {
  heads: string[];
  rows: TotalRow[];
  /** What the box says with no rows. */
  empty: string;
  /** How many rows are drawn at first and added each time. */
  step?: number;
}

/** Give it a `key` that changes with the day and the filter, so the box starts again at the top. */
export function TotalList({ heads, rows, empty, step = STEP }: TotalListProps) {
  const parts = useParts(rows.length, step);
  if (!rows.length) return <div className="totallist totallist--empty empty">{empty}</div>;
  return (
    <div className="totallist" onScroll={parts.onScroll}>
      <table className="totallist__table">
        <thead>
          <tr>
            {heads.map((h) => (
              <th key={h} scope="col">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.slice(0, parts.count).map((r) => (
            <tr key={r.key}>
              {r.cells.map((c, i) => (
                // biome-ignore lint/suspicious/noArrayIndexKey: the columns are fixed
                <td key={i}>{c}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
