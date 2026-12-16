// Step 4 «Ομάδες και σύνολα» of the wizard «Νέα ΗΚΑΙ»: the totals of the columns and of the rows, and how they are written.
//
// Purpose: `StepTotals` (mockup C16): «Στήλες»: ΚΩΛΥΟΜΕΝΟΙ + Σύνολο κωλυομένων, ΑΠΟΝΤΕΣ + Σύνολο απόντων, «Διαθέσιμοι = Σύνολο
//   δύναμης − Σύνολο απόντων»; «Γραμμές»: the sums of officers, NCOs and soldiers and the fixed «Γενικό σύνολο»; «Τα σύνολα
//   γράφονται» ως τύποι του Excel / ως αριθμοί.
// Does NOT: count (core/hkai/hkTable.ts).
// Owner layer: renderer/pages/hkai. Why: PC.6d2.
// Covering test: test/pc6d2-new-hk-ui.test.ts.
import { setTotal } from '../../model/newHk';
import type { NewHk } from '../../model/useNewHk';
import { Tick } from './Tick';

/** The step. */
export function StepTotals({ m }: { m: NewHk }) {
  const t = m.draft.def.totals;
  const on = (key: Parameters<typeof setTotal>[1]) => (v: boolean) => m.edit((d) => setTotal(d, key, v));
  return (
    <div className="hknew__step">
      <div className="hknew__group">
        <b>Στήλες</b>
        <Tick on={!!t.kolSum} label="Σύνολο κωλυομένων (στο τέλος της ομάδας ΚΩΛΥΟΜΕΝΟΙ)" onChange={on('kolSum')} />
        <Tick on={!!t.absSum} label="Σύνολο απόντων (στο τέλος της ομάδας ΑΠΟΝΤΕΣ)" onChange={on('absSum')} />
        <Tick on={!!t.avail} label="Διαθέσιμοι = Σύνολο δύναμης − Σύνολο απόντων" onChange={on('avail')} />
      </div>
      <div className="hknew__group">
        <b>Γραμμές</b>
        <Tick on={!!t.rowSums} label="Σύνολο αξιωματικών · υπαξιωματικών · οπλιτών" onChange={on('rowSums')} />
        <p className="hknew__fixed">Γενικό σύνολο: υπάρχει πάντα.</p>
      </div>
      <div className="hknew__field" role="group" aria-label="Τα σύνολα γράφονται">
        <span className="hknew__label">Τα σύνολα γράφονται</span>
        <div className="hknew__choices">
          {(
            [
              [true, 'Ως τύποι του Excel'],
              [false, 'Ως αριθμοί'],
            ] as const
          ).map(([k, l]) => (
            <button
              key={l}
              type="button"
              className="hknew__chip"
              aria-pressed={!!t.formulas === k}
              onClick={() => on('formulas')(k)}
            >
              {l}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
