// Έντυπα › form page, step 4 «Ποιοι μπαίνουν» for the tables that are not the plain first one: a table 2, 3…
// (`SubPick`: the same choices for the day of the form, with no random people: the draw belongs to the first table),
// the rows from a list of a «Κενός πίνακας» (`BlankSrc`: the same filters as a table of soldiers or cadres; everybody
// who passes goes in, the own rows of step 3 go below), and the «Κενός πίνακας» as the first table (`StepBlank`).
// Purpose: `SubPick`, `StepBlank`.
// Does NOT: decide who is in (core/reports `candidates`, `rowsOf`).
// Owner layer: renderer/pages/reports. Why: moved from screens/reports.ts; htm became TSX with the same markup.
// Covering test: test/rep-page.test.ts, test/report-blank.test.ts, test/reports-tables.test.ts.
import { useMemo } from 'react';
import {
  blankN,
  candidates,
  rowsOf,
  splitOk,
  srcSort,
  subPick,
  type BlankSrc as SrcKind,
  type RepTable,
  type Report,
  type Row,
} from '../../../../../shared/reports';
import { useStore } from '../../../../shared/model';
import { Alert, Segmented } from '../../../../shared/ui';
import { kindLbl } from '../../model/text';
import type { PickModel } from '../../model/usePick';
import { StepPick } from './StepPick';

const none = () => undefined;
// who is in a table with no draw and no people by name: only the pool and the rows count
const fixedPick = (pool: Row[], rows: Row[], d: string): PickModel => ({
  pool,
  rows,
  d,
  gm: null,
  times: null,
  random: false,
  manual: false,
  recent: 0,
  reroll: none,
  replace: none,
  remove: none,
  add: none,
});

/** Props of `SubPick`: the table `t` (number `n`) of the form `r`, for the day `d`. */
export interface SubPickProps {
  r: Report;
  t: RepTable;
  n: number;
  d: string;
  set: (t: RepTable) => void;
}

/** «Ποιοι μπαίνουν» of a table 2, 3…. */
export function SubPick({ r, t, n, d, set }: SubPickProps) {
  const { state } = useStore();
  const tr = useMemo<Report>(
    () => ({ ...r, id: t.id, kind: t.kind, pick: subPick(t.pick), sort: t.sort, more: undefined }),
    [r, t],
  );
  const p = useMemo(() => fixedPick(candidates(state, tr, d), rowsOf(state, tr, d), d), [state, tr, d]);
  const upd = (x: Partial<Report>) =>
    set({ ...t, ...(x.pick ? { pick: x.pick } : {}), ...(x.sort ? { sort: x.sort } : {}) });
  if (t.kind === 'blank' && t.src)
    return (
      <div className="stack">
        <BlankSrc r={r} t={t} n={n} d={d} set={set} />
      </div>
    );
  if (t.kind === 'blank')
    return (
      <div className="stack">
        <Alert tone="info">
          {'Ο πίνακας '}
          {n}
          {t.title ? ' «' + t.title + '»' : ''}
          {' (κενός πίνακας) δεν παίρνει άτομα: οι '}
          {blankN(t.pick.n)}
          {' γραμμές του είναι αυτές που ορίζεις και γράφεις στο «Στήλες».'}
        </Alert>
      </div>
    );
  return (
    <div className="stack">
      <p className="note" style={{ margin: 0 }}>
        {'Πίνακας '}
        {n}
        {t.title ? ' «' + t.title + '»' : ''}
        {' ('}
        {kindLbl(t.kind).toLowerCase()}): για την ίδια μέρα με τον πρώτο. Μπαίνουν όλοι όσοι περνούν τα φίλτρα ή οι
        πρώτοι Ν· τυχαίοι μόνο στον πρώτο πίνακα.
        {r.split && r.split !== 'none' && splitOk(t.kind)
          ? ' Με χωριστά φύλλα ανά ομάδα, ο καθένας μπαίνει στο φύλλο της ομάδας του.'
          : ''}
      </p>
      <StepPick r={tr} upd={upd} p={p} sub={true} />
    </div>
  );
}

// the fields of a table that `BlankSrc` reads: a table 2, 3…, or the first table seen as one
type SrcTable = Pick<RepTable, 'id' | 'title' | 'pick' | 'sort'> & { src?: SrcKind };

interface BlankSrcProps<T extends SrcTable> {
  r: Report;
  /** The table (the first or 2…6) with `src`, `pick`, `sort`. */
  t: T;
  n: number;
  d: string;
  set: (t: T) => void;
}

// A «Κενός πίνακας» with rows from a list: no random people and no «πρώτοι Ν» (everybody who passes goes in), and no
// split into sheets.
function BlankSrc<T extends SrcTable>({ r, t, n, d, set }: BlankSrcProps<T>) {
  const { state } = useStore();
  const src = t.src as SrcKind;
  const sort = srcSort(src, t.sort);
  const tr = useMemo<Report>(
    () => ({
      ...r,
      id: t.id,
      kind: src,
      pick: { ...t.pick, mode: 'all' },
      sort,
      more: undefined,
      who: undefined,
      src: undefined,
    }),
    [r, t, sort],
  );
  const p = useMemo(() => fixedPick(candidates(state, tr, d), rowsOf(state, tr, d), d), [state, tr, d]);
  const upd = (x: Partial<Report>) =>
    set({
      ...t,
      ...(x.pick ? { pick: { ...x.pick, mode: 'all', n: t.pick.n } } : {}),
      ...(x.sort ? { sort: x.sort } : {}),
    });
  const m = blankN(t.pick.n, t.src);
  return (
    <div className="stack">
      <p className="note" style={{ margin: 0 }}>
        {'Πίνακας '}
        {n}
        {t.title ? ' «' + t.title + '»' : ''}
        {' (κενός πίνακας): πρώτα μπαίνουν όσοι '}
        {t.src === 'cadre' ? 'από τα στελέχη' : 'στρατιώτες'}
        {' περνούν τα φίλτρα, για τη μέρα του εντύπου, και από κάτω '}
        {m ? 'οι ' + m + ' δικές σου γραμμές' : 'όσες δικές σου γραμμές βάλεις στο «Στήλες»'}. Μπαίνουν όλοι όσοι περνούν
        τα φίλτρα (όχι τυχαίοι).
      </p>
      <StepPick r={tr} upd={upd} p={p} sub={true} bsrc={true} />
    </div>
  );
}

/** Props of `StepBlank`. */
export interface StepBlankProps {
  r: Report;
  upd: (x: Partial<Report>) => void;
  d: string;
}

/**
 * «Ποιοι μπαίνουν» of a «Κενός πίνακας»: with no list nobody goes in (the rows are those of step 3) and only the day
 * stays (the date, the value tables); with a list (`src`), its filters.
 */
export function StepBlank({ r, upd, d }: StepBlankProps) {
  if (r.src)
    return (
      <div className="stack">
        <div className="field">
          <span className="field__label">Για ποια μέρα</span>
          <Segmented
            small={true}
            value={r.day}
            onChange={(day) => upd({ day })}
            items={[
              { value: 'today', label: 'Σήμερα' },
              { value: 'tomorrow', label: 'Αύριο' },
              { value: 'ask', label: 'Ρώτα κάθε φορά' },
            ]}
          />
        </div>
        <BlankSrc
          r={r}
          t={{ id: 'main', title: '', src: r.src, pick: r.pick, sort: r.sort }}
          n={1}
          d={d}
          set={(t) => upd({ pick: t.pick, sort: t.sort })}
        />
      </div>
    );
  return (
    <div className="stack">
      <Alert tone="info">
        {'Ο κενός πίνακας δεν παίρνει άτομα: οι '}
        {blankN(r.pick.n)}
        {' γραμμές του πίνακα είναι αυτές που ορίζεις και γράφεις στο «Στήλες».'}
      </Alert>
      <div className="field">
        <span className="field__label">Για ποια μέρα</span>
        <Segmented
          small={true}
          value={r.day}
          onChange={(day) => upd({ day })}
          items={[
            { value: 'today', label: 'Σήμερα' },
            { value: 'tomorrow', label: 'Αύριο' },
            { value: 'ask', label: 'Ρώτα κάθε φορά' },
          ]}
        />
      </div>
    </div>
  );
}
