// The conditions, the order and the number of rows of a table of records: the changes of its `rec`.
//
// Purpose: `sortCols`, `withSort`, `withThen`, `withFirst`, `withWho`.
// Does NOT: run anything; the steps draw these (ui/steps/StepRec.tsx).
// Owner layer: renderer/pages/reports (pure).
// Why: a field with no value must leave the stored definition, never stay as an empty key.
// Covering test: test/rec-screens.test.ts.
import type { RecDef } from '../../../../core/reports/recTypes';
import type { Cond, TableDef } from '../../../../core/tableview/types';

type Sort = NonNullable<TableDef['sort']>;

/** The first order; without it the second goes too. */
export function withSort(rec: RecDef, sort: Sort | undefined): RecDef {
  const { sort: _s, then, ...rest } = rec;
  return sort ? { ...rest, sort, ...(then && then.col !== sort.col ? { then } : {}) } : rest;
}
/** The second order. */
export function withThen(rec: RecDef, then: Sort | undefined): RecDef {
  const { then: _t, ...rest } = rec;
  return then ? { ...rest, then } : rest;
}
/** Only the first `n` rows; nothing or 0 = all. */
export function withFirst(rec: RecDef, n: number): RecDef {
  const { n: _n, ...rest } = rec;
  return Number.isInteger(n) && n > 0 ? { ...rest, n } : rest;
}
/** The whole conditions. */
export function withWho(rec: RecDef, who: Cond[][]): RecDef {
  const { who: _w, ...rest } = rec;
  return who.length ? { ...rest, who } : rest;
}
