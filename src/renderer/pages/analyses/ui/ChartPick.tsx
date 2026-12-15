// «Γράφημα:» the row of six chart buttons; the one the app suggests says «προτείνεται», one that does not fit is grey.
//
// Purpose: `ChartPick` draws the buttons of `kindButtons`; a press on a button that fits asks for that chart.
// Does NOT: decide what fits (model/view.ts `noFit`) or draw the chart.
// Owner layer: renderer/pages/analyses. Why: a grey button keeps its place and says WHY in its tip (`aria-disabled`, not
//   `disabled`, so the tip still shows); the pie has no chart in the kit yet, so its button stays grey.
// Covering test: test/analyses-screen.test.ts.
import type { ChartKind } from '../../../../core/analytics/types';
import { cx } from '../../../shared/lib/cx';
import type { AnalysisModel } from '../model/useAnalysis';
import { kindButtons, kindOfButton, type KindId } from '../model/view';

/** The buttons for the question and the chart asked. */
export function ChartPick({ m }: { m: AnalysisModel }) {
  const ask = (id: KindId) => {
    if (id !== 'pie') m.setChart(kindOfButton(id) as ChartKind);
  };
  return (
    <div className="an__kinds" role="toolbar" aria-label="Γράφημα">
      <span className="an__kinds-title">Γράφημα:</span>
      {kindButtons(m.q, m.chart).map((b) => (
        <button
          key={b.id}
          type="button"
          className={cx('an__kind', b.on && 'is-on', b.off && 'is-off')}
          aria-pressed={b.on}
          aria-disabled={b.off || undefined}
          data-tip={b.tip}
          onClick={() => !b.off && ask(b.id)}
        >
          <span aria-hidden="true">{b.icon}</span> {b.label}
          {b.suggested && !b.off && <small> προτείνεται</small>}
        </button>
      ))}
    </div>
  );
}
