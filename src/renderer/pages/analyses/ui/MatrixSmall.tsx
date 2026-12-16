// The small charts of a matrix: a card for each row, the same scale in all of them (mockup c2).
//
// Purpose: `MatrixSmall` draws one small column chart for each row (the columns are its bars) with the biggest number
//   written, a press on a bar gives the cell to `onCell`. Every card has the same top, so the eye can compare cards.
// Does NOT: use the line chart of the kit (it folds after four series), colour by value or add up anything.
// Owner layer: renderer/pages/analyses. Why: «Θ7 είναι πάντα ψηλότερα» is only true when the cards share the scale;
//   the legend line says it.
// Covering test: test/analyses-matrix.test.ts.
import { Fragment } from 'react';
import type { Query, Table } from '../../../../core/analytics/types';
import { cx } from '../../../shared/lib/cx';
import { fmtNum } from '../../../shared/ui/charts';
import type { Matrix } from '../model/matrix';
import { MAX_SMALL, SMALL_H, SMALL_W, smallBars, smallScale } from '../model/matrixSmall';
import { cellTitle, type Cell } from '../model/view';

interface Props {
  q: Query;
  t: Table;
  m: Matrix;
  onCell: (c: Cell) => void;
}

/** The cards. */
export function MatrixSmall({ q, t, m, onCell }: Props) {
  const cards = m.rows.slice(0, MAX_SMALL);
  const { lo, hi } = smallScale(t, cards.length, m.cols.length);
  const first = m.cols[0]?.label ?? '';
  const last = m.cols[m.cols.length - 1]?.label ?? '';
  return (
    <>
      <p className="an__note">
        Ένα μικρό γράφημα για κάθε γραμμή, όλα με την ίδια κλίμακα από {fmtNum(lo)} ως {fmtNum(hi)}.
      </p>
      <div className="an__sm">
        {cards.map((r, i) => {
          const { bars, zero } = smallBars(
            m.body[i].map((_, j) => t.cells[i][j]),
            lo,
            hi,
          );
          return (
            <section key={r.key} className="an__sm-card" aria-label={r.label}>
              <h4 className="an__sm-title">{r.label}</h4>
              {/* biome-ignore lint/a11y/useSemanticElements: an SVG cannot be a <fieldset> */}
              <svg className="an__sm-plot" viewBox={`0 0 ${SMALL_W} ${SMALL_H}`} role="group" aria-label={r.label}>
                <line className="an__sm-axis" x1={0} x2={SMALL_W} y1={zero} y2={zero} />
                {bars.map((b) => (
                  <Fragment key={b.j}>
                    {/* biome-ignore lint/a11y/useSemanticElements: a bar of an SVG cannot be a <button> */}
                    <rect
                      className={cx('an__sm-bar', m.body[i][b.j].part && 'an__sm-bar--part')}
                      x={b.x}
                      y={b.y}
                      width={b.w}
                      height={b.h}
                      role="button"
                      tabIndex={0}
                      aria-label={`${cellTitle(q, t, { i, j: b.j })}: ${m.body[i][b.j].text}`}
                      onClick={() => onCell({ i, j: b.j })}
                      onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && onCell({ i, j: b.j })}
                    />
                  </Fragment>
                ))}
              </svg>
              <div className="an__sm-ends">
                <span>{first}</span>
                <span>{last}</span>
              </div>
            </section>
          );
        })}
      </div>
      {t.rows.length > cards.length && (
        <p className="an__note">
          Δείχνει τις πρώτες {cards.length} γραμμές από {t.rows.length}.
        </p>
      )}
    </>
  );
}
