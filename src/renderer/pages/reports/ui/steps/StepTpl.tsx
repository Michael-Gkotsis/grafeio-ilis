// Έντυπα › form page, steps 1 and 2: «Πρότυπο» (a file of the user, a form the app makes from a ready example, or a
// template that exists) and «Τι αφορά» (the kind of the form).
// Purpose: `StepTpl`, `StepKind`.
// Does NOT: read a file or change the form (the callbacks come from model/useReportPage.ts).
// Owner layer: renderer/pages/reports. Why: moved from screens/reports.ts; htm became TSX with the same markup.
// Covering test: test/rep-page.test.ts.
import {
  PRESETS,
  REP_KINDS,
  blankBuild,
  type BuildOpts,
  type RepKind,
  type RepTpl,
  type Report,
} from '../../../../../shared/reports';
import { Alert, Button } from '../../../../shared/ui';
import type { Mode } from '../../model/draft';
import type { BuildPre } from '../../model/pageTpl';

/** Props of `StepTpl`. */
export interface StepTplProps {
  mode: Mode | null;
  tpl: RepTpl | null;
  build: BuildOpts | null;
  tpls: RepTpl[];
  upload: () => void;
  /** Starts a form the app makes (see `startBuild` in model/pageTpl.ts). */
  onBuild: (o: BuildOpts, name: string, jump?: boolean, blank?: boolean, pre?: BuildPre) => void;
  onTpl: (t: RepTpl) => void;
}

/** Step 1: the template in use, «Δικό σου Excel», «Φτιάξ' το εδώ» with the ready examples, and the saved templates. */
export function StepTpl({ mode, tpl, build, tpls, upload, onBuild, onTpl }: StepTplProps) {
  const cur =
    mode === 'build' && !tpl ? 'Φτιάχνεται εδώ: «' + (build?.title || '') + '»' : tpl ? '«' + tpl.name + '»' : '';
  return (
    <div className="stack">
      {cur && (
        <Alert tone="info">
          {'Πρότυπο: '}
          <b>{cur}</b>. Πάτα «Επόμενο» ή διάλεξε άλλο.
        </Alert>
      )}
      <div>
        <h3 className="rep-h">Δικό σου Excel</h3>
        <p className="note">
          Ένα έντυπο που ήδη έχεις (.xlsx). Κρατά τη μορφή του (γραμματοσειρές, πλαίσια, λογότυπο, υπογραφές) και η
          εφαρμογή συμπληρώνει μόνο τα στοιχεία.
        </p>
        <Button variant="outline" onClick={upload}>
          Φέρε ένα Excel που έχω…
        </Button>
      </div>
      <div>
        <h3 className="rep-h">Φτιάξ' το εδώ</h3>
        <p className="note">
          Η εφαρμογή φτιάχνει το Excel: κεφαλίδα και υπογραφές από τις Ρυθμίσεις, πλαίσια, Α/Α, επικεφαλίδες σε κάθε
          σελίδα.
        </p>
        <div className="rep-presets">
          {PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              className="rep-preset"
              onClick={() => onBuild(p.opts, p.name, false, false, p)}
            >
              <b>{p.name}</b>
              <small>{p.help}</small>
            </button>
          ))}
          <button type="button" className="rep-preset" onClick={() => onBuild(blankBuild(), '')}>
            <b>Απλή λίστα</b>
            <small>Α/Α, βαθμός, ονοματεπώνυμο. Προσθέτεις στήλες στο βήμα 3.</small>
          </button>
          <button type="button" className="rep-preset" onClick={() => onBuild(blankBuild(), '', false, true)}>
            <b>Κενός πίνακας</b>
            <small>
              Δικές σου στήλες και γραμμές, χωρίς άτομα· γράφεις ό,τι θες στα κελιά ή βάζεις τιμές από την εφαρμογή
            </small>
          </button>
        </div>
      </div>
      {tpls.length > 0 && (
        <div>
          <h3 className="rep-h">Πρότυπο που ήδη υπάρχει</h3>
          <div className="rep-presets">
            {tpls.map((t) => (
              <button
                key={t.id}
                type="button"
                className="rep-preset"
                aria-pressed={tpl?.id === t.id}
                onClick={() => onTpl(t)}
              >
                <b>{t.name}</b>
                <small>{t.built ? 'Φτιαγμένο εδώ' : 'Ανεβασμένο Excel'}</small>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

/** Props of `StepKind`. */
export interface StepKindProps {
  r: Report;
  setKind: (kind: RepKind) => void;
  mode: Mode | null;
  tpl: RepTpl | null;
  build: BuildOpts | null;
}

/** Step 2: one large button per kind of form («Κενός πίνακας» only for a form the app makes). */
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
