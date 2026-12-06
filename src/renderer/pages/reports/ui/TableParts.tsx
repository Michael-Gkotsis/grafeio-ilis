// Έντυπα › form page, step 3: small parts of a table card. `LayEditor` = size and place of the table on the paper
// (Michael, 22/10: width, left / centre / right, equal columns, empty rows above); `DayField` = «Για ποια μέρα» of a
// table; `NoHead` = «Χωρίς γραμμή επικεφαλίδων» (Michael, 29/10); `TableHead` = title and kind of a table; `Fold` = a
// card that opens and closes (the page remembers which are open).
// Purpose: those components, `foldOpen`, `layText`.
// Does NOT: change the form by itself (every part gets a setter).
// Owner layer: renderer/pages/reports. Why: moved from screens/reports.ts; htm became TSX with the same markup.
// Covering test: test/rep-page.test.ts, test/report-nohead.test.ts, test/report-titles.test.ts.
import type { ReactNode } from 'react';
import { DAY_CHOICES } from '../../../../shared/dates';
import { REP_KINDS, TAB_WIDTHS, type RepKind, type TabLay } from '../../../../shared/reports';
import type { TAlign } from '../../../../shared/values';
import { cx } from '../../../shared/lib/cx';
import type { FoldState } from '../model/pageState';
import { Button, Icon, Segmented, Select } from '../../../shared/ui';
import { alignSeg } from './values/ValueTableEditor';

const AT_ITEMS: { value: NonNullable<TabLay['at']>; label: string }[] = [
  { value: 'left', label: 'Αριστερά' },
  { value: 'center', label: 'Κέντρο' },
  { value: 'right', label: 'Δεξιά' },
];

/** Props of `LayEditor`. Only what is not the default is saved; all defaults = nothing. */
export interface LayEditorProps {
  lay?: TabLay;
  set: (lay?: TabLay) => void;
  /** The number or name of the table, for ids and labels. */
  n: number | string;
  /** No «Στήλες: ίσες» (a value table has two columns). */
  noEven?: boolean;
}

/** «Πλάτος στο χαρτί», «Θέση», «Στήλες» and «Κενές γραμμές από πάνω» of a table. */
export function LayEditor({ lay, set, n, noEven }: LayEditorProps) {
  const l: TabLay = lay || {};
  const put = (x: Partial<TabLay>) => {
    const y = { ...l, ...x };
    const clean = Object.fromEntries(
      Object.entries(y).filter(
        ([k, v]) =>
          v != null &&
          !(k === 'w' && v === 'auto') &&
          !(k === 'at' && v === 'left') &&
          !(k === 'even' && !v) &&
          !(k === 'gap' && v === 1),
      ),
    );
    set(Object.keys(clean).length ? (clean as TabLay) : undefined);
  };
  return (
    <div className="rep-opts rep-lay">
      <span className="field__label">Πλάτος στο χαρτί</span>
      <Select
        className="ui-select"
        aria-label={'Πλάτος του πίνακα ' + n}
        value={l.w || 'auto'}
        onChange={(e) => put({ w: e.target.value as TabLay['w'] })}
      >
        {TAB_WIDTHS.map((w) => (
          <option key={w.value} value={w.value}>
            {w.label}
          </option>
        ))}
      </Select>
      <span className="field__label">Θέση</span>
      <Segmented small={true} value={l.at || 'left'} onChange={(at) => put({ at })} items={AT_ITEMS} />
      {!noEven && (
        <>
          <span className="field__label">Στήλες</span>
          <Segmented
            small={true}
            value={l.even ? 'e' : 'n'}
            onChange={(v) => put({ even: v === 'e' })}
            items={[
              { value: 'n', label: 'Όσο χρειάζεται η καθεμία' },
              { value: 'e', label: 'Ίσες' },
            ]}
          />
        </>
      )}
      <label className="field__label" htmlFor={'lay-gap' + n}>
        Κενές γραμμές από πάνω
      </label>
      <input
        id={'lay-gap' + n}
        type="number"
        min="0"
        max="10"
        className="ui-input rep-n"
        value={l.gap ?? 1}
        onChange={(e) => put({ gap: Math.max(0, Math.min(10, Math.round(+e.target.value || 0))) })}
      />
    </div>
  );
}

/** Props of `DayField`: the day of a table ('' = as the form). */
export interface DayFieldProps {
  value?: string;
  set: (day?: string) => void;
  n: number;
}

/** «Για ποια μέρα (πίνακας n)»: a short list (core/lib/dates `dayFor`). */
export function DayField({ value, set, n }: DayFieldProps) {
  return (
    <div className="rep-opts">
      <label className="field__label" htmlFor={'tday-' + n}>
        {'Για ποια μέρα (πίνακας '}
        {n})
      </label>
      <Select
        id={'tday-' + n}
        className="ui-select"
        value={value || ''}
        onChange={(e) => set(e.target.value || undefined)}
      >
        {DAY_CHOICES.map((x) => (
          <option key={x.value} value={x.value}>
            {x.label}
          </option>
        ))}
      </Select>
    </div>
  );
}

/** Props of `NoHead`. */
export interface NoHeadProps {
  on?: boolean;
  set: (on: boolean) => void;
  n: number;
}

/** «Χωρίς γραμμή επικεφαλίδων»: the table comes out with the rows of the people only. */
export function NoHead({ on, set, n }: NoHeadProps) {
  return (
    <label
      className="ui-checkrow"
      data-tip="Ο πίνακας βγαίνει χωρίς τη γραμμή με τις επικεφαλίδες (Α/Α, ΒΑΘΜΟΣ…), μόνο με τις γραμμές των ατόμων. Οι στήλες μένουν όπως τις έφτιαξες."
    >
      <input
        type="checkbox"
        className="ui-check"
        aria-label={'Χωρίς γραμμή επικεφαλίδων στον πίνακα ' + n}
        checked={!!on}
        onChange={(e) => set(e.target.checked)}
      />
      Χωρίς γραμμή επικεφαλίδων
    </label>
  );
}

/** Props of `TableHead`. A part shows only when its setter is given (the first table: only the title). */
export interface TableHeadProps {
  /** A people table (its help line names step 4). */
  t?: boolean;
  kind?: RepKind;
  title?: string;
  ta?: TAlign;
  setTa?: (ta?: TAlign) => void;
  setKind?: (kind: RepKind) => void;
  setTitle?: (title: string) => void;
  onDel?: () => void;
  n: number;
  /** No «Κενός πίνακας» in the list of kinds. */
  noBlank?: boolean;
}

/** The title and the kind of a table next to each other, then the help line and «Σβήσε τον πίνακα». */
export function TableHead({ t, kind, title, ta, setTa, setKind, setTitle, onDel, n, noBlank }: TableHeadProps) {
  return (
    <div className="rep-th">
      {setTitle && (
        <div className="field rep-th__t">
          <label className="field__label" htmlFor={'t-title' + n}>
            Τίτλος πάνω από τον πίνακα
          </label>
          <input
            id={'t-title' + n}
            className="ui-input"
            placeholder={n > 1 ? 'π.χ. ΙΑΤΡΙΚΑ (κενό: χωρίς τίτλο)' : 'π.χ. ΠΑΡΟΝΤΕΣ (κενό: χωρίς τίτλο)'}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
          {setTa && alignSeg(ta, 'left', setTa, 'Στοίχιση τίτλου πίνακα ' + n)}
        </div>
      )}
      {setKind && (
        <div className="field rep-th__k">
          <label className="field__label" htmlFor={'t-kind' + n}>
            {'Ο πίνακας '}
            {n}
            {' αφορά'}
          </label>
          <Select
            id={'t-kind' + n}
            className="ui-select"
            value={kind}
            onChange={(e) => setKind(e.target.value as RepKind)}
          >
            {REP_KINDS.filter((k) => k.id !== 'blank' || !noBlank).map((k) => (
              <option key={k.id} value={k.id}>
                {k.label}
              </option>
            ))}
          </Select>
        </div>
      )}
      {onDel && (
        <>
          <p className="field__help rep-th__h">
            {t ? 'Ποιοι μπαίνουν σε αυτόν τον πίνακα το διαλέγεις στο «Ποιοι μπαίνουν». ' : ''}Μπαίνει κάτω από τον προηγούμενο,
            με δικές του στήλες.
          </p>
          <Button size="sm" variant="ghost" aria-label={'Σβήσε τον πίνακα ' + n} onClick={onDel}>
            {Icon.x}Σβήσε τον πίνακα
          </Button>
        </>
      )}
    </div>
  );
}

/** Is the card `id` open? */
export const foldOpen = (fold: FoldState | undefined, id: string): boolean => !!fold?.open[id];

/** Props of `Fold`. */
export interface FoldProps {
  id: string;
  fold: FoldState;
  title: ReactNode;
  /** The summary on the closed line. */
  sum?: ReactNode;
  children?: ReactNode;
}

/** A card that opens and closes: one line with a title and a summary; the content opens below it. */
export function Fold({ id, fold, title, sum, children }: FoldProps) {
  const open = foldOpen(fold, id);
  return (
    <div className={cx('rep-fold', open && 'is-open')}>
      <button type="button" className="rep-fold__h" aria-expanded={open} onClick={() => fold.toggle(id)}>
        <span className="rep-fold__t">{title}</span>
        {sum && <span className="rep-fold__s">{sum}</span>}
        <span className="rep-fold__c" aria-hidden="true">
          {open ? '⌄' : '›'}
        </span>
      </button>
      {open && <div className="rep-fold__b">{children}</div>}
    </div>
  );
}

/** The size and place of a table in words: «Όσο χρειάζεται · Αριστερά». */
export const layText = (l?: TabLay, nohead?: boolean) =>
  (!l?.w || l.w === 'auto' ? 'Όσο χρειάζεται' : TAB_WIDTHS.find((x) => x.value === l.w)?.label || '') +
  ' · ' +
  { left: 'Αριστερά', center: 'Κέντρο', right: 'Δεξιά' }[l?.at || 'left'] +
  (l?.even ? ' · ίσες στήλες' : '') +
  (nohead ? ' · χωρίς επικεφαλίδες' : '');
