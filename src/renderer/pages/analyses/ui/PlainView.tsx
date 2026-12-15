// A table made by the screen (not by the engine): the strength of the offices, the freshness of their data.
//
// Purpose: `PlainView` draws heads, rows and the total row of a `PlainTable` in the look of the result table.
// Does NOT: make the numbers (model/readyView.ts) or open «Ποιοι είναι» (there are no people behind these numbers).
// Owner layer: renderer/pages/analyses. Why: the same table also goes to the Excel, so the screen draws the very same rows.
// Covering test: test/analyses-ready.test.ts.
import type { PlainTable } from '../model/sheetOf';

/** The table. A number is aligned right, a text left. */
export function PlainView({ table }: { table: PlainTable }) {
  const rows = table.total ? [...table.rows, table.total] : table.rows;
  return (
    <div className="an__table-scroll">
      <table className="chart__table an__plain">
        <thead>
          <tr>
            {table.heads.map((h, i) => (
              <th key={h} scope="col" className={i ? 'chart__num' : undefined}>
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={String(r[0])} className={table.total && r === table.total ? 'an__plain-total' : undefined}>
              {r.map((v, j) =>
                j === 0 ? (
                  <th key={table.heads[j]} scope="row">
                    {v}
                  </th>
                ) : (
                  <td key={table.heads[j]} className="chart__num">
                    {v}
                  </td>
                ),
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
