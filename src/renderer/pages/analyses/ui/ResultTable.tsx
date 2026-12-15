// The answer as a table with the totals; every number with people behind it is a button.
//
// Purpose: `ResultTable` draws the rows and columns of the table of an answer (and «Σύνολο»); a press on a number gives
//   its cell to `onCell`, which opens «Ποιοι είναι».
// Does NOT: format a unit (the head says it) or sort (the engine's order is the order of the table).
// Owner layer: renderer/pages/analyses. Why: a number is never only a picture; this is the «Πίνακας» kind and the
//   only chart that can show two groups of any kind.
// Covering test: test/analyses-screen.test.ts.
import type { Query, Table } from '../../../../core/analytics/types';
import { fmtNum } from '../../../shared/ui/charts';
import { cellTitle, titleOf, WHOLE_ROW, type Cell } from '../model/view';
import { fieldOf } from '../model/words';

/** The table of an answer. */
export function ResultTable({ q, t, onCell }: { q: Query; t: Table; onCell: (c: Cell) => void }) {
  const many = t.cols.length > 1;
  return (
    <section className="chart an__table-card">
      <header className="chart__head">
        <div className="chart__titles">
          <h3 className="chart__title">{titleOf(q)}</h3>
        </div>
      </header>
      <div className="an__table-scroll">
        <table className="chart__table">
          <thead>
            <tr>
              <th scope="col">{q.by?.length ? fieldOf(q.source, q.by[0].field)?.label || 'Ομάδα' : 'Αριθμός'}</th>
              {many &&
                t.cols.map((c) => (
                  <th key={c.key} scope="col" className="chart__num">
                    {c.label}
                  </th>
                ))}
              <th scope="col" className="chart__num">
                {many ? 'Σύνολο' : 'Τιμή'}
              </th>
            </tr>
          </thead>
          <tbody>
            {t.rows.map((r, i) => (
              <tr key={r.key}>
                <th scope="row">{r.label}</th>
                {many &&
                  t.cols.map((c, j) => (
                    <td key={c.key} className="chart__num">
                      <button
                        type="button"
                        className="an__num-btn"
                        aria-label={cellTitle(q, t, { i, j })}
                        onClick={() => onCell({ i, j })}
                      >
                        {fmtNum(t.cells[i][j])}
                      </button>
                    </td>
                  ))}
                <td className="chart__num">
                  <button
                    type="button"
                    className="an__num-btn"
                    aria-label={r.label}
                    onClick={() => onCell({ i, j: many ? WHOLE_ROW : 0 })}
                  >
                    {fmtNum(t.rowTotals[i])}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
