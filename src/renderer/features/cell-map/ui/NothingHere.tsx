// The button «Τίποτα σε αυτό το σετ» under the cell the user selected on the general Excel (PC.5b, mockup C11).
//
// Purpose: `NothingHere` shows the button when the selected cell is a seat of another set and the open set has nothing in its
//   row; it puts a `hide` change for the row (`RowOp` `hide`), so the row is hidden on the days of this set.
// Does NOT: decide when it shows (model/nothing.ts) or change the form (model/useRows.ts).
// Owner layer: renderer/features/cell-map.
// Why: without it the row of a service the set does not have prints empty on that set's paper.
// Covering test: test/pc5b-screen.test.ts.
import { refRC } from '../../../../core/excel-in/cellMapShift';
import { Button } from '../../../shared/ui';
import type { RowsProps } from '../model/rows';

/** Props of `NothingHere`. */
export interface NothingHereProps {
  refs: string[];
  rows?: RowsProps;
}

/** The button, or nothing. */
export function NothingHere({ refs, rows }: NothingHereProps) {
  const svc = refs.length === 1 ? rows?.nothing?.(refs[0]) : null;
  if (!rows || !svc) return null;
  const busy = rows.busy;
  return (
    <div className="cmap__acts">
      <Button
        size="sm"
        variant="outline"
        disabled={busy}
        onClick={() => rows.onOp({ t: 'hide', r: refRC(refs[0]).r, n: 1, svc })}
      >
        Τίποτα σε αυτό το σετ
      </Button>
      <span className="muted">Η γραμμή κρύβεται τις μέρες που το σετ δεν έχει αυτή την υπηρεσία.</span>
    </div>
  );
}
