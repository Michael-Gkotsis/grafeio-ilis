// The stored shape of a saved view of the page «Αναλύσεις» (kv «tableViews»).
//
// Purpose: `SavedView`, `ViewShare` and `TodayView`.
// Does NOT: read or check a value (core/tableview/savedView.ts).
// Owner layer: core/model (pure types).
// Why: apart from the reader, so the state does not import the table engine (no import loop).
// Covering test: test/tableview-views.test.ts.
import type { ISODate } from '../lib/dates';
import type { ViewLook } from '../tableview/chartLook';

/** Who sees a view: only this desk, the other desks too, or the offices below too. */
export type ViewShare = 'mine' | 'desks' | 'down';

/** A table with a name. */
export interface SavedView {
  /** `v` + random; `<office>:<id>` for one that came from the office above. */
  id: string;
  name: string;
  /** A `TableDef`, or what a newer version wrote; read it through `viewDef`. */
  def: unknown;
  /** The day it was last saved. */
  at: ISODate;
  share: ViewShare;
  /** The desk that made it; missing = the main desk. */
  desk?: string;
  /** The view asks every office below also from the own office («Όλη η Μονάδα»). */
  every?: true;
  /** It came from the office above (read only). */
  from?: { office: string; name: string };
  /** The names of its columns when it was saved (column id → name): to say which column is gone. */
  names?: Record<string, string>;
  /** It opens as a chart (missing = as a table; an older version ignores it). */
  look?: ViewLook;
}

/** A view shown on «Σήμερα» (`Settings.todayViews`, per PC; read it through `readTodayViews`). */
export interface TodayView {
  /** The id of a saved view; an id with no view draws no card. */
  id: string;
  show: 'table' | 'chart';
  /** The card takes the whole width; missing = half. */
  wide?: true;
}
