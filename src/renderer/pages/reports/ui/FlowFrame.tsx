// Έντυπα › form page: the frame every step has. The title line («‹ Έντυπα», «Νέο έντυπο» or «Άλλαξε το έντυπο», the
// name, whether the form is saved, «Άκυρο»), the line of steps (✓ on the steps the user has seen, «!» on a step with
// something missing) and the bar at the bottom («‹ Πίσω», one sentence, the main button at the right).
// Purpose: `flowHead`, `flowSteps`, `flowFoot`.
// Does NOT: hold state (model/useReportPage.ts), make the words (model/flow.ts) or draw a step.
// Owner layer: renderer/pages/reports. Why: Έντυπα redesign, plan section 4: one main button on a screen, always at
//   the bottom right; «Πίσω» always at the bottom left.
// Covering test: test/reports-flow-frame.test.ts, test/rep-page.test.ts.
import { cx } from '../../../shared/lib/cx';
import { Button } from '../../../shared/ui';
import { LAST, STEP, footText, headWords, stepMark } from '../model/flow';
import type { ReportPageModel } from '../model/useReportPage';

/** The title line of the page. */
export function flowHead(m: ReportPageModel) {
  const h = headWords(m.facts, m.dirty);
  return (
    <header className="repflow__head">
      <Button variant="ghost" onClick={m.back} data-tip="Πίσω στη λίστα των εντύπων (Esc)">
        ‹ Έντυπα
      </Button>
      <h1 className="repflow__title">
        {h.title}
        {h.name && <small>{h.name}</small>}
      </h1>
      {h.state && (
        <span className={cx('repflow__state', h.warn && 'is-warn')} role="status">
          {h.state}
        </span>
      )}
      <Button variant="ghost" onClick={m.back} data-tip="Κλείνει χωρίς αποθήκευση (ρωτά αν άλλαξες κάτι)">
        Άκυρο
      </Button>
    </header>
  );
}

const SIGN: Record<string, string> = { done: '✓', need: '!' };

/** The line of the steps 1 to 6. A press opens the step. */
export function flowSteps({ names, step, top, facts, goStep }: ReportPageModel) {
  return (
    <ol className="repflow__steps" aria-label="Τα βήματα του εντύπου">
      {names.map((name, i) => {
        const n = i + 1;
        const mark = stepMark(n, step, top, facts);
        return (
          <li key={name}>
            <button
              type="button"
              className={cx('repflow__step', mark && 'is-' + mark)}
              aria-current={mark === 'on' ? 'step' : undefined}
              aria-label={mark === 'need' ? name + ' (λείπει κάτι)' : undefined}
              data-tip={mark === 'need' ? facts.need : undefined}
              onClick={() => goStep(n)}
            >
              <span className="repflow__n" aria-hidden="true">
                {SIGN[mark] || n}
              </span>
              {name}
            </button>
          </li>
        );
      })}
    </ol>
  );
}

// the save buttons: both on «Έλεγχος»; on the other steps of a saved form only «Αποθήκευση»
function saveButtons({ step, editing, busy, why6, dirty, save }: ReportPageModel) {
  const last = step === LAST;
  if (!last && !editing) return null;
  const why = why6 || (!last && !dirty ? 'Δεν άλλαξες κάτι' : '');
  return (
    <>
      <Button variant="outline" disabled={busy || !!why} why={why} onClick={() => save(false)}>
        Αποθήκευση
      </Button>
      {last && (
        <Button disabled={busy || !!why6} why={why6} onClick={() => save(true)}>
          {busy ? 'Γίνεται…' : 'Αποθήκευση και Βγάλε'}
        </Button>
      )}
    </>
  );
}

/** The bar at the bottom of the page. */
export function flowFoot(m: ReportPageModel) {
  const { step, top, names, goStep, facts, mode, quick, vals, vsel } = m;
  const start = step === STEP.start || !mode;
  // after «Έλεγχος» the way back is one press; a ready example goes back to the examples
  const backTo = step === LAST ? (quick ? STEP.start : STEP.out) : top === LAST ? LAST : step - 1;
  const backText = step === LAST && quick ? '‹ Άλλο υπόδειγμα' : backTo === LAST ? '‹ Πίσω στον έλεγχο' : '‹ Πίσω';
  return (
    <footer className="repflow__foot">
      {!start && (
        <Button variant="outline" onClick={() => goStep(backTo)}>
          {backText}
        </Button>
      )}
      <span className="repflow__say">{footText(step, facts, vals[vsel]?.rows.length)}</span>
      {saveButtons(m)}
      {start && mode && <Button onClick={() => goStep(STEP.kind)}>Συνέχισε: {names[0]} ›</Button>}
      {!start && step < LAST && <Button onClick={() => goStep(step + 1)}>Επόμενο: {names[step]} ›</Button>}
    </footer>
  );
}
