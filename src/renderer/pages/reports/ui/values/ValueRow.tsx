// Έντυπα › «Πίνακας με αριθμούς»: one row of the list. A closed row says its text, how its number is made and the
// number of the day; the open row has its fields under it: the text, «Τον μετρά η εφαρμογή» (counts with + or −,
// optionally «ως ποσοστό του…») or «Τον γράφω εγώ» (`VRow.man`: a number or a text), and «Περισσότερα» (the look of
// the number, its own day and hour, the tag for a cell of the user's own Excel).
// Purpose: `RowEditor`.
// Does NOT: count anything or check the tags (core/reports/values*.ts; the caller passes `num`, `when` and `bad`),
//   or keep which row is open (the caller, through `on` and `toggle`).
// Owner layer: renderer/pages/reports. Why: moved from screens/valueEditor.ts; Έντυπα redesign step E made the row a
//   list row with one open row (plan `designs/entypa-ux-2026-12-05/sxedio.md` section 4.4). The parts are plain
//   functions called as `{part(p)}`.
// Covering test: test/reports-val-step.test.ts, test/values.test.ts, test/value-manual.test.ts.
import { DAY_CHOICES } from '../../../../../shared/dates';
import type { AppState } from '../../../../../shared/domain';
import { upper } from '../../../../../shared/text';
import {
  FMTS,
  exprText,
  fmtOf,
  isMan,
  manOf,
  rowTag,
  tagText,
  type VFmt,
  type VRow,
} from '../../../../../shared/values';
import { cx } from '../../../../shared/lib/cx';
import { Button, Icon, Segmented, Select } from '../../../../shared/ui';
import { firstMetric, plainWords } from '../../model/repShown';
import { ownWords, rowHow, rowTitle } from '../../model/valRows';
import { Terms } from './ValueTerms';

/** Props of `RowEditor`. */
export interface RowEditorProps {
  s: AppState;
  row: VRow;
  /** The number of the row, from 1 (for the labels). */
  n: number;
  set: (row: VRow) => void;
  del: () => void;
  /** Moves the row up (-1) or down (1). */
  move: (by: number) => void;
  last: boolean;
  /** The table has only this row: it cannot be deleted. */
  only: boolean;
  /** The id of the tag field. */
  tid: string;
  /** Why the tag cannot be used, or '' when it is fine. */
  bad: string;
  /** The row is the open one. */
  on: boolean;
  /** Opens the row, or closes it when it is open. */
  toggle: () => void;
  /** What the row writes for the day of the form («49», «73%», «—»). */
  num: string;
  /** The day and the hour of that number («06/12/2026, 08:00»). */
  when: string;
  /** The form is the user's own Excel: the tag says where the number goes, so it is not behind «Περισσότερα». */
  upload: boolean;
}

const KIND_ITEMS: { value: 'c' | 'm'; label: string; tip: string }[] = [
  { value: 'c', label: 'Τον μετρά η εφαρμογή', tip: 'Ο αριθμός βγαίνει από τις μετρήσεις της εφαρμογής, κάθε μέρα' },
  {
    value: 'm',
    label: 'Τον γράφω εγώ',
    tip: 'Γράφεις εσύ τον αριθμό ή το κείμενο, και μένει όπως είναι σε κάθε έντυπο',
  },
];

// the row itself: its text, how its number is made, the number of the day, and the move and delete buttons
function headLine({ s, row, n, on, toggle, num, when, move, last, only, del, bad }: RowEditorProps) {
  return (
    <div className="repcols__head">
      <button
        type="button"
        className="repcols__row"
        aria-expanded={on}
        data-tip={on ? 'Κλείσε τη γραμμή' : 'Άνοιξε τη γραμμή για να την αλλάξεις'}
        onClick={toggle}
      >
        <span className="repcols__t">
          <b>{rowTitle(row)}</b>
          {!on && <small className={cx(bad && 'repvals__bad')}>{bad || rowHow(s, row)}</small>}
        </span>
        <span className="repvals__n" data-tip={'Η τιμή για ' + when}>
          {num}
        </span>
      </button>
      <span className="repcols__mv">
        <Button
          size="icon"
          variant="outline"
          aria-label={'Πιο πάνω η γραμμή ' + n}
          disabled={n === 1}
          why="Είναι ήδη η πρώτη γραμμή"
          onClick={() => move(-1)}
        >
          {Icon.up}
        </Button>
        <Button
          size="icon"
          variant="outline"
          aria-label={'Πιο κάτω η γραμμή ' + n}
          disabled={last}
          why="Είναι ήδη η τελευταία γραμμή"
          onClick={() => move(1)}
        >
          {Icon.down}
        </Button>
      </span>
      {on && (
        <Button
          size="sm"
          variant="ghost"
          className="repcols__del"
          aria-label={'Σβήσε τη γραμμή ' + n}
          disabled={only}
          why="Ο πίνακας θέλει τουλάχιστον μία γραμμή"
          onClick={del}
        >
          Σβήσε τη γραμμή
        </Button>
      )}
    </div>
  );
}

// «Τον γράφω εγώ»: the field and how the app reads what is in it (a number, a text, or nothing = «—»)
function manPart({ row, n, set }: RowEditorProps) {
  const mv = manOf(row.man ?? '');
  return (
    <div className="repcols__f repcols__f--all">
      <span className="field__label">Η τιμή σου</span>
      <input
        className="ui-input"
        aria-label={'Δική σου τιμή της γραμμής ' + n}
        placeholder="Αριθμός ή κείμενο (π.χ. 12, 3,5 ή ΕΚΤΟΣ)"
        value={row.man}
        onChange={(e) => set({ ...row, man: e.target.value })}
      />
      <small className="repvals__sum muted">
        {mv.txt != null
          ? 'Γράφεται ως κείμενο: ' + mv.txt
          : mv.v != null
            ? 'Γράφεται ως αριθμός: ' + String(mv.v).replace('.', ',')
            : 'Κενό: γράφεται «—»'}
      </small>
    </div>
  );
}

// the calculation: its counts, «ως ποσοστό του…» with the counts of the denominator, and the result of the day
function calcPart({ s, row, set, num, when }: RowEditorProps, pct: boolean) {
  return (
    <div className="repcols__f repcols__f--all">
      <span className="field__label">Πώς βγαίνει ο αριθμός</span>
      <Terms s={s} terms={row.expr} min={1} set={(expr) => set({ ...row, expr })} />
      <label className="ui-checkrow repvals__pct">
        <input
          type="checkbox"
          className="ui-check"
          checked={pct}
          onChange={(e) => {
            const { percentOf: _p, fmt: _f, ...rest } = row;
            set(e.target.checked ? { ...rest, percentOf: [{ sign: '+', metric: firstMetric(s.settings) }] } : rest);
          }}
        />
        Γράψ' τον ως ποσοστό του…
      </label>
      {pct && (
        <div className="repvals__den">
          <Terms s={s} terms={row.percentOf!} min={1} set={(percentOf) => set({ ...row, percentOf })} />
        </div>
      )}
      {row.expr.length > 0 && (
        <small className="repvals__sum muted">
          {plainWords(s.settings, exprText(s, row.expr)) +
            (pct ? '  ÷  ' + plainWords(s.settings, exprText(s, row.percentOf!)) : '') +
            ' = '}
          <b>{num}</b>
          {' · για ' + when}
        </small>
      )}
    </div>
  );
}

// the look of the number, and the day and the hour of this row alone (empty = as the form)
function whenPart({ row, set, tid, n }: RowEditorProps) {
  return (
    <>
      <div className="repvals__when">
        <label className="field__label" htmlFor={tid + '-fmt'}>
          Μορφή του αριθμού
        </label>
        <Select
          id={tid + '-fmt'}
          className="ui-select"
          aria-label={'Μορφή τιμής της γραμμής ' + n}
          value={fmtOf(row)}
          onChange={(e) => set({ ...row, fmt: e.target.value as VFmt })}
        >
          {FMTS.map((f) => (
            <option key={f.id} value={f.id}>
              {f.label}
            </option>
          ))}
        </Select>
      </div>
      <div className="repvals__when">
        <label className="field__label" htmlFor={tid + '-day'}>
          Μέτρα τη γραμμή για άλλη μέρα
        </label>
        <Select
          id={tid + '-day'}
          className="ui-select"
          value={row.day || ''}
          onChange={(e) => {
            const { day: _d, ...rest } = row;
            set(e.target.value ? { ...rest, day: e.target.value } : rest);
          }}
        >
          {DAY_CHOICES.map((x) => (
            <option key={x.value} value={x.value}>
              {x.label}
            </option>
          ))}
        </Select>
        <label className="field__label" htmlFor={tid + '-time'}>
          και ώρα
        </label>
        <input
          id={tid + '-time'}
          className="ui-input repvals__time"
          placeholder="όπως το έντυπο"
          value={row.time ?? ''}
          onChange={(e) => {
            const v = e.target.value.replace(/[^0-9:]/g, '').slice(0, 5);
            const { time: _t, ...rest } = row;
            set(v ? { ...rest, time: v } : rest);
          }}
        />
      </div>
    </>
  );
}

// the tag of the row for a cell of the user's own Excel, and what is wrong with it
function tagLine({ row, set, tid, bad }: RowEditorProps) {
  const tg = rowTag(row);
  return (
    <div className="repvals__tag">
      <label className="field__label" htmlFor={tid}>
        Ετικέτα στο Excel
      </label>
      <input
        id={tid}
        className={cx('ui-input repvals__tagin', bad && 'is-bad')}
        aria-invalid={bad ? 'true' : undefined}
        placeholder={tagText(row.label) || 'ΟΝΟΜΑ'}
        value={row.tag ?? ''}
        onChange={(e) => {
          const v = upper(e.target.value).replace(/[{}]/g, '');
          const { tag: _t, ...rest } = row;
          set(v ? { ...rest, tag: v } : rest);
        }}
        onBlur={() => {
          if (row.tag != null) {
            const { tag: _t, ...rest } = row;
            set(tagText(row.tag) ? { ...rest, tag: tagText(row.tag) } : rest);
          }
        }}
      />
      <small className={cx('muted', bad && 'repvals__bad')}>
        {bad
          ? bad
          : tg
            ? 'Γράψε {' + tg + '} σε ένα κελί του Excel σου και μπαίνει εκεί ο αριθμός.'
            : 'Γράψε κείμενο στη γραμμή για να έχει ετικέτα.'}
      </small>
    </div>
  );
}

// «Περισσότερα»: the rare parts of a row. With a tag that cannot be used it is open, so the user sees why.
function morePart(p: RowEditorProps, man: boolean) {
  const { row, upload, bad } = p;
  if (man && upload) return null;
  const set = [
    !man && row.fmt ? FMTS.find((f) => f.id === row.fmt)?.label || '' : '',
    man ? '' : ownWords(row),
    !upload && row.tag ? '{' + rowTag(row) + '}' : '',
  ].filter(Boolean);
  const rare = [man ? '' : 'μορφή του αριθμού, άλλη μέρα ή ώρα', upload ? '' : 'ετικέτα για δικό σου Excel'];
  return (
    <details className="repick__more repvals__more" open={!upload && bad ? true : undefined}>
      <summary>
        <b>Περισσότερα</b>
        <small className="muted">{set.join(' · ') || rare.filter(Boolean).join(', ')}</small>
      </summary>
      <div className="stack">
        {!man && whenPart(p)}
        {!upload && tagLine(p)}
      </div>
    </details>
  );
}

// the fields of the open row
function openBody(p: RowEditorProps, man: boolean) {
  const { row, n, set, upload } = p;
  return (
    <div className="repcols__body repvals__body">
      <div className="repcols__f repcols__f--all">
        <span className="field__label">Τι γράφει αριστερά</span>
        <input
          className="ui-input"
          aria-label={'Κείμενο της γραμμής ' + n}
          placeholder="π.χ. Παρόντες"
          value={row.label}
          onChange={(e) => set({ ...row, label: e.target.value })}
        />
      </div>
      <div className="repcols__f repcols__f--all">
        <span className="field__label">Από πού βγαίνει ο αριθμός</span>
        <Segmented
          small={true}
          label={'Από πού βγαίνει ο αριθμός της γραμμής ' + n}
          value={man ? 'm' : 'c'}
          onChange={(v) => {
            // `calc`: the `man` of such a row is only for an older version, not a text of the user
            const { man: text, calc, ...rest } = row;
            set(v === 'm' ? { ...rest, man: calc ? '' : (text ?? '') } : rest);
          }}
          items={KIND_ITEMS}
        />
      </div>
      {man ? manPart(p) : calcPart(p, !!row.percentOf?.length)}
      {upload && <div className="repcols__f repcols__f--all">{tagLine(p)}</div>}
      {morePart(p, man)}
    </div>
  );
}

/** One row of a table with numbers: the row line and, when it is the open one, its fields. */
export function RowEditor(p: RowEditorProps) {
  const man = isMan(p.row);
  return (
    <li className={cx('repcols__item', p.on && 'is-open')}>
      {headLine(p)}
      {p.on && openBody(p, man)}
    </li>
  );
}
