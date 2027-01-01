// Έντυπα › form page, step «Ποιοι μπαίνουν»: the table that is open in the step, seen as a form of its own, and who
// goes in it. The first table is the form itself; a table 2, 3… has no day and no draw; a «Κενός πίνακας» with rows
// from a list takes everybody who passes; a «Κενός πίνακας» with no list takes nobody.
// Purpose: `openTable`, `useOpenPick`, `OpenPick`.
// Does NOT: decide who is in (core/reports `candidates`, `rowsOf`; the draw of the first table is model/usePick.ts)
//   or draw anything (ui/steps/StepPick.tsx, ui/steps/StepBlank.tsx, the list in ui/PagePreview.tsx).
// Owner layer: renderer/pages/reports. Why: the step and the list «Ποιοι μπαίνουν» of the paper pane show the same
//   table, so the page works it out once (it was inside `SubPick` / `BlankSrc` of ui/steps/StepBlank.tsx).
// Covering test: test/reports-pick-rows.test.ts, test/reports-pick-step.test.ts.
import { useMemo } from 'react';
import type { AppState } from '../../../../shared/domain';
import {
  candidates,
  rowsOf,
  srcSort,
  subPick,
  type RepPick,
  type RepTable,
  type Report,
  type Row,
} from '../../../../shared/reports';
import type { PickModel } from './usePick';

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

/**
 * The open table: `main` = the first table of a form with people, `sub` = a table 2, 3…, `src` = a «Κενός πίνακας»
 * with rows from a list, `none` = a «Κενός πίνακας» with no list.
 */
export interface OpenTable {
  mode: 'main' | 'sub' | 'src' | 'none';
  /** The table as a form: what the step changes and what `candidates` reads. */
  tr: Report;
  /** The table 2, 3… (null = the first table). */
  t: RepTable | null;
  /** Its number, from 1. */
  n: number;
}

/** The table number `cti` (0 = the first) of the form `r`. */
export function openTable(r: Report, cti: number): OpenTable {
  const t = cti > 0 ? r.more?.[cti - 1] || null : null;
  const n = t ? cti + 1 : 1;
  const kind = t ? t.kind : r.kind;
  const src = t ? t.src : r.src;
  const pick = t ? t.pick : r.pick;
  const sort = t ? t.sort : r.sort;
  const sortBy = t ? t.sortBy : r.sortBy;
  if (kind === 'blank' && src) {
    const tr: Report = {
      ...r,
      id: t ? t.id : 'main',
      kind: src,
      pick: { ...pick, mode: 'all' },
      sort: srcSort(src, sort),
      sortBy,
      more: undefined,
      who: undefined,
      src: undefined,
    };
    return { mode: 'src', tr, t, n };
  }
  if (kind === 'blank') return { mode: 'none', tr: r, t, n };
  if (!t) return { mode: 'main', tr: r, t, n };
  return {
    mode: 'sub',
    tr: { ...r, id: t.id, kind: t.kind, pick: subPick(t.pick), sort: t.sort, sortBy, more: undefined },
    t,
    n,
  };
}

// the order part of a change: «Σειρά» and the own field of the order
const orderOf = (x: Partial<Report>): Partial<Report> => ({
  ...(x.sort ? { sort: x.sort } : {}),
  ...('sortBy' in x ? { sortBy: x.sortBy } : {}),
});

// the change of the open table written back to the form
function writeBack(r: Report, upd: (x: Partial<Report>) => void, o: OpenTable) {
  const { t, mode } = o;
  if (mode === 'main' || mode === 'none') return upd;
  // rows from a list: everybody who passes goes in, and `n` stays the number of the own rows
  const pickOf = (pk: RepPick, old: RepPick): RepPick => (mode === 'src' ? { ...pk, mode: 'all', n: old.n } : pk);
  if (!t) return (x: Partial<Report>) => upd({ ...(x.pick ? { pick: pickOf(x.pick, r.pick) } : {}), ...orderOf(x) });
  return (x: Partial<Report>) => {
    const next = { ...t, ...(x.pick ? { pick: pickOf(x.pick, t.pick) } : {}), ...orderOf(x) };
    upd({ more: (r.more || []).map((m) => (m.id === t.id ? next : m)) });
  };
}

/** The open table with its people and the way to change it. `p` is null when nobody is picked (`none`). */
export interface OpenPick extends OpenTable {
  upd: (x: Partial<Report>) => void;
  p: PickModel | null;
}

/** What `useOpenPick` reads from the page. */
export interface OpenPickIn {
  state: AppState;
  r: Report;
  upd: (x: Partial<Report>) => void;
  /** The day of the form. */
  d: string;
  /** Who is in the first table (with its draw). */
  p: PickModel;
  /** The open table (0 = the first). */
  cti: number;
}

/** The open table of «Ποιοι μπαίνουν» and who goes in it. */
export function useOpenPick({ state, r, upd, d, p, cti }: OpenPickIn): OpenPick {
  const o = useMemo(() => openTable(r, cti), [r, cti]);
  const own = useMemo(
    () =>
      o.mode === 'sub' || o.mode === 'src' ? fixedPick(candidates(state, o.tr, d), rowsOf(state, o.tr, d), d) : null,
    [state, o, d],
  );
  return { ...o, upd: writeBack(r, upd, o), p: o.mode === 'main' ? p : own };
}
