// The views of the switch with the closed functions taken out.
//
// Purpose: `shownViews(list, state)` = only the views that show, each with its table without closed columns.
// Does NOT: change a stored view: `saved` stays as it is.
// Owner layer: renderer/pages/tableview (pure).
// Why: «Λειτουργίες» (@decision Michael 23/12).
// Covering test: test/closed-tables.test.ts.
import type { AppState } from '../../../../shared/domain';
import type { PageView } from './savedViews';
import { defShown, viewShown } from './shownCols';

/** The list of the switch as the page shows it. */
export function shownViews(list: readonly PageView[], state: AppState): PageView[] {
  const st = state.settings;
  return list.filter((v) => viewShown(st, v)).map((v) => ({ ...v, def: defShown(st, v.def) }));
}
