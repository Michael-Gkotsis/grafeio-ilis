// Έντυπα › form page, «Πού γράφει» of a form on a file of the user: a column of the file is one row («C ·
// ΟΝΟΜΑΤΕΠΩΝΥΜΟ · γράφει: Επώνυμο Όνομα · Άλλαξε»), ONE row is open, and a column the app could not read says
// «Θέλει απάντηση» until the user picks an item or «Μένει κενή».
// Purpose: `ColMap`.
// Does NOT: read the headings (main: IPC `repInspect`), make the words of a row (model/mapRows.ts) or keep which row
//   is open (model/useColsView.ts, the same state as «Στήλες» of a form the app makes).
// Owner layer: renderer/pages/reports. Why: Έντυπα redesign step G (plan section 4.8, picture 15): the table of
//   lists became rows with their answer in words; the same look as «Στήλες» (block `repcols`).
// Covering test: test/reports-map-step.test.ts, test/rep-page.test.ts.
import { useEffect, useRef } from 'react';
import type { TplInspect } from '../../../../../shared/api';
import type { FieldDef, RepCol, RepKind } from '../../../../../shared/reports';
import { ownDefs } from '../../../../../core/reports/ownCols';
import type { Settings } from '../../../../../core/model/settings';
import { cx } from '../../../../shared/lib/cx';
import { useStore } from '../../../../shared/model';
import { Alert, Button, Select } from '../../../../shared/ui';
import { mapRows, type MapRow } from '../../model/mapRows';
import type { ColsView } from '../../model/useColsView';
import { ColOptsEditor } from '../build/ColFmt';
import { colWith, whatOpts } from '../build/ColsEditor';
import { ColPeriod } from '../build/ColPeriod';
import { usesDays, xOffer, type XOffer } from '../../model/xOffer';
import type { RecOf } from '../../../../../core/reports/recTypes';

type Header = TplInspect['headers'][number];
// from the state: the closed functions and the own-field columns of the unit
type Shown = { st: Pick<Settings, 'hide'>; own: FieldDef[]; x: XOffer };

/** Props of `ColMap`. `headers` missing = the table is still being read. */
export interface ColMapProps {
  kind: RepKind;
  headers?: TplInspect['headers'];
  cols: RepCol[];
  setCols: (cols: RepCol[]) => void;
  stNew?: boolean;
  /** What the table holds, when it is a table of records. */
  of?: RecOf;
  offices?: boolean;
  /** Which row is open (the index in `headers`). */
  cv: ColsView;
  /** The user gave an answer for the column `c` in this visit. */
  answered: (c: number) => boolean;
  answer: (c: number) => void;
}

// the item of the column of `h` becomes `f` ('' = the column stays empty); the options stay for the same item
function withCol(p: ColMapProps & Shown, h: Header, f: string, x: Partial<RepCol> = {}): RepCol[] {
  const { cols, kind, own, of } = p;
  const rest = cols.filter((y) => y.c !== h.c);
  const cur = cols.find((y) => y.c === h.c);
  // a new item starts with its own options: a combination of records with two of their columns, distances with dots
  const o = f === cur?.f ? cur?.o : colWith(kind, f, h.text, [...own, ...p.x.all], of && p.x.offered).o;
  return f
    ? [
        ...rest,
        { c: h.c, f, h: h.text, ...(o ? { o } : {}), ...(f === 'text' ? { text: cur?.text ?? '' } : {}), ...x },
      ].sort((a, b) => a.c - b.c)
    : rest;
}

// the fields of the open row
function openBody(p: ColMapProps & Shown, h: Header, x: MapRow) {
  const { kind, cols, setCols, stNew, answer, of } = p;
  const c = cols.find((y) => y.c === h.c);
  const setCol = (f: string, more?: Partial<RepCol>) => {
    answer(h.c);
    setCols(withCol(p, h, f, more));
  };
  return (
    <div className="repcols__body">
      <div className="repcols__f repcols__f--all">
        <span className="field__label">Τι γράφει η εφαρμογή σε αυτή τη στήλη</span>
        <Select
          className="ui-select"
          search
          aria-label={'Στοιχείο για «' + h.text + '»'}
          value={c?.f || ''}
          onChange={(e) => setCol(e.target.value)}
        >
          <option value="">— μένει κενή —</option>
          {whatOpts(p, c?.f || '')}
        </Select>
      </div>
      {!of && c && usesDays(c, p.x.all) && <ColPeriod n={x.c} o={c.o} set={(o) => setCol(c.f, { o })} />}
      {c?.f === 'text' && (
        <div className="repcols__f repcols__f--all">
          <span className="field__label">Το κείμενο κάθε γραμμής</span>
          <input
            className="ui-input"
            aria-label="Κείμενο σε κάθε γραμμή"
            placeholder="Κείμενο σε κάθε γραμμή"
            value={c.text || ''}
            onChange={(e) => setCol('text', { text: e.target.value })}
          />
        </div>
      )}
      {c && (
        <ColOptsEditor
          kind={kind}
          c={{ ...c, h: '' }}
          stNew={stNew}
          x={p.x}
          of={of}
          set={(o) => setCol(c.f, { o })}
        />
      )}
      {x.ask && (
        <div className="repmap__stay">
          <Button size="sm" variant="outline" aria-label={'Μένει κενή: ' + h.text} onClick={() => answer(h.c)}>
            Μένει κενή
          </Button>
          <span className="note">Η εφαρμογή δεν γράφει τίποτα εδώ: τη γεμίζεις με το χέρι, ή τη γεμίζει το Excel.</span>
        </div>
      )}
    </div>
  );
}

// a column of the file: its row, and its fields when it is the open one
function colItem(p: ColMapProps & Shown, h: Header, x: MapRow, i: number) {
  const on = p.cv.open === i;
  return (
    <li key={h.c} className={cx('repcols__item', on && 'is-open')}>
      <div className="repcols__head">
        <button type="button" className="repcols__row" aria-expanded={on} onClick={() => p.cv.openCol(on ? -1 : i)}>
          <span className="repcols__l">{x.letter}</span>
          <span className="repcols__t">
            <b>{x.head}</b>
            {!on && <small>{x.say}</small>}
          </span>
          {x.ask && <span className="repmap__ask">Θέλει απάντηση</span>}
          <span className="repmap__go">{on ? 'Κλείσε' : x.ask ? 'Διάλεξε' : 'Άλλαξε'}</span>
        </button>
      </div>
      {on && openBody(p, h, x)}
    </li>
  );
}

/** The columns of a table of the file, one row each, with the item that fills each one. */
export function ColMap(props: ColMapProps) {
  const { state } = useStore();
  const { kind: k, of } = props;
  const p = {
    ...props,
    st: state.settings,
    own: of ? [] : ownDefs(state, k),
    x: xOffer(state, k, of, props.offices),
  };
  const { kind, headers, cols, answered } = p;
  // the open row comes into view (the last rows open below the bar at the bottom)
  const list = useRef<HTMLUListElement>(null);
  const open = p.cv.open;
  useEffect(() => {
    if (open >= 0) list.current?.children[open]?.scrollIntoView?.({ block: 'nearest' });
  }, [open]);
  if (!headers) return <div className="empty">Διαβάζεται ο πίνακας…</div>;
  if (!headers.length)
    return (
      <Alert tone="warn">
        Δεν βρέθηκαν επικεφαλίδες. Πάτα «Άλλη γραμμή…» και κάνε κλικ στη γραμμή με τις επικεφαλίδες του πίνακα.
      </Alert>
    );
  const rows = mapRows(kind, headers, cols, answered, p.st, [...p.own, ...p.x.all]);
  return (
    <div className="repcols">
      <ul ref={list} className="repcols__list" aria-label="Στήλες του αρχείου">
        {headers.map((h, i) => colItem(p, h, rows[i], i))}
      </ul>
    </div>
  );
}
