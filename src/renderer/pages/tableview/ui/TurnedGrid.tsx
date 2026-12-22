// The turned table: the columns are the lines, the rows are across («Κενά στοιχεία»).
//
// Purpose: `TurnedBody` = the content of the `<table>` when the view is turned.
// Does NOT: count; the same model and the same data attributes as Grid.
// Owner layer: renderer/pages/tableview.
// Why: a few numbers of many columns read better as lines, with what each one means under its name.
// Covering test: test/tableview-screen.test.ts.
import type { Grid } from '../model/grid';
import { hasTotalColumn } from '../model/sheet';
import { NumberCell } from './Cell';

/** The content of the `<table>`. */
export function TurnedBody({ grid, col }: { grid: Grid; col: string }) {
  const total = hasTotalColumn(grid) ? grid.ends.find((e) => e.key === 'total') : undefined;
  const width = grid.rows.length + 1 + (total ? 1 : 0);
  const starts = grid.sections.map((_, i) => grid.sections.slice(0, i).reduce((n, s) => n + s.span, 0));
  return (
    <>
      <thead>
        <tr className="tv__heads">
          <td className="tv__rh" />
          {grid.rows.map((r) => (
            <th key={r.key} scope="col" className="tv__h">
              {r.label}
            </th>
          ))}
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
                <th scope="row" className={'tv__rh tv__rh--col' + (c.id === col ? ' tv__h--on' : '')}>
                  <button type="button" className="tv__headbtn" tabIndex={-1} data-head={c.id} data-x={0} data-y={y}>
                    {c.name}
                  </button>
                  <span className="tv__means">{c.means}</span>
                </th>
                {grid.rows.map((r, x) => (
                  <NumberCell key={r.key} cell={r.cells[y]} row={r.key} col={c.id} x={x + 1} y={y} />
                ))}
                {total && <NumberCell cell={total.cells[y]} row="total" col={c.id} x={width - 1} y={y} />}
              </tr>
            );
          })}
        </tbody>
      ))}
    </>
  );
}
