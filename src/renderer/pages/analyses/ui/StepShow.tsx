// Step 5 «Πώς φαίνεται»: the charts that fit the question; one that does not fit is grey and says why.
//
// Purpose: `StepShow` lists `showChoices`; a press asks for that chart (`m.setChart`).
// Does NOT: draw the chart (ui/Charts.tsx) or decide what fits (model/view.ts `noFit`).
// Owner layer: renderer/pages/analyses. Covering test: test/analyses-screen.test.ts.
import { chartOfRow, showChoices } from '../model/steps';
import type { AnalysisModel } from '../model/useAnalysis';
import { StepRows } from './StepRows';

/** The step. */
export function StepShow({ m }: { m: AnalysisModel }) {
  return (
    <>
      <h2 className="an__step-title">5. Πώς φαίνεται</h2>
      <StepRows
        label="Πώς φαίνεται"
        two
        rows={showChoices(m.q, m.chart, m.table ?? undefined)}
        onPick={(key) => {
          m.setChart(chartOfRow(key));
          m.setPick(null);
        }}
      />
    </>
  );
}
