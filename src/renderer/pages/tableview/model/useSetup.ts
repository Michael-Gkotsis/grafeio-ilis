// The table as the user changed it: it lives until he leaves the page or opens another view.
//
// Purpose: `useSetup(view, tvp)` = the definition to ask, whether it differs from the view, the changes and the
//   filter lines of the panel.
// Does NOT: store anything (no command, no key, no pref) or draw.
// Owner layer: renderer/pages/tableview.
// Why: the saved view stays as it was; the period stays in the route, so «Πίσω» brings it back.
// Covering test: test/tableview-setup.test.ts.
import { useState } from 'react';
import type { RowSpec, TableDef } from '../../../../core/tableview';
import { useStore } from '../../../shared/model';
import { plainOf } from './compare';
import { draftsOf, toConds, type Draft, type FilterKind } from '../../../features/table-conds';
import { sameTable, setRow, setRows, setWho } from './edit';
import { readPeriod } from './period';
import { fitDef } from './savedViews';
import { defOf } from './views';

interface Kept {
  view: string;
  def: TableDef | null;
  /** The table from before the comparison started: it comes back when the comparison ends. */
  before?: TableDef;
  /** The user changed the columns by hand: going back to the row kind of the view does not reset them. */
  hand: boolean;
  drafts: Partial<Record<FilterKind, Draft[][]>>;
  /** The title of a table opened from a list («Άνοιξε ως πίνακα»). */
  title?: string;
  /** A table of its own, opened from another page: never the view, and its name over the table. */
  apart?: { name: string; def: TableDef };
}
const NOTHING: Kept = { view: '', def: null, hand: false, drafts: {} };

/** A change of the definition (model/edit.ts). */
export type Change = (def: TableDef) => TableDef;

/** The changed table of the open view. */
export interface Setup {
  def: TableDef;
  changed: boolean;
  /** The title of a table opened from a list. */
  title?: string;
  /** The table opened from another page (`open` with `apart`), with its name. */
  apart?: { name: string; def: TableDef };
  /** Takes a whole new table with its title, in place of the one of the view; `apart` = it came from another page. */
  open: (def: TableDef, title: string, apart?: boolean) => void;
  change: (fn: Change, hand?: boolean) => void;
  setRow: (row: RowSpec) => void;
  /** A change of the comparison; null = it ends, and the table from before comes back. */
  compare: (fn: (def: TableDef) => TableDef | null) => void;
  /** The lines of a filter as typed, whole or not. */
  lines: (kind: FilterKind) => Draft[][];
  setLines: (kind: FilterKind, lines: Draft[][]) => void;
  /** Takes every change back (the route keeps the period). */
  drop: () => void;
}

/** @param tvp - the period of the route */
export function useSetup(view: { id: string; def: TableDef }, tvp: unknown): Setup {
  const { state } = useStore();
  const [kept, setKept] = useState<Kept>(NOTHING);
  const mine = kept.view === view.id ? kept : NOTHING;
  // why fitted: a column that does not exist here is not shown, and not counted as a change
  const whole = fitDef(state, defOf(view, undefined));
  const fresh = fitDef(state, defOf(view, tvp));
  const def = mine.def ? { ...mine.def, period: readPeriod(tvp) ?? view.def.period } : fresh;
  const change = (fn: Change, hand = false, more: Partial<Kept> = {}) =>
    setKept((was) => {
      const now = was.view === view.id ? was : NOTHING;
      return { ...now, ...more, view: view.id, def: fn(now.def ?? def), hand: now.hand || hand };
    });
  const compare = (fn: (d: TableDef) => TableDef | null) =>
    setKept((was) => {
      const now = was.view === view.id ? was : NOTHING;
      const cur = now.def ?? def;
      const next = fn(cur);
      if (next === cur) return was;
      const same = next?.cmp && cur.cmp && next.cmp.by === cur.cmp.by;
      return {
        ...now,
        view: view.id,
        def: next ?? now.before ?? plainOf(cur),
        before: next ? (cur.cmp ? now.before : cur) : undefined,
        drafts: same ? now.drafts : {},
      };
    });
  return {
    def,
    compare,
    // why: a table of another page, or with no view at all, is always one to save under a new name
    changed: !view.id || !!mine.apart || !sameTable(def, whole),
    apart: mine.apart,
    title: mine.title,
    // why `hand`: its columns are its own, so they never go back to those of the view
    open: (next, title, apart) =>
      setKept({
        view: view.id,
        def: next,
        hand: true,
        drafts: {},
        ...(apart ? { apart: { name: title, def: next } } : { title }),
      }),
    change,
    setRow: (row) => {
      // the columns of the view come back with its row kind, unless the user chose his own
      const back = !mine.hand && row.by === view.def.row.by && row.by !== def.row.by ? whole.cols : undefined;
      change((d) => setRow(state, d, row, back), false, { drafts: {} });
    },
    lines: (kind) => mine.drafts[kind] ?? draftsOf(def[kind]),
    setLines: (kind, lines) => {
      const set = kind === 'who' ? setWho : setRows;
      change((d) => set(d, toConds(state, lines, d.row)), false, { drafts: { ...mine.drafts, [kind]: lines } });
    },
    drop: () => setKept(NOTHING),
  };
}
