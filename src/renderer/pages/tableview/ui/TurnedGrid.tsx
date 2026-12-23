// The turned table: the columns are the lines, the rows are across («Κενά στοιχεία»).
//
// Purpose: `TurnedBody` = the content of the `<table>` when the view is turned.
// Does NOT: count; the same model and the same data attributes as Grid.
// Owner layer: renderer/pages/tableview.
// Why: a few numbers of many columns read better as lines, with what each one means under its name.
// Covering test: test/tableview-screen.test.ts.
import { DIFF_HEAD } from '../../../../core/tableview';
import type { Grid } from '../model/grid';
import { hasTotalColumn } from '../model/sheet';
import { NumberCell } from './Cell';
import { MoreRows } from './MoreRows';
import { RowName } from './RowName';

/** Props of `TurnedBody`. */
export interface TurnedBodyProps {
  grid: Grid;
  col: string;
  ticked: ReadonlySet<string> | null;
  /** How many rows (here: columns of the screen) are drawn. */
  drawn: number;
}

/** The content of the `<table>`. */
export function TurnedBody({ grid, col, ticked, drawn }: TurnedBodyProps) {
  const total = hasTotalColumn(grid) ? grid.ends.find((e) => e.key === 'total') : undefined;
  const long = drawn < grid.rows.length;
  const rows = long ? grid.rows.slice(0, drawn) : grid.rows;
  const width = rows.length + 1 + (grid.diff ? 1 : 0) + (total ? 1 : 0);
  const starts = grid.sections.map((_, i) => grid.sections.slice(0, i).reduce((n, s) => n + s.span, 0));
  return (
    <>
      <thead>
        <tr className="tv__heads">
          <td className="tv__rh" />
          {rows.map((r, x) => (
            <th key={r.key} scope="col" className="tv__h">
              {/* y = -1: the line above the first column of the view */}
              <RowName row={r} x={x + 1} y={-1} ticked={ticked ? ticked.has(r.key) : undefined} />
              {r.sub && <span className="tv__hsub">{r.sub}</span>}
            </th>
          ))}
          {grid.diff && (
            <th scope="col" className="tv__h tv__diff">
              {DIFF_HEAD}
            </th>
          )}
          {total && (
            <th scope="col" className="tv__h tv__total">
              {total.label}
            </th>
          )}
        </tr>
      </thead>
      {grid.sections.map((s, i) => (
        <tbody key={starts[i]}>
          {s.label && (
            <tr className="tv__secs">
              <th scope="rowgroup" colSpan={width} className="tv__sec">
                <span>{s.label}</span>
              </th>
            </tr>
          )}
          {grid.cols.slice(starts[i], starts[i] + s.span).map((c, k) => {
            const y = starts[i] + k;
            return (
              <tr key={c.id} className="tv__r" data-key={c.id}>
                <th
                  scope="row"
                  aria-sort={c.sorted && (c.sorted === 'up' ? 'ascending' : 'descending')}
                  className={'tv__rh tv__rh--col' + (c.own ? ' tv__h--own' : '') + (c.id === col ? ' tv__h--on' : '')}
                >
                  <button
                    type="button"
                    className={'tv__headbtn' + (c.sorted ? ' tv__headbtn--' + c.sorted : '')}
                    aria-haspopup="menu"
                    tabIndex={-1}
                    data-head={c.id}
                    data-x={0}
                    data-y={y}
                  >
                    {c.name}
                  </button>
                  <span className="tv__means">{c.means}</span>
                </th>
                {rows.map((r, x) => (
                  <NumberCell key={r.key} cell={r.cells[y]} row={r.key} col={c.id} x={x + 1} y={y} own={!!c.own} />
                ))}
                {grid.diff && <td className="tv__c tv__diff">{grid.diff[y].text}</td>}
                {total && <NumberCell cell={total.cells[y]} row="total" col={c.id} x={width - 1} y={y} own={!!c.own} />}
              </tr>
            );
          })}
        </tbody>
      ))}
      {long && (
        <tbody>
          <MoreRows drawn={drawn} total={grid.rows.length} span={width} y={grid.cols.length} />
        </tbody>
      )}
    </>
  );
}
