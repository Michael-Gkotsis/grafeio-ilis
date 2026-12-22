// The name of a row: a button that opens its menu, or a tick box while «Διάλεξε γραμμές…» is on.
//
// Purpose: `RowName`, also used for the headings of the groups of a turned table.
// Does NOT: handle the press: the table has one handler that reads the data attributes.
// Owner layer: renderer/pages/tableview.
// Covering test: test/tableview-headmenu.test.ts.
import type { GRow } from '../model/grid';

/** Props of `RowName`. */
export interface RowNameProps {
  row: GRow;
  /** Place for the arrows. */
  x: number;
  y: number;
  /** undefined = no tick boxes. */
  ticked?: boolean;
}

const noChange = () => {};

/** The inside of the row heading. */
export function RowName({ row, x, y, ticked }: RowNameProps) {
  const name = (
    <>
      {row.weekday && <span className="tv__dow">{row.weekday}</span>}
      {row.label}
      {row.count && <span className="tv__count">{row.count}</span>}
      {row.tag === 'today' && <span className="tv__tag">σήμερα</span>}
      {row.tag === 'holiday' && <span className="tv__tag">αργία</span>}
    </>
  );
  if (ticked !== undefined)
    return (
      <label className="tv__tickrow">
        <input
          type="checkbox"
          className="tv__tickbox"
          checked={ticked}
          onChange={noChange}
          tabIndex={-1}
          data-tick={row.key}
          data-x={x}
          data-y={y}
        />
        {name}
      </label>
    );
  return (
    <button
      type="button"
      className="tv__rowbtn"
      aria-haspopup="menu"
      tabIndex={-1}
      data-rowhead={row.key}
      data-x={x}
      data-y={y}
    >
      {name}
    </button>
  );
}
