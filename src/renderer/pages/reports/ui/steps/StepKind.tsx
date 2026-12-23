// Έντυπα › form page, step «Ποιους αφορά»: the kind of the form (or of the table the line «Πίνακες της σελίδας» has
// open) as large choices, each with what one row is and how many rows it has on the day of the paper. «Κενός
// πίνακας» is apart, under the others (not for a file of the user).
// Purpose: `StepKind`.
// Does NOT: change the form (the callback comes from model/useReportPage.ts); the start of a form is `StepStart`.
// Owner layer: renderer/pages/reports. Why: moved from screens/reports.ts; Έντυπα redesign step D (plan
//   `designs/entypa-ux-2026-12-05/sxedio.md` section 4.2) added the counts and the new look.
// Covering test: test/reports-pick-step.test.ts, test/rep-page.test.ts, test/reports-flow-frame.test.ts.
import type { Settings } from '../../../../../core/model/settings';
import { fnShown, sidesOf } from '../../../../shared/lib/functions';
import { useStore } from '../../../../shared/model';
import { kindHelp, offeredKinds } from '../../model/repShown';
import { REP_KINDS, type BuildOpts, type RepKind, type RepTpl } from '../../../../../shared/reports';
import type { Mode } from '../../model/draft';
import { ANA_ROWS, ANA_TITLE } from '../../model/anaWords';
import { kindCountText, type CountKind } from '../../model/pickRows';

/** Props of `StepKind`. `counts` = the rows of each kind on the day of the paper (model/stepPick.ts `useKindCounts`). */
export interface StepKindProps {
  /** The kind of the open table now. */
  kind: RepKind;
  setKind: (kind: RepKind) => void;
  /** The open table comes from «Αναλύσεις»: it is a `blank` table of the form, with other words. */
  ana?: boolean;
  mode: Mode | null;
  tpl: RepTpl | null;
  build: BuildOpts | null;
  counts: () => Record<CountKind, number>;
}

// what happens to the columns of the form when its kind changes, with examples of open functions only
function colsNote(st: Pick<Settings, 'hide'>): string {
  const gone = sidesOf(st) === 'all' ? ' (π.χ. ΑΣΜ στα στελέχη, εκεί είναι ΑΜ)' : '';
  const basic = fnShown(st, 'guard') ? ' (π.χ. θέση και ώρες στις υπηρεσίες)' : '';
  return 'Οι στήλες που δεν υπάρχουν στο είδος φεύγουν' + gone + ' και μπαίνουν οι βασικές του' + basic + '.';
}

/** One large choice per kind of form («Κενός πίνακας» only for a form the app makes). */
export function StepKind({ kind, setKind, ana, mode, tpl, build, counts }: StepKindProps) {
  const n = counts();
  const st = useStore().state.settings;
  const blank = mode !== 'upload' && REP_KINDS.find((k) => k.id === 'blank');
  return (
    <div className="repkind">
      <div className="repkind__tiles">
        {offeredKinds(st, kind).map(
          (k) =>
            k.id !== 'blank' && (
              <button
                key={k.id}
                type="button"
                className="repkind__tile"
                aria-pressed={kind === k.id}
                onClick={() => setKind(k.id)}
              >
                <b>{k.label}</b>
                <small>{kindHelp(st, k.id, k.help)}</small>
                <em>{kindCountText(k.id, n[k.id])}</em>
              </button>
            ),
        )}
      </div>
      {blank && (
        <button
          type="button"
          className="repkind__tile repkind__tile--wide"
          aria-pressed={kind === 'blank'}
          onClick={() => setKind('blank')}
        >
          <b>{ana ? ANA_TITLE : blank.label}</b>
          <small>{ana ? ANA_ROWS : blank.help}</small>
        </button>
      )}
      <p className="note">
        {mode === 'upload'
          ? 'Οι στήλες του «' + (tpl?.name || '') + '» ξαναδιαβάζονται για το είδος που διαλέγεις.'
          : build
            ? colsNote(st)
            : ''}
      </p>
    </div>
  );
}
