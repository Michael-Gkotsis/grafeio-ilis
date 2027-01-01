// Έντυπα › form page with a file of the user. «Πού γράφει» (step 3): how many columns the app read, the sheet and the
// row of the headings, the columns of the open table as rows (ui/map/ColMap.tsx), «Στοιχεία σε κελιά έξω από τον
// πίνακα» (ui/map/MapCells.tsx), «Κι άλλος πίνακας στο ίδιο φύλλο» and «Περισσότερες επιλογές». «Υπογραφές» (step 4):
// the signatures, and the header and the places on the paper in «Περισσότερες επιλογές».
// Purpose: `Mapping`, `MappingProps`.
// Does NOT: read the file (main: IPC `repInspect`), keep the form (the page does) or choose the kind of a table 2, 3…
//   (the step «Ποιους αφορά» does, for the table chosen on the line «Πίνακες της σελίδας»).
// Owner layer: renderer/pages/reports. Why: Έντυπα redesign step G (plan section 4.8, picture 15). The switch «Με
//   στοιχεία / Το πρότυπο» of the picture is now two tabs of the paper pane (ui/PagePreview.tsx).
// Covering test: test/reports-map-step.test.ts, test/rep-page.test.ts, test/reports-tables.test.ts.
import { useMemo, type Dispatch, type ReactNode, type SetStateAction } from 'react';
import type { TplInspect } from '../../../../../shared/api';
import type { Settings } from '../../../../../shared/domain';
import { tagKey, type RepTable, type RepTpl, type Report } from '../../../../../shared/reports';
import { tagsOf, type ValueTable } from '../../../../../shared/values';
import { Alert, Button, Select, useToast, type Toast } from '../../../../shared/ui';
import { mapRows, readSay, type MapAsks } from '../../model/mapRows';
import { MAX_TABLES, MAX_VALS } from '../../model/pageTables';
import type { Signers } from '../../model/pageState';
import type { ColsView } from '../../model/useColsView';
import { RepHeadRow } from '../RepHeadRow';
import { RepSigs, SignerFields } from '../RepSigs';
import { DayField, NoHead } from '../TableParts';
import { ColMap } from './ColMap';
import { MapCells } from './MapCells';
import { OldSigBox } from './OldSigBox';
import { oldSigRows } from '../../model/oldSig';
import { valsTip } from '../../model/repShown';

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
  vals?: ValueTable[];
  onAddVal: () => void;
  /** The editor of the open value table (it takes the place of the columns). */
  valEd?: ReactNode;
  /** The line «Πίνακες της σελίδας» is on view (two or more tables): it has the two «+» buttons. */
  lined?: boolean;
  /** Which column row is open. */
  cv: ColsView;
  /** Which columns the user answered in this visit. */
  asks: MapAsks;
  /** The settings (the headers of the documents). */
  st: Settings;
}

interface MapCtx extends MappingProps {
  insp: TplInspect;
  toast: Toast;
  setMore: (id: string, x: Partial<RepTable>) => void;
  /** The open table 2, 3…; null = the first table. */
  m: RepTable | null;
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

// the sheet of the file (when it has more than one) and the row with the headings of the open table
function headRow({ insp, sheetTo, m, subInsp, picking, setPicking, valEd }: MapCtx) {
  const key = m ? '#head:' + m.id : '#head';
  const si = m ? subInsp[m.id] : insp;
  const ready =
    si && si.prepared > 1 ? si.prepared + ' έτοιμες γραμμές' : m ? '' : 'οι γραμμές μπαίνουν όσες χρειάζονται';
  return (
    <div className="repmap__top">
      {insp.sheets.length > 1 && (
        <span className="repmap__pair">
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
        </span>
      )}
      {!valEd && (
        <span className="repmap__pair">
          <span className="field__label">Γραμμή με τις επικεφαλίδες</span>
          <b className="repmap__n">{m ? m.head : insp.head}</b>
          <Button
            size="sm"
            variant="outline"
            aria-pressed={picking === key}
            onClick={() => setPicking(picking === key ? null : key)}
          >
            Άλλη γραμμή…
          </Button>
          <span className="note">
            {[!m && insp.guessed ? 'τη βρήκα μόνη μου' : '', ready].filter(Boolean).join(' · ')}
          </span>
        </span>
      )}
    </div>
  );
}

// the columns of the open table as rows, under the sentence that says how many the app read
function colsPart(k: MapCtx) {
  const { r, upd, insp, m, subInsp, setMore, cv, asks } = k;
  const tr = m || r;
  const headers = m ? subInsp[m.id]?.headers : insp.headers;
  const id = m ? m.id : '';
  const answered = (c: number) => asks.answered(id, c);
  const say = headers?.length ? readSay(mapRows(tr.kind, headers, tr.cols, answered)) : null;
  return (
    <>
      {say && (
        <Alert tone={say.asks ? 'warn' : 'ok'}>
          <span>
            <b>{say.title}</b> {say.text}
          </span>
        </Alert>
      )}
      <ColMap
        kind={tr.kind}
        headers={headers}
        cols={tr.cols}
        stNew={tr.pick?.stNew}
        of={tr.rec?.of}
        offices={!!tr.rec?.offices}
        setCols={(cols) => (m ? setMore(m.id, { cols }) : upd({ cols }))}
        cv={cv}
        answered={answered}
        answer={(c) => asks.answer(id, c)}
      />
    </>
  );
}

// a table 2, 3…: which one it is and «Σβήσε τον πίνακα»
function oneTable(k: MapCtx, m: RepTable) {
  const n = k.ti + 1;
  return (
    <div className="reprows__one">
      <div className="reprows__txt">
        <b>Αυτός ο πίνακας</b>
        <span>
          {'Πίνακας ' + n + ' από ' + ((k.r.more || []).length + 1) + '. Είναι κάτω από τον πρώτο, στο ίδιο φύλλο.'}
        </span>
      </div>
      <Button
        size="sm"
        variant="ghost"
        className="reprows__del"
        aria-label={'Σβήσε τον πίνακα ' + n}
        onClick={() => delMore(k, m.id)}
      >
        Σβήσε τον πίνακα
      </Button>
    </div>
  );
}

// a form with one table has no line «Πίνακες της σελίδας»: the two «+» buttons are here
function addRow({ r, vals, setPicking, onAddVal, st }: MapCtx) {
  return (
    <div className="reprows__one">
      <div className="reprows__txt">
        <b>Κι άλλος πίνακας στο ίδιο φύλλο</b>
        <span>Πάτα «+ Πίνακας» και μετά κάνε κλικ στη γραμμή με τις επικεφαλίδες του, κάτω από τον πρώτο.</span>
      </div>
      <div className="reprows__adds">
        <Button
          size="sm"
          variant="outline"
          disabled={(r.more || []).length + 1 >= MAX_TABLES}
          why={'Ως ' + MAX_TABLES + ' πίνακες'}
          onClick={() => setPicking('#head:+')}
        >
          + Πίνακας
        </Button>
        <Button
          size="sm"
          variant="outline"
          disabled={(vals || []).length >= MAX_VALS}
          why={'Ως ' + MAX_VALS + ' πίνακες με αριθμούς'}
          data-tip={valsTip(st)}
          onClick={onAddVal}
        >
          + Πίνακας με αριθμούς
        </Button>
      </div>
    </div>
  );
}

// «Περισσότερες επιλογές» of «Πού γράφει»: the own day of the open table, the file in Excel, a new reading
function colsMore(k: MapCtx) {
  const { r, upd, m, ti, tpl, reread, setMore, valEd } = k;
  const tr = m || r;
  const set = (x: Partial<RepTable>) => (m ? setMore(m.id, x) : upd(x));
  return (
    <details className="repick__more">
      <summary>
        <b>Περισσότερες επιλογές</b>
        <span className="muted">{(tr.tday && !valEd ? 'άλλη μέρα · ' : '') + 'το αρχείο στο Excel, ξαναδιάβασμα'}</span>
      </summary>
      <div className="stack">
        {!valEd && <DayField n={ti + 1} value={tr.tday} set={(tday) => set({ tday })} />}
        {!valEd && tr.nohead && <NoHead n={ti + 1} on={true} set={(on) => set({ nohead: on ? true : undefined })} />}
        <div className="rep-opts">
          <Button size="sm" variant="outline" onClick={() => tpl && window.api.repOpenTpl(tpl.file)}>
            Άνοιξέ το στο Excel
          </Button>
          <Button size="sm" variant="outline" onClick={reread}>
            Ξαναδιάβασε το πρότυπο
          </Button>
          <span className="note">Αφού το αλλάξεις και το αποθηκεύσεις στο Excel, πάτα «Ξαναδιάβασε το πρότυπο».</span>
        </div>
      </div>
    </details>
  );
}

// «Υπογραφές»: which ones, the names under them when the file has cells for them, and «Περισσότερες επιλογές»
function sigsPart({ r, upd, insp, signers, setSigners, onLayout, st }: MapCtx) {
  const keys = new Set([...r.cells.map((c) => c.k), ...insp.tags.map((t) => t.k)]);
  const moved = (r.layout && Object.keys(r.layout).length) || r.images?.length;
  return (
    <div className="stack repmap">
      <RepSigs r={r} upd={upd} upload={true} bare />
      <OldSigBox rows={oldSigRows(insp, r, st, signers)} r={r} upd={upd} />
      {(keys.has('sgtName') || keys.has('cmdName')) && (
        <SignerFields signers={signers} setSigners={setSigners} both={keys.has('cmdName')} />
      )}
      <details className="repick__more">
        <summary>
          <b>Περισσότερες επιλογές</b>
          <span className="muted">άλλη επικεφαλίδα, θέσεις στο χαρτί</span>
        </summary>
        <div className="stack">
          <RepHeadRow r={r} upd={upd} st={st} />
          <div className="rep-opts">
            <Button
              size="sm"
              variant="outline"
              onClick={onLayout}
              data-tip="Σύρε κεφαλίδα, ημερομηνία, τίτλο και υπογραφές όπου θέλεις πάνω στο χαρτί. Ισχύει και στο Excel και στην εκτύπωση."
            >
              Θέσεις στο χαρτί…{moved ? ' •' : ''}
            </Button>
            <span className="note">Σύρεις κεφαλίδα, ημερομηνία, τίτλο και υπογραφές όπου θέλεις.</span>
          </div>
        </div>
      </details>
    </div>
  );
}

/** A form with a file of the user: where the app writes («Πού γράφει»), or its signatures («Υπογραφές»). */
export function Mapping(props: MappingProps) {
  const { r, upd, insp, vals, ti, valEd, setPicking } = props;
  const toast = useToast();
  // the tags of value-table rows found in the Excel match a row or not (while there are value tables)
  const vtags = useMemo(() => tagsOf(vals || [], (id: string) => !!tagKey(id)).map, [vals]);
  if (!insp) return <div className="empty">Διαβάζεται το πρότυπο…</div>;
  const setMore = (id: string, x: Partial<RepTable>) =>
    upd({ more: (r.more || []).map((t) => (t.id === id ? { ...t, ...x } : t)) });
  const m: RepTable | null = ti > 0 ? r.more?.[ti - 1] || null : null;
  const k: MapCtx = { ...props, insp, toast, setMore, m };
  if (props.part === 'page') return sigsPart(k);
  const hasTitle = r.cells.some((c) => c.k === 'title') || insp.tags.some((t) => t.k === 'title');
  return (
    <div className="stack repmap">
      {headRow(k)}
      {valEd ? valEd : colsPart(k)}
      {!valEd && m && oneTable(k, m)}
      <MapCells insp={insp} r={r} upd={upd} setPicking={setPicking} vals={vals} vtags={vtags} />
      {hasTitle && (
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
      {!props.lined && addRow(k)}
      {colsMore(k)}
    </div>
  );
}
