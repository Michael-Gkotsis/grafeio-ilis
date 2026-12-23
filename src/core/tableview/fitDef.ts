// A table without the columns that cannot be shown.
//
// Purpose: `withoutCols(def, gone, have)` = `def` without the shown, sorted and barred columns of `gone`, and without a
//   group column of a thing that does not exist.
// Does NOT: find which columns are gone (savedView.ts `goneViewCols`, own/fit.ts `ownError`) or change a filter.
// Owner layer: core/tableview (pure).
// Why: the page and a paper of Έντυπα must open the same table when a column is gone.
// Covering tests: test/tableview-views-screen.test.ts, test/tableview-paper.test.ts.
import type { TableDef } from './types';

/**
 * @param gone - the shown columns to leave out
 * @param have - can the table be sorted, barred or grouped by this column?
 */
export function withoutCols(def: TableDef, gone: ReadonlySet<string>, have: (id: string) => boolean): TableDef {
  const { sort, then, bars, split, ...rest } = def;
  // a gone group column: the rows are not grouped
  const row =
    def.row.by === 'thing' && def.row.under && !have(def.row.under) ? { by: def.row.by, of: def.row.of } : def.row;
  const first = sort && have(sort.col) ? sort : then && have(then.col) ? then : undefined;
  const second = first && then && first !== then && have(then.col) ? then : undefined;
  const kept = bars?.filter(have);
  return {
    ...rest,
    row,
    cols: def.cols.filter((id) => !gone.has(id)),
    ...(first && { sort: first }),
    // biome-ignore lint/suspicious/noThenProperty: `then` is the second sort column of a `TableDef`, not a promise
    ...(second && { then: second }),
    ...(kept?.length && { bars: kept }),
    ...(split && !gone.has(split.col) && { split }),
  };
}
