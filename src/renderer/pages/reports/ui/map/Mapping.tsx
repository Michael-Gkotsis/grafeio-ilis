// Έντυπα › form page, step 3 with a file of the user: the sheet, the row of the headings, which column takes what,
// items in cells; and the tables 2, 3… (a click on the row with their headings, below the first one).
// Purpose: `Mapping`, `MappingProps`.
// Does NOT: read the file (main: IPC `repInspect`) or keep the form (the page does).
// Owner layer: renderer/pages/reports. Why: moved from screens/reports.ts; htm became TSX with the same markup. The
//   `useMemo` of the value-table tags now runs before the «Διαβάζεται το πρότυπο…» return (a hook cannot come after a
//   return).
// Covering test: test/rep-page.test.ts, test/reports-tables.test.ts.
import { useMemo, type Dispatch, type ReactNode, type SetStateAction } from 'react';
import type { TplInspect } from '../../../../../shared/api';
import {
  CELLS,
  cellOf,
  tagKey,
  type RepKind,
  type RepTable,
  type RepTpl,
  type Report,
} from '../../../../../shared/reports';
import { tagId, tagsOf, type ValueTable } from '../../../../../shared/values';
import { cx } from '../../../../shared/lib/cx';
import { Button, Icon, Segmented, Select, useToast, type Toast } from '../../../../shared/ui';
import type { Signers } from '../../model/pageState';
import { RepSigs, SignerFields } from '../RepSigs';
import { DayField, NoHead, TableHead } from '../TableParts';
import { TableTabs } from '../TableTabs';
import { ColMap } from './ColMap';

type View = 'filled' | 'tpl';

/** Props of `Mapping`. */
export interface MappingProps {
  /** Which half shows: `cols` = where the app writes («Πού γράφει»), `page` = the signatures («Υπογραφές»). */
  part: 'cols' | 'page';
  r: Report;
  upd: (x: Partial<Report>) => void;
  setR: Dispatch<SetStateAction<Report>>;
  /** What main read from the file; null = it is being read. */
  insp: TplInspect | null;
  tpl: RepTpl | null;
  /** '#head', '#head:<id>', '#head:+', or the key of an item that waits for a click on a cell. */
  picking: string | null;
  setPicking: (k: string | null) => void;
  view: View;
  setView: (v: View) => void;
  signers: Signers;
  setSigners: (s: Signers) => void;
  /** «Ξαναδιάβασε το πρότυπο». */
  reread: () => void;
  sheetTo: (sheet: string) => void;
  /** Opens «Θέσεις στο χαρτί…». */
  onLayout: () => void;
  ti: number;
  setTi: (i: number) => void;
  /** The headings of the tables 2, 3… by table id. */
  subInsp: Record<string, TplInspect>;
  subKind: (id: string, kind: RepKind) => void;
  vals?: ValueTable[];
  vi: number;
  setVi: (i: number) => void;
  onAddVal: () => void;
  onDelVal: (i: number) => void;
  /** The editor of the open value table (it takes the place of the table editor). */
  valEd?: ReactNode;
  /** The line «Πίνακες της σελίδας» is on view (two or more tables): the row of tables does not show here too. */
  lined?: boolean;
}

interface MapCtx extends MappingProps {
  insp: TplInspect;
  toast: Toast;
  setMore: (id: string, x: Partial<RepTable>) => void;
}

// Removes the table N, with «Αναίρεση» that puts it back (in the order of the heading rows)
function delMore({ r, upd, setR, setTi, toast }: MapCtx, id: string) {
  const i = (r.more || []).findIndex((t) => t.id === id);
  const t0: RepTable | undefined = (r.more || [])[i];
  const rest = (r.more || []).filter((t) => t.id !== id);
  upd({ more: rest.length ? rest : undefined });
  setTi(0);
  if (t0)
    toast({
      text: 'Σβήστηκε ο πίνακας ' + (i + 2),
      actions: [
        {
          label: 'Αναίρεση',
          fn: () => {
            setR((c: Report) => ({
              ...c,
              more: c.more?.some((y) => y.id === t0.id)
                ? c.more
                : [...(c.more || []), t0].sort((a, b) => a.head - b.head),
            }));
            setTi(i + 1);
          },
        },
      ],
    });
}

function sheetRow({ insp, sheetTo }: MapCtx) {
  return (
    <div className="rep-opts">
      <label className="field__label" htmlFor="m-sheet">
        Φύλλο
      </label>
      <Select id="m-sheet" className="ui-select" value={insp.sheet} onChange={(e) => sheetTo(e.target.value)}>
        {insp.sheets.map((s) => (
          <option key={s} value={s}>
            {s}
          </option>
        ))}
      </Select>
    </div>
  );
}

// a table 2, 3…: its heading row, its kind and its columns
function subEd(k: MapCtx, m: RepTable) {
  const { ti, picking, setPicking, subKind, subInsp, setMore } = k;
  const si = subInsp[m.id];
  return (
    <>
      <div className="rep-opts">
        <span>
          {'Επικεφαλίδες του πίνακα '}
          {ti + 1}
          {' στη γραμμή '}
          <b>{m.head}</b>
          {si && si.prepared > 1 ? ' · ' + si.prepared + ' έτοιμες γραμμές' : ''}
        </span>
        <Button
          size="sm"
          variant="outline"
          aria-pressed={picking === '#head:' + m.id}
          onClick={() => setPicking(picking === '#head:' + m.id ? null : '#head:' + m.id)}
        >
          Άλλη γραμμή…
        </Button>
      </div>
      <TableHead
        t={true}
        n={ti + 1}
        kind={m.kind}
        noBlank={true}
        setKind={(kind) => subKind(m.id, kind)}
        onDel={() => delMore(k, m.id)}
      />
      <div>
        <span className="field__label">Ποια στήλη παίρνει τι</span>
        <ColMap
          kind={m.kind}
          headers={si?.headers}
          cols={m.cols}
          stNew={m.pick?.stNew}
          setCols={(cols) => setMore(m.id, { cols })}
        />
      </div>
      <DayField n={ti + 1} value={m.tday} set={(tday) => setMore(m.id, { tday })} />
      {m.nohead && <NoHead n={ti + 1} on={true} set={(on) => setMore(m.id, { nohead: on ? true : undefined })} />}
    </>
  );
}

// the first table: the heading row and the columns
function firstEd({ insp, r, upd, picking, setPicking }: MapCtx) {
  return (
    <>
      <div className="rep-opts">
        <span>
          {'Επικεφαλίδες στη γραμμή '}
          <b>{insp.head}</b>
          {insp.guessed ? ' (βρέθηκε μόνη της)' : ''}
          {' · '}
          {insp.prepared > 1 ? insp.prepared + ' έτοιμες γραμμές' : 'οι γραμμές μπαίνουν όσες χρειάζονται'}
        </span>
        <Button
          size="sm"
          variant="outline"
          aria-pressed={picking === '#head'}
          onClick={() => setPicking(picking === '#head' ? null : '#head')}
        >
          Άλλη γραμμή…
        </Button>
      </div>
      <div>
        <span className="field__label">Ποια στήλη παίρνει τι</span>
        <ColMap
          kind={r.kind}
          headers={insp.headers}
          cols={r.cols}
          stNew={r.pick.stNew}
          setCols={(cols) => upd({ cols })}
        />
      </div>
      <DayField n={1} value={r.tday} set={(tday) => upd({ tday })} />
      {r.nohead && <NoHead n={1} on={true} set={(on) => upd({ nohead: on ? true : undefined })} />}
    </>
  );
}

// «Στοιχεία σε κελιά»: the tags the file has, the cells the user picked, the tags of value-table rows found in the
// file (they match a row or not), and the list that adds one
function cellsBox({ insp, r, upd, setPicking, vals }: MapCtx, vtags: ReturnType<typeof tagsOf>['map']) {
  const valTagCells: { ref: string; tag: string; row?: string }[] = (vals || []).length
    ? (insp.unknown || []).map((u) => {
        const e = vtags.get(tagId(u.tag));
        // biome-ignore lint/complexity/useOptionalChain: frozen DOM, the same markup and keys as before the move
        return { ...u, row: e && e.t.rows[e.i].label };
      })
    : [];
  const free = CELLS.filter((c) => !r.cells.some((x) => x.k === c.k));
  return (
    <div>
      <span className="field__label">Στοιχεία σε κελιά (κεφαλίδα, ημερομηνία, υπογραφές…)</span>
      <ul className="rep-cells">
        {insp.tags.map((t) => (
          <li key={'t' + t.ref}>
            <b>{t.ref}</b> {cellOf(t.k)?.label}
            <small className="muted">
              {' · από {'}
              {cellOf(t.k)?.tag}
              {'} στο Excel'}
            </small>
          </li>
        ))}
        {r.cells
          .filter((c) => cellOf(c.k))
          .map((c) => (
            <li key={c.ref}>
              <b>{c.ref}</b> {cellOf(c.k)?.label}
              <button
                type="button"
                className="rep-picks__x"
                aria-label="Βγάλε"
                onClick={() => upd({ cells: r.cells.filter((x) => x !== c) })}
              >
                {Icon.x}
              </button>
            </li>
          ))}
        {!insp.tags.length && !r.cells.some((c) => cellOf(c.k)) && !valTagCells.length && (
          <li className="muted">Κανένα ακόμα.</li>
        )}
        {valTagCells.map((t) => (
          <li key={'v' + t.ref} className={cx(!t.row && 'is-bad')}>
            <b>{t.ref}</b>
            {' {'}
            {t.tag}
            {'}'}
            <small className="muted">
              {' · '}
              {t.row
                ? 'παίρνει την τιμή «' + t.row + '» (πίνακας με αριθμούς)'
                : 'δεν ταιριάζει με καμία γραμμή πίνακα με αριθμούς: μένει κενό'}
            </small>
          </li>
        ))}
      </ul>
      <Select
        className="ui-select"
        aria-label="Πρόσθεσε στοιχείο σε κελί"
        value=""
        onChange={(e) => e.target.value && setPicking(e.target.value)}
      >
        <option value="">+ Στοιχείο σε κελί (μετά κλικ στο κελί)…</option>
        {free.map((c) => (
          <option key={c.k} value={c.k}>
            {c.label}
          </option>
        ))}
      </Select>
    </div>
  );
}

// «Προεπισκόπηση», «Άνοιξέ το στο Excel», «Ξαναδιάβασε το πρότυπο» and the note about tags
function footer({ picking, view, setView, tpl, reread }: MapCtx) {
  return (
    <>
      <div className="rep-opts">
        <span className="field__label">Προεπισκόπηση</span>
        <Segmented
          small={true}
          value={picking ? 'tpl' : view}
          onChange={setView}
          items={[
            { value: 'filled', label: 'Με στοιχεία' },
            { value: 'tpl', label: 'Το πρότυπο' },
          ]}
        />
        <Button size="sm" variant="ghost" onClick={() => tpl && window.api.repOpenTpl(tpl.file)}>
          Άνοιξέ το στο Excel
        </Button>
        <Button size="sm" variant="ghost" onClick={reread} data-tip="Αφού το άλλαξες και το αποθήκευσες στο Excel">
          Ξαναδιάβασε το πρότυπο
        </Button>
      </div>
      <p className="note">
        {
          'Μπορείς και να γράψεις μέσα στο Excel ετικέτες σε αγκύλες, π.χ. {ΚΕΦΑΛΙΔΑ}, {ΗΜΕΡΟΜΗΝΙΑ}, {ΤΟΠΟΣ ΗΜΕΡΟΜΗΝΙΑ}, {ΣΥΝΟΛΟ}, {ΛΟΧΙΑΣ}, {ΔΙΟΙΚΗΤΗΣ}: γεμίζουν μόνες τους.'
        }
      </p>
    </>
  );
}

/** A form with a file of the user: where the app writes («Πού γράφει»), or its signatures («Υπογραφές»). */
export function Mapping(props: MappingProps) {
  const { r, upd, insp, vals, ti, valEd, signers, setSigners, onLayout } = props;
  const toast = useToast();
  // the tags of value-table rows found in the Excel match a row or not (while there are value tables)
  const vtags = useMemo(() => tagsOf(vals || [], (id: string) => !!tagKey(id)).map, [vals]);
  if (!insp) return <div className="empty">Διαβάζεται το πρότυπο…</div>;
  const keys = new Set([...r.cells.map((c) => c.k), ...insp.tags.map((t) => t.k)]);
  const setMore = (id: string, x: Partial<RepTable>) =>
    upd({ more: (r.more || []).map((t) => (t.id === id ? { ...t, ...x } : t)) });
  const k: MapCtx = { ...props, insp, toast, setMore };
  const { setTi, setPicking, vi, setVi, onAddVal, onDelVal } = props;
  const m: RepTable | null = ti > 0 ? r.more?.[ti - 1] || null : null;
  const signerRow = (keys.has('sgtName') || keys.has('cmdName')) && (
    <SignerFields signers={signers} setSigners={setSigners} both={keys.has('cmdName')} />
  );
  if (props.part === 'page')
    return (
      <div className="stack rep-map">
        {signerRow}
        <RepSigs r={r} upd={upd} upload={true} onLayout={onLayout} />
      </div>
    );
  return (
    <div className="stack rep-map">
      {insp.sheets.length > 1 && sheetRow(k)}
      {!props.lined && (
        <TableTabs
          r={r}
          ti={ti}
          setTi={setTi}
          onAdd={() => setPicking('#head:+')}
          addTip="Κι άλλος πίνακας στο ίδιο φύλλο, κάτω από τον πρώτο: μετά κάνε κλικ στη γραμμή με τις επικεφαλίδες του"
          vals={vals}
          vi={vi}
          setVi={setVi}
          onAddVal={onAddVal}
          onDel={(id) => delMore(k, id)}
          onDelVal={onDelVal}
        />
      )}
      {valEd ? valEd : m ? subEd(k, m) : firstEd(k)}
      {cellsBox(k, vtags)}
      {keys.has('title') && (
        <div className="field">
          <label className="field__label" htmlFor="m-title">
            Τίτλος
          </label>
          <input
            id="m-title"
            className="ui-input"
            placeholder={r.name}
            value={r.title || ''}
            onChange={(e) => upd({ title: e.target.value })}
          />
        </div>
      )}
      {footer(k)}
    </div>
  );
}
