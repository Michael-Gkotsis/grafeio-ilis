// The filters of a table: which soldiers count (`who`) and which rows stay (`rows`).
//
// Purpose: `testsOf` = the conditions of a definition with their columns, or a Greek error; `passesRow` = do the
//   numbers of a row pass `rows`; `narrows` = does the definition leave anything out.
// Does NOT: judge the soldiers (pass.ts), count or lay out rows (cells.ts, shape.ts) or read unknown data (readFilter.ts).
// Owner layer: core/tableview (pure).
// Why: the columns of the conditions are checked once, before anything is counted.
// Covering tests: test/tableview-filter.test.ts, test/tableview-filter-who.test.ts.
import type { AppState } from '../model/state';
import { colById } from './catalogue';
import type { ColDef, Test, Tests } from './colDef';
import { isOwnId } from './own/types';
import { inBounds } from './pass';
import { checkThing, isThingDef } from './things/run';
import type { CellV, Cond, TableDef, TableError } from './types';

/** True when the definition can leave soldiers or rows out (an office of a merge keeps an empty `hide`). */
export const narrows = (def: TableDef): boolean => !!(def.who?.length || def.rows?.length || def.hide);

/** Can the column tell one soldier from another? */
const judges = (col: ColDef): boolean => col.val === 'set' || !!col.per;

/** Does the operator suit the column? A day limit needs a date column; `rows` takes numbers only. */
function fits(col: ColDef, cond: Cond, ofRows: boolean): boolean {
  if (cond.op === 'min' || cond.op === 'max') {
    if (typeof cond.v === 'string') return !ofRows && !!col.date;
    return ofRows ? col.val !== 'text' : col.val === 'num';
  }
  if (ofRows) return false;
  return cond.op === 'yes' || cond.op === 'no' || (col.val === 'text' && !!col.group);
}

function testOf(s: AppState, cond: Cond, ofRows: boolean): Test | string {
  if (isOwnId(cond.f)) return 'Μια δική σου στήλη δεν μπαίνει σε φίλτρο';
  const col = colById(s, cond.f);
  if (!col) return 'Δεν υπάρχει η στήλη «' + cond.f + '»';
  if (!ofRows && !judges(col)) return 'Η στήλη «' + col.name + '» δεν ξεχωρίζει στρατιώτες';
  return fits(col, cond, ofRows) ? { col, cond } : 'Το φίλτρο δεν ταιριάζει στη στήλη «' + col.name + '»';
}

/** The `who` of the definition with its columns; the columns of `rows` are checked too. */
export function testsOf(s: AppState, def: TableDef): { ok: true; who: Tests; rowCols: ColDef[] } | TableError {
  if (isThingDef(def)) {
    const c = checkThing(s, def);
    return c.ok ? { ok: true, who: [], rowCols: [] } : c;
  }
  const read = (groups: Cond[][] | undefined, ofRows: boolean) =>
    (groups || []).map((g) => g.map((cond) => testOf(s, cond, ofRows)));
  const who = read(def.who, false);
  const rows = read(def.rows, true);
  const error = [...who, ...rows].flat().find((t): t is string => typeof t === 'string');
  if (error) return { ok: false, error };
  const rowCols = new Map((rows.flat() as Test[]).map((t) => [t.col.id, t.col]));
  return { ok: true, who: who as Tests, rowCols: [...rowCols.values()] };
}

/**
 * Do the numbers of a row pass `rows`?
 * @param ids - the column id of each cell
 */
export const passesRow = (cells: CellV[], rows: Cond[][] | undefined, ids: string[]): boolean =>
  !rows?.length ||
  rows.some((g) =>
    g.every((t) => (t.op === 'min' || t.op === 'max') && inBounds(cells[ids.indexOf(t.f)] ?? null, t.op, t.v)),
  );
