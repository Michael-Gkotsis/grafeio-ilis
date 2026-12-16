// Step 4 «Για πότε»: a quick choice of days, or two days of your own.
//
// Purpose: `StepRange` has the quick rows (Αυτός ο μήνας, Τελευταίοι 3 μήνες, Φέτος), «Άλλες μέρες», and the two day fields.
// Does NOT: check the length of the range (the engine says «Το διάστημα μπορεί να έχει ως 1100 μέρες» in the answer).
// Owner layer: renderer/pages/analyses. Covering test: test/analyses-screen.test.ts.
import { DateField } from '../../../shared/ui';
import { useStore } from '../../../shared/model';
import { withRange } from '../model/edit';
import { rangeChoices } from '../model/steps';
import type { AnalysisModel } from '../model/useAnalysis';
import { quickRange } from '../model/words';
import { StepRows } from './StepRows';

/** The step. */
export function StepRange({ m }: { m: AnalysisModel }) {
  const { today } = useStore();
  const { from, to } = m.q.range;
  const pick = (key: string) => {
    if (key !== 'own') m.setQ((x) => withRange(x, quickRange(key as 'month', today)));
  };
  return (
    <>
      <h2 className="an__step-title">4. Για πότε</h2>
      <StepRows label="Για πότε" rows={rangeChoices(m.q, today)} onPick={pick}>
        <div className="an__days">
          από{' '}
          <DateField
            className="an__date"
            aria-label="Από μέρα"
            value={from}
            max={to}
            onChange={(e) => e.target.value && m.setQ((x) => withRange(x, { from: e.target.value, to: x.range.to }))}
          />{' '}
          ως{' '}
          <DateField
            className="an__date"
            aria-label="Ως μέρα"
            value={to}
            min={from}
            onChange={(e) => e.target.value && m.setQ((x) => withRange(x, { from: x.range.from, to: e.target.value }))}
          />
        </div>
      </StepRows>
    </>
  );
}
