// The closing lines the user picks for the table of the page.
//
// Purpose: `endChoices`, `toggleEnd`, `setEnds`, and `END_ORDER`, the order of the lines.
// Does NOT: count a line (core/tableview/closing.ts).
// Owner layer: renderer/pages/tableview (pure). Apart from edit.ts so that file stays short.
// Covering test: test/tableview-edit.test.ts.
import type { EndKey, TableDef } from '../../../../core/tableview';
import { defaultEnds } from '../../../../core/tableview/ends';

export const END_ORDER: EndKey[] = ['total', 'mean', 'max', 'min'];

const END_LABELS: [EndKey, string][] = [
  ['total', 'Σύνολο'],
  ['mean', 'Μέσος όρος'],
  ['min', 'Μικρότερο'],
  ['max', 'Μεγαλύτερο'],
];

/** The closing lines a table can ask, in the order of the panel; `closed` = this table cannot have it. */
export const endChoices = (def: TableDef): { key: EndKey; label: string; closed: boolean }[] =>
  END_LABELS.map(([key, label]) => ({ key, label, closed: key === 'total' && def.row.by === 'day' }));

/** Ticks or unticks one closing line. */
export function toggleEnd(def: TableDef, key: EndKey, on: boolean): TableDef {
  const now = defaultEnds(def);
  return setEnds(def, on ? [...now, key] : now.filter((k) => k !== key));
}

/** The closing lines. Days have no «Σύνολο»: a number of a day is never added over days. */
export function setEnds(def: TableDef, ends: EndKey[]): TableDef {
  const kept = END_ORDER.filter((e) => ends.includes(e) && !(e === 'total' && def.row.by === 'day'));
  return { ...def, ends: kept };
}
