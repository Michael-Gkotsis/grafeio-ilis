// Έντυπα › «Πίνακας με αριθμούς» (the value table, Michael 24/10): the editor of one table. Every row has the user's
// text and a number the app counts from its catalogue of counts, or a value the user writes. The rows are a list
// with ONE open row; a row says how its number is made and shows the number of the day. The moment of the counts
// is one for all the tables with numbers of the form.
// Purpose: `ValueTableEditor`, `alignSeg`.
// Does NOT: count anything (core/reports/values*.ts; the numbers of the list come from `evalTables`, the code of the
//   export) or place the table on the page (`lay` comes from the caller).
// Owner layer: renderer/pages/reports. Why: moved from screens/valueEditor.ts; Έντυπα redesign step E (plan
//   `designs/entypa-ux-2026-12-05/sxedio.md` section 4.4) gave it the row list and the name «Πίνακας με αριθμούς».
// Covering test: test/reports-val-step.test.ts, test/reports-val-rows.test.ts, test/values.test.ts.
import { useMemo, type ReactNode } from 'react';
import { tagKey } from '../../../../../shared/reports';
import {
  atOf,
  markRow,
  rowOn,
  rowTag,
  tagId,
  tagsOf,
  type TAlign,
  type VAt,
  type VRow,
  type ValueTable,
} from '../../../../../shared/values';
import type { AppState } from '../../../../../shared/domain';
import { useNowMin } from '../../../../shared/lib/clock';
import { useStore } from '../../../../shared/model';
import { Button, Segmented } from '../../../../shared/ui';
import type { ColsView } from '../../model/useColsView';
import { MAX_ROWS, movedRow, numKey, rowWhen, rowsCount, tableNums, withRow } from '../../model/valRows';
import { AtPick } from './AtPick';
import { ValueAdd } from './ValueAdd';
import { RowEditor } from './ValueRow';

/** Props of `ValueTableEditor`. */
export interface ValueTableEditorProps {
  t: ValueTable;
  /** The number of the table, from 1 (for ids and labels). */
  n: number;
  set: (t: ValueTable) => void;
  del: () => void;
  at: VAt;
  setAt: (at: VAt) => void;
  /** The day of the form: the numbers of the rows are those of this day. */
  d: string;
  /** Which row is open (the view of the step: it closes when another table opens). */
  cv: ColsView;
  /** Every table with numbers of the form, to find a tag that is used twice. */
  all?: ValueTable[];
  /** The width and place controls of the table, drawn by the caller. */
  lay?: ReactNode;
  /** The form is the user's own Excel: the tags decide where the numbers go. */
  upload?: boolean;
}

const TA_ITEMS: { value: TAlign; label: string }[] = [
  { value: 'left', label: 'Αριστερά' },
  { value: 'center', label: 'Κέντρο' },
  { value: 'right', label: 'Δεξιά' },
];
/**
 * The switch «Αριστερά / Κέντρο / Δεξιά» of a title. The default (`def`) is not saved: `onChange` gets nothing for it.
 */
export const alignSeg = (value: TAlign | undefined, def: TAlign, onChange: (v?: TAlign) => void, label: string) => (
  <div className="rep-ta">
    <Segmented
      small={true}
      label={label}
      value={value || def}
      onChange={(v) => onChange(v === def ? undefined : v)}
      items={TA_ITEMS}
    />
  </div>
);

// the title of the table with its place, under the rows
function titleField({ t, n, set }: ValueTableEditorProps) {
  return (
    <div className="field">
      <label className="field__label" htmlFor={'vt-title' + n}>
        Τίτλος πάνω από τον πίνακα
      </label>
      <input
        id={'vt-title' + n}
        className="ui-input"
        placeholder="π.χ. ΔΥΝΑΜΗ (κενό: χωρίς τίτλο)"
        value={t.title || ''}
        onChange={(e) => set({ ...t, title: e.target.value })}
      />
      {alignSeg(
        t.ta,
        'left',
        (ta) => {
          const { ta: _a, ...rest } = t;
          set(ta ? { ...rest, ta } : rest);
        },
        'Στοίχιση τίτλου του πίνακα με αριθμούς ' + n,
      )}
    </div>
  );
}

// «Περισσότερες επιλογές» of the table: the moment of the counts, its size and place, only the tagged cells
function tableMore({ t, set, at, setAt, lay, upload }: ValueTableEditorProps) {
  return (
    <details className="repick__more">
      <summary>
        <b>Περισσότερες επιλογές</b>
        <small className="muted">
          {'στιγμή μέτρησης' +
            (lay ? ', μέγεθος και θέση στο χαρτί' : '') +
            (upload ? ', μόνο στα κελιά με ετικέτα' : '')}
        </small>
      </summary>
      <div className="stack">
        <AtPick at={at} set={setAt} />
        {lay}
        {upload && (
          <label
            className="ui-checkrow"
            data-tip={
              'Για δικό σου πρότυπο Excel: οι αριθμοί μπαίνουν μόνο στα κελιά με ετικέτα (π.χ. {ΠΑΡΟΝΤΕΣ}), χωρίς να γραφτεί πίνακας'
            }
          >
            <input
              type="checkbox"
              className="ui-check"
              checked={!!t.tagsOnly}
              onChange={(e) => {
                const { tagsOnly: _o, ...rest } = t;
                set(e.target.checked ? { ...rest, tagsOnly: true } : rest);
              }}
            />
            Μόνο στα κελιά του Excel με ετικέτα (χωρίς να γραφτεί πίνακας)
          </label>
        )}
      </div>
    </details>
  );
}

// «+ Πρόσθεσε αριθμό» (the list of ValueAdd.tsx), «+ Δική μου τιμή» and how many rows the table has
function addBar({ t, set, cv }: ValueTableEditorProps, st: AppState['settings']) {
  const full = t.rows.length >= MAX_ROWS;
  const addOwn = () => {
    set(withRow(t, true, st));
    cv.openCol(t.rows.length);
  };
  return (
    <div className="repcols__foot">
      <Button variant="outline" onClick={() => cv.setAdd(true)}>
        + Πρόσθεσε αριθμό
      </Button>
      <Button
        variant="ghost"
        disabled={full}
        why={'Ως ' + MAX_ROWS + ' γραμμές'}
        data-tip="Μια γραμμή με αριθμό ή κείμενο που γράφεις εσύ"
        onClick={addOwn}
      >
        + Δική μου τιμή
      </Button>
      <span className="note">{rowsCount(t.rows.length)}</span>
    </div>
  );
}

/**
 * The editor of the table with numbers `n`: its rows (up to 30, one open), the buttons that add a row, the title
 * (optional), «Περισσότερες επιλογές» and «Σβήσε τον πίνακα».
 */
export function ValueTableEditor(props: ValueTableEditorProps) {
  // every change of the table passes here, so a row with a measure an older version does not know gets its mark
  const set = (x: ValueTable) => props.set({ ...x, rows: x.rows.map(markRow) });
  const p = { ...props, set };
  const { t, n, del, at, d, cv, all, upload } = p;
  const { state: s, today } = useStore();
  const now = useNowMin();
  const min = atOf(s, at, d, today, now);
  // the numbers change only with what is counted, not with every key in a text of a row
  const key = numKey(t);
  // biome-ignore lint/correctness/useExhaustiveDependencies: `key` stands for the rows of `t` that change a number
  const nums = useMemo(() => tableNums(s, d, min, t, today), [s, d, min, today, key]);
  // tags that cannot be used: twice in the form, or the same as an item of the form ({ΣΥΝΟΛΟ}…)
  const tg = useMemo(() => tagsOf(all || [t], (id) => !!tagKey(id)), [all, t]);
  const badOf = (r: VRow, i: number): string => {
    const x = rowTag(r);
    if (!x || !rowOn(r)) return '';
    if (tg.taken.includes(x)) return 'Η {' + x + '} είναι ήδη στοιχείο εντύπου: γράψε άλλη ετικέτα.';
    const e = tg.map.get(tagId(x));
    return e && (e.t.id !== t.id || e.i !== i) ? 'Η {' + x + '} υπάρχει ήδη σε άλλη γραμμή: γράψε άλλη ετικέτα.' : '';
  };
  const move = (i: number, by: number) => {
    const next = movedRow(t, i, by);
    if (!next) return;
    set(next);
    // the open row stays the open one after a move
    if (cv.open === i) cv.openCol(i + by);
    else if (cv.open === i + by) cv.openCol(i);
  };
  if (cv.add) return <ValueAdd t={t} set={set} cv={cv} />;
  return (
    <div className="stack repvals">
      <ul className="repcols__list" aria-label="Γραμμές του πίνακα με αριθμούς">
        {t.rows.map((r, i) => (
          <RowEditor
            // biome-ignore lint/suspicious/noArrayIndexKey: a row has no id; its place in the table is what it is
            key={i}
            s={s}
            row={r}
            n={i + 1}
            tid={'vt-tag' + n + '-' + i}
            bad={badOf(r, i)}
            last={i === t.rows.length - 1}
            only={t.rows.length < 2}
            on={cv.open === i}
            toggle={() => cv.openCol(cv.open === i ? -1 : i)}
            num={nums[i] ?? ''}
            when={rowWhen(s, d, min, r)}
            upload={!!upload}
            set={(x) => set({ ...t, rows: t.rows.map((y, j) => (j === i ? x : y)) })}
            move={(by) => move(i, by)}
            del={() => {
              set({ ...t, rows: t.rows.filter((_, j) => j !== i) });
              cv.openCol(-1);
            }}
          />
        ))}
      </ul>
      {addBar(p, s.settings)}
      {titleField(p)}
      {tableMore(p)}
      <div>
        <Button variant="ghost" className="repcols__del" aria-label="Σβήσε τον πίνακα με αριθμούς" onClick={del}>
          Σβήσε τον πίνακα
        </Button>
      </div>
    </div>
  );
}
