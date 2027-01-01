// Έντυπα › form page, «Στήλες» of a table the app makes (plan section 4.4): a column is one row (letter, heading,
// what it shows, width in a word, ▲ ▼). A press opens ONE row with its fields (what it shows, heading, width, own
// text, the options of ColFmt.tsx) and «Σβήσε τη στήλη». «+ Πρόσθεσε στήλη» opens `ColAdd`: the fields in groups with
// a search box; a press puts the column at the end and the paper marks it.
// Purpose: `ColsEditor`, `ColAdd`, `fieldOpts`, `colWith`.
// Does NOT: know the fields of a kind (core/reports `FIELDS`), keep which row is open (model/useColsView.ts) or
//   draw the options of a column (ColFmt.tsx). The words and the groups are model/colRows.ts.
// Owner layer: renderer/pages/reports. Why: the old list had six controls in every row and cut every text at 1024 px.
// Covering test: test/reports-cols-step.test.ts, test/rep-page.test.ts.
import { DEF_COMBO, FIELDS, comboHead, fieldOf, type BuildCol, type FieldDef, type RepKind } from '../../../../../shared/reports';
import type { Settings } from '../../../../../core/model/settings';
import { ownDefs } from '../../../../../core/reports/ownCols';
import type { RecOf } from '../../../../../core/reports/recTypes';
import { xDefs } from '../../../../../core/reports/xCols';
import { upper } from '../../../../../shared/text';
import { cx } from '../../../../shared/lib/cx';
import { useStore } from '../../../../shared/model';
import { Button, Icon, Segmented, Select } from '../../../../shared/ui';
import {
  MAX_COLS,
  addedText,
  colGroups,
  colLetter,
  colShows,
  colsCount,
  widthWord,
  type FieldChoice,
} from '../../model/colRows';
import { colSearchSay, offeredFields } from '../../model/repShown';
import type { ColsView } from '../../model/useColsView';
import { ColOptsEditor } from './ColFmt';

const optionOf = (f: { k: string; label: string }) => (
  <option key={f.k} value={f.k}>
    {f.label}
  </option>
);
const group = (key: string, label: string, fields: readonly { k: string; label: string }[]) =>
  fields.length
    ? [
        <optgroup key={key} label={label}>
          {fields.map(optionOf)}
        </optgroup>,
      ]
    : [];

/**
 * The `<option>`s of the fields of a kind; a «Κενός πίνακας» has Α/Α, «Στήλη» and the groups «Στρατιώτη» / «Στελέχους».
 * Only the offered fields (model/repShown.ts) and `current`, the one the column has.
 */
export const fieldOpts = (st: Hide, kind: RepKind, own: readonly FieldDef[] = [], current?: string) => {
  const mine = group('go', 'Δικά μου πεδία', own);
  const fields = offeredFields(st, kind, current);
  if (kind !== 'blank') return [...fields.map(optionOf), ...mine];
  // «Κενός πίνακας»: Α/Α, «Στήλη» and the data of the person of the row; of a cadre member only what a soldier does
  // not have (the common ones, e.g. the rank, work for both)
  const cad = fields.filter((f) => FIELDS.cadre.some((x) => x.k === f.k) && !FIELDS.people.some((x) => x.k === f.k));
  return [
    ...fields.filter((f) => f.k === 'aa' || f.k === 'col').map(optionOf),
    ...group(
      'gs',
      'Στρατιώτη',
      fields.filter((f) => f.k !== 'aa' && f.k !== 'col' && !cad.includes(f)),
    ),
    ...group('gc', 'Στελέχους', cad),
    ...mine,
  ];
};
/** An item in a column: «Συνδυασμός» starts with the default (rank and Ο/Σ). */
export const colWith = (kind: RepKind, f: string, h: string, own: readonly FieldDef[] = []) =>
  f === 'combo'
    ? { f, h: comboHead(kind, DEF_COMBO), o: { ...DEF_COMBO } }
    : { f, h: own.find((x) => x.k === f)?.head || fieldOf(kind, f)?.head || (kind === 'blank' && h === 'Α/Α' ? '' : h), o: undefined };

/** Props of `ColsEditor`. `setCols(cols, from)`: `from` = the old column each new one comes from (-1 = a new one). */
export interface ColsEditorProps {
  kind: RepKind;
  cols: BuildCol[];
  setCols: (cols: BuildCol[], from?: number[]) => void;
  stNew?: boolean;
  /** Which row is open, and the list «+ Πρόσθεσε στήλη». */
  cv: ColsView;
  /** The own-field columns of the unit (L3.8), added by `ColsEditor` and `ColAdd` from the state. */
  own?: FieldDef[];
  /** The closed functions, added from the state like `own`. */
  st?: Hide;
  /** What a table of records holds: its columns are those of the thing (`own`), and no others. */
  of?: RecOf;
}
type Hide = Pick<Settings, 'hide'>;

const WIDTHS: { value: BuildCol['w']; label: string }[] = [
  { value: 'narrow', label: 'Στενή' },
  { value: 'auto', label: 'Κανονική' },
  { value: 'wide', label: 'Φαρδιά' },
];

// the actions of the list: one column changes, moves or goes away; the open row follows its column
function colActs({ cols, setCols, cv }: ColsEditorProps) {
  const ix = cols.map((_, i) => i);
  return {
    setCol: (i: number, x: Partial<BuildCol>) => setCols(cols.map((c, j) => (j === i ? { ...c, ...x } : c))),
    move: (i: number, by: number) => {
      const j = i + by;
      if (j < 0 || j >= cols.length) return;
      const cs = [...cols];
      [cs[i], cs[j]] = [cs[j], cs[i]];
      // the 2nd argument of setCols: the old column each new one comes from (for the grid of «Κενός πίνακας»)
      const from = [...ix];
      [from[i], from[j]] = [from[j], from[i]];
      setCols(cs, from);
      if (cv.open === i) cv.openCol(j);
      else if (cv.open === j) cv.openCol(i);
    },
    del: (i: number) => {
      setCols(
        cols.filter((_, j) => j !== i),
        ix.filter((j) => j !== i),
      );
      cv.openCol(-1);
    },
  };
}
type ColActs = ReturnType<typeof colActs>;

// ▲ ▼ of a row
function moveBtns(p: ColsEditorProps, a: ColActs, i: number) {
  const L = colLetter(i);
  return (
    <span className="repcols__mv">
      <Button
        size="icon"
        variant="outline"
        aria-label={'Πιο πάνω η στήλη ' + L}
        disabled={i === 0}
        why="Είναι ήδη η πρώτη στήλη"
        onClick={() => a.move(i, -1)}
      >
        {Icon.up}
      </Button>
      <Button
        size="icon"
        variant="outline"
        aria-label={'Πιο κάτω η στήλη ' + L}
        disabled={i === p.cols.length - 1}
        why="Είναι ήδη η τελευταία στήλη"
        onClick={() => a.move(i, 1)}
      >
        {Icon.down}
      </Button>
    </span>
  );
}

// the fields of the open row
function openBody(p: ColsEditorProps, a: ColActs, c: BuildCol, i: number) {
  const { kind, stNew } = p;
  return (
    <div className="repcols__body">
      <div className="repcols__f repcols__f--all">
        <span className="field__label">Τι δείχνει</span>
        <Select
          className="ui-select"
          aria-label={'Στοιχείο στήλης ' + (i + 1)}
          value={c.f}
          onChange={(e) => {
            const { o, ...x } = colWith(kind, e.target.value, c.h, p.own);
            a.setCol(i, { ...x, o });
          }}
        >
          {p.of ? fieldOpts(p.st || {}, kind, [], 'aa')[0] : null}
          {p.of ? (p.own || []).map(optionOf) : fieldOpts(p.st || {}, kind, p.own, c.f)}
        </Select>
      </div>
      {c.f === 'text' && (
        <div className="repcols__f repcols__f--all">
          <span className="field__label">Το κείμενο κάθε γραμμής</span>
          <input
            className="ui-input"
            aria-label="Κείμενο σε κάθε γραμμή"
            placeholder="Κείμενο σε κάθε γραμμή"
            value={c.text || ''}
            onChange={(e) => a.setCol(i, { text: e.target.value })}
          />
        </div>
      )}
      <div className="repcols__f">
        <span className="field__label">Επικεφαλίδα στο χαρτί</span>
        <input
          className="ui-input"
          aria-label={'Επικεφαλίδα στήλης ' + (i + 1)}
          placeholder="Επικεφαλίδα"
          value={c.h}
          onChange={(e) => a.setCol(i, { h: e.target.value })}
        />
      </div>
      <div className="repcols__f repcols__f--fit">
        <span className="field__label">Πλάτος</span>
        <Segmented
          small={true}
          label={'Πλάτος στήλης ' + (i + 1)}
          value={c.w}
          onChange={(w) => a.setCol(i, { w })}
          items={WIDTHS}
        />
      </div>
      <ColOptsEditor kind={kind} c={c} stNew={stNew} set={(o, h) => a.setCol(i, { o, h })} />
    </div>
  );
}

// a column: its row, and its fields when it is the open one
function colItem(p: ColsEditorProps, a: ColActs, c: BuildCol, i: number) {
  const { kind, cols, cv } = p;
  const on = cv.open === i;
  return (
    // biome-ignore lint/suspicious/noArrayIndexKey: a column has no id; its place in the table is what the row names
    <li key={i} className={cx('repcols__item', on && 'is-open')}>
      <div className="repcols__head">
        <button
          type="button"
          className="repcols__row"
          aria-expanded={on}
          data-tip={on ? 'Κλείσε τη στήλη' : 'Άνοιξε τη στήλη για να την αλλάξεις'}
          onClick={() => cv.openCol(on ? -1 : i)}
        >
          <span className="repcols__l">{colLetter(i)}</span>
          <span className="repcols__t">
            <b>{upper(c.h.trim()) || fieldOf(kind, c.f)?.head || '(χωρίς επικεφαλίδα)'}</b>
            {!on && <small>{colShows(kind, c, p.own, p.st)}</small>}
          </span>
          {!on && <span className="repcols__w">{widthWord(c.w)}</span>}
        </button>
        {moveBtns(p, a, i)}
        {on && (
          <Button
            size="sm"
            variant="ghost"
            className="repcols__del"
            aria-label={'Σβήσε τη στήλη ' + colLetter(i)}
            disabled={cols.length < 2}
            why="Χρειάζεται τουλάχιστον μία στήλη"
            onClick={() => a.del(i)}
          >
            Σβήσε τη στήλη
          </Button>
        )}
      </div>
      {on && openBody(p, a, c, i)}
    </li>
  );
}

/** The list «Στήλες» of a table the app makes (up to 16): one row per column, one open row, «+ Πρόσθεσε στήλη». */
export function ColsEditor(props: ColsEditorProps) {
  const { state } = useStore();
  const own = props.of ? xDefs(state, props.of) : ownDefs(state, props.kind);
  const p = { ...props, own, st: state.settings };
  const { cols, cv, of } = p;
  // a table of records has no list of fields yet: a press adds the first column of the thing that is not on the paper
  const next = of ? own.find((f) => !cols.some((c) => c.f === f.k)) : undefined;
  const a = colActs(p);
  return (
    <div className="repcols">
      <ul className="repcols__list" aria-label="Στήλες του πίνακα">
        {cols.map((c, i) => colItem(p, a, c, i))}
      </ul>
      <div className="repcols__foot">
        <Button
          variant="outline"
          disabled={cols.length >= MAX_COLS || (!!of && !next)}
          why={of && !next ? 'Μπήκαν όλες οι στήλες' : 'Ως ' + MAX_COLS + ' στήλες'}
          onClick={() => (next ? addCol(p, { k: next.k, name: next.label, hint: '' }) : cv.setAdd(true))}
        >
          + Πρόσθεσε στήλη
        </Button>
        <span className="note">{colsCount(cols.length)}</span>
      </div>
    </div>
  );
}

// the columns a table may have many times: each press of their name gives one more
const MANY = new Set(['col', 'blank', 'text', 'combo']);

// a press on a field of the list: a new column at the end, which becomes the open one
function addCol({ kind, cols, setCols, cv, own }: ColsEditorProps, f: FieldChoice) {
  const at = MANY.has(f.k) ? -1 : cols.findIndex((c) => c.f === f.k);
  if (at >= 0) {
    cv.added(at, 'Το «' + f.name + '» είναι ήδη η στήλη ' + colLetter(at) + '.');
    return;
  }
  const { o, ...x } =
    f.k === 'col'
      ? { f: 'col', h: 'ΣΤΗΛΗ ' + (cols.filter((c) => c.f === 'col').length + 1), o: undefined }
      : colWith(kind, f.k, '', own);
  setCols([...cols, { ...x, w: 'auto', ...(o ? { o } : {}) }], [...cols.map((_, i) => i), -1]);
  cv.added(cols.length, addedText(f.name, cols.length + 1));
}

/** The list «+ Πρόσθεσε στήλη»: it takes the place of the step until «‹ Πίσω στις στήλες». */
export function ColAdd(props: ColsEditorProps) {
  const { state } = useStore();
  const p = { ...props, own: ownDefs(state, props.kind), st: state.settings };
  const { kind, cols, cv } = p;
  const groups = colGroups(kind, cv.q, p.own, p.st);
  const full = cols.length >= MAX_COLS;
  return (
    <div className="repick__add repcols__add">
      <div className="repick__addhead">
        <Button variant="ghost" size="sm" onClick={() => cv.setAdd(false)}>
          ‹ Πίσω στις στήλες
        </Button>
        <input
          className="ui-input repick__find"
          aria-label="Ψάξε στήλη"
          placeholder={colSearchSay(state.settings)}
          value={cv.q}
          onChange={(e) => cv.setQ(e.target.value)}
        />
      </div>
      <h3 className="repick__addtitle">Πρόσθεσε στήλη</h3>
      <p className="note" role="status">
        {cv.said ||
          (full
            ? 'Ο πίνακας έχει ' + MAX_COLS + ' στήλες. Δεν χωράει άλλη.'
            : 'Πάτα ό,τι θέλεις να γράφει το χαρτί. Η στήλη μπαίνει στο τέλος και φαίνεται αμέσως δεξιά.')}
      </p>
      {groups.map((g) => (
        <section key={g.id}>
          <h4 className="repick__gh">{g.title}</h4>
          <div className="rep-chips">
            {g.fields.map((f) => (
              <button
                key={f.k}
                type="button"
                className="ui-chip"
                aria-pressed={!MANY.has(f.k) && cols.some((c) => c.f === f.k)}
                data-tip={f.hint || undefined}
                disabled={full}
                onClick={() => addCol(p, f)}
              >
                {f.name}
              </button>
            ))}
          </div>
        </section>
      ))}
      {!groups.length && <div className="empty">Δεν βρέθηκε στήλη με αυτό το όνομα.</div>}
    </div>
  );
}
