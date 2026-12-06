// Έντυπα › form page, «Στήλες» of a form the app makes: the editor of the table that is open in «Πίνακες της σελίδας»:
// the first table, a table 2, 3…, or the editor of a value table. The columns come first (and the grid of a «Κενός
// πίνακας»); the title and the kind, «Για ποια μέρα» and the card «Μέγεθος και θέση στο χαρτί, χωρίς επικεφαλίδες»
// are under them.
// Purpose: `tableEditor`, `colsOf`.
// Does NOT: keep the options (model/builder.ts).
// Owner layer: renderer/pages/reports. Why: moved from screens/reports.ts (`Builder`); htm became TSX with the same
//   markup.
// Covering test: test/rep-page.test.ts, test/report-blank.test.ts, test/report-nohead.test.ts.
import type { ReactNode } from 'react';
import { regrid, type BuildTable, type RepTable, type TabLay } from '../../../../../shared/reports';
import { hasVals } from '../../../../../shared/values';
import { delTable, kindOf, noHead1, noHeadT, noTa, setT1, setTa1, subSrc, type BuildCtx } from '../../model/builder';
import type { FoldState } from '../../model/pageState';
import { DayField, Fold, LayEditor, NoHead, TableHead, layText } from '../TableParts';
import { BlankGrid } from './BlankGrid';
import { ColsEditor, type ColsEditorProps } from './ColsEditor';

const layFold = (fold: FoldState, l?: TabLay, nohead?: boolean, nh?: ReactNode) => (
  <Fold id="lay" fold={fold} title="Μέγεθος και θέση στο χαρτί, χωρίς επικεφαλίδες" sum={layText(l, nohead)}>
    {nh}
  </Fold>
);

// the columns of a table 2, 3… and the way to change them
const moreCols = ({ r, setT, cv }: BuildCtx, bt: BuildTable): ColsEditorProps => ({
  kind: bt.kind,
  cols: bt.cols,
  stNew: (r.more || []).find((t: RepTable) => t.id === bt.id)?.pick.stNew,
  setCols: (cols, from) =>
    setT(bt.id, bt.kind === 'blank' ? { cols, grid: regrid(bt.grid, bt.cols, cols, from) } : { cols }),
  cv,
});

// the columns of the first table
const firstCols = ({ kind, o, r, set, cv }: BuildCtx): ColsEditorProps => ({
  kind,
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
  const { fold, set, setT, more, r, upd, ti } = c;
  return (
    <>
      <ColsEditor {...moreCols(c, bt)} />
      {bt.kind === 'blank' && (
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
      <TableHead
        t={true}
        n={ti + 1}
        kind={bt.kind}
        title={bt.title}
        ta={bt.ta}
        setTa={(ta) => set({ more: more.map((x) => (x.id === bt.id ? noTa(x, ta) : x)) })}
        setKind={(k) => kindOf(c, bt.id, k)}
        setTitle={(title) => {
          setT(bt.id, { title });
          upd({ more: (r.more || []).map((x: RepTable) => (x.id === bt.id ? { ...x, title } : x)) });
        }}
        onDel={() => delTable(c, bt.id)}
      />
      <DayField
        n={ti + 1}
        value={bt.tday}
        set={(tday) => {
          setT(bt.id, { tday });
          upd({ more: (r.more || []).map((t: RepTable) => (t.id === bt.id ? { ...t, tday } : t)) });
        }}
      />
      {layFold(
        fold,
        bt.lay,
        bt.nohead,
        <>
          <LayEditor n={ti + 1} lay={bt.lay} set={(lay) => setT(bt.id, { lay })} />
          <NoHead n={ti + 1} on={bt.nohead} set={(on) => noHeadT(c, bt.id, on)} />
        </>,
      )}
    </>
  );
}

// the first table
function firstEd(c: BuildCtx) {
  const { fold, o, set, kind, r, upd } = c;
  return (
    <>
      <ColsEditor {...firstCols(c)} />
      {kind === 'blank' && (
        <BlankGrid
          o={o}
          set={set}
          r={r}
          pk={r.pick}
          onRows={(x) => upd({ pick: { ...r.pick, mode: 'all', n: x } })}
          onSrc={(src, n) => upd({ src, pick: { from: 'all', mode: 'all', n }, sort: 'pick' })}
        />
      )}
      <TableHead
        n={1}
        kind={kind}
        title={o.t1 || ''}
        ta={o.ta1}
        setTa={(ta) => setTa1(c, ta)}
        setTitle={(t1) => setT1(c, t1)}
      />
      <DayField
        n={1}
        value={o.tday}
        set={(tday) => {
          set({ tday });
          upd({ tday });
        }}
      />
      {layFold(
        fold,
        o.lay,
        o.nohead,
        <>
          <LayEditor n={1} lay={o.lay} set={(lay) => set({ lay })} />
          <NoHead n={1} on={o.nohead} set={(on) => noHead1(c, on)} />
        </>,
      )}
    </>
  );
}

/** What shows under the list of tables: the editor of the open value table, of a table 2, 3…, or of the first one. */
export function tableEditor(c: BuildCtx): ReactNode {
  const { more, ti, valEd } = c;
  const bt = ti > 0 ? more[ti - 1] : null;
  if (valEd) return valEd;
  if (bt) return moreEd(c, bt);
  if (onlyVals(c))
    return (
      <p className="note" style={{ margin: 0 }}>
        Χωρίς πίνακα ατόμων: το έντυπο έχει μόνο τους πίνακες με αριθμούς.
      </p>
    );
  return firstEd(c);
}
