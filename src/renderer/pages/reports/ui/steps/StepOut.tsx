// Έντυπα › form page, step 5 «Πού βγαίνει»: the name of the form at the whole width, where «Βγάλε» sends it as four
// large choices (a new Excel, print only, a sheet in the Δυναμολόγιο or in another Excel), «Ένα χαρτί ή πολλά»,
// «Περισσότερες επιλογές» (the papers of the day, fixed letter size, the sheet and its refresh, no empty rows), and in
// plain words what will happen.
// Purpose: `StepOut`.
// Does NOT: write anything (main), decide the plan (core/reports `outPlan`) or make the words of the choices
//   (model/pageRows.ts).
// Owner layer: renderer/pages/reports. Why: moved from screens/reports.ts; Έντυπα redesign step F (plan section 4.6,
//   picture 09) gave it the new look.
// Covering test: test/reports-out-step.test.ts, test/rep-page.test.ts, test/reports-flow.test.ts.
import type { OwnField } from '../../../../../core/model/ownField';
import { fieldsFor } from '../../../../../core/people/ownFields';
import { OWN_KEY, isOwnKey } from '../../../../../core/reports/ownCols';
import { useMemo } from 'react';
import type { Settings } from '../../../../../core/model/settings';
import type { TplInspect } from '../../../../../shared/api';
import {
  SPLITS,
  dailyOk,
  outPlan,
  rowsSay,
  splitFits,
  splitOk,
  type RepSplit,
  type Report,
  type Row,
} from '../../../../../shared/reports';
import { upper } from '../../../../../shared/text';
import { hasVals } from '../../../../../shared/values';
import { useStore } from '../../../../shared/model';
import { Alert, Button, Select } from '../../../../shared/ui';
import type { Mode } from '../../model/draft';
import { ANA_TITLE } from '../../model/anaWords';
import { OUT_CHOICES, outChoice, planLine, splitSay, type OutChoice } from '../../model/pageRows';
import { dailyLabel, splitsShown, targetsShown } from '../../model/repShown';
import { fileName } from '../../model/text';
import { formMoreRows } from '../../../../../core/reports/recResolve';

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
  /** The name the form gets when the field stays empty. */
  auto: string;
  /** The rows of each table, as the line of tables counts them. */
  tinfo?: { cnt?: number }[];
}

type Target = NonNullable<Report['target']>;

interface OutCtx extends StepOutProps {
  t: Target;
  setT: (x: Partial<Target>) => void;
  sheet: boolean;
  random: boolean;
  /** The closed functions. */
  st: Pick<Settings, 'hide'>;
  /** The own fields a form can be split by. */
  own: OwnField[];
}

// the name of the form, at the whole width; an empty name is never a stop (@decision Michael 29/10)
function nameField({ r, upd, auto }: OutCtx) {
  return (
    <div className="repout__name">
      <label className="repout__l" htmlFor="o-name">
        Όνομα του εντύπου <small>(έτσι θα το βρίσκεις στη λίστα)</small>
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
      <span className="field__help">
        {r.name.trim()
          ? 'Με αυτό το βρίσκεις και στην αναζήτηση (Ctrl+K).'
          : 'Αν το αφήσεις κενό, θα το πω «' + auto + '».'}
      </span>
    </div>
  );
}

// «Πού βγαίνει»: the four places as large choices
function outsField({ r, upd, t, sheet, auto, st }: OutCtx) {
  const now = outChoice(r);
  const setOut = async (v: OutChoice['v']) => {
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
    upd({ out: v });
  };
  return (
    <section className="repout__where" aria-label="Πού βγαίνει">
      <b className="repout__l">Πού βγαίνει</b>
      <div className="repkind__tiles">
        {targetsShown(st, OUT_CHOICES, now).map((o) => (
          <button
            key={o.v}
            type="button"
            className="repkind__tile"
            aria-pressed={now === o.v}
            onClick={() => setOut(o.v)}
          >
            <b>{o.t}</b>
            <small>{o.h}</small>
          </button>
        ))}
      </div>
      {sheet && sheetLine(r, t, upd, auto)}
    </section>
  );
}

// a sheet in an Excel: which sheet of which file, in one line, and «Άλλο αρχείο…»
function sheetLine(r: Report, t: Target, upd: OutCtx['upd'], auto: string) {
  return (
    <p className="repout__sheet">
      {'Φύλλο «' + upper(t.sheet || r.name.trim() || auto).trim() + '» στο '}
      <b>{t.to === 'file' ? fileName(t.file) || 'αρχείο που θα διαλέξεις' : 'Δυναμολόγιο'}</b>.{' '}
      {t.to === 'file' && (
        <Button
          size="sm"
          variant="outline"
          onClick={async () => {
            const f = await window.api.repPickFile();
            if (f) upd({ target: { ...t, file: f } });
          }}
        >
          Άλλο αρχείο…
        </Button>
      )}
    </p>
  );
}

// «Ένα χαρτί ή πολλά»: one form for all, or one for each room, platoon, Σ.Ι., company
function splitField({ r, upd, st, own }: OutCtx) {
  const field = own.find((f) => OWN_KEY + f.id === r.splitBy);
  return (
    <div className="repout__split">
      <label className="repout__l" htmlFor="o-split">
        Ένα χαρτί ή πολλά
      </label>
      <Select
        id="o-split"
        className="ui-select"
        value={field ? r.splitBy : r.split || 'none'}
        onChange={(e) => {
          const v = e.target.value;
          upd(isOwnKey(v) ? { split: 'none', splitBy: v } : { split: v as RepSplit, splitBy: undefined });
        }}
      >
        {splitsShown(st, SPLITS, r.split)
          .filter((x) => x.value === 'none' || splitOk(r.kind))
          .map((x) => (
            <option key={x.value} value={x.value}>
              {x.label}
            </option>
          ))}
        {own.map((f) => (
          <option key={f.id} value={OWN_KEY + f.id}>
            {'Ανά «' + f.name + '»'}
          </option>
        ))}
      </Select>
      <span className="field__help">{splitSay(r, field?.name)}</span>
    </div>
  );
}

// the name of the sheet and «Ενημερώνεται μόνο του» (a sheet in an Excel)
function sheetFields({ r, t, setT, random, auto }: OutCtx) {
  return (
    <>
      <div className="field">
        <label className="field__label" htmlFor="o-sheet">
          Όνομα φύλλου
        </label>
        <input
          id="o-sheet"
          className="ui-input"
          maxLength={31}
          placeholder={upper(r.name.trim() || auto).trim()}
          value={t.sheet}
          onChange={(e) => setT({ sheet: e.target.value })}
        />
        <span className="field__help">
          Αν υπάρχει ήδη φύλλο με αυτό το όνομα που δεν το έφτιαξε το έντυπο, θα σε ρωτήσει πριν γράψει από πάνω.
        </span>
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

// «Βγαίνει και από «Τα χαρτιά της μέρας»» and «Σταθερό μέγεθος γραμμάτων»
function checks({ r, upd, st }: OutCtx) {
  return (
    <>
      <label className="ui-checkrow">
        <input
          type="checkbox"
          className="ui-check"
          disabled={!dailyOk(r)}
          checked={!!r.daily && dailyOk(r)}
          onChange={(e) => upd({ daily: e.target.checked })}
        />
        {dailyLabel(st)}
        {dailyOk(r) ? '' : ' (όχι με τυχαίους ή «Ρώτα κάθε φορά»)'}
      </label>
      <div className="field">
        <label className="ui-checkrow">
          <input
            type="checkbox"
            className="ui-check"
            aria-label="Σταθερό μέγεθος γραμμάτων"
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
    </>
  );
}

// «Περισσότερες επιλογές»: the rare choices, with those that are on in the closed line
function moreBox(c: OutCtx) {
  const { r, upd, mode, insp, sheet, t } = c;
  const trim = mode === 'upload' && insp && insp.prepared > 1;
  const on = [
    ...(r.daily && dailyOk(r) ? ['στα χαρτιά της μέρας'] : []),
    ...(r.fixsz ? ['σταθερά γράμματα'] : []),
    ...(sheet && t.auto ? ['ενημερώνεται μόνο του'] : []),
    ...(trim && r.trim ? ['χωρίς κενές γραμμές'] : []),
  ];
  return (
    <details className="repick__more">
      <summary>
        <b>Περισσότερες επιλογές</b>
        <span className="muted">
          {on.length
            ? 'Τώρα: ' + on.join(', ')
            : 'χαρτιά της μέρας, σταθερά γράμματα' + (sheet ? ', όνομα φύλλου' : '')}
        </span>
      </summary>
      <div className="stack">
        {checks(c)}
        {sheet && sheetFields(c)}
        {trim && (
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
      </div>
    </details>
  );
}

// «Τι θα γίνει με «Αποθήκευση και Βγάλε»»
function planNote({ r, rows, random, tinfo }: OutCtx, extra: Row[][], planText: string) {
  return (
    <Alert tone="info">
      <b>Τι θα γίνει με «Αποθήκευση και Βγάλε»</b>
      <ul className="rep-plan">
        <li>
          {extra.length ? 'Πίνακας 1: ' : ''}
          {r.ana ? ANA_TITLE : rowsSay(r, r.rec?.offices ? (tinfo?.[0].cnt ?? 0) : rows.length)}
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
            {t.ana ? ANA_TITLE : rowsSay(t, (t.rec?.offices ? tinfo?.[i + 1].cnt : extra[i]?.length) || 0)}.
          </li>
        ))}
        <li>
          {planLine(
            r.rec?.offices?.each ? 'Ένα φύλλο για κάθε γραφείο.' : planText,
            rows.length,
            hasVals(r) || !!r.rec?.offices,
          )}
        </li>
        {random && <li>Μετά, κάθε «Βγάλε…» από τη λίστα κάνει νέα κλήρωση και σου τη δείχνει πριν βγει.</li>}
      </ul>
    </Alert>
  );
}

/** Step 5 of the form page. */
export function StepOut(props: StepOutProps) {
  const { r, upd, rows, d } = props;
  const { state } = useStore();
  const t: Target = r.target || { to: 'people', sheet: '' };
  const setT = (x: Partial<Target>) => upd({ target: { ...t, ...x } });
  const sheet = r.out === 'sheet';
  const own = fieldsFor(state, r.kind === 'cadre' ? 'c' : 'p').filter((f) => splitFits(state, r.kind, OWN_KEY + f.id));
  const canSplit = splitOk(r.kind) || own.length > 0;
  // an empty name is saved as `auto` (pageSave), so the file and the sheet are said with that name
  const named = r.name.trim() ? r : { ...r, name: props.auto };
  const plan = outPlan(state, named, rows, d);
  const extra = useMemo(() => formMoreRows(state, r, d), [state, r.more, d]);
  const noRoster = sheet && t.to !== 'file' && !state.settings.sources?.people?.file;
  const c: OutCtx = { ...props, t, setT, sheet, random: r.pick.mode === 'random', st: state.settings, own };
  return (
    <div className="repout">
      {nameField(c)}
      {outsField(c)}
      {noRoster && (
        <Alert tone="warn">
          Δεν έχει οριστεί Δυναμολόγιο: όρισέ το στα Αρχεία Excel ή διάλεξε «Φύλλο σε άλλο Excel…».
        </Alert>
      )}
      {canSplit && splitField(c)}
      {moreBox(c)}
      {planNote(c, extra, plan.text)}
    </div>
  );
}
