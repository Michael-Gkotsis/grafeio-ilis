// «Η απάντηση μέχρι τώρα»: the answer of the question as it is, after every choice of the steps.
//
// Purpose: `LiveAnswer` shows the line that says the answer (`answerSay`), the chart or table (`PartResult`) and the honest
//   note under it. The old answer stays while the next one is made, with the light note «Υπολογισμός…».
// Does NOT: run the question (useAnalysis.ts: one at a time, the newest wins) or keep the pressed cell.
// Owner layer: renderer/pages/analyses. Why: mockup b2; the user sees what each choice does at once, and the note says
//   where the bars start, so a small difference is never made to look big.
// Covering test: test/analyses-screen.test.ts.
import { Card } from '../../../shared/ui';
import { honestNote } from '../model/say';
import { answerSay } from '../model/say';
import type { AnalysisModel } from '../model/useAnalysis';
import { useDist } from '../model/useDist';
import { shownKind } from '../model/view';
import { PartResult } from './PartResult';

/** The right side of the steps page. */
export function LiveAnswer({ m }: { m: AnalysisModel }) {
  const { table: t, answered: q, error } = m;
  const kind = q && t ? shownKind(q, m.chart, t) : null;
  const { dist } = useDist(m.scope, q, kind === 'dist');
  return (
    <Card title="Η απάντηση μέχρι τώρα">
      <p className="an__busy" role="status">
        {m.busy ? 'Υπολογισμός…' : 'Αλλάζει με κάθε επιλογή.'}
      </p>
      {error && (
        <p className="an__error" role="alert">
          {error}
        </p>
      )}
      {t && q && kind && (
        <>
          {answerSay(t) && <p className="an__say">{answerSay(t)}</p>}
          <PartResult q={q} t={t} chart={m.chart} pick={m.pick} onPick={m.setPick} dist={dist} />
          {honestNote(kind) && <p className="an__note">{honestNote(kind)}</p>}
        </>
      )}
    </Card>
  );
}
