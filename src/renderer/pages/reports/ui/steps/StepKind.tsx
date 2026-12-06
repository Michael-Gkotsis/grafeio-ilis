// Έντυπα › form page, step «Ποιους αφορά»: the kind of the form.
// Purpose: `StepKind`.
// Does NOT: change the form (the callback comes from model/useReportPage.ts); the start of a form is `StepStart`.
// Owner layer: renderer/pages/reports. Why: moved from screens/reports.ts; htm became TSX with the same markup.
// Covering test: test/rep-page.test.ts, test/reports-flow-frame.test.ts.
import { REP_KINDS, type BuildOpts, type RepKind, type RepTpl, type Report } from '../../../../../shared/reports';
import type { Mode } from '../../model/draft';

/** Props of `StepKind`. */
export interface StepKindProps {
  r: Report;
  setKind: (kind: RepKind) => void;
  mode: Mode | null;
  tpl: RepTpl | null;
  build: BuildOpts | null;
}

/** One large button per kind of form («Κενός πίνακας» only for a form the app makes). */
export function StepKind({ r, setKind, mode, tpl, build }: StepKindProps) {
  return (
    <div className="stack">
      <div className="rep-kinds">
        {REP_KINDS.filter((k) => k.id !== 'blank' || mode !== 'upload').map((k) => (
          <button
            key={k.id}
            type="button"
            className="rep-preset"
            aria-pressed={r.kind === k.id}
            onClick={() => setKind(k.id)}
          >
            <b>{k.label}</b>
            <small>{k.help}</small>
          </button>
        ))}
      </div>
      <p className="note">
        {mode === 'upload'
          ? 'Οι στήλες του «' + (tpl?.name || '') + '» ξαναδιαβάζονται για το είδος που διαλέγεις.'
          : build
            ? 'Οι στήλες που δεν υπάρχουν στο είδος φεύγουν (π.χ. ΑΣΜ στα στελέχη, εκεί είναι ΑΜ) και μπαίνουν οι βασικές του (π.χ. θέση και ώρες στις υπηρεσίες).'
            : ''}
      </p>
    </div>
  );
}
