// The table a new view starts from: the columns of each kind of line, before the user picks any.
//
// Purpose: `newDef` = the first table of a kind of line; `canMakeView` = is there a kind of line to make a view of.
// Does NOT: ask the user (ui/Guide.tsx), keep the draft (model/useGuide.ts) or save.
// Owner layer: renderer/pages/tableview (pure).
// Why: the guide shows a table at once after the first choice, so there is always something to look at.
// Covering test: test/tableview-guide.test.ts.
import { START_COLS, type RowSpec, type TableDef } from '../../../../core/tableview';
import type { AppState } from '../../../../shared/domain';
import { DAY_ENDS, offered } from './edit';
import { idShown } from './shownCols';
import { offeredThings } from './things';
import { sideShown } from '../../../shared/lib/functions';

/** A table of soldiers shows who he is and his duties; a table of days the strength of the day; groups one number. */
const START: Record<Exclude<RowSpec['by'], 'thing'>, string[]> = {
  person: ['f.rank', 'f.room', 'f.esso', 'pd.duty', 'pd.hol', 'dt.last'],
  day: ['str.present', 'str.away', 'str.free'],
  group: ['str.total'],
  office: ['str.total'],
};

/** With every function closed there is no line a table can be made of. */
export const canMakeView = (s: AppState, hasOffices: boolean): boolean =>
  sideShown(s.settings, 'p') ||
  offeredThings(s).length > 0 ||
  offered(s, 'day', false).length > 0 ||
  (hasOffices && offered(s, 'office', true).length > 0);

/**
 * @param allOffices - the table is over the offices below
 * @returns the columns of the kind that can be shown here (the first ones when none of its own can)
 */
export function newDef(s: AppState, row: RowSpec, allOffices: boolean): TableDef {
  const all = offered(s, row, allOffices).map((c) => c.id);
  const ok = new Set(all);
  const wanted = row.by === 'thing' ? START_COLS[row.of] : START[row.by];
  const found = wanted.filter((id) => ok.has(id) && idShown(s.settings, id));
  return {
    v: 1,
    row,
    cols: found.length ? found : all.slice(0, 3),
    period: { k: row.by === 'group' || row.by === 'office' ? 'today' : 'month' },
    ...(row.by === 'day' && { ends: DAY_ENDS }),
  };
}
