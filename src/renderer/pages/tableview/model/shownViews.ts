// The views of the switch with the closed functions taken out.
//
// Purpose: `shownViews(list, state)` = only the views that show, each with its table without closed columns.
// Does NOT: change a stored view: `saved` stays as it is.
// Owner layer: renderer/pages/tableview (pure).
// Why: «Λειτουργίες» (@decision Michael 23/12).
// Covering test: test/closed-tables.test.ts.
import { THINGS } from '../../../../core/tableview';
import type { AppState } from '../../../../shared/domain';
import type { PageView } from './savedViews';
import { defShown, thingShown, viewShown } from './shownCols';
import { offeredThings } from './things';

/** The words of the «one row for each thing» tile: they name open things only. */
export function thingTileText(state: AppState): string {
  if (thingShown(state.settings, 'cadre') && thingShown(state.settings, 'weapon')) return 'Στέλεχος, όπλο…';
  const names = offeredThings(state).map((of) => THINGS[of].head.toLocaleLowerCase('el'));
  const text = names.slice(0, 2).join(', ');
  return text.charAt(0).toLocaleUpperCase('el') + text.slice(1) + '…';
}

/** The list of the switch as the page shows it. */
export function shownViews(list: readonly PageView[], state: AppState): PageView[] {
  const st = state.settings;
  return list.filter((v) => viewShown(st, v)).map((v) => ({ ...v, def: defShown(st, v.def) }));
}
