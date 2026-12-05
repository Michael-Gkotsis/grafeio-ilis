// Έντυπα › value tables (Michael, 24/10): the editor of one value table. Every row has the user's text and a number
// from a calculation over the catalogue of counts, or the user's own value. The moment of the counts is one for all
// the value tables of the form.
// Purpose: `ValueTableEditor`, `alignSeg`.
// Does NOT: count anything (core/reports/values*.ts) or place the table on the page (`lay` comes from the caller).
// Owner layer: renderer/pages/reports. Why: moved from screens/valueEditor.ts; htm became TSX with the same markup.
// Covering test: test/values.test.ts, test/value-manual.test.ts, test/rep-page.test.ts.
import { useMemo, type ReactNode } from 'react';
import { tagKey } from '../../../../../shared/reports';
import { HK } from '../../../../../shared/unit';
import {
  newRow,
  rowOn,
  rowTag,
  tagId,
  tagsOf,
  type TAlign,
  type VAt,
  type VRow,
  type ValueTable,
} from '../../../../../shared/values';
import { useStore } from '../../../../shared/model';
import { Button, Icon, Segmented } from '../../../../shared/ui';
import { AtPick } from './AtPick';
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
  /** Every value table of the form, to find a tag that is used twice. */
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

/** The editor of value table `n`: title (optional), where it goes, the moment of the counts and the rows (up to 30). */
export function ValueTableEditor({ t, n, set, del, at, setAt, all, lay, upload }: ValueTableEditorProps) {
  const { state: s } = useStore();
  // tags that cannot be used: twice in the form, or the same as an item of the form ({ΣΥΝΟΛΟ}…)
  const tg = useMemo(() => tagsOf(all || [t], (id) => !!tagKey(id)), [all, t]);
  const badOf = (r: VRow, i: number): string => {
    const x = rowTag(r);
    if (!x || !rowOn(r)) return '';
    if (tg.taken.includes(x)) return 'Η {' + x + '} είναι ήδη στοιχείο εντύπου: γράψε άλλη ετικέτα.';
    const e = tg.map.get(tagId(x));
    return e && (e.t.id !== t.id || e.i !== i) ? 'Η {' + x + '} υπάρχει ήδη σε άλλη γραμμή: γράψε άλλη ετικέτα.' : '';
  };
  const setRow = (i: number, r: VRow) => set({ ...t, rows: t.rows.map((x, j) => (j === i ? r : x)) });
  const move = (i: number, by: number) => {
    const rs = [...t.rows];
    const j = i + by;
    if (j < 0 || j >= rs.length) return;
    [rs[i], rs[j]] = [rs[j], rs[i]];
    set({ ...t, rows: rs });
  };
  return (
    <div className="stack vt-ed">
      <div className="field-row">
        <div className="field">
          <label className="field__label" htmlFor={'vt-title' + n}>
            Τίτλος πάνω από τον πίνακα τιμών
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
            'Στοίχιση τίτλου πίνακα τιμών ' + n,
          )}
          <span className="field__help">
            Κενός τίτλος = χωρίς κεφαλίδα: ο πίνακας ξεκινά κατευθείαν με τις γραμμές του.
          </span>
        </div>
        <div className="field" style={{ flex: 'none' }}>
          <span className="field__label"> </span>
          <Button variant="ghost" aria-label="Σβήσε τον πίνακα τιμών" onClick={del}>
            {Icon.x}Σβήσε τον πίνακα
          </Button>
        </div>
      </div>
      <p className="note" style={{ margin: 0 }}>
        {
          'Κάθε γραμμή γράφει το κείμενό σου αριστερά και έναν αριθμό δεξιά (από υπολογισμό, ή «Δική μου τιμή»: αριθμός ή κείμενο που γράφεις εσύ). '
        }
        {upload
          ? 'Μπαίνει στο τέλος του εντύπου, ή όπου γράψεις την ετικέτα της γραμμής (π.χ. {ΠΑΡΟΝΤΕΣ}) μέσα στο Excel σου.'
          : 'Μπαίνει κάτω από τους πίνακες ατόμων και πριν τις υπογραφές, ή δίπλα σε πίνακα (από τη «Διάταξη πινάκων» δεξιά).'}
        {' Οι αριθμοί βγαίνουν από τα ίδια στοιχεία με τις οθόνες (Δύναμη, '}
        {HK()}, Οπλισμός…).
      </p>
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
      <AtPick at={at} set={setAt} />
      <ul className="vt-rows">
        {t.rows.map((r, i) => (
          <RowEditor
            // biome-ignore lint/suspicious/noArrayIndexKey: frozen DOM, the same markup and keys as before the move
            key={i}
            s={s}
            row={r}
            n={i + 1}
            tid={'vt-tag' + n + '-' + i}
            bad={badOf(r, i)}
            last={i === t.rows.length - 1}
            set={(x) => setRow(i, x)}
            move={(by) => move(i, by)}
            del={() => set({ ...t, rows: t.rows.length > 1 ? t.rows.filter((_, j) => j !== i) : [newRow()] })}
          />
        ))}
      </ul>
      <div>
        <Button
          size="sm"
          variant="outline"
          disabled={t.rows.length >= 30}
          why="Ως 30 γραμμές"
          onClick={() => set({ ...t, rows: [...t.rows, newRow()] })}
        >
          + Γραμμή
        </Button>
      </div>
    </div>
  );
}
