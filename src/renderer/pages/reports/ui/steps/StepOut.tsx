// Έντυπα › form page, step 5 «Πού βγαίνει»: the name, one form for all or one per group (also in the print), what
// «Βγάλε» does (a new Excel, print only, a sheet in the Δυναμολόγιο or in another Excel), and in plain words what will
// happen.
// Purpose: `StepOut`.
// Does NOT: write anything (main) or decide the plan (core/reports `outPlan`).
// Owner layer: renderer/pages/reports. Why: moved from screens/reports.ts; htm became TSX with the same markup.
// Covering test: test/rep-page.test.ts, test/reports-flow.test.ts.
import { useMemo } from 'react';
import type { TplInspect } from '../../../../../shared/api';
import {
  SPLITS,
  SPLIT_NOUN,
  dailyOk,
  moreRows,
  outPlan,
  rowNoun,
  splitOk,
  type RepSplit,
  type Report,
  type Row,
} from '../../../../../shared/reports';
import { useStore } from '../../../../shared/model';
import { Alert, Button, Segmented } from '../../../../shared/ui';
import type { Mode } from '../../model/draft';
import { fileName } from '../../model/text';

const OUTS: { v: string; t: string; h: string }[] = [
  { v: 'file', t: 'Νέο αρχείο Excel', h: 'Φτιάχνεται ένα αρχείο στον φάκελο των Excel και ανοίγει.' },
  {
    v: 'print',
    t: 'Μόνο εκτύπωση',
    h: 'Ανοίγει κατευθείαν η προεπισκόπηση εκτύπωσης (το αρχείο μένει κι αυτό στον φάκελο).',
  },
  {
    v: 'people',
    t: 'Φύλλο στο Δυναμολόγιο',
    h: 'Γράφεται ως φύλλο μέσα στο Excel του Δυναμολογίου. Ξαναγράφεται μόνο αυτό το φύλλο.',
  },
  { v: 'other', t: 'Φύλλο σε άλλο Excel…', h: 'Όπως το προηγούμενο, σε ένα Excel που διαλέγεις.' },
];

/** Props of `StepOut`. */
export interface StepOutProps {
  r: Report;
  upd: (x: Partial<Report>) => void;
  mode: Mode | null;
  /** The file of the user, when the form has one (its ready rows). */
  insp: TplInspect | null;
  /** Who is in the first table now. */
  rows: Row[];
  /** The day of the form (yyyy-mm-dd). */
  d: string;
}

type Target = NonNullable<Report['target']>;

interface OutCtx extends StepOutProps {
  t: Target;
  setT: (x: Partial<Target>) => void;
  sheet: boolean;
  random: boolean;
  split: boolean;
}

function nameField({ r, upd }: OutCtx) {
  return (
    <div className="field">
      <label className="field__label" htmlFor="o-name">
        Όνομα εντύπου
      </label>
      <input
        id="o-name"
        className="ui-input"
        aria-label="Όνομα εντύπου"
        data-autofocus=""
        placeholder="π.χ. Αγγαρεία μαγειρείων"
        value={r.name}
        onChange={(e) => upd({ name: e.target.value })}
      />
      <span className="field__help">Έτσι το βρίσκεις στη λίστα και στην αναζήτηση (Ctrl+K).</span>
    </div>
  );
}

// «Ένα έντυπο για όλους ή χωριστό ανά ομάδα;»
function splitField({ r, upd, split }: OutCtx) {
  return (
    <div className="field">
      <span className="field__label">Ένα έντυπο για όλους ή χωριστό ανά ομάδα;</span>
      <Segmented small={true} value={r.split || 'none'} onChange={(sp) => upd({ split: sp })} items={SPLITS} />
      <span className="field__help">
        {split
          ? 'Ένα ' +
            (r.out === 'print' ? 'φύλλο (και σελίδα στην εκτύπωση)' : 'φύλλο') +
            ' για κάθε ' +
            SPLIT_NOUN[r.split as RepSplit][0] +
            ', με το ίδιο πρότυπο. Βάλε {ΟΜΑΔΑ} σε ένα κελί του προτύπου για να γράφεται εκεί π.χ. «' +
            (r.split === 'room'
              ? 'ΘΑΛΑΜΟΣ 3'
              : r.split === 'unit'
                ? 'ΟΥΛΑΜΟΣ Α'
                : r.split === 'sub'
                  ? 'Α ΛΟΧΟΣ'
                  : 'Ι1') +
            '».'
          : 'Όλοι σε ένα φύλλο.'}
      </span>
    </div>
  );
}

// «Όταν πατάς «Βγάλε»»
function outsField({ r, upd, t, sheet }: OutCtx) {
  const outVal = sheet ? (t.to === 'file' ? 'other' : 'people') : r.out;
  const setOut = async (v: string) => {
    if (v === 'other') {
      const f = t.file || (await window.api.repPickFile());
      if (!f) return;
      upd({ out: 'sheet', target: { ...t, to: 'file', file: f } });
      return;
    }
    if (v === 'people') {
      upd({ out: 'sheet', target: { ...t, to: 'people' } });
      return;
    }
    upd({ out: v as Report['out'] });
  };
  return (
    <div className="field">
      <span className="field__label">Όταν πατάς «Βγάλε»</span>
      <div className="rep-outs" role="radiogroup">
        {OUTS.map((o) => (
          <label key={o.v} className="rep-out">
            <input
              type="radio"
              name="rep-out"
              className="ui-check"
              checked={outVal === o.v}
              onChange={() => setOut(o.v)}
            />
            <span>
              <b>{o.t}</b>
              <small>{o.h}</small>
            </span>
          </label>
        ))}
      </div>
    </div>
  );
}

// a sheet in an Excel: its name, the file, and «Ενημερώνεται μόνο του»
function sheetFields({ r, t, setT, random }: OutCtx) {
  return (
    <>
      <div className="field-row">
        <div className="field">
          <label className="field__label" htmlFor="o-sheet">
            Όνομα φύλλου
          </label>
          <input
            id="o-sheet"
            className="ui-input"
            maxLength={31}
            placeholder={(r.name || 'ΕΝΤΥΠΟ').toUpperCase()}
            value={t.sheet}
            onChange={(e) => setT({ sheet: e.target.value })}
          />
          <span className="field__help">
            Αν υπάρχει ήδη φύλλο με αυτό το όνομα που δεν το έφτιαξε το έντυπο, θα σε ρωτήσει πριν γράψει από πάνω.
          </span>
        </div>
        {t.to === 'file' && (
          <div className="field" style={{ flex: 'none' }}>
            <span className="field__label">Αρχείο</span>
            <Button
              variant="outline"
              onClick={async () => {
                const f = await window.api.repPickFile();
                if (f) setT({ file: f });
              }}
            >
              {fileName(t.file) || 'Διάλεξε…'}
            </Button>
          </div>
        )}
      </div>
      <label className="ui-checkrow">
        <input
          type="checkbox"
          className="ui-check"
          disabled={random}
          checked={!!t.auto && !random}
          onChange={(e) => setT({ auto: e.target.checked })}
        />
        Ενημερώνεται μόνο του μετά από κάθε αλλαγή{random ? ' (όχι με τυχαίους: θα άλλαζαν κάθε φορά)' : ''}
      </label>
    </>
  );
}

// «Σταθερό μέγεθος γραμμάτων» and «Βγαίνει και από τα «Έντυπα ημέρας»»
function checks({ r, upd }: OutCtx) {
  return (
    <>
      <div className="field">
        <label className="ui-checkrow">
          <input
            type="checkbox"
            className="ui-check"
            checked={!!r.fixsz}
            onChange={(e) => upd({ fixsz: e.target.checked || undefined })}
          />
          Σταθερό μέγεθος γραμμάτων
        </label>
        <span className="field__help">
          {r.fixsz
            ? 'Τα γράμματα δεν μικραίνουν για να χωρέσουν: ό,τι δεν χωρά πάει σε δεύτερη γραμμή μέσα στο κελί, και η εκτύπωση βγαίνει με τα γράμματα του Excel σε όσες σελίδες χρειαστούν.'
            : 'Τώρα ένα μεγάλο όνομα μικραίνει λίγο για να χωρέσει, και η εκτύπωση μικραίνει τα γράμματα για να χωρέσει στις σελίδες που διάλεξες.'}
        </span>
      </div>
      <label className="ui-checkrow">
        <input
          type="checkbox"
          className="ui-check"
          disabled={!dailyOk(r)}
          checked={!!r.daily && dailyOk(r)}
          onChange={(e) => upd({ daily: e.target.checked })}
        />
        Βγαίνει και από «Τα χαρτιά της μέρας», μαζί με ΦΡΟΥΡΑ, ΗΚΑΙ και Εξοδούχους
        {dailyOk(r) ? '' : ' (όχι με τυχαίους ή «Ρώτα κάθε φορά»)'}
      </label>
    </>
  );
}

// «Τι θα γίνει με «Αποθήκευση και Βγάλε»»
function planNote({ r, rows, random }: OutCtx, extra: Row[][], planText: string) {
  return (
    <Alert tone="info">
      <b>Τι θα γίνει με «Αποθήκευση και Βγάλε»</b>
      <ul className="rep-plan">
        <li>
          {extra.length ? 'Πίνακας 1: ' : ''}
          {rows.length} {rowNoun(r.kind)}
          {', για '}
          {r.day === 'tomorrow' ? 'αύριο' : r.day === 'ask' ? 'τη μέρα που θα διαλέξεις' : 'σήμερα'}
          {random ? ': ακριβώς αυτοί της κλήρωσης στο «Ποιοι μπαίνουν»' : ''}.
        </li>
        {(r.more || []).map((t, i) => (
          <li key={t.id}>
            {'Πίνακας '}
            {i + 2}
            {t.title ? ' «' + t.title + '»' : ''}
            {': '}
            {extra[i]?.length || 0} {rowNoun(t.kind)}.
          </li>
        ))}
        <li>{planText}</li>
        {random && <li>Μετά, κάθε «Βγάλε…» από τη λίστα κάνει νέα κλήρωση και σου τη δείχνει πριν βγει.</li>}
      </ul>
    </Alert>
  );
}

/** Step 5 of the form page. */
export function StepOut(props: StepOutProps) {
  const { r, upd, mode, insp, rows, d } = props;
  const { state } = useStore();
  const t: Target = r.target || { to: 'people', sheet: '' };
  const setT = (x: Partial<Target>) => upd({ target: { ...t, ...x } });
  const sheet = r.out === 'sheet';
  const canSplit = splitOk(r.kind);
  const split = canSplit && !!r.split && r.split !== 'none';
  const plan = outPlan(state, r, rows, d);
  const extra = useMemo(() => moreRows(state, r, d), [state, r.more, d]);
  const noRoster = sheet && t.to !== 'file' && !state.settings.sources?.people?.file;
  const c: OutCtx = { ...props, t, setT, sheet, random: r.pick.mode === 'random', split };
  return (
    <div className="stack">
      {nameField(c)}
      {canSplit && splitField(c)}
      {outsField(c)}
      {sheet && sheetFields(c)}
      {mode === 'upload' && insp && insp.prepared > 1 && (
        <label className="ui-checkrow">
          <input
            type="checkbox"
            className="ui-check"
            checked={!!r.trim}
            onChange={(e) => upd({ trim: e.target.checked })}
          />
          {'Σβήσε τις κενές γραμμές του προτύπου που περισσεύουν (έχει '}
          {insp.prepared})
        </label>
      )}
      {checks(c)}
      {noRoster && (
        <Alert tone="warn">
          Δεν έχει οριστεί Δυναμολόγιο: όρισέ το στα Αρχεία Excel ή διάλεξε «Φύλλο σε άλλο Excel…».
        </Alert>
      )}
      {planNote(c, extra, plan.text)}
    </div>
  );
}
