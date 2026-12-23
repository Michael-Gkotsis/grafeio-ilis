// Which views «Σήμερα» draws and which ones it offers.
//
// Purpose: `todayPlan(list, chosen, problem)`: the ONE rule of the cards and of the window «Προβολές στο Σήμερα».
// Does NOT: list the views (savedViews.ts `listViews`, which applies `shownKept`) or ask their numbers.
// Owner layer: renderer/pages/tableview (pure).
// Why: one place, so a later rule about who may see a view is added once.
// Covering test: test/tableview-today.test.ts.
import type { TodayView } from '../../../../core/tableview/todayViews';
import type { PageView } from './savedViews';

/** A card to draw. */
export interface TodayCard {
  pick: TodayView;
  view: PageView;
  /** Why the card cannot show its numbers, or ''. */
  problem: string;
}

/** What `todayPlan` returns. */
export interface TodayPlan {
  cards: TodayCard[];
  /** The views the window offers: every view of this office that can be drawn. */
  offered: PageView[];
}

const NEWER = 'Αυτή η προβολή έγινε με νεότερη έκδοση της εφαρμογής.';

/**
 * @param list - the views of the own office
 * @param chosen - the stored list of «Σήμερα»; a view that is gone is left out
 * @param problem - why a view cannot be asked here (a filter names a column that is gone), else ''
 */
export function todayPlan(
  list: readonly PageView[],
  chosen: readonly TodayView[],
  problem: (view: PageView) => string,
): TodayPlan {
  // why: «copy» views belong to the office looked at, not to this one
  const own = list.filter((v) => v.section !== 'copy');
  const why = (v: PageView) => (v.readable ? problem(v) : NEWER);
  return {
    cards: chosen.flatMap((pick) => {
      const view = own.find((v) => v.id === pick.id);
      return view ? [{ pick, view, problem: why(view) }] : [];
    }),
    offered: own.filter((v) => !why(v)),
  };
}
