// The matrix: rows, columns, a coloured cell for every number, the «Σύνολο» row and column, the legend of the colour.
//
// Purpose: `MatrixView` draws a `Matrix` (model/matrix.ts). Every cell, every total and the grand total is a button that
//   gives its `Cell` to `onCell`, which opens «Ποιοι είναι».
// Does NOT: add numbers up (the table has the totals), choose the colour (matrix.ts) or hold state.
// Owner layer: renderer/pages/analyses. Why: mockup c1. Every cell has its own class (no `td` rule in the page CSS: the
//   global page CSS makes other screens slower); the colour is a class of one of five steps, never a `style=`.
// Covering test: test/analyses-matrix.test.ts, test/analyses-screen.test.ts.
import type { MouseEvent } from 'react';
import type { Query, Table } from '../../../../core/analytics/types';
import { cx } from '../../../shared/lib/cx';
import { HEAT_STEPS, type Matrix, type MxCell, type MxHead } from '../model/matrix';
import { cellTitle, type Cell } from '../model/view';

interface Props {
  q: Query;
  t: Table;
  m: Matrix;
  onCell: (c: Cell) => void;
}

const STEPS = Array.from({ length: HEAT_STEPS }, (_, k) => k + 1);

function Head({ h, sum }: { h: MxHead; sum?: boolean }) {
  return (
    <th
      scope="col"
      className={cx('an__mx-hc', sum && 'an__mx-hc--sum', h.part && 'an__mx-hc--part')}
      title={h.part ?? undefined}
    >
      {h.label}
      {h.part && <small className="an__mx-part">μέρος</small>}
    </th>
  );
}
function Num({ q, t, c, sum }: { q: Query; t: Table; c: MxCell; sum?: boolean }) {
  const cls = cx('an__mx-c', c.heat && `an__mx-c--h${c.heat}`, c.part && 'an__mx-c--part', sum && 'an__mx-c--sum');
  return (
    <td className={cls}>
      <button
        type="button"
        className="an__mx-b"
        aria-label={`${cellTitle(q, t, c.at)}: ${c.text}`}
        data-cell={`${c.at.i}:${c.at.j}`}
      >
        {c.text}
      </button>
    </td>
  );
}

/** The matrix and its legend; `onCell` is called through the buttons (see `Press` below). */
export function MatrixView({ q, t, m, onCell }: Props) {
  // one handler on the table: a press on any `an__mx-b` reads its `data-cell`, so no closure is made for each of the cells
  const press = (e: MouseEvent<HTMLTableElement>) => {
    const at = (e.target as HTMLElement).closest('[data-cell]')?.getAttribute('data-cell');
    if (!at) return;
    const [i, j] = at.split(':').map(Number);
    onCell({ i, j });
  };
  return (
    <>
      <div className="an__table-scroll">
        {/* biome-ignore lint/a11y/useKeyWithClickEvents: the buttons inside get the click and the keys; this only reads the target */}
        <table className="an__mx" onClick={press}>
          <thead>
            <tr>
              <th scope="col" className="an__mx-corner">
                {m.corner}
              </th>
              {m.cols.map((h) => (
                <Head key={h.key} h={h} />
              ))}
              {m.rowSums && <Head h={{ key: '', label: 'Σύνολο', part: null }} sum />}
            </tr>
          </thead>
          <tbody>
            {m.rows.map((r, i) => (
              <tr key={r.key}>
                <th scope="row" className={cx('an__mx-hr', r.part && 'an__mx-hr--part')} title={r.part ?? undefined}>
                  {r.label}
                  {r.part && <small className="an__mx-part">μέρος</small>}
                </th>
                {m.body[i].map((c) => (
                  <Num key={c.at.j} q={q} t={t} c={c} />
                ))}
                {m.rowSums && <Num q={q} t={t} c={m.rowSums[i]} sum />}
              </tr>
            ))}
            {m.colSums && (
              <tr>
                <th scope="row" className="an__mx-hr an__mx-hr--sum">
                  Σύνολο
                </th>
                {m.colSums.map((c) => (
                  <Num key={c.at.j} q={q} t={t} c={c} sum />
                ))}
                {m.total && <Num q={q} t={t} c={m.total} sum />}
              </tr>
            )}
          </tbody>
        </table>
      </div>
      {m.legend && (
        <div className="an__mx-legend">
          <span>{m.legend.text}</span>
          {STEPS.map((k) => (
            <span key={k} className={`an__mx-sw an__mx-sw--h${k}`} aria-hidden="true" />
          ))}
        </div>
      )}
    </>
  );
}
