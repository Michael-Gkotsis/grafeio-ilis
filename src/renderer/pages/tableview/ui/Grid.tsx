// The table: section row, heading row, rows, closing lines.
//
// Purpose: `Grid`, the normal (not turned) table. Heading row and closing lines stick to the box.
// Does NOT: handle presses (TableBox has the one click handler) or count.
// Owner layer: renderer/pages/tableview.
// Why: rows are memo components with plain props, so opening a panel does not draw 150 rows again.
// Covering test: test/tableview-screen.test.ts.
import { memo } from 'react';
import type { GCol, GRow, Grid as Model } from '../model/grid';
import { NumberCell } from './Cell';

/** What the open meaning panel marks: its column, and the reference row. */
export interface Mark {
  col: string;
  row: string;
}

function RowHead({ row }: { row: GRow }) {
  return (
    <th scope="row" className="tv__rh">
      {row.weekday && <span className="tv__dow">{row.weekday}</span>}
      {row.label}
      {row.count && <span className="tv__count">{row.count}</span>}
      {row.tag === 'today' && <span className="tv__tag">σήμερα</span>}
      {row.tag === 'holiday' && <span className="tv__tag">αργία</span>}
    </th>
  );
}

const rowClass = (r: GRow): string =>
  [
    'tv__r',
    r.tag === 'today' ? 'tv__r--today' : '',
    r.tag === 'holiday' || r.tag === 'weekend' ? 'tv__r--we' : '',
    r.future ? 'tv__r--future' : '',
    r.group ? 'tv__r--group' : '',
  ]
    .filter(Boolean)
    .join(' ');

const Row = memo(function Row({ row, cols, y, marked }: { row: GRow; cols: GCol[]; y: number; marked: string }) {
  return (
    <>
      {row.cut && (
        <tr className="tv__cut">
          <td colSpan={cols.length + 1}>Από αύριο: όσα είναι ήδη γραμμένα</td>
        </tr>
      )}
      <tr className={rowClass(row)} data-key={row.key}>
        <RowHead row={row} />
        {row.cells.map((c, x) => (
          <NumberCell
            key={cols[x].id}
            cell={c}
            row={row.key}
            col={cols[x].id}
            x={x + 1}
            y={y}
            words={cols[x].words}
            first={cols[x].first}
            marked={marked === cols[x].id}
          />
        ))}
      </tr>
    </>
  );
});

function Heads({ grid, col }: { grid: Model; col: string }) {
  return (
    <thead>
      <tr className="tv__secs">
        <td className="tv__rh" />
        {grid.sections.map((s, i) => (
          <th
            key={grid.cols[grid.sections.slice(0, i).reduce((n, o) => n + o.span, 0)].id}
            scope="colgroup"
            colSpan={s.span}
            className="tv__sec"
          >
            {s.label}
          </th>
        ))}
      </tr>
      <tr className="tv__heads">
        <th scope="col" className="tv__rh">
          {grid.rowHead}
        </th>
        {grid.cols.map((c, x) => (
          <th
            key={c.id}
            scope="col"
            className={
              'tv__h' +
              (c.words ? ' tv__c--words' : '') +
              (c.first ? ' tv__c--sec' : '') +
              (c.id === col ? ' tv__h--on' : '')
            }
          >
            <button type="button" className="tv__headbtn" tabIndex={-1} data-head={c.id} data-x={x + 1} data-y={0}>
              {c.name}
            </button>
          </th>
        ))}
      </tr>
    </thead>
  );
}

/** The content of the `<table>`. */
export function GridBody({ grid, mark }: { grid: Model; mark: Mark | null }) {
  const col = mark?.col ?? '';
  return (
    <>
      <Heads grid={grid} col={col} />
      <tbody>
        {grid.rows.map((r, i) => (
          <Row key={r.key} row={r} cols={grid.cols} y={i + 1} marked={mark?.row === r.key ? col : ''} />
        ))}
      </tbody>
      {grid.ends.length > 0 && (
        <tfoot>
          {grid.ends.map((e, i) => (
            <tr key={e.key} className="tv__end">
              <th scope="row" className="tv__rh">
                {e.label}
              </th>
              {e.cells.map((c, x) => (
                <NumberCell
                  key={grid.cols[x].id}
                  cell={c}
                  row={e.key}
                  col={grid.cols[x].id}
                  x={x + 1}
                  y={grid.rows.length + i + 1}
                  words={grid.cols[x].words}
                  first={grid.cols[x].first}
                  marked={mark?.row === e.key && col === grid.cols[x].id}
                />
              ))}
            </tr>
          ))}
        </tfoot>
      )}
    </>
  );
}
