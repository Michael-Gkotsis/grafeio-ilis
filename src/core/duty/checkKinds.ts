// The duty columns of «Έλεγχος υπηρεσιών»: which kinds and own services get a column, and its heading.
//
// Purpose: `checkKinds` and `kindLabel`, for the list of the check and for the duty totals of a period (screen, Excel).
// Does NOT: count duties (dutyStats.ts) or decide the columns of the monthly Excel (checkCols.ts, main/excelCheck.ts).
// Owner layer: core/duty (pure). Why: moved verbatim from renderer/pages/guard/model/checkView.ts so main can use the
//   same columns.
// Covering test: test/guard-page-view.test.ts, test/elegxos-plegma-kodikoi.test.ts, test/duty-totals.test.ts.
import { KIND_LBL, type DutyKind } from '../model/duty';
import { blocksOf, everyBlock, rootOf } from '../model/settingsAccess';
import type { AppState } from '../model/state';
import { checkColsOf, checkFormsOf } from './checkCols';
import type { DutyStat } from './dutyStats';
import { fairKey } from './fairness';
import { postsOf } from './posts';

/** The header of a column: own services by name, the others by kind. */
export const kindLabel = (state: AppState, k: string): string =>
  k.startsWith('b:') ? everyBlock(state.settings).find((b) => 'b:' + b.id === k)?.name || '?' : KIND_LBL[k as DutyKind];

/**
 * The columns of the table: the kinds of the form and each own service apart (it counts as its own), and the hidden
 * ones while they have duties in the period (nothing is lost); «Άλλη» only for duties without a post (e.g. «Υ» from
 * the Excel).
 * @param st the stats of the chosen month (or of all months)
 */
export function checkKinds(state: AppState, st: Map<number, DutyStat>): string[] {
  const stats = [...st.values()];
  const own = (blocksOf(state.settings) || [])
    .filter((b) => b.hidden)
    .map((b) => (b.custom ? 'b:' + rootOf(state.settings, b.id) : b.kind))
    .filter((k) => stats.some((d) => d.byKind[k]));
  const on = new Set([...postsOf(state.settings).map((p) => fairKey(state, p)), ...own]);
  // an old duty from Excel with no seat and no own service (a bare «Σ», «Υ»…) has the column of its kind, so the
  // columns add up to «ΣΥΝ.» (P-118)
  for (const d of stats) for (const e of d.log) if (!e.k && !e.t) on.add(e.kind);
  // «Όλα τα έντυπα» (Michael, 1/12): also the duties of the other forms (ΣΒΕΝ, ΣΠΕΝ, own ones), one column per name
  if (checkFormsOf(state.settings, 'list') === 'all') {
    const seen = new Set([...on].map((k) => kindLabel(state, k)));
    for (const b of everyBlock(state.settings)) {
      if (b.gone) continue; // a deleted service (main #430) has no column
      const k = b.custom ? 'b:' + rootOf(state.settings, b.id) : b.kind; // a new version shares the first's column
      const name = b.custom ? b.name : KIND_LBL[b.kind];
      if (!on.has(k) && !seen.has(name)) {
        on.add(k);
        seen.add(name);
      }
    }
  }
  // «Μόνο όσες έχουν υπηρεσίες τον μήνα»: with «Όλοι οι μήνες», the ones with a duty ever
  const { onlyUsed } = checkColsOf(state.settings);
  return [...on].filter((k) => !onlyUsed || stats.some((d) => d.byKind[k]));
}
