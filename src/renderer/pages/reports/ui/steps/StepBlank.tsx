// Έντυπα › form page, step «Ποιοι μπαίνουν» for the tables that are not the plain first one: a table 2, 3… (the same
// choices for the day of the form, with no draw: the draw belongs to the first table), the rows from a list of a
// «Κενός πίνακας» (the same conditions as a table of soldiers or cadres; everybody who passes goes in, the own rows of
// «Στήλες» go below), and the «Κενός πίνακας» with no list (nobody is picked, only the day stays).
// Purpose: `PickTable`.
// Does NOT: decide who is in or which table is open (model/openPick.ts, core/reports `candidates`, `rowsOf`).
// Owner layer: renderer/pages/reports. Why: moved from screens/reports.ts (`SubPick`, `BlankSrc`, `StepBlank`); the
//   texts are the same, the open table now comes from the page (`OpenPick`), which also shows its people at the right.
// Covering test: test/rep-page.test.ts, test/report-blank.test.ts, test/reports-tables.test.ts,
//   test/reports-pick-step.test.ts.
import type { RecDef } from '../../../../../core/reports/recTypes';
import { fnShown } from '../../../../shared/lib/functions';
import { useStore } from '../../../../shared/model';
import { blankN, splitOk, type Report } from '../../../../../shared/reports';
import { Alert, Segmented } from '../../../../shared/ui';
import type { OpenPick } from '../../model/openPick';
import { kindLbl } from '../../model/text';
import { StepPick } from './StepPick';
import type { OfficeAnswer } from '../../model/useOfficeRows';
import { StepRec } from './StepRec';

// «Για ποια μέρα» of a «Κενός πίνακας» that is the first table (its date and its value tables follow the day)
function dayRow(r: Report, upd: (x: Partial<Report>) => void) {
  return (
    <div className="field">
      <span className="field__label">Για ποια μέρα</span>
      <Segmented
        small={true}
        value={r.day}
        onChange={(day) => upd({ day })}
        items={[
          { value: 'today', label: 'Σήμερα' },
          { value: 'tomorrow', label: 'Αύριο' },
          { value: 'ask', label: 'Ρώτα κάθε φορά' },
        ]}
      />
    </div>
  );
}

// a «Κενός πίνακας» with rows from a list: who goes in first, and the own rows below
function srcNote({ t, n }: OpenPick, r: Report) {
  const src = t ? t.src : r.src;
  const own = blankN((t ? t.pick : r.pick).n, src);
  return (
    <p className="note" style={{ margin: 0 }}>
      {'Πίνακας '}
      {n}
      {t?.title ? ' «' + t.title + '»' : ''}
      {' (κενός πίνακας): πρώτα μπαίνουν όσοι '}
      {src === 'cadre' ? 'από τα στελέχη' : 'στρατιώτες'}
      {' περνούν τους όρους, για τη μέρα του εντύπου, και από κάτω '}
      {own ? 'οι ' + own + ' δικές σου γραμμές' : 'όσες δικές σου γραμμές βάλεις στο «Στήλες»'}. Μπαίνουν όλοι όσοι
      περνούν τους όρους (όχι τυχαίοι).
    </p>
  );
}

// a table 2, 3… with people
function subNote({ t, n }: OpenPick, r: Report) {
  if (!t) return null;
  return (
    <p className="note" style={{ margin: 0 }}>
      {'Πίνακας '}
      {n}
      {t.title ? ' «' + t.title + '»' : ''}
      {' ('}
      {kindLbl(t.kind).toLowerCase()}): για την ίδια μέρα με τον πρώτο. Μπαίνουν όλοι όσοι περνούν τους όρους ή οι
      πρώτοι Ν· τυχαίοι μόνο στον πρώτο πίνακα.
      {r.splitBy || (r.split && r.split !== 'none' && splitOk(t.kind))
        ? ' Με χωριστά φύλλα ανά ομάδα, ο καθένας μπαίνει στο φύλλο της ομάδας του.'
        : ''}
    </p>
  );
}

// a «Κενός πίνακας» with no list: nobody is picked
function noneNote({ t, n }: OpenPick, r: Report, hkai: boolean) {
  if (t ? t.hk : r.hk)
    return (
      <Alert tone="info">
        {'Οι γραμμές του πίνακα ' +
          n +
          ' βγαίνουν από ' +
          (hkai ? 'την ΗΚΑΙ' : 'τα δεδομένα της μέρας') +
          ', για τη μέρα του εντύπου: δεν διαλέγεις άτομα εδώ.'}
      </Alert>
    );
  if (t ? t.ana : r.ana)
    return (
      <Alert tone="info">
        {'Οι γραμμές του πίνακα ' +
          n +
          ' βγαίνουν από τις «Αναλύσεις», για τη μέρα του εντύπου: δεν διαλέγεις άτομα εδώ.'}
      </Alert>
    );
  return t ? (
    <Alert tone="info">
      {'Ο πίνακας '}
      {n}
      {t.title ? ' «' + t.title + '»' : ''}
      {' (κενός πίνακας) δεν παίρνει άτομα: οι '}
      {blankN(t.pick.n)}
      {' γραμμές του είναι αυτές που ορίζεις και γράφεις στο «Στήλες».'}
    </Alert>
  ) : (
    <Alert tone="info">
      {'Ο κενός πίνακας δεν παίρνει άτομα: οι '}
      {blankN(r.pick.n)}
      {' γραμμές του πίνακα είναι αυτές που ορίζεις και γράφεις στο «Στήλες».'}
    </Alert>
  );
}

/** Props of `PickTable`: the form, the way to change it, the open table, and what to do when a draw is chosen. */
export interface PickTableProps {
  r: Report;
  upd: (x: Partial<Report>) => void;
  open: OpenPick;
  onDraw?: () => void;
  /** The rows the open table of records writes now; 0 for a list of people. */
  recCount?: number;
  /** The day of the paper. */
  d: string;
  /** What the offices below give the open table of records, and the change of its choice. */
  officeAnswer?: OfficeAnswer;
  setOffices?: (offices: RecDef['offices']) => void;
}

// «Ποια μπαίνουν» of a table of records (a thing of «Αναλύσεις»)
function recStep({ r, upd, open, d, recCount = 0, officeAnswer, setOffices }: PickTableProps, rec: RecDef) {
  const { t } = open;
  const set = (next: RecDef) =>
    upd(t ? { more: (r.more || []).map((m) => (m.id === t.id ? { ...m, rec: next } : m)) } : { rec: next });
  return (
    <div className="stack">
      {!t && dayRow(r, upd)}
      <StepRec
        key={(t?.id ?? 'main') + rec.of}
        rec={rec}
        set={set}
        n={recCount}
        d={d}
        day={r.day}
        answer={officeAnswer}
        setOffices={setOffices}
      />
    </div>
  );
}

/** «Ποιοι μπαίνουν» of the open table: its note, and its choices when it takes people. */
export function PickTable(props: PickTableProps) {
  const { r, upd, open, onDraw } = props;
  const { mode, t, tr, p } = open;
  const first = !t;
  const hkai = fnShown(useStore().state.settings, 'hkai');
  const rec = t ? t.rec : r.rec;
  if (rec) return recStep(props, rec);
  if (mode === 'main' && p) return <StepPick r={tr} upd={open.upd} p={p} onDraw={onDraw} />;
  return (
    <div className="stack">
      {mode === 'none' && noneNote(open, r, hkai)}
      {first && dayRow(r, upd)}
      {mode === 'src' && srcNote(open, r)}
      {mode === 'sub' && subNote(open, r)}
      {mode !== 'none' && p && <StepPick key={tr.id} r={tr} upd={open.upd} p={p} sub={true} bsrc={mode === 'src'} />}
    </div>
  );
}
