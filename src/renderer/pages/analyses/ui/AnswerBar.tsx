// The row of the answer page under the title: «Φαίνεται ως» (the charts, a grey one says why) and «Σειρά».
//
// Purpose: `AnswerKinds` is the switch of `kindButtons` (a chart that does not fit stays, grey, with its reason: «Γραμμές:
//   ανά μέρα, εβδομάδα ή μήνα»); `OrderPick` is the list «Σειρά» of the bars.
// Does NOT: draw the chart or change the question.
// Owner layer: renderer/pages/analyses. Why: mockup b3; the order only changes ranked bars, so the list is grey with its
//   reason for any other chart.
// Covering test: test/analyses-screen.test.ts.
import { cx } from '../../../shared/lib/cx';
import { Select } from '../../../shared/ui';
import type { AnalysisModel } from '../model/useAnalysis';
import type { Table } from '../../../../core/analytics/types';
import type { MatrixState } from '../model/useMatrixLook';
import { kindButtons, kindOfButton, shownKind, type BarOrder, type KindId } from '../model/view';

const ORDERS: { id: BarOrder; label: string }[] = [
  { id: 'desc', label: 'Από τον μεγαλύτερο' },
  { id: 'asc', label: 'Από τον μικρότερο' },
  { id: 'name', label: 'Αλφαβητικά' },
];

/** What a press on a button of «Φαίνεται ως» does: the kind, and for the table its look (colour, small charts). */
function pressKind(id: KindId, m: AnalysisModel, matrix: MatrixState) {
  m.setChart(kindOfButton(id));
  // the pressed mark belongs to the old chart: its cell may not exist in the new one
  m.setPick(null);
  if (id === 'colour') {
    matrix.setLook('table');
    matrix.setColour(true);
  } else if (id === 'small') matrix.setLook('small');
  else if (id === 'table') {
    matrix.setLook('table');
    // a choice made on the table stays; only the colour the user switched on with «Πίνακας με χρώμα» goes
    if (matrix.colour === true) matrix.setColour(false);
  }
}

/**
 * «Φαίνεται ως»: every kind of chart; one that does not fit stays, grey, and its reason is the tip of the button and a line of
 * the list «Γιατί είναι γκρι» under the row (a long reason inside the row would push the row to many lines at 1024 px).
 */
export function AnswerKinds({ m, t, matrix }: { m: AnalysisModel; t?: Table; matrix: MatrixState }) {
  const buttons = kindButtons(m.q, m.chart, t, { colour: matrix.colour, small: matrix.look === 'small' });
  const off = buttons.filter((b) => b.off);
  // with no group the answer is ONE number: «Ένας αριθμός» is the way back from the distribution or the table
  const one = !(m.q.by ?? []).length;
  const oneOn = one && shownKind(m.q, m.chart, t) === 'tiles';
  return (
    <div className="an__kinds">
      {/* biome-ignore lint/a11y/useSemanticElements: a fieldset adds border and legend styling; same as Segmented */}
      <div className="an__seg" role="group" aria-label="Φαίνεται ως">
        {one && (
          <button
            type="button"
            className={cx('an__seg-btn', oneOn && 'is-on')}
            aria-pressed={oneOn}
            onClick={() => {
              m.setChart('tiles');
              m.setPick(null);
            }}
          >
            Ένας αριθμός
          </button>
        )}
        {buttons.map((b) => (
          <button
            key={b.id}
            type="button"
            className={cx('an__seg-btn', b.on && 'is-on', b.off && 'is-off')}
            aria-pressed={b.on}
            aria-disabled={b.off ? true : undefined}
            aria-label={b.off ? `${b.label} — ${b.tip}` : undefined}
            data-tip={b.tip}
            onClick={() => !b.off && pressKind(b.id, m, matrix)}
          >
            {b.label}
            {b.suggested && !b.off && !b.on && <small className="an__seg-mark"> · προτείνεται</small>}
          </button>
        ))}
      </div>
      {off.length > 0 && (
        <details className="an__why">
          <summary className="an__why-title">
            Γιατί {off.length === 1 ? 'είναι γκρι ένα' : `είναι γκρι ${off.length}`}
          </summary>
          <ul className="an__why-list">
            {off.map((b) => (
              <li key={b.id} className="an__why-item">
                {b.tip}
              </li>
            ))}
          </ul>
        </details>
      )}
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
