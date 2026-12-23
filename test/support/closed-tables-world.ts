// The unit of the closed-functions tests of «Αναλύσεις»: a saved view of every thing and one of days.
import { thingCols, THINGS, type TableDef, type ThingKey } from '../../src/core/tableview';
import { listViews } from '../../src/renderer/pages/tableview/model/savedViews';
import { shownViews } from '../../src/renderer/pages/tableview/model/shownViews';
import { fnsNext } from '../../src/renderer/shared/lib/functions';
import type { AppState } from '../../src/shared/domain';
import { thingsWorld } from './tableview-things-world';

const view = (id: string, def: TableDef) => ({ id, name: 'Δική ' + id, def, at: '2026-12-01', share: 'mine' as const });
const thingView = (of: ThingKey) =>
  view('v-' + of, {
    v: 1,
    row: { by: 'thing', of },
    cols: thingCols(thingsWorld(), of)
      .slice(0, 4)
      .map((c) => c.id),
    period: { k: 'month' },
  });

/** A view of days with a column of a function that can close. */
export const MIXED: TableDef = {
  v: 1,
  row: { by: 'day' },
  cols: ['str.present', 'duty.men', 'cat.abs'],
  period: { k: 'month' },
  sort: { col: 'duty.men', dir: 'down' },
  bars: ['duty.men', 'str.present'],
};

/** The unit with a saved view of every thing and one of days. */
export const world = (hide: string[]): AppState => {
  const s = thingsWorld();
  return {
    ...s,
    settings: { ...s.settings, hide },
    tableViews: [...(Object.keys(THINGS) as ThingKey[]).map(thingView), view('v-mixed', MIXED)],
  };
};

/** The views the page lists. */
export const pageViews = (s: AppState) =>
  shownViews(listViews({ own: s.tableViews ?? [], copy: [], desk: 'main', deskNames: {}, hasOffices: false }), s);

/** `settings.hide` with these functions closed. */
export const closing = (...fns: string[]) => fnsNext({ hide: [] }, fns, true);
