// The chart (or table, or one number) of ONE answer with «Ποιοι είναι» under it, or the note that no data was found.
//
// Purpose: `PartResult` draws the answer `t` of question `q` in the chart the screen shows for `chart`, the link «Ποιοι
//   είναι» of a single number, and the list of people behind the pressed cell `pick`.
// Does NOT: hold the pressed cell (the caller does), run the question or show «Υπολογισμός…» and errors.
// Owner layer: renderer/pages/analyses. Why: the editor (`Result`) and every part of a ready analysis (`ReadyPart`) draw an
//   answer with the same markup, so the look of one is the look of the other.
// Covering test: test/analyses-screen.test.ts, test/analyses-ready.test.ts.
import type { ChartKind, Query, Table } from '../../../../core/analytics/types';
import type { Dist } from '../model/dist';
import type { BarOrder, Cell } from '../model/view';
import { hasData, shownKind } from '../model/view';
import type { MatrixState } from '../model/useMatrixLook';
import { Chart } from './Charts';
import type { EditQuery } from './MatrixBar';
import { WhoList } from './WhoList';

interface Props {
  q: Query;
  t: Table;
  chart: ChartKind;
  pick: Cell | null;
  onPick: (c: Cell | null) => void;
  /** The order of the bars. */
  order?: BarOrder;
  /** False = the people of the pressed cell are drawn by the caller (the answer page puts them at the right). */
  who?: boolean;
  /** The answer page: the table can change the question and keeps its look in the page. */
  edit?: EditQuery;
  matrix?: MatrixState;
  /** The distribution of the people, for the kind 'dist' (the caller asks it: `useDist`). */
  dist?: Dist | null;
}

/** «Έκαναν 3»: the words of a bucket of the distribution. */
export const distTitle = (t: Table, c: Cell | null): string | undefined => {
  const label = c ? t.rows[c.i]?.label : undefined;
  return label === undefined ? undefined : 'Έκαναν ' + label;
};

/** The answer of one question. */
export function PartResult({ q, t, chart, pick, onPick, order, who = true, edit, matrix, dist }: Props) {
  const kind = shownKind(q, chart, t);
  const any = hasData(t);
  // a single number of 0 is an answer («Στρατιώτες χωρίς θάλαμο: 0»), not missing data
  const asDist = kind === 'dist' && !!dist;
  const whoT = asDist ? dist.table : t;
  const whoTitle = asDist ? distTitle(dist.table, pick) : undefined;
  const shown = any || (!q.by?.length && t.rows.length > 0);
  return (
    <>
      {!shown && <p className="an__note">Δεν βρέθηκαν στοιχεία για αυτή την ερώτηση.</p>}
      {shown && (
        <>
          <Chart q={q} t={t} kind={kind} onCell={onPick} order={order} edit={edit} matrix={matrix} dist={dist} />
          {kind === 'tiles' && any && (
            <button type="button" className="an__link" onClick={() => onPick({ i: 0, j: 0 })}>
              Ποιοι είναι
            </button>
          )}
        </>
      )}
      {who && pick && <WhoList q={q} t={whoT} cell={pick} onClose={() => onPick(null)} title={whoTitle} />}
    </>
  );
}
