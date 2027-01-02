// Έντυπα › form page, «Στήλες» of a form the app makes: the editor of the table that is open in «Πίνακες της σελίδας»:
// the first table, a table 2, 3…, or the editor of a value table. The columns come first (and the grid of a «Κενός
// πίνακας»); under them the title of the table, «Περισσότερες επιλογές» (its own day, size and place on the paper,
// no headings) and, for a table 2, 3…, «Σβήσε τον πίνακα».
// Purpose: `tableEditor`, `colsOf`.
// Does NOT: keep the options (model/builder.ts) or say what a table is about (step «Ποιους αφορά»).
// Owner layer: renderer/pages/reports. Why: moved from screens/reports.ts (`Builder`); htm became TSX with the same
//   markup.
// Covering test: test/rep-page.test.ts, test/report-blank.test.ts, test/report-nohead.test.ts.
import type { ReactNode } from 'react';
import { regrid, type BuildTable, type RepTable, type TabLay } from '../../../../../shared/reports';
import { hasVals, type TAlign } from '../../../../../shared/values';
import { Button } from '../../../../shared/ui';
import { delTable, noHead1, noHeadT, noTa, setT1, setTa1, subSrc, type BuildCtx } from '../../model/builder';
import { DayField, LayEditor, NoHead, TableHead, layText } from '../TableParts';
import { anaOf, withAnaChoice } from '../../model/anaWords';
import { hkOf } from '../../model/hkWords';
import { AnaPanel } from './AnaPanel';
import { BlankGrid } from './BlankGrid';
import { ColsEditor, type ColsEditorProps } from './ColsEditor';
import { HkPanel } from './HkPanel';

// what stands under the columns of a table
interface FootIn {
  /** The number of the table, from 1. */
  n: number;
  /** How many tables with rows the page has. */
  total: number;
  title: string;
  ta?: TAlign;
  setTa: (ta?: TAlign) => void;
  setTitle: (title: string) => void;
  tday?: string;
  setDay: (tday?: string) => void;
  lay?: TabLay;
  setLay: (lay?: TabLay) => void;
  nohead?: boolean;
  setNoHead: (on: boolean) => void;
  /** «Σβήσε τον πίνακα» (not for the first table). */
  del?: () => void;
}

// under the columns: the title of the table, the rare choices with their values, and «Σβήσε τον πίνακα»
function tableFoot(x: FootIn) {
  return (
    <>
      <TableHead n={x.n} title={x.title} ta={x.ta} setTa={x.setTa} setTitle={x.setTitle} />
      <details className="repick__more">
        <summary>
          <b>Περισσότερες επιλογές</b>
          <span className="muted">{(x.tday ? 'άλλη μέρα · ' : '') + layText(x.lay, x.nohead)}</span>
        </summary>
        <div className="stack">
          <DayField n={x.n} value={x.tday} set={x.setDay} />
          <LayEditor n={x.n} lay={x.lay} set={x.setLay} />
          <NoHead n={x.n} on={x.nohead} set={x.setNoHead} />
        </div>
      </details>
      {x.del && (
        <div className="reprows__one">
          <div className="reprows__txt">
            <b>Αυτός ο πίνακας</b>
            <span>{'Πίνακας ' + x.n + ' από ' + x.total + '. Μπαίνει κάτω από τον προηγούμενο.'}</span>
          </div>
          <Button
            size="sm"
            variant="ghost"
            className="reprows__del"
            aria-label={'Σβήσε τον πίνακα ' + x.n}
            onClick={x.del}
          >
            Σβήσε τον πίνακα
          </Button>
        </div>
      )}
    </>
  );
}

// «Χωρίς πίνακα ατόμων (μόνο πίνακες με αριθμούς)»: a form with numbers only
function noPeopleRow({ o, setO, setTi, upd }: BuildCtx) {
  return (
    <label className="ui-checkrow">
      <input
        type="checkbox"
        className="ui-check"
        checked={!!o.nopeople}
        onChange={(e) => {
          const { nopeople: _n, ...rest } = o;
          setO(e.target.checked ? { ...rest, nopeople: true } : rest);
          if (e.target.checked) {
            setTi(0);
            upd({ split: 'none', splitBy: undefined });
          }
        }}
      />
      Χωρίς πίνακα ατόμων (μόνο πίνακες με αριθμούς)
    </label>
  );
}

// the columns of a table 2, 3… and the way to change them
const moreCols = ({ r, setT, cv }: BuildCtx, bt: BuildTable): ColsEditorProps => ({
  kind: bt.kind,
  of: r.more?.find((t: RepTable) => t.id === bt.id)?.rec?.of,
  offices: !!r.more?.find((t: RepTable) => t.id === bt.id)?.rec?.offices,
  cols: bt.cols,
  stNew: (r.more || []).find((t: RepTable) => t.id === bt.id)?.pick.stNew,
  setCols: (cols, from) =>
    setT(bt.id, bt.kind === 'blank' ? { cols, grid: regrid(bt.grid, bt.cols, cols, from) } : { cols }),
  cv,
});

// the columns of the first table
const firstCols = ({ kind, o, r, set, cv }: BuildCtx): ColsEditorProps => ({
  kind,
  of: r.rec?.of,
  offices: !!r.rec?.offices,
  cols: o.cols,
  stNew: r.pick.stNew,
  setCols: (cols, from) => set(kind === 'blank' ? { cols, grid: regrid(o.grid, o.cols, cols, from) } : { cols }),
  cv,
});

// the form has only value tables: no people table to open
const onlyVals = ({ o, more, r }: BuildCtx) => !!o.nopeople && !more.length && hasVals(r);

/** The columns of the people table that is open; null when a value table is open or the form has no people table. */
export function colsOf(c: BuildCtx): ColsEditorProps | null {
  const bt = c.ti > 0 ? c.more[c.ti - 1] : null;
  if (c.valEd || onlyVals(c)) return null;
  return bt ? moreCols(c, bt) : firstCols(c);
}

// a table 2, 3…
function moreEd(c: BuildCtx, bt: BuildTable) {
  const { set, setT, more, r, upd, ti } = c;
  const ana = anaOf(r, bt.id);
  const hk = hkOf(r, bt.id);
  return (
    <>
      {ana ? (
        <AnaPanel ana={ana} setPer={(per) => c.setR((x) => withAnaChoice(x, bt.id, per))} />
      ) : hk ? (
        <HkPanel hk={hk} />
      ) : (
        <ColsEditor {...moreCols(c, bt)} />
      )}
      {bt.kind === 'blank' && !ana && !hk && !(r.more || []).some((t: RepTable) => t.id === bt.id && t.rec) && (
        <BlankGrid
          key={bt.id}
          o={bt}
          set={(x) => setT(bt.id, x)}
          r={r}
          pk={(r.more || []).find((t: RepTable) => t.id === bt.id)?.pick}
          onRows={(x) =>
            upd({
              more: (r.more || []).map((t: RepTable) =>
                t.id === bt.id ? { ...t, pick: { ...t.pick, mode: 'all', n: x } } : t,
              ),
            })
          }
          onSrc={(src, n) => subSrc(c, bt.id, src, n)}
        />
      )}
      {tableFoot({
        n: ti + 1,
        total: more.length + 1,
        title: bt.title,
        ta: bt.ta,
        setTa: (ta) => set({ more: more.map((x) => (x.id === bt.id ? noTa(x, ta) : x)) }),
        setTitle: (title) => {
          setT(bt.id, { title });
          upd({ more: (r.more || []).map((x: RepTable) => (x.id === bt.id ? { ...x, title } : x)) });
        },
        tday: bt.tday,
        setDay: (tday) => {
          setT(bt.id, { tday });
          upd({ more: (r.more || []).map((t: RepTable) => (t.id === bt.id ? { ...t, tday } : t)) });
        },
        lay: bt.lay,
        setLay: (lay) => setT(bt.id, { lay }),
        nohead: bt.nohead,
        setNoHead: (on) => noHeadT(c, bt.id, on),
        del: () => delTable(c, bt.id),
      })}
    </>
  );
}

// the first table
function firstEd(c: BuildCtx) {
  const { o, set, kind, r, upd, more } = c;
  const ana = anaOf(r, '');
  const hk = hkOf(r, '');
  return (
    <>
      {ana ? (
        <AnaPanel ana={ana} setPer={(per) => c.setR((x) => withAnaChoice(x, '', per))} />
      ) : hk ? (
        <HkPanel hk={hk} formId={r.id} />
      ) : (
        <ColsEditor {...firstCols(c)} />
      )}
      {kind === 'blank' && !ana && !hk && !r.rec && (
        <BlankGrid
          o={o}
          set={set}
          r={r}
          pk={r.pick}
          onRows={(x) => upd({ pick: { ...r.pick, mode: 'all', n: x } })}
          onSrc={(src, n) => upd({ src, pick: { from: 'all', mode: 'all', n }, sort: 'pick' })}
        />
      )}
      {tableFoot({
        n: 1,
        total: more.length + 1,
        title: o.t1 || '',
        ta: o.ta1,
        setTa: (ta) => setTa1(c, ta),
        setTitle: (t1) => setT1(c, t1),
        tday: o.tday,
        setDay: (tday) => {
          set({ tday });
          upd({ tday });
        },
        lay: o.lay,
        setLay: (lay) => set({ lay }),
        nohead: o.nohead,
        setNoHead: (on) => noHead1(c, on),
      })}
      {hasVals(r) && !more.length && noPeopleRow(c)}
    </>
  );
}

/** «Στήλες»: the editor of the open value table, of a table 2, 3…, or of the first one. */
export function tableEditor(c: BuildCtx): ReactNode {
  const { more, ti, valEd } = c;
  const bt = ti > 0 ? more[ti - 1] : null;
  if (valEd) return valEd;
  if (bt) return moreEd(c, bt);
  if (onlyVals(c))
    return (
      <>
        <p className="note" style={{ margin: 0 }}>
          Χωρίς πίνακα ατόμων: το έντυπο έχει μόνο τους πίνακες με αριθμούς.
        </p>
        {noPeopleRow(c)}
      </>
    );
  return firstEd(c);
}
