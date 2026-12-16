// Stage 3 «Έντυπο και έλεγχος» of the wizard «Οδηγός υπηρεσιών» (mockup A21, the simple version) and the screen after the save.
//
// Purpose: `StageCheck` says where the services are written (the app's form or the unit's own Excel) and checks the whole set
//   in three rows (set, services, form), each with «Άλλαξε». `StageDone` is the screen after «Τέλος: αποθήκευση», with
//   «Άνοιξε τον χάρτη…» when the set writes on the unit's own Excel.
// Does NOT: draw the paper on the right (left out: the set does not exist before the save, so there is no real ΦΡΟΥΡΑ to show),
//   place a service on the form of the app (PC.4) or save (`useWizard.finish`).
// Owner layer: renderer/features/svc-wizard. Why: PB.3a.
// Covering test: test/pb3-svc-wizard-ui.test.ts.
import { useMapOpen } from '../../../shared/model';
import { Button } from '../../../shared/ui';
import { entryLine, formText, ownExcel, setText, totalsOf, totalsText } from '../model/draft';
import type { Saved, WizardModel } from '../model/useWizard';

/** One row of the check: its name, the value and the button back to its stage. */
function row(title: string, value: string, onChange: () => void) {
  return (
    <div className="sw-kv__row">
      <dt>{title}</dt>
      <dd>{value}</dd>
      <Button variant="outline" onClick={onChange}>
        Άλλαξε
      </Button>
    </div>
  );
}

/** Stage 3. */
export function StageCheck({ m }: { m: WizardModel }) {
  const { st, choice, entries } = m;
  const own = ownExcel(st, choice);
  const made = entries.filter((e) => e.report?.service);
  return (
    <div className="sw-stage">
      <section className="sw-card">
        <h3 className="sw-card__title">Πού γράφονται οι υπηρεσίες;</h3>
        <p className="sw-help">{formText(own)}</p>
      </section>
      <section className="sw-card">
        <h3 className="sw-card__title">Έλεγχος του σετ</h3>
        <dl className="sw-kv">
          {row('Σετ', setText(st, choice), () => m.go(0))}
          {row('Υπηρεσίες', totalsText(totalsOf(entries)), () => m.go(1))}
          {row('Έντυπο', own ? 'Του Excel της μονάδας · «Χάρτης…» μετά την αποθήκευση' : 'Της εφαρμογής', () =>
            m.go(1),
          )}
        </dl>
        <ul className="sw-lines">
          {made.map((e) => (
            <li key={e.id}>{entryLine(e.report!)}</li>
          ))}
        </ul>
      </section>
      {m.problem && <p className="sw-bad">{m.problem}</p>}
    </div>
  );
}

/** The screen after the save. */
export function StageDone({ saved, onClose }: { saved: Saved; onClose: () => void }) {
  const openMap = useMapOpen();
  return (
    <div className="sw-stage">
      <div className="sw-done">
        <span className="sw-done__mark" aria-hidden="true">
          ✓
        </span>
        <div>
          <h3 className="sw-card__title">Οι υπηρεσίες αποθηκεύτηκαν στο σετ ΦΡΟΥΡΑ {saved.label}</h3>
          <p className="sw-help">{totalsText(saved.totals)}. Με μία «Αναίρεση» φεύγουν όλες μαζί.</p>
        </div>
      </div>
      {saved.mapOf ? (
        <section className="sw-card">
          <p className="sw-help">Το σετ γράφει στο Excel της μονάδας σου. Βάλε τις νέες θέσεις στο έντυπο:</p>
          <Button
            onClick={() => {
              onClose();
              openMap(saved.mapOf!);
            }}
          >
            Άνοιξε τον χάρτη…
          </Button>
        </section>
      ) : (
        <p className="sw-help">
          Θα τις βρεις στις Θέσεις, στον Έλεγχο υπηρεσιών και στο Excel της ΦΡΟΥΡΑΣ, σε δικούς τους πίνακες.
        </p>
      )}
    </div>
  );
}
