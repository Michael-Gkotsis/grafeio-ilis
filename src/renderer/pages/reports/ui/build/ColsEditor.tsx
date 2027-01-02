// Έντυπα › form page, «Στήλες» of a table the app makes (plan section 4.4): a column is one row (letter, heading,
// what it shows, width in a word, ▲ ▼). A press opens ONE row with its fields (what it shows, heading, width, own
// days, text, the options of ColFmt.tsx) and «Σβήσε τη στήλη». «+ Πρόσθεσε στήλη» opens the list of ColAdd.tsx.
// Purpose: `ColsEditor`, `fieldOpts`, `whatOpts` (also «Πού γράφει» of a file of the user), `colWith`.
// Does NOT: know the fields of a kind (core/reports `FIELDS`), keep which row is open (model/useColsView.ts) or
//   draw the options of a column (ColFmt.tsx). The words and the groups are model/colRows.ts.
// Owner layer: renderer/pages/reports. Why: the old list had six controls in every row and cut every text at 1024 px.
// Covering test: test/reports-cols-step.test.ts, test/rep-page.test.ts, test/rec-cols.test.ts.
import { DEF_COMBO, FIELDS, comboHead, fieldOf, type BuildCol, type FieldDef, type RepKind } from '../../../../../shared/reports';
import type { Settings } from '../../../../../core/model/settings';
import type { AppState } from '../../../../../core/model/state';
import { ownDefs } from '../../../../../core/reports/ownCols';
import type { RecOf } from '../../../../../core/reports/recTypes';
import { recColOpts } from '../../../../../core/reports/recTable';
import type { XDef } from '../../../../../core/reports/xCols';
import { upper } from '../../../../../shared/text';
import { cx } from '../../../../shared/lib/cx';
import { useStore } from '../../../../shared/model';
import { Button, Icon, Segmented, Select } from '../../../../shared/ui';
import { MAX_COLS, colLetter, colShows, colsCount, widthWord } from '../../model/colRows';
import { offeredFields } from '../../model/repShown';
import type { ColsView } from '../../model/useColsView';
import { REC_HAND, daysWords, usesDays, xGroups, xOffer, type XOffer } from '../../model/xOffer';
import { ColOptsEditor } from './ColFmt';
import { ColPeriod } from './ColPeriod';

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
// a combination of a table of records starts with the name of the record and its first column
const recCombo = (x: readonly XDef[]) => ({ parts: x.slice(0, 2).map((d) => d.k), fmt: x.length > 1 ? '{1} ({2})' : '{1}' });

/** An item in a column: «Συνδυασμός» starts with rank and Ο/Σ, in a table of records with its first two columns. */
export function colWith(kind: RepKind, f: string, h: string, own: readonly FieldDef[] = [], rec?: readonly XDef[]) {
  if (f === 'combo') {
    const o = rec ? recCombo(rec) : { ...DEF_COMBO };
    return { f, h: comboHead(kind, o, undefined, own), o };
  }
  const head = own.find((x) => x.k === f)?.head || fieldOf(kind, f)?.head || (kind === 'blank' && h === 'Α/Α' ? '' : h);
  return { f, h: head, o: recColOpts(f) };
}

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
  /** The columns of «Αναλύσεις», added from the state like `own`. */
  x?: XOffer;
  /** The series of the unit, for the words of the days. */
  essos?: Settings['essos'];
  /** What a table of records holds: its columns are those of the thing (`x`), and no others. */
  of?: RecOf;
  /** The rows of the table come from many offices: «Γραφείο» is offered, a column of one office is not. */
  offices?: boolean;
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

// the options of «Τι δείχνει»: the old fields (none for a table of records), then the columns of «Αναλύσεις»
export function whatOpts(p: Pick<ColsEditorProps, 'st' | 'kind' | 'own' | 'x' | 'of'>, current: string) {
  const x = p.x ?? { all: [], offered: [] };
  const shown = x.all.filter((d) => d.k === current || x.offered.includes(d));
  const sections = xGroups(shown, '').flatMap((g) =>
    group(
      g.id,
      g.title,
      g.fields.map((f) => ({ k: f.k, label: f.name })),
    ),
  );
  if (!p.of) return [...fieldOpts(p.st || {}, p.kind, p.own, current), ...sections];
  const hand = REC_HAND.map((f) => ({ k: f.k, label: f.name }));
  return [fieldOpts(p.st || {}, p.kind, [], 'aa')[0], ...sections, ...group('gh', 'Άλλα', hand)];
}

// the fields of the open row
function openBody(p: ColsEditorProps, a: ColActs, c: BuildCol, i: number) {
  const { kind, stNew } = p;
  const mine = [...(p.own || []), ...(p.x?.all || [])];
  return (
    <div className="repcols__body">
      <div className="repcols__f repcols__f--all">
        <span className="field__label">Τι δείχνει</span>
        <Select
          className="ui-select"
          aria-label={'Στοιχείο στήλης ' + (i + 1)}
          value={c.f}
          onChange={(e) => {
            const { o, ...x } = colWith(kind, e.target.value, c.h, mine, p.of && p.x?.offered);
            a.setCol(i, { ...x, o });
          }}
        >
          {whatOpts(p, c.f)}
        </Select>
      </div>
      {!p.of && usesDays(c, p.x?.all || []) && <ColPeriod n={i + 1} o={c.o} set={(o) => a.setCol(i, { o })} />}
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
      <ColOptsEditor kind={kind} c={c} stNew={stNew} x={p.x} of={p.of} set={(o, h) => a.setCol(i, { o, h })} />
    </div>
  );
}

// the second line of a closed row: what it shows and, for a column that counts over days, which days
function rowSay(p: ColsEditorProps, c: BuildCol): string {
  const say = colShows(p.kind, c, [...(p.own || []), ...(p.x?.all || [])], p.st);
  if (p.of || !usesDays(c, p.x?.all || [])) return say;
  return say + ' · ' + daysWords(c.o, p.essos);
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
            {!on && <small>{rowSay(p, c)}</small>}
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

/** The props with what comes from the state: the own fields, the columns of «Αναλύσεις», the closed functions. */
export const colsProps = (state: AppState, props: ColsEditorProps): ColsEditorProps => ({
  ...props,
  own: props.of ? [] : ownDefs(state, props.kind),
  x: xOffer(state, props.kind, props.of, props.offices),
  essos: state.settings.essos,
  st: state.settings,
});

/** The list «Στήλες» of a table the app makes (up to 16): one row per column, one open row, «+ Πρόσθεσε στήλη». */
export function ColsEditor(props: ColsEditorProps) {
  const { state } = useStore();
  const p = colsProps(state, props);
  const { cols, cv } = p;
  const a = colActs(p);
  return (
    <div className="repcols">
      <ul className="repcols__list" aria-label="Στήλες του πίνακα">
        {cols.map((c, i) => colItem(p, a, c, i))}
      </ul>
      <div className="repcols__foot">
        <Button
          variant="outline"
          disabled={cols.length >= MAX_COLS}
          why={'Ως ' + MAX_COLS + ' στήλες'}
          onClick={() => cv.setAdd(true)}
        >
          + Πρόσθεσε στήλη
        </Button>
        <span className="note">{colsCount(cols.length)}</span>
      </div>
    </div>
  );
}
