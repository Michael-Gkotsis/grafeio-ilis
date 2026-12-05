// Έντυπα › value tables: one row of a value table. A row has the user's text and either a calculation from the
// catalogue of counts (terms with + or −, a filter per term, optionally «ως ποσοστό του…», its own day and time) or
// «Δική μου τιμή»: a number or a text the user writes (`VRow.man`). Each row has a tag for the user's own Excel.
// Purpose: `RowEditor`.
// Does NOT: count anything or check the tags (core/reports/values*.ts; the caller passes `bad`).
// Owner layer: renderer/pages/reports. Why: moved from screens/valueEditor.ts; htm became TSX with the same markup
//   (the parts are plain functions called as `{part(p)}`, so the element tree is the one the row always had).
// Covering test: test/values.test.ts, test/value-manual.test.ts, test/rep-page.test.ts.
import { DAY_CHOICES } from '../../../../../shared/dates';
import type { AppState } from '../../../../../shared/domain';
import { upper } from '../../../../../shared/text';
import { FMTS, exprText, fmtOf, manOf, rowTag, tagText, type VFmt, type VRow } from '../../../../../shared/values';
import { cx } from '../../../../shared/lib/cx';
import { Button, Icon, Segmented, Select } from '../../../../shared/ui';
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
  /** The id of the tag field. */
  tid: string;
  /** Why the tag cannot be used, or '' when it is fine. */
  bad: string;
}

const KIND_ITEMS: { value: 'c' | 'm'; label: string; tip: string }[] = [
  { value: 'c', label: 'Υπολογισμός', tip: 'Ο αριθμός βγαίνει από τις μετρήσεις της εφαρμογής' },
  {
    value: 'm',
    label: 'Δική μου τιμή',
    tip: 'Γράφεις εσύ τον αριθμό ή το κείμενο, και μένει όπως είναι σε κάθε έντυπο',
  },
];

// the first line: text, calculation or own value, the look of the number, and the move and remove buttons
function topLine({ row, n, set, del, move, last }: RowEditorProps, man: boolean) {
  return (
    <div className="vt-row__top">
      <input
        className="ui-input vt-label"
        aria-label={'Κείμενο της γραμμής ' + n}
        placeholder="Κείμενο της γραμμής (π.χ. Παρόντες)"
        value={row.label}
        onChange={(e) => set({ ...row, label: e.target.value })}
      />
      <Segmented
        small={true}
        value={man ? 'm' : 'c'}
        onChange={(v) => {
          const { man: _m, ...rest } = row;
          set(v === 'm' ? { ...row, man: row.man ?? '' } : rest);
        }}
        items={KIND_ITEMS}
      />
      {!man && (
        <Select
          className="ui-select vt-fmt"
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
      )}
      <span className="rep-cols__mv">
        <Button size="icon" variant="ghost" aria-label="Πάνω" disabled={n === 1} onClick={() => move(-1)}>
          {Icon.up}
        </Button>
        <Button size="icon" variant="ghost" aria-label="Κάτω" disabled={last} onClick={() => move(1)}>
          {Icon.down}
        </Button>
        <Button size="icon" variant="ghost" aria-label={'Βγάλε τη γραμμή ' + n} onClick={del}>
          {Icon.x}
        </Button>
      </span>
    </div>
  );
}

// «Δική μου τιμή»: the field and how the app reads what is in it (a number, a text, or nothing = «—»)
function manPart({ row, n, set }: RowEditorProps) {
  const mv = manOf(row.man ?? '');
  return (
    <div className="vt-man">
      <input
        className="ui-input vt-man__in"
        aria-label={'Δική σου τιμή της γραμμής ' + n}
        placeholder="Αριθμός ή κείμενο (π.χ. 12, 3,5 ή ΕΚΤΟΣ)"
        value={row.man}
        onChange={(e) => set({ ...row, man: e.target.value })}
      />
      <small className="vt-sum muted">
        {mv.txt != null
          ? 'Γράφεται ως κείμενο: ' + mv.txt
          : mv.v != null
            ? 'Γράφεται ως αριθμός: ' + String(mv.v).replace('.', ',')
            : 'Κενό: γράφεται «—»'}
      </small>
    </div>
  );
}

// the calculation: its terms, «ως ποσοστό του…» with the terms of the denominator, and the calculation in words
function calcPart({ s, row, set }: RowEditorProps, pct: boolean) {
  return (
    <>
      <Terms s={s} terms={row.expr} min={1} set={(expr) => set({ ...row, expr })} />
      <label className="ui-checkrow vt-pct">
        <input
          type="checkbox"
          className="ui-check"
          checked={pct}
          onChange={(e) => {
            const { percentOf: _p, fmt: _f, ...rest } = row;
            set(e.target.checked ? { ...rest, percentOf: [{ sign: '+', metric: 'str.total' }] } : rest);
          }}
        />
        ως ποσοστό του…
      </label>
      {pct && (
        <div className="vt-den">
          <Terms s={s} terms={row.percentOf!} min={1} set={(percentOf) => set({ ...row, percentOf })} />
        </div>
      )}
      <small className="vt-sum muted">
        {row.expr.length ? exprText(s, row.expr) + (pct ? '  ÷  ' + exprText(s, row.percentOf!) : '') : ''}
      </small>
    </>
  );
}

// the day and the time of this row alone (empty = as the form)
function whenLine({ row, set, tid }: RowEditorProps) {
  return (
    <div className="vt-when" style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
      <label className="field__label" htmlFor={tid + '-day'}>
        Μέρα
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
        Ώρα
      </label>
      <input
        id={tid + '-time'}
        className="ui-input"
        style={{ width: '90px' }}
        placeholder="όπως το έντυπο"
        value={row.time ?? ''}
        onChange={(e) => {
          const v = e.target.value.replace(/[^0-9:]/g, '').slice(0, 5);
          const { time: _t, ...rest } = row;
          set(v ? { ...rest, time: v } : rest);
        }}
      />
    </div>
  );
}

// the tag of the row for a cell of the user's own Excel, and what is wrong with it
function tagLine({ row, set, tid, bad }: RowEditorProps) {
  const tg = rowTag(row);
  return (
    <div className="vt-tag">
      <label className="field__label" htmlFor={tid}>
        Ετικέτα στο Excel
      </label>
      <input
        id={tid}
        className={cx('ui-input vt-tag__in', bad && 'is-bad')}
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
      <small className={cx('muted', bad && 'vt-tag__bad')}>
        {bad
          ? bad
          : tg
            ? 'Γράψε {' + tg + '} σε ένα κελί του Excel σου και μπαίνει εκεί ο αριθμός.'
            : 'Γράψε κείμενο στη γραμμή για να έχει ετικέτα.'}
      </small>
    </div>
  );
}

/** One row of a value table: the first line, then the own value or the calculation with its day, then the tag. */
export function RowEditor(p: RowEditorProps) {
  const pct = !!p.row.percentOf?.length;
  const man = p.row.man != null;
  return (
    <li className="vt-row">
      {topLine(p, man)}
      {man ? manPart(p) : calcPart(p, pct)}
      {!man && whenLine(p)}
      {tagLine(p)}
    </li>
  );
}
