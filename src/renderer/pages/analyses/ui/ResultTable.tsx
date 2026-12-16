// The answer as a matrix with the totals; every number with people behind it is a button.
//
// Purpose: `ResultTable` is the «Πίνακας» kind: the card with the bar (`MatrixBar`), the matrix (`MatrixView`) or the small
//   charts (`MatrixSmall`) and the notes under them. A press on a number gives its cell to `onCell`, which opens «Ποιοι είναι».
// Does NOT: format a unit (matrix.ts does) or sort (the engine's order is the order of the table), nor add a number up:
//   the totals are the totals of the table, the same object the charts draw.
// Owner layer: renderer/pages/analyses. Why: mockup c1/c2: the same answer as a matrix, the way Excel would show it. The colour
//   and the look are screen state; the cell choice changes the question (`edit`), so the engine keeps the totals right.
// Covering test: test/analyses-screen.test.ts, test/analyses-matrix.test.ts.
import { useMemo } from 'react';
import type { Query, Table } from '../../../../core/analytics/types';
import { buildMatrix } from '../model/matrix';
import { titleOf, type Cell } from '../model/view';
import { useMatrixLook, type MatrixState } from '../model/useMatrixLook';
import { MatrixBar, type EditQuery } from './MatrixBar';
import { MatrixSmall } from './MatrixSmall';
import { MatrixView } from './MatrixView';

interface Props {
  q: Query;
  t: Table;
  onCell: (c: Cell) => void;
  /** Changes the question: the choices of the bar. Missing = a read-only table (a ready analysis). */
  edit?: EditQuery;
  /** The look kept by the page (it outlives the table while a new answer is made); missing = the table keeps its own. */
  matrix?: MatrixState;
}

/** The table of an answer. */
export function ResultTable({ q, t, onCell, edit, matrix }: Props) {
  const own = useMatrixLook();
  const { colour: colourWas, setColour, look, setLook } = matrix ?? own;
  // the colour starts on for a matrix (two groups) and off for a single column, where it says little
  const colour = colourWas ?? t.cols.length > 1;
  const m = useMemo(() => buildMatrix(q, t, colour), [q, t, colour]);
  const smallOff = t.cols.length > 1 && t.rows.length > 1 ? undefined : 'Χρειάζεται δεύτερο χώρισμα';
  const small = look === 'small' && !smallOff;
  return (
    <section className="chart an__table-card">
      <header className="chart__head">
        <div className="chart__titles">
          <h3 className="chart__title">{titleOf(q)}</h3>
        </div>
      </header>
      <MatrixBar
        q={q}
        edit={edit}
        colour={colour}
        onColour={setColour}
        look={small ? 'small' : 'table'}
        onLook={setLook}
        smallOff={smallOff}
      />
      {small ? <MatrixSmall q={q} t={t} m={m} onCell={onCell} /> : <MatrixView q={q} t={t} m={m} onCell={onCell} />}
      {m.notes.map((n) => (
        <p key={n} className="an__note">
          {n}
        </p>
      ))}
    </section>
  );
}
