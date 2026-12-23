// The views of the switch with the closed functions taken out.
//
// Purpose: `shownViews(list, state)` = only the views that show, each with its table without closed columns; when no
//   ready view is left, a plain table of the first kind of thing stands in for them.
// Does NOT: change a stored view: `saved` stays as it is.
// Owner layer: renderer/pages/tableview (pure).
// Why: «Λειτουργίες» (@decision Michael 23/12).
// Covering test: test/closed-tables.test.ts.
import { START_COLS, THINGS } from '../../../../core/tableview';
import type { AppState } from '../../../../shared/domain';
import type { PageView } from './savedViews';
import { defShown, idShown, thingShown, viewShown } from './shownCols';
import { offeredThings } from './things';
import { THING_TITLES } from './views';

/** A ready view named after one thing leaves with it, whatever columns are left. */
const NAMED_AFTER: Partial<Record<string, string>> = { 'month-duty-people': 'pd.duty', 'month-duty-rooms': 'pd.duty' };

const named = (st: AppState['settings'], v: PageView): boolean =>
  v.section !== 'ready' || idShown(st, NAMED_AFTER[v.id] ?? '');

function thingView(state: AppState): PageView[] {
  const of = offeredThings(state)[0];
  if (!of) return [];
  const cols = START_COLS[of].filter((id) => idShown(state.settings, id));
  return [
    {
      id: 'thing-' + of,
      name: THING_TITLES[of],
      def: { v: 1, row: { by: 'thing', of }, cols, period: { k: 'month' } },
      section: 'ready',
      canChange: false,
      readable: true,
      every: false,
    },
  ];
}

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
  const open = list.filter((v) => named(st, v) && viewShown(st, v)).map((v) => ({ ...v, def: defShown(st, v.def) }));
  return open.some((v) => v.section === 'ready') ? open : [...open, ...thingView(state)];
}
