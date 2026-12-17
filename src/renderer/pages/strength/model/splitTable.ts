// The table «Κατάσταση × Οργανική / ΕΣΣΟ / Όλοι» under the counters of Δύναμη (PF.2 follow-up, Michael 17/12, mockup A27).
// Purpose: `splitTable` turns the three `strengthView`s of the day (everybody, organic, guests) into rows: one row per
//   state group that has a man in ANY view, in the order the page lists its groups, and the last row «Διαθέσιμοι».
// Does NOT: build a strength view (`useSplitView` made them already), draw, or write anything.
// Owner layer: renderer/pages/strength. Why: the page shows the three numbers of a state side by side, so the groups of the
//   three views must be matched by their key; «Διαθέσιμοι» is `present`, the same number as the counter «Παρόντες».
// Covering test: test/pf2-split-table.test.ts.
import type { StrengthView, SvCat } from '../../../../shared/strengthView';

/** One row: the state, its men in the organic group, in the guests and in everybody (`all = o + e`). */
export interface SplitRow {
  key: string;
  label: string;
  o: number;
  e: number;
  all: number;
  /** The last row «Διαθέσιμοι» (drawn bold). */
  total?: boolean;
}

const CATS: SvCat[] = ['present', 'kol', 'away'];

/** The count of a group key in a view (0 when the view has no such group). */
const countOf = (v: StrengthView, cat: SvCat, key: string): number =>
  v.cats[cat].groups.find((g) => g.key === key)?.rows.length ?? 0;

/**
 * The rows of the table. Order: categories as the page draws them (Παρόντες, Κωλυόμενοι, Απόντες), inside each the groups
 * of `all` first and then a group only the other views have; a row exists only when somebody is in it.
 */
export function splitTable(all: StrengthView, o: StrengthView, e: StrengthView): SplitRow[] {
  const rows = CATS.flatMap((cat) => {
    const seen = new Map<string, string>();
    for (const v of [all, o, e]) for (const g of v.cats[cat].groups) if (!seen.has(g.key)) seen.set(g.key, g.label);
    return [...seen].map(([key, label]): SplitRow => {
      const ro = countOf(o, cat, key);
      const re = countOf(e, cat, key);
      return { key: cat + ':' + key, label, o: ro, e: re, all: countOf(all, cat, key) };
    });
  });
  const live = rows.filter((r) => r.o || r.e || r.all);
  return [...live, { key: 'avail', label: 'Διαθέσιμοι', o: o.present, e: e.present, all: all.present, total: true }];
}
