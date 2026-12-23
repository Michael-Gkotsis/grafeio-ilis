// Who the table of the page counts: soldiers, cadre or both.
//
// Purpose: `setCount` = the definition with another choice, without the columns that cannot count it.
// Does NOT: say why a table cannot choose (core `countWhy`) or draw a control.
// Owner layer: renderer/pages/tableview (pure).
// Why: a changed definition must stay one that `runTable` runs, as with the other changes (edit.ts).
// Covering test: test/tableview-count.test.ts.
import { countWhy, type TableDef } from '../../../../core/tableview';
import { withoutCols } from '../../../../core/tableview/fitDef';
import type { AppState } from '../../../../shared/domain';
import { fitsCol, offeredFor } from './edit';

/** The columns a table starts with when none of its own can count the new choice. */
const COUNT_START = ['str.total', 'str.present', 'str.away'];

/**
 * @param count - undefined = the soldiers, as usual
 * @returns `def` itself when the table cannot choose (`countWhy`); a table always keeps a column
 */
export function setCount(s: AppState, def: TableDef, count: TableDef['count']): TableDef {
  const { count: _old, ...rest } = def;
  if (!count) return rest;
  if (countWhy(def)) return def;
  const next: TableDef = { ...rest, count };
  const fits = (id: string) => fitsCol(s, next, id);
  const open = def.cols.some(fits)
    ? def.cols
    : COUNT_START.filter((id) => offeredFor(s, next, false).some((c) => c.id === id));
  const cols = open.length ? open : ['str.total'];
  const rows = def.rows?.map((g) => g.filter((c) => fits(c.f))).filter((g) => g.length);
  const out = withoutCols({ ...next, cols }, new Set(cols.filter((id) => !fits(id))), fits);
  const { rows: _rows, ...plain } = out;
  return rows?.length ? { ...plain, rows } : plain;
}
