// The result under the sentence: the chart (or the table, or one number), the note while the next answer is being made,
// the error sentence, and «Ποιοι είναι» for the cell the user pressed.
//
// Purpose: `Result` draws the answer in `m.table` with the question that made it (`m.answered`), so a sentence being
//   edited never repaints an older answer with new words.
// Does NOT: run the question or hold the pressed cell (useAnalysis.ts).
// Owner layer: renderer/pages/analyses. Why: the old answer stays while the new one is made, with the light note
//   «Υπολογισμός…» in a line that has its place all the time (no layout jump, no spinner).
// Covering test: test/analyses-screen.test.ts.
import { hasData, shownKind } from '../model/view';
import type { AnalysisModel } from '../model/useAnalysis';
import { Chart } from './Charts';
import { WhoList } from './WhoList';

/** The answer. */
export function Result({ m }: { m: AnalysisModel }) {
  const { table: t, answered: q, error } = m;
  return (
    <div className="an__result">
      <p className="an__busy" role="status">
        {m.busy ? 'Υπολογισμός…' : ''}
      </p>
      {error && (
        <p className="an__error" role="alert">
          {error}
        </p>
      )}
      {t && q && !hasData(t) && <p className="an__note">Δεν βρέθηκαν στοιχεία για αυτή την ερώτηση.</p>}
      {t && q && hasData(t) && (
        <>
          <Chart q={q} t={t} kind={shownKind(q, m.chart)} onCell={m.setPick} />
          {shownKind(q, m.chart) === 'tiles' && (
            <button type="button" className="an__link" onClick={() => m.setPick({ i: 0, j: 0 })}>
              Ποιοι είναι
            </button>
          )}
        </>
      )}
      {t && q && m.pick && <WhoList q={q} t={t} cell={m.pick} onClose={() => m.setPick(null)} />}
    </div>
  );
}
