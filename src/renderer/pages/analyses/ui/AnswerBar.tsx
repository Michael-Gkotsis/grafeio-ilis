// The row of the answer page under the title: «Φαίνεται ως» (the charts, a grey one says why) and «Σειρά».
//
// Purpose: `AnswerKinds` is the switch of `showChoices` (a chart that does not fit stays, grey, with its reason: «Γραμμές —
//   ανά μέρα, εβδομάδα ή μήνα»); `OrderPick` is the list «Σειρά» of the bars.
// Does NOT: draw the chart or change the question.
// Owner layer: renderer/pages/analyses. Why: mockup b3; the order only changes ranked bars, so the list is grey with its
//   reason for any other chart.
// Covering test: test/analyses-screen.test.ts.
import { cx } from '../../../shared/lib/cx';
import { Select } from '../../../shared/ui';
import { chartOfRow, showChoices } from '../model/steps';
import type { AnalysisModel } from '../model/useAnalysis';
import type { BarOrder } from '../model/view';

const ORDERS: { id: BarOrder; label: string }[] = [
  { id: 'desc', label: 'Από τον μεγαλύτερο' },
  { id: 'asc', label: 'Από τον μικρότερο' },
  { id: 'name', label: 'Αλφαβητικά' },
];

/** «Φαίνεται ως». */
export function AnswerKinds({ m }: { m: AnalysisModel }) {
  // a single number is chosen by the question (no split), so it is a row only while it is the one drawn
  const rows = showChoices(m.q, m.chart).filter((r) => r.key !== 'tiles' || r.on);
  return (
    // biome-ignore lint/a11y/useSemanticElements: a fieldset adds border and legend styling; same as Segmented
    <div className="an__seg" role="group" aria-label="Φαίνεται ως">
      {rows.map((r) => (
        <button
          key={r.key}
          type="button"
          className={cx('an__seg-btn', r.on && 'is-on', r.off && 'is-off')}
          aria-pressed={r.on}
          aria-disabled={r.off ? true : undefined}
          data-tip={r.off}
          onClick={() => !r.off && m.setChart(chartOfRow(r.key))}
        >
          {r.label}
          {r.off ? ' — ' + r.off : ''}
        </button>
      ))}
    </div>
  );
}

/** «Σειρά». */
export function OrderPick({ value, onChange, on }: { value: BarOrder; onChange: (o: BarOrder) => void; on: boolean }) {
  return (
    <div className="an__order">
      <span className="an__note">Σειρά</span>
      <Select
        className="ui-select"
        aria-label="Σειρά"
        value={value}
        disabled={!on}
        onChange={(e) => onChange(e.target.value as BarOrder)}
      >
        {ORDERS.map((o) => (
          <option key={o.id} value={o.id}>
            {o.label}
          </option>
        ))}
      </Select>
    </div>
  );
}
