// The changes of a definition that the percentage rows of a column menu make.
//
// Purpose: `setPct(def, id, spec)` = the table with this choice for the column; undefined = back to the number.
// Does NOT: check that the column can be a percentage (core/tableview/percent/rules.ts) or draw.
// Owner layer: renderer/pages/tableview (pure).
// Why: apart from edit.ts, which is full.
// Covering test: test/tableview-percent-screen.test.ts.
import type { PctSpec, TableDef } from '../../../../core/tableview';

/** `def` with the percentage of the column `id`; with none left there is no `pct` field. */
export function setPct(def: TableDef, id: string, spec: PctSpec | undefined): TableDef {
  const { pct = {}, ...rest } = def;
  const next = { ...pct };
  if (spec) next[id] = spec;
  else delete next[id];
  return Object.keys(next).length ? { ...rest, pct: next } : rest;
}
