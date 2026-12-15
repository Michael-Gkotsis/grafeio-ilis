// The chart (or table, or one number) of ONE answer with «Ποιοι είναι» under it, or the note that no data was found.
//
// Purpose: `PartResult` draws the answer `t` of question `q` in the chart the screen shows for `chart`, the link «Ποιοι
//   είναι» of a single number, and the list of people behind the pressed cell `pick`.
// Does NOT: hold the pressed cell (the caller does), run the question or show «Υπολογισμός…» and errors.
// Owner layer: renderer/pages/analyses. Why: the editor (`Result`) and every part of a ready analysis (`ReadyPart`) draw an
//   answer with the same markup, so the look of one is the look of the other.
// Covering test: test/analyses-screen.test.ts, test/analyses-ready.test.ts.
import type { ChartKind, Query, Table } from '../../../../core/analytics/types';
import type { Cell } from '../model/view';
import { hasData, shownKind } from '../model/view';
import { Chart } from './Charts';
import { WhoList } from './WhoList';

interface Props {
  q: Query;
  t: Table;
  chart: ChartKind;
  pick: Cell | null;
  onPick: (c: Cell | null) => void;
}

/** The answer of one question. */
export function PartResult({ q, t, chart, pick, onPick }: Props) {
  const kind = shownKind(q, chart);
  const any = hasData(t);
  // a single number of 0 is an answer («Στρατιώτες χωρίς θάλαμο: 0»), not missing data
  const shown = any || (!q.by?.length && t.rows.length > 0);
  return (
    <>
      {!shown && <p className="an__note">Δεν βρέθηκαν στοιχεία για αυτή την ερώτηση.</p>}
      {shown && (
        <>
          <Chart q={q} t={t} kind={kind} onCell={onPick} />
          {kind === 'tiles' && any && (
            <button type="button" className="an__link" onClick={() => onPick({ i: 0, j: 0 })}>
              Ποιοι είναι
            </button>
          )}
        </>
      )}
      {pick && <WhoList q={q} t={t} cell={pick} onClose={() => onPick(null)} />}
    </>
  );
}
