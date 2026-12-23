// The question each office of «Όλη η Μονάδα» is asked.
//
// Purpose: `officeDef` = the definition for one office (its own hidden keys), `askCols` = the columns it is asked for.
// Does NOT: run or join anything (merge.ts joins).
// Owner layer: core/tableview (pure).
// Why: the rows of days and offices are made by the join, so `rows` and `hide` are judged there; group and soldier rows
//   belong to one office, so that office judges them.
// Covering test: test/tableview-filter-who.test.ts.
import type { TableDef } from './types';

const joined = (def: TableDef): boolean => def.row.by === 'day' || def.row.by === 'office';

/** The columns of the table, then the columns that only `rows` uses (days and offices). */
export function askCols(def: TableDef): string[] {
  if (!joined(def) || !def.rows) return def.cols;
  const more = def.rows.flat().map((c) => c.f);
  return [...def.cols, ...new Set(more.filter((id) => !def.cols.includes(id)))];
}

/** The definition that the office `id` is asked. */
export function officeDef(def: TableDef, id: string): TableDef {
  const { rows, hide, ownRows, ...asked } = def;
  // the own rows are made on the joined answer: an office only gives their sources
  const rest: TableDef = ownRows ? { ...asked, ownRows: [] } : asked;
  if (joined(def)) return { ...rest, cols: askCols(def) };
  const own = (hide || []).filter((k) => k.startsWith(id + '/')).map((k) => k.slice(id.length + 1));
  // the key stays in the definition even when nothing of this office is hidden: its answer then counts its rows
  return { ...rest, ...(rows ? { rows } : {}), ...(hide ? { hide: own } : {}) };
}
