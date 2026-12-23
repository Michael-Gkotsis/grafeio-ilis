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

/** «▸» / «▾» before the name of a line of offices with lines under it; its place when a line has none. */
function Twist({ row, y }: { row: GRow; y: number }) {
  if (!row.tree) return null;
  if (!row.opens) return <span className="tv__twist" aria-hidden="true" />;
  return (
    <button
      type="button"
      className="tv__twist tv__twist--btn"
      aria-expanded={!!row.open}
      aria-label={(row.open ? 'Κλείσε ' : 'Άνοιξε ') + row.label}
      tabIndex={-1}
      data-open={row.key}
      data-x={-1}
      data-y={y}
    >
      {row.open ? '▾' : '▸'}
    </button>
  );
}

/** The inside of the row heading. */
export function RowName(props: RowNameProps) {
  return (
    <>
      <Twist row={props.row} y={props.y} />
      <Name {...props} />
    </>
  );
}

function Name({ row, x, y, ticked }: RowNameProps) {
  const name = (
    <>
      {row.weekday && <span className="tv__dow">{row.weekday}</span>}
      {row.label}
      {row.stepRow && row.sub && <span className="tv__rsub">{row.sub}</span>}
      {row.count && <span className="tv__count">{row.count}</span>}
      {row.tag === 'today' && <span className="tv__tag">σήμερα</span>}
      {row.tag === 'holiday' && <span className="tv__tag">αργία</span>}
    </>
  );
  // a line under another line is only read: it has no menu of its own
  if (row.depth) return <span className="tv__rowname">{name}</span>;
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
